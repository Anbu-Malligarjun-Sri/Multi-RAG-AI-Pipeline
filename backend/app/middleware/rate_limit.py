"""
FastAPI middleware: rate limiting, request ID injection, cost guard.
"""

from __future__ import annotations

import time
import uuid
from collections import defaultdict

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)

# ── Simple in-memory rate limiter (replace with Redis in production) ─────────

_rate_store: dict[str, list[float]] = defaultdict(list)


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Per-user sliding-window rate limiter (in-memory for MVP)."""

    WINDOW_SECONDS = 60
    MAX_REQUESTS = 60  # per window

    async def dispatch(self, request: Request, call_next):
        user_id = request.headers.get("X-User-Id", request.client.host if request.client else "anon")
        now = time.time()

        # Prune old entries
        _rate_store[user_id] = [
            t for t in _rate_store[user_id] if t > now - self.WINDOW_SECONDS
        ]

        if len(_rate_store[user_id]) >= self.MAX_REQUESTS:
            logger.warning("rate_limit_exceeded", user_id=user_id)
            return Response(
                content='{"error":"rate_limit_exceeded","message":"Too many requests. Try again later."}',
                status_code=429,
                media_type="application/json",
            )

        _rate_store[user_id].append(now)
        return await call_next(request)


class RequestIDMiddleware(BaseHTTPMiddleware):
    """Inject X-Request-ID header into every request/response."""

    async def dispatch(self, request: Request, call_next):
        request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
        request.state.request_id = request_id

        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response


class TimingMiddleware(BaseHTTPMiddleware):
    """Add X-Response-Time header."""

    async def dispatch(self, request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        response.headers["X-Response-Time"] = f"{elapsed_ms}ms"
        return response
