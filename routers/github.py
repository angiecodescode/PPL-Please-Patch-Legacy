import asyncio
from typing import Any

from fastapi import APIRouter

from models.schemas import GitHubFetchFileRequest, GitHubInspectRequest
from services.github_service import fetch_github_repo_file, inspect_github_url

router = APIRouter(prefix="/api/github", tags=["github"])


@router.post("/inspect")
async def inspect_github(payload: GitHubInspectRequest) -> dict[str, Any]:
    result = await asyncio.to_thread(inspect_github_url, payload.url)
    return {"status": "success", **result}


@router.post("/fetch-file")
async def fetch_github_file(payload: GitHubFetchFileRequest) -> dict[str, Any]:
    result = await asyncio.to_thread(
        fetch_github_repo_file,
        owner=payload.owner,
        repo=payload.repo,
        branch=payload.branch,
        path=payload.path,
    )
    return {"status": "success", **result}