from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

# Load .env before importing routers/services that read env vars at module import time
load_dotenv()

import database
from routers import github, history, refactor, system
from services.exceptions import (
    ConfigurationError,
    PayloadTooLargeError,
    RateLimitExceededError,
    ServiceError,
    UpstreamBusyError,
    UpstreamServiceError,
    ValidationError,
)

BASE_DIR = Path(__file__).resolve().parent
TEMPLATES_DIR = BASE_DIR / "templates"
STATIC_DIR = BASE_DIR / "static"

TEMPLATES_DIR.mkdir(exist_ok=True)
STATIC_DIR.mkdir(exist_ok=True)

SERVICE_ERROR_STATUS = {
    ValidationError: 400,
    PayloadTooLargeError: 413,
    RateLimitExceededError: 429,
    ConfigurationError: 500,
    UpstreamBusyError: 503,
    UpstreamServiceError: 502,
}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    database.init_db()
    yield


app = FastAPI(
    title="PPL: Please Patch Legacy",
    description="A Rosaria-themed web app that uses Gemini and NVIDIA AI to update old code and show what changed.",
    version="2.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ServiceError)
async def handle_service_error(_request: Request, exc: ServiceError) -> JSONResponse:
    status_code = 500
    for err_cls, code in SERVICE_ERROR_STATUS.items():
        if isinstance(exc, err_cls):
            status_code = code
            break
    return JSONResponse(status_code=status_code, content={"detail": str(exc)})


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

app.include_router(system.router)
app.include_router(github.router)
app.include_router(refactor.router)
app.include_router(history.router)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)