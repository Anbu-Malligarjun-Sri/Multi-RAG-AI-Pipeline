"""
FastAPI application factory — main entry point.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import auth, dashboard, documents, health, multi_rag, streaming
from app.core.config import get_settings
from app.core.logging import setup_logging, get_logger
from app.middleware.rate_limit import (
    RateLimitMiddleware,
    RequestIDMiddleware,
    TimingMiddleware,
)
from app.middleware.metrics import PrometheusMiddleware, metrics_endpoint

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup / shutdown events."""
    setup_logging()
    settings = get_settings()
    logger.info(
        "app_startup",
        app=settings.APP_NAME,
        version=settings.APP_VERSION,
        env=settings.ENVIRONMENT,
    )
    yield
    logger.info("app_shutdown")


def create_app() -> FastAPI:
    """Build and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description=(
            "Multi-RAG AI Pipeline — parallel retrieval-augmented generation "
            "with debate, adjudication, and provenance tracking across "
            "OpenAI, Google Gemini, and Anthropic Claude."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    # ── CORS ─────────────────────────────────────────────────────────────
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ── Custom middleware ────────────────────────────────────────────────
    app.add_middleware(TimingMiddleware)
    app.add_middleware(PrometheusMiddleware)
    app.add_middleware(RequestIDMiddleware)
    app.add_middleware(RateLimitMiddleware)

    # ── Routes ───────────────────────────────────────────────────────────
    api_prefix = "/api/v1"
    app.include_router(health.router, prefix=api_prefix)
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(multi_rag.router, prefix=api_prefix)
    app.include_router(documents.router, prefix=api_prefix)
    app.include_router(streaming.router, prefix=api_prefix)
    app.include_router(dashboard.router, prefix=api_prefix)

    # ── Prometheus metrics (no auth) ─────────────────────────────────────
    app.add_route("/metrics", metrics_endpoint, methods=["GET"])

    # ── Sentry (optional) ────────────────────────────────────────────────
    if settings.SENTRY_DSN:
        import sentry_sdk
        from sentry_sdk.integrations.fastapi import FastApiIntegration

        sentry_sdk.init(
            dsn=settings.SENTRY_DSN,
            environment=settings.ENVIRONMENT,
            integrations=[FastApiIntegration()],
            traces_sample_rate=0.2,
        )

    return app


app = create_app()
