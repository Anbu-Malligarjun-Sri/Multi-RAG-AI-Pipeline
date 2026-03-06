"""
Multi-RAG pipeline endpoint.

POST /api/v1/multi-rag — submit a prompt and receive a synthesized answer
from multiple LLM providers with optional debate and adjudication.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.core.config import get_settings
from app.core.logging import get_logger
from app.models.schemas import ErrorResponse, MultiRAGRequest, MultiRAGResponse
from app.orchestrator.pipeline import PipelineOrchestrator
from app.api.v1.dashboard import record_request

logger = get_logger(__name__)
router = APIRouter(prefix="/multi-rag", tags=["Multi-RAG Pipeline"])


@router.post(
    "",
    response_model=MultiRAGResponse,
    responses={
        400: {"model": ErrorResponse},
        429: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
    },
    summary="Run Multi-RAG Pipeline",
    description=(
        "Submit a prompt to multiple LLM providers in parallel, "
        "optionally run debate/rebuttal rounds, and receive a "
        "synthesized final answer with provenance and cost metrics."
    ),
)
async def run_multi_rag(request: MultiRAGRequest) -> MultiRAGResponse:
    """Execute the full multi-RAG pipeline."""
    settings = get_settings()

    # Preflight cost estimate
    estimated_models = len(request.options.models)
    estimated_rounds = request.options.debate_rounds
    if estimated_models * (1 + estimated_rounds) > 15:
        raise HTTPException(
            status_code=400,
            detail="Too many model calls requested. Reduce models or debate rounds.",
        )

    # Check cost limit is reasonable
    if request.options.max_cost_usd > settings.PER_USER_DAILY_COST_LIMIT_USD:
        raise HTTPException(
            status_code=400,
            detail=f"max_cost_usd ({request.options.max_cost_usd}) exceeds daily limit.",
        )

    orchestrator = PipelineOrchestrator()
    response = await orchestrator.run(request)

    # Record in history for dashboard
    try:
        record_request(request.model_dump(), response)
    except Exception:
        pass  # Don't let history recording break the response

    return response
