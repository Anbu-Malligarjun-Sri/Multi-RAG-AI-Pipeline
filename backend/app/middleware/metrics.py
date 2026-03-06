"""
Prometheus metrics middleware and /metrics endpoint.

Exposes:
  - http_requests_total          (counter)   — requests by method, path, status
  - http_request_duration_seconds (histogram) — request latency distribution
  - http_requests_in_progress    (gauge)     — concurrent active requests
  - pipeline_runs_total          (counter)   — pipeline executions by task_type, status
  - pipeline_duration_seconds    (histogram) — pipeline e2e latency
  - model_calls_total            (counter)   — LLM calls by provider, model, status
  - model_call_duration_seconds  (histogram) — individual LLM call latency
  - model_tokens_total           (counter)   — tokens consumed by provider, model, direction
  - model_cost_usd_total         (counter)   — estimated spend by provider, model
  - retrieval_duration_seconds   (histogram) — RAG retrieval latency
  - retrieval_chunks_returned    (histogram) — chunks returned per retrieval
  - debate_rounds_total          (counter)   — debate rounds by strategy
"""

from __future__ import annotations

import time
from typing import Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.routing import Match

from prometheus_client import (
    Counter,
    Gauge,
    Histogram,
    generate_latest,
    CONTENT_TYPE_LATEST,
)

# ── HTTP metrics ─────────────────────────────────────────────────────────────

HTTP_REQUESTS_TOTAL = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ["method", "path", "status"],
)

HTTP_REQUEST_DURATION = Histogram(
    "http_request_duration_seconds",
    "HTTP request duration in seconds",
    ["method", "path"],
    buckets=(0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60),
)

HTTP_IN_PROGRESS = Gauge(
    "http_requests_in_progress",
    "Number of HTTP requests currently being processed",
    ["method"],
)

# ── Pipeline metrics ─────────────────────────────────────────────────────────

PIPELINE_RUNS = Counter(
    "pipeline_runs_total",
    "Total pipeline executions",
    ["task_type", "status"],
)

PIPELINE_DURATION = Histogram(
    "pipeline_duration_seconds",
    "Pipeline end-to-end latency",
    ["task_type"],
    buckets=(0.5, 1, 2, 5, 10, 20, 30, 60, 120),
)

# ── Model / LLM metrics ─────────────────────────────────────────────────────

MODEL_CALLS = Counter(
    "model_calls_total",
    "Total LLM API calls",
    ["provider", "model", "status"],
)

MODEL_CALL_DURATION = Histogram(
    "model_call_duration_seconds",
    "Individual LLM call latency",
    ["provider", "model"],
    buckets=(0.1, 0.25, 0.5, 1, 2, 5, 10, 30),
)

MODEL_TOKENS = Counter(
    "model_tokens_total",
    "Total tokens consumed",
    ["provider", "model", "direction"],  # direction: prompt | completion
)

MODEL_COST = Counter(
    "model_cost_usd_total",
    "Estimated cost in USD",
    ["provider", "model"],
)

# ── Retrieval metrics ────────────────────────────────────────────────────────

RETRIEVAL_DURATION = Histogram(
    "retrieval_duration_seconds",
    "RAG retrieval latency",
    buckets=(0.05, 0.1, 0.25, 0.5, 1, 2, 5),
)

RETRIEVAL_CHUNKS = Histogram(
    "retrieval_chunks_returned",
    "Chunks returned per retrieval",
    buckets=(1, 5, 10, 20, 50, 100),
)

# ── Debate metrics ───────────────────────────────────────────────────────────

DEBATE_ROUNDS = Counter(
    "debate_rounds_total",
    "Total debate rounds executed",
    ["strategy"],
)


# ── Middleware ───────────────────────────────────────────────────────────────

def _get_route_template(request: Request) -> str:
    """Resolve the route-template so metrics don't explode with path params."""
    app = request.app
    for route in app.routes:
        match, _ = route.matches(request.scope)
        if match == Match.FULL:
            return getattr(route, "path", request.url.path)
    return request.url.path


class PrometheusMiddleware(BaseHTTPMiddleware):
    """Collect per-request Prometheus metrics."""

    # Skip metrics endpoint itself to avoid recursion
    SKIP_PATHS = {"/metrics", "/docs", "/redoc", "/openapi.json"}

    async def dispatch(self, request: Request, call_next):
        if request.url.path in self.SKIP_PATHS:
            return await call_next(request)

        method = request.method
        path = _get_route_template(request)

        HTTP_IN_PROGRESS.labels(method=method).inc()
        start = time.perf_counter()

        try:
            response = await call_next(request)
        except Exception:
            HTTP_REQUESTS_TOTAL.labels(method=method, path=path, status="500").inc()
            HTTP_IN_PROGRESS.labels(method=method).dec()
            raise

        elapsed = time.perf_counter() - start
        status = str(response.status_code)

        HTTP_REQUESTS_TOTAL.labels(method=method, path=path, status=status).inc()
        HTTP_REQUEST_DURATION.labels(method=method, path=path).observe(elapsed)
        HTTP_IN_PROGRESS.labels(method=method).dec()

        return response


# ── /metrics endpoint (plain function, mounted as route) ─────────────────────

async def metrics_endpoint(request: Request) -> Response:
    """Expose Prometheus metrics in OpenMetrics format."""
    body = generate_latest()
    return Response(content=body, media_type=CONTENT_TYPE_LATEST)
