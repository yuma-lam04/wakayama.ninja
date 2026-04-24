from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI

try:
    from .config import get_settings
    from .database import init_database
    from .routers.quiz import router as quiz_router
except ImportError:  # pragma: no cover - uvicorn main:app fallback
    from config import get_settings
    from database import init_database
    from routers.quiz import router as quiz_router


settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_database()
    yield


app = FastAPI(
    title=settings.api_title,
    version=settings.api_version,
    lifespan=lifespan,
)
app.include_router(quiz_router)

