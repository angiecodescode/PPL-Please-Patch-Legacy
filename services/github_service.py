import os
import re
import urllib.parse
from pathlib import Path
from typing import Any

from services.exceptions import ValidationError
from services.http_client import http_json_request, http_text_request

CODE_FILE_EXTENSIONS = {
    ".py", ".js", ".ts", ".jsx", ".tsx", ".java", ".go", ".rs", ".rb", ".php",
    ".cs", ".cpp", ".c", ".h", ".hpp", ".swift", ".kt", ".scala", ".sh", ".ps1",
    ".sql", ".html", ".css", ".scss", ".json", ".toml", ".yaml", ".yml", ".xml",
    ".md", ".txt", ".ini", ".cfg", ".env.example",
}

SPECIAL_FILENAMES = {
    "requirements.txt", "package.json", "pyproject.toml", "pipfile", "dockerfile",
    "makefile", "gemfile", "cargo.toml", "go.mod", "pom.xml", "build.gradle",
    "composer.json", ".gitignore", ".env.example",
}


def is_supported_repo_file(path: str) -> bool:
    lower = path.lower()
    name = lower.rsplit("/", 1)[-1]
    if name in SPECIAL_FILENAMES:
        return True
    _, ext = os.path.splitext(name)
    return ext in CODE_FILE_EXTENSIONS


def inspect_github_url(raw_url: str) -> dict[str, Any]:
    url = raw_url.strip()
    if not url:
        raise ValidationError("Please paste a public GitHub file or repository link first.")

    if not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", url):
        if url.lower().startswith(("github.com/", "www.github.com/", "raw.githubusercontent.com/")):
            url = f"https://{url}"

    parsed = urllib.parse.urlparse(url)
    host = (parsed.hostname or "").lower()

    if parsed.scheme not in {"https", "http"} or host not in {"github.com", "www.github.com", "raw.githubusercontent.com"}:
        raise ValidationError(
            "That doesn't look like a GitHub link. Paste a URL starting with https://github.com/owner/repo or https://github.com/owner/repo/blob/main/file.py."
        )

    if parsed.scheme == "http":
        url = "https://" + url[len("http://"):]

    parts = [p for p in parsed.path.split("/") if p]

    if host == "raw.githubusercontent.com":
        if len(parts) < 4:
            raise ValidationError(
                "That raw GitHub file link looks incomplete. Include owner, repo, branch, and file path."
            )
        code_text = http_text_request(url)
        return {
            "kind": "file",
            "filename": parts[-1],
            "path": "/".join(parts[3:]),
            "code": code_text,
            "source_url": url,
        }

    if len(parts) >= 5 and parts[2] == "blob":
        owner, repo, branch = parts[0], parts[1], parts[3]
        file_path = "/".join(parts[4:])
        raw_file_url = (
            f"https://raw.githubusercontent.com/{urllib.parse.quote(owner)}/"
            f"{urllib.parse.quote(repo)}/{urllib.parse.quote(branch)}/{urllib.parse.quote(file_path, safe='/')}"
        )
        code_text = http_text_request(raw_file_url)
        return {
            "kind": "file",
            "filename": parts[-1],
            "path": file_path,
            "code": code_text,
            "source_url": raw_file_url,
        }

    if len(parts) == 1:
        raise ValidationError(
            f"'{parts[0]}' looks like a GitHub user profile, not a repository. "
            f"Add a repository name like https://github.com/{parts[0]}/repo-name."
        )

    if len(parts) >= 2:
        owner = parts[0]
        repo = parts[1].removesuffix(".git")
        branch = ""
        subpath_prefix = ""

        if len(parts) >= 4 and parts[2] == "tree":
            branch = parts[3]
            subpath_prefix = "/".join(parts[4:]).strip("/")

        if not branch:
            repo_meta = http_json_request(
                f"https://api.github.com/repos/{urllib.parse.quote(owner)}/{urllib.parse.quote(repo)}",
                github_context=True,
            )
            branch = repo_meta.get("default_branch") or "main"

        tree_data = http_json_request(
            f"https://api.github.com/repos/{urllib.parse.quote(owner)}/"
            f"{urllib.parse.quote(repo)}/git/trees/{urllib.parse.quote(branch)}?recursive=1",
            github_context=True,
        )
        tree_items = tree_data.get("tree") or []

        files: list[dict[str, Any]] = []
        for entry in tree_items:
            if entry.get("type") != "blob":
                continue
            item_path = entry.get("path", "")
            item_size = int(entry.get("size") or 0)
            if item_size == 0 or item_size > 400_000:
                continue
            if subpath_prefix and not item_path.startswith(subpath_prefix + "/") and item_path != subpath_prefix:
                continue
            if is_supported_repo_file(item_path):
                files.append({"path": item_path, "size": item_size})

        if not files:
            raise ValidationError(
                f"Found {owner}/{repo}, but it has no supported plain-text code or dependency files in '{branch}'."
            )

        files.sort(key=lambda f: (0 if f["path"].lower() in SPECIAL_FILENAMES else 1, f["path"].count("/"), f["path"]))

        return {
            "kind": "repo",
            "owner": owner,
            "repo": repo,
            "branch": branch,
            "truncated": bool(tree_data.get("truncated")),
            "files": files[:250],
        }

    raise ValidationError("Please paste a valid GitHub repository link like https://github.com/owner/repo.")


def fetch_github_repo_file(owner: str, repo: str, branch: str, path: str) -> dict[str, Any]:
    clean_owner = owner.strip()
    clean_repo = repo.strip()
    clean_branch = branch.strip()
    clean_path = path.strip().lstrip("/")

    if not re.fullmatch(r"[A-Za-z0-9._-]+", clean_owner) or ".." in clean_owner:
        raise ValidationError("Invalid GitHub repository owner.")
    if not re.fullmatch(r"[A-Za-z0-9._-]+", clean_repo) or ".." in clean_repo:
        raise ValidationError("Invalid GitHub repository name.")
    if not clean_branch or ".." in clean_branch or any(ch.isspace() for ch in clean_branch):
        raise ValidationError("Invalid GitHub branch name.")
    if not clean_path or "\\" in clean_path or ".." in Path(clean_path).parts:
        raise ValidationError("Invalid GitHub file path.")

    encoded_path = urllib.parse.quote(clean_path, safe="/")
    raw_url = (
        f"https://raw.githubusercontent.com/{urllib.parse.quote(clean_owner)}/"
        f"{urllib.parse.quote(clean_repo)}/{urllib.parse.quote(clean_branch)}/{encoded_path}"
    )
    code_text = http_text_request(raw_url)
    return {
        "filename": clean_path.rsplit("/", 1)[-1],
        "path": clean_path,
        "code": code_text,
        "source_url": raw_url,
    }