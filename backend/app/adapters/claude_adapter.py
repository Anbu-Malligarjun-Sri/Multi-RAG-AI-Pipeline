"""
Anthropic Claude provider adapter.
"""

from __future__ import annotations

import json

import anthropic

from app.adapters.base import BaseLLMAdapter, LLMRequest, LLMResponse
from app.core.logging import get_logger

logger = get_logger(__name__)


class ClaudeAdapter(BaseLLMAdapter):
    """Adapter for Anthropic Claude Messages API."""

    PROVIDER_NAME = "claude"

    PRICING = {
        "claude-sonnet-4-20250514": (3.00, 15.00),
        "claude-3-5-sonnet-20241022": (3.00, 15.00),
        "claude-3-opus-20240229": (15.00, 75.00),
        "claude-3-haiku-20240307": (0.25, 1.25),
        "claude-2.1": (8.00, 24.00),
    }

    def __init__(self, api_key: str) -> None:
        super().__init__(api_key)
        self._client = anthropic.AsyncAnthropic(api_key=api_key)

    # ── Token counting ───────────────────────────────────────────────────

    def count_tokens(self, text: str, model: str | None = None) -> int:
        """Approximate token count for Claude (≈ 3.5 chars/token for English)."""
        try:
            count = self._client.count_tokens(text)
            return count
        except Exception:
            return len(text) // 4

    # ── API call ─────────────────────────────────────────────────────────

    async def _call_api(self, request: LLMRequest) -> LLMResponse:
        model = request.model or self._default_model()
        user_content = self._build_full_prompt(request)

        logger.info("claude_request", model=model)

        message = await self._client.messages.create(
            model=model,
            max_tokens=request.max_tokens,
            temperature=request.temperature,
            system=request.system_prompt,
            messages=[
                {"role": "user", "content": user_content},
            ],
        )

        raw_text = ""
        for block in message.content:
            if hasattr(block, "text"):
                raw_text += block.text

        prompt_tokens = message.usage.input_tokens if message.usage else 0
        completion_tokens = message.usage.output_tokens if message.usage else 0

        answer, rationale, confidence, provenance, code = self._parse_response(raw_text)

        return LLMResponse(
            provider=self.PROVIDER_NAME,
            model=model,
            answer=answer,
            rationale=rationale,
            confidence=confidence,
            provenance=provenance,
            executable_code=code,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=prompt_tokens + completion_tokens,
            model_version=message.model,
            raw_response=message.model_dump() if hasattr(message, "model_dump") else None,
        )

    # ── Helpers ──────────────────────────────────────────────────────────

    def _default_model(self) -> str:
        return "claude-3-5-sonnet-20241022"

    @staticmethod
    def _parse_response(
        raw: str,
    ) -> tuple[str, list[str], float, list[str], str | None]:
        """Parse the structured JSON response from Claude."""
        cleaned = raw.strip()
        if cleaned.startswith("```json"):
            cleaned = cleaned[7:]
        if cleaned.startswith("```"):
            cleaned = cleaned[3:]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
        cleaned = cleaned.strip()

        try:
            data = json.loads(cleaned)
            return (
                data.get("answer", raw),
                data.get("rationale", []),
                float(data.get("confidence", 0.0)),
                data.get("provenance", []),
                data.get("executable_code"),
            )
        except (json.JSONDecodeError, ValueError):
            return raw, [], 0.0, [], None
