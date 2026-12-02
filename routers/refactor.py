from typing import Any, Literal

from fastapi import APIRouter, File, Form, Request, UploadFile

from models.schemas import CodeRefactorRequest
from services.ai_service import run_autonomous_refactoring
from services.http_client import MAX_UPLOAD_BYTES, decode_text_payload
from services.rate_limiter import enforce_rate_limit

router = APIRouter(prefix="/api/refactor", tags=["refactor"])


def _get_client_ip(request: Request) -> str:
    # Read X-Forwarded-For first so rate limiting works per visitor behind Render's proxy
    forwarded = request.headers.get("x-forwarded-for", "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


@router.post("")
async def refactor_pasted_code(request: Request, payload: CodeRefactorRequest) -> dict[str, Any]:
    enforce_rate_limit(_get_client_ip(request))
    record = await run_autonomous_refactoring(
        code=payload.code,
        filename=payload.filename,
        mode=payload.mode,
        target_stack=payload.target_stack,
        custom_instructions=payload.custom_instructions,
        nvidia_model=payload.nvidia_model,
        nvidia_api_key=payload.nvidia_api_key,
    )
    return {"status": "success", "record": record}


@router.post("/upload")
async def refactor_uploaded_file(
    request: Request,
    file: UploadFile = File(...),
    mode: Literal["full_autonomous", "refactor", "migrate_dependencies"] = Form("full_autonomous"),
    target_stack: str = Form("Latest stable LTS & modern best practices"),
    custom_instructions: str = Form(""),
    nvidia_model: str = Form(""),
    nvidia_api_key: str = Form(""),
) -> dict[str, Any]:
    enforce_rate_limit(_get_client_ip(request))
    # Cap read bytes to MAX_UPLOAD_BYTES + 1 to reject oversized files without loading them into memory
    raw_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    decoded_text = decode_text_payload(raw_bytes, source_label="uploaded file")

    record = await run_autonomous_refactoring(
        code=decoded_text,
        filename=file.filename or "uploaded_code.txt",
        mode=mode,
        target_stack=target_stack,
        custom_instructions=custom_instructions,
        nvidia_model=nvidia_model,
        nvidia_api_key=nvidia_api_key,
    )
    return {"status": "success", "record": record}