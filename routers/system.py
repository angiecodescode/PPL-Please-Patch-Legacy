import asyncio
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Header, Request
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates

from services.ai_service import (
    fetch_nvidia_models,
    get_health_config_summary,
    resolve_nvidia_api_key,
)
from services.rate_limiter import is_rate_limit_enabled

router = APIRouter()

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"
templates = Jinja2Templates(directory=str(TEMPLATES_DIR))


@router.get("/", response_class=HTMLResponse)
async def serve_home(request: Request):
    index_path = TEMPLATES_DIR / "index.html"
    if index_path.exists():
        return templates.TemplateResponse(request=request, name="index.html")

    return HTMLResponse(
        content=(
            "<html><body style='font-family: sans-serif; padding: 2rem; background: #0f0912; color: #f8e8f0;'>"
            "<h1>PPL: Please Patch Legacy — Backend Ready</h1>"
            "<p>Modular FastAPI + SQLite backend is running. Visit <a href='/docs' style='color:#d5a3aa;'>/docs</a>.</p>"
            "</body></html>"
        )
    )


@router.get("/api/health")
async def health_check(request: Request) -> dict[str, Any]:
    config = get_health_config_summary()
    return {
        "status": "ok",
        "app_title": request.app.title,
        **config,
        "rate_limit_enabled": is_rate_limit_enabled(),
        "database": "sqlite",
    }


@router.get("/api/nvidia/models")
async def list_nvidia_models(x_nvidia_api_key: str = Header(default="")) -> dict[str, Any]:
    resolved_key = resolve_nvidia_api_key(x_nvidia_api_key)
    return await asyncio.to_thread(fetch_nvidia_models, resolved_key)