"""
Abstract base class for LLM provider adapters.

Every provider adapter implements this interface so the orchestrator
can call any model through a single, normalised API.
"""

from __future__ import annotations

import re
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

from app.core.logging import get_logger
from app.core.resilience import (
    CircuitOpenError,
    RetryConfig,
    get_circuit_breaker,
    retry_async,
)

logger = get_logger(__name__)


_FENCED_CODE_BLOCK = re.compile(r"```(?:\w+)?\n([\s\S]*?)```", re.MULTILINE)


def strip_markdown_fences(text: str) -> str:
    """Remove a single outer markdown code fence wrapper if present."""
    cleaned = text.strip()
    if cleaned.startswith("```json"):
        cleaned = cleaned[7:]
    if cleaned.startswith("```"):
        cleaned = cleaned[3:]
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3]
    return cleaned.strip()


def extract_code_block(text: str | None) -> str | None:
    """Extract the first fenced code block from a response, if present."""
    if not text:
        return None

    match = _FENCED_CODE_BLOCK.search(text)
    if not match:
        return None

    code = match.group(1).strip()
    return code or None


@dataclass
class LLMRequest:
    """Normalised input to any LLM provider."""
    system_prompt: str
    user_prompt: str
    context_chunks: list[str] = field(default_factory=list)
    max_tokens: int = 1500
    temperature: float = 0.7
    model: str = ""
    response_format: str = "json"  # "json" | "text"


@dataclass
class LLMResponse:
    """Normalised output from any LLM provider."""
    provider: str
    model: str
    answer: str = ""
    rationale: list[str] = field(default_factory=list)
    confidence: float = 0.0
    provenance: list[str] = field(default_factory=list)
    executable_code: str | None = None
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    cost_usd: float = 0.0
    latency_ms: int = 0
    model_version: str = ""
    raw_response: dict[str, Any] | None = None
    error: str | None = None


class BaseLLMAdapter(ABC):
    """Abstract LLM adapter — implement one per provider."""

    PROVIDER_NAME: str = "base"

    # Pricing per 1 M tokens (input / output)
    PRICING: dict[str, tuple[float, float]] = {}

    # Retry configuration (can be overridden per provider)
    RETRY_CONFIG = RetryConfig(max_retries=3, base_delay_seconds=1.0)

    def __init__(self, api_key: str) -> None:
        self._api_key = api_key

    # ── Public API ───────────────────────────────────────────────────────

    async def send_prompt(self, request: LLMRequest) -> LLMResponse:
        """Send a prompt with retry, circuit breaker, and timing."""
        breaker = get_circuit_breaker(self.PROVIDER_NAME)

        # Fail fast if provider circuit is open
        try:
            breaker.check()
        except CircuitOpenError:
            return LLMResponse(
                provider=self.PROVIDER_NAME,
                model=request.model or self._default_model(),
                error=f"Circuit breaker open for {self.PROVIDER_NAME} — "
                      f"provider temporarily unavailable",
            )

        start = time.perf_counter()
        try:
            response = await retry_async(
                self._call_api,
                request,
                config=self.RETRY_CONFIG,
                operation_name=f"{self.PROVIDER_NAME}:{request.model}",
            )
            response.latency_ms = int((time.perf_counter() - start) * 1000)
            response.cost_usd = self._estimate_cost(
                request.model or self._default_model(),
                response.prompt_tokens,
                response.completion_tokens,
            )
            breaker.record_success()
            return response
        except Exception as exc:
            latency = int((time.perf_counter() - start) * 1000)
            logger.error(
                "llm_call_failed",
                provider=self.PROVIDER_NAME,
                model=request.model,
                error=str(exc),
            )
            breaker.record_failure(exc)
            return LLMResponse(
                provider=self.PROVIDER_NAME,
                model=request.model or self._default_model(),
                answer=f"Error from provider: {str(exc)}",
                error=str(exc),
                latency_ms=latency,
            )

    # ── Token counting ───────────────────────────────────────────────────

    @abstractmethod
    def count_tokens(self, text: str, model: str | None = None) -> int:
        """Return the token count for the given text."""
        ...

    # ── Internal ─────────────────────────────────────────────────────────

    @abstractmethod
    async def _call_api(self, request: LLMRequest) -> LLMResponse:
        """Provider-specific API call — must be implemented."""
        ...

    @abstractmethod
    def _default_model(self) -> str:
        """Return the provider's default model identifier."""
        ...

    def _estimate_cost(
        self, model: str, prompt_tokens: int, completion_tokens: int
    ) -> float:
        """Estimate cost in USD from token counts and pricing table."""
        pricing = self.PRICING.get(model)
        if not pricing:
            return 0.0
        input_cost, output_cost = pricing
        return (prompt_tokens * input_cost + completion_tokens * output_cost) / 1_000_000

    def _build_full_prompt(self, request: LLMRequest) -> str:
        """Build context-augmented user prompt."""
        parts: list[str] = []
        if request.context_chunks:
            parts.append("CONTEXT:")
            for i, chunk in enumerate(request.context_chunks, 1):
                parts.append(f"  [{i}] {chunk}")
            parts.append("")
        parts.append(f"USER: {request.user_prompt}")
        parts.append("")
        parts.append(
            'CONSTRAINTS: max tokens '
            f'{request.max_tokens}. No fabrication. '
            'If unsure, say "I don\'t know".'
        )
        parts.append(
            "RESPONSE FORMAT (JSON): "
            '{"answer": "...", "rationale": ["...","..."], '
            '"confidence": 0.82, "provenance": ["DOC_1","web:..."], '
            '"executable_code": "..."}'
        )
        return "\n".join(parts)
