"""FastAPI application entrypoint for Vernacular – Learn in Your Language."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.rate_limit import RateLimitMiddleware
from app.routers import analytics, auth, classrooms, evaluation, lessons, speech, translations
from app.seed import seed_initial_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_initial_data(db)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="AI-powered vernacular teaching assistant with real-time translation, quality gating, and BLEU/chrF evaluation.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_origin_regex=r"^https://vernacular[a-z0-9-]*\.vercel\.app$",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(
        RateLimitMiddleware,
        max_requests=settings.rate_limit_requests,
        window_seconds=settings.rate_limit_window_seconds,
    )

    @app.get("/health")
    def health():
        return {"status": "ok", "app": settings.app_name, "environment": settings.environment}

    app.include_router(auth.router)
    app.include_router(translations.router)
    app.include_router(classrooms.router)
    app.include_router(lessons.router)
    app.include_router(speech.router)
    app.include_router(analytics.router)
    app.include_router(evaluation.router)
    return app


app = create_app()
