"""
Request history & analytics endpoints.

Provides dashboard data including:
  - Recent pipeline requests with results
  - Usage analytics (cost, tokens, model distribution)
  - Per-model performance metrics
"""

from __future__ import annotations

import uuid
from collections import defaultdict
from datetime import datetime
from typing import Any

from fastapi import APIRouter

from app.core.logging import get_logger
from app.models.schemas import MultiRAGResponse

logger = get_logger(__name__)
router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

# ── In-memory history store (replace with DB in production) ──────────────────

_request_history: list[dict[str, Any]] = []
MAX_HISTORY = 500


def record_request(request_data: dict, response: MultiRAGResponse) -> None:
    """Store a pipeline execution in the history."""
    entry = {
        "id": response.request_id,
        "prompt": request_data.get("prompt", "")[:200],
        "task_type": request_data.get("task_type", "explanation"),
        "models": request_data.get("options", {}).get("models", []),
        "debate_rounds": request_data.get("options", {}).get("debate_rounds", 0),
        "debate_strategy": request_data.get("options", {}).get(
            "debate_strategy", "parallel_adjudicate"
        ),
        "status": response.status.value
        if hasattr(response.status, "value")
        else str(response.status),
        "final_answer_preview": (response.final_answer or "")[:200],
        "total_tokens": response.metrics.total_tokens,
        "cost_usd": response.metrics.cost_usd,
        "latency_ms": response.metrics.latency_total_ms,
        "models_used": response.metrics.models_called,
        "debate_rounds_executed": response.metrics.debate_rounds_executed,
        "created_at": response.created_at.isoformat()
        if hasattr(response.created_at, "isoformat")
        else str(response.created_at),
    }
    _request_history.insert(0, entry)
    if len(_request_history) > MAX_HISTORY:
        _request_history.pop()


@router.get("/history")
async def get_history(
    limit: int = 20,
    offset: int = 0,
) -> dict:
    """Return recent pipeline request history."""
    total = len(_request_history)
    items = _request_history[offset : offset + limit]
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "items": items,
    }


@router.get("/analytics")
async def get_analytics() -> dict:
    """Return aggregated usage analytics."""
    if not _request_history:
        return {
            "total_requests": 0,
            "total_cost_usd": 0.0,
            "total_tokens": 0,
            "avg_latency_ms": 0,
            "success_rate": 0.0,
            "model_distribution": {},
            "task_type_distribution": {},
            "cost_over_time": [],
            "top_models_by_usage": [],
        }

    total = len(_request_history)
    total_cost = sum(h.get("cost_usd", 0) for h in _request_history)
    total_tokens = sum(h.get("total_tokens", 0) for h in _request_history)
    total_latency = sum(h.get("latency_ms", 0) for h in _request_history)
    success_count = sum(
        1 for h in _request_history if h.get("status") == "completed"
    )

    # Model distribution
    model_counts: dict[str, int] = defaultdict(int)
    for h in _request_history:
        for m in h.get("models", []):
            model_counts[m] += 1

    # Task type distribution
    task_counts: dict[str, int] = defaultdict(int)
    for h in _request_history:
        task_counts[h.get("task_type", "unknown")] += 1

    # Cost over time (last 30 entries grouped)
    cost_over_time = [
        {
            "timestamp": h.get("created_at", ""),
            "cost_usd": h.get("cost_usd", 0),
            "tokens": h.get("total_tokens", 0),
        }
        for h in _request_history[:30]
    ]

    # Top models by frequency
    top_models = sorted(model_counts.items(), key=lambda x: x[1], reverse=True)

    return {
        "total_requests": total,
        "total_cost_usd": round(total_cost, 4),
        "total_tokens": total_tokens,
        "avg_latency_ms": int(total_latency / total) if total else 0,
        "success_rate": round(success_count / total, 4) if total else 0.0,
        "model_distribution": dict(model_counts),
        "task_type_distribution": dict(task_counts),
        "cost_over_time": cost_over_time,
        "top_models_by_usage": [
            {"model": m, "count": c} for m, c in top_models[:10]
        ],
    }


@router.get("/request/{request_id}")
async def get_request_detail(request_id: str) -> dict:
    """Return details for a specific request."""
    for h in _request_history:
        if h.get("id") == request_id:
            return {"found": True, "request": h}
    return {"found": False, "request": None}
