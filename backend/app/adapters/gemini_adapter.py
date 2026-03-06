"""
Google Gemini provider adapter.
"""

from __future__ import annotations

import json

import google.generativeai as genai

from app.adapters.base import BaseLLMAdapter, LLMRequest, LLMResponse
from app.core.logging import get_logger

logger = get_logger(__name__)


class GeminiAdapter(BaseLLMAdapter):
    """Adapter for Google Gemini (Generative AI) API."""

    PROVIDER_NAME = "gemini"

    PRICING = {
        "gemini-pro": (0.50, 1.50),
        "gemini-2.0-flash": (0.10, 0.40),
        "gemini-2.5-flash": (0.30, 2.50),
        "gemini-2.5-pro": (3.50, 10.50),
    }

    def __init__(self, api_key: str) -> None:
        super().__init__(api_key)
        genai.configure(api_key=api_key)

    # ── Token counting ───────────────────────────────────────────────────

    def count_tokens(self, text: str, model: str | None = None) -> int:
        """Estimate tokens — Gemini SDK provides count_tokens on the model."""
        model_name = model or self._default_model()
        try:
            m = genai.GenerativeModel(model_name)
            result = m.count_tokens(text)
            return result.total_tokens
        except Exception:
            # Rough fallback: ~4 chars per token
            return len(text) // 4

    # ── API call ─────────────────────────────────────────────────────────

    async def _call_api(self, request: LLMRequest) -> LLMResponse:
        model_name = request.model or self._default_model()
        user_content = self._build_full_prompt(request)

        full_prompt = f"{request.system_prompt}\n\n{user_content}"

        logger.info("gemini_request", model=model_name)

        model = genai.GenerativeModel(
            model_name,
            generation_config=genai.GenerationConfig(
                max_output_tokens=request.max_tokens,
                temperature=request.temperature,
            ),
        )

        response = await model.generate_content_async(full_prompt)

        raw_text = response.text or ""

        # Token usage from Gemini
        prompt_tokens = 0
        completion_tokens = 0
        if hasattr(response, "usage_metadata") and response.usage_metadata:
            prompt_tokens = getattr(response.usage_metadata, "prompt_token_count", 0)
            completion_tokens = getattr(
                response.usage_metadata, "candidates_token_count", 0
            )

        answer, rationale, confidence, provenance, code = self._parse_response(raw_text)

        return LLMResponse(
            provider=self.PROVIDER_NAME,
            model=model_name,
            answer=answer,
            rationale=rationale,
            confidence=confidence,
            provenance=provenance,
            executable_code=code,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=prompt_tokens + completion_tokens,
            model_version=model_name,
        )

    # ── Helpers ──────────────────────────────────────────────────────────

    def _default_model(self) -> str:
        return "gemini-2.0-flash"

    @staticmethod
    def _parse_response(
        raw: str,
    ) -> tuple[str, list[str], float, list[str], str | None]:
        """Attempt to parse JSON-structured LLM response."""
        # Strip markdown code fences if present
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
