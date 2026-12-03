import json
import ssl
import time
import urllib.error
import urllib.request
from typing import Any, Optional

from services.exceptions import (
    PayloadTooLargeError,
    UpstreamBusyError,
    UpstreamServiceError,
    ValidationError,
)

MAX_UPLOAD_BYTES = 1_000_000
USER_AGENT = "PPL-Please-Patch-Legacy/2.1.0"


def looks_like_binary(raw_bytes: bytes) -> bool:
    if b"\x00" in raw_bytes:
        return True
    sample = raw_bytes[:4096]
    if not sample:
        return False
    # Reject files dominated by non-text control bytes before latin-1 fallback runs
    control_count = sum(1 for b in sample if b < 32 and b not in (9, 10, 12, 13))
    return (control_count / len(sample)) > 0.10


def decode_text_payload(raw_bytes: bytes, *, source_label: str = "file") -> str:
    if not raw_bytes:
        raise ValidationError(f"The {source_label} is empty. Please provide one containing code.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise PayloadTooLargeError(
            f"{source_label.capitalize()} exceeds the {MAX_UPLOAD_BYTES // 1000} KB limit for text source files."
        )
    if looks_like_binary(raw_bytes):
        raise ValidationError(
            f"That looks like a binary file (such as an image, PDF, or archive). Please provide plain-text code or a manifest."
        )

    try:
        return raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        try:
            return raw_bytes.decode("latin-1")
        except UnicodeDecodeError as exc:
            raise ValidationError(
                f"Only UTF-8 or plain-text {source_label}s are supported."
            ) from exc


def _raise_github_http_error(status_code: int, err_body: str, *, is_file: bool) -> None:
    lower = err_body.lower()
    if status_code == 404:
        target = "file or branch" if is_file else "repository or branch"
        raise ValidationError(
            f"That GitHub {target} was not found (404). Make sure the repository is public and the URL is spelled right."
        )
    if status_code == 403 and "rate limit" in lower:
        raise UpstreamBusyError(
            "GitHub temporarily rate-limited public API lookups (403). Wait a few minutes or paste a direct file URL."
        )
    if status_code in {401, 403}:
        raise ValidationError("GitHub denied access to that link. Only public repositories are supported.")
    raise UpstreamServiceError(f"GitHub returned HTTP {status_code}. Please verify the link and try again.")


def http_json_request(
    url: str,
    *,
    method: str = "GET",
    headers: Optional[dict[str, str]] = None,
    payload: Optional[dict[str, Any]] = None,
    timeout: int = 20,
    github_context: bool = False,
) -> dict[str, Any]:
    req_headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json",
    }
    if headers:
        req_headers.update(headers)

    data_bytes = None
    if payload is not None:
        data_bytes = json.dumps(payload).encode("utf-8")
        req_headers["Content-Type"] = "application/json"

    for attempt in range(2):
        req = urllib.request.Request(url, data=data_bytes, headers=req_headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                body = resp.read().decode("utf-8", errors="replace")
                return json.loads(body) if body else {}
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="replace")
            if exc.code in {429, 502, 503, 504} and attempt == 0:
                time.sleep(0.7)
                continue
            if github_context:
                _raise_github_http_error(exc.code, err_body, is_file=False)
            if exc.code in {429, 503}:
                raise UpstreamBusyError(f"Upstream service is temporarily busy (HTTP {exc.code}).") from exc
            raise UpstreamServiceError(f"HTTP {exc.code}: {err_body[:300]}") from exc
        except (urllib.error.URLError, ssl.SSLError, TimeoutError) as exc:
            if attempt == 0:
                time.sleep(0.7)
                continue
            reason = getattr(exc, "reason", str(exc))
            raise UpstreamServiceError(
                f"Could not connect right now ({reason}). Check your internet and try again."
            ) from exc

    return {}


def http_text_request(url: str, *, timeout: int = 20) -> str:
    for attempt in range(2):
        req = urllib.request.Request(
            url,
            headers={"User-Agent": USER_AGENT},
            method="GET",
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw_bytes = resp.read(MAX_UPLOAD_BYTES + 1)
                return decode_text_payload(raw_bytes, source_label="GitHub file")
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="replace")
            if exc.code in {429, 502, 503, 504} and attempt == 0:
                time.sleep(0.6)
                continue
            _raise_github_http_error(exc.code, err_body, is_file=True)
        except (urllib.error.URLError, ssl.SSLError, TimeoutError) as exc:
            if attempt == 0:
                time.sleep(0.6)
                continue
            reason = getattr(exc, "reason", str(exc))
            raise UpstreamServiceError(
                f"Could not reach GitHub ({reason}). Check your internet and try again."
            ) from exc

    raise UpstreamServiceError("Failed to fetch file from GitHub.")