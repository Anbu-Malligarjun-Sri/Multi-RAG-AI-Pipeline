"""Pydantic schemas for API requests and responses."""

from __future__ import annotations

import uuid
from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


# ── Enums ────────────────────────────────────────────────────────────────────

class TaskType(str, Enum):
    CODE = "code"
    IMAGE = "image"
    EXPLANATION = "explanation"
    SUMMARIZATION = "summarization"
    MULTI = "multi"


class RequestStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    PARTIAL = "partial"


class DebateStrategy(str, Enum):
    PARALLEL_ADJUDICATE = "parallel_adjudicate"
    ROUND_ROBIN = "round_robin"
    PAIRWISE_REBUTTAL = "pairwise_rebuttal"
    WEIGHTED_ENSEMBLE = "weighted_ensemble"


# ── Nested models ────────────────────────────────────────────────────────────

class UserAPIKeys(BaseModel):
    """Optional user-supplied API keys (encrypted in transit & at rest)."""
    openai: str | None = None
    gemini: str | None = None
    claude: str | None = None
    groq: str | None = None       # Free — https://console.groq.com/keys


class RequestOptions(BaseModel):
    models: list[str] = Field(
        default=[
            "groq:llama-3.3-70b-versatile",
            "groq:mixtral-8x7b-32768",
            "groq:gemma2-9b-it",
        ],
        description="Models to call, in provider:model format.",
    )
    debate_rounds: int = Field(default=1, ge=0, le=3)
    debate_strategy: DebateStrategy = DebateStrategy.PARALLEL_ADJUDICATE
    max_cost_usd: float = Field(default=5.00, gt=0, le=100.0)
    max_tokens: int = Field(default=2048, gt=0, le=4096, description="Max tokens for code tasks; capped at 4096. Default 2048 for code, 1500 for others.")
    temperature: float = Field(default=0.7, ge=0.0, le=2.0)
    include_provenance: bool = True
    run_sandbox: bool = False
    fetch_code: bool = Field(default=False, description="Explicitly request executable code extraction and fallback synthesis.")


# ── Request ──────────────────────────────────────────────────────────────────

class MultiRAGRequest(BaseModel):
    """POST /api/v1/multi-rag request body."""
    prompt: str = Field(..., min_length=1, max_length=50000)
    task_type: TaskType = TaskType.EXPLANATION
    context_docs: list[str] | None = Field(
        default=None,
        description="Pre-uploaded document IDs or URLs to include as context.",
    )
    user_api_keys: UserAPIKeys | None = None
    options: RequestOptions = Field(default_factory=RequestOptions)
    tone: str | None = Field(default=None, max_length=100)
    
    @property
    def code(self) -> bool:
        """Convenience property: returns True if task is CODE or fetch_code is set."""
        return self.task_type == TaskType.CODE or self.options.fetch_code


# ── Per-model output ────────────────────────────────────────────────────────

class ModelOutput(BaseModel):
    model: str
    provider: str
    answer: str
    rationale: list[str] = Field(default_factory=list)
    confidence: float = Field(ge=0.0, le=1.0)
    provenance: list[str] = Field(default_factory=list)
    executable_code: str | None = None
    tokens_used: int = 0
    cost_usd: float = 0.0
    latency_ms: int = 0
    raw_response: dict[str, Any] | None = None


class DebateEntry(BaseModel):
    round: int
    model: str
    rebuttal_points: list[str]
    revised_answer: str | None = None
    changed_answer: bool = False


class ProvenanceItem(BaseModel):
    model: str
    contribution: str


class CostMetrics(BaseModel):
    total_tokens: int = 0
    prompt_tokens: int = 0
    completion_tokens: int = 0
    cost_usd: float = 0.0
    models_called: int = 0
    debate_rounds_executed: int = 0
    latency_total_ms: int = 0


# ── Response ─────────────────────────────────────────────────────────────────

class MultiRAGResponse(BaseModel):
    """POST /api/v1/multi-rag response body."""
    request_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    status: RequestStatus = RequestStatus.COMPLETED
    final_answer: str = ""
    executable_code: str | None = None
    adjudicator_reasoning: str | None = None
    provenance: list[ProvenanceItem] = Field(default_factory=list)
    per_model: dict[str, ModelOutput] = Field(default_factory=dict)
    debate_log: list[DebateEntry] = Field(default_factory=list)
    metrics: CostMetrics = Field(default_factory=CostMetrics)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class ErrorResponse(BaseModel):
    """Standard error envelope."""
    request_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    status: str = "error"
    error_code: str
    message: str
    details: dict[str, Any] | None = None


# ── Auth models ──────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=8, max_length=128)
    name: str | None = None


class UserLogin(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class UserProfile(BaseModel):
    id: str
    email: str
    name: str | None
    role: str = "user"
    created_at: datetime


# ── Upload models ────────────────────────────────────────────────────────────

class DocumentUploadResponse(BaseModel):
    document_id: str
    filename: str
    chunks_created: int
    status: str = "indexed"


# ── Health ───────────────────────────────────────────────────────────────────

class HealthCheck(BaseModel):
    status: str = "ok"
    version: str
    environment: str