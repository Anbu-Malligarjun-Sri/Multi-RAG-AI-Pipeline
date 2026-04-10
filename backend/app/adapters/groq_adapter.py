"""
Groq provider adapter — free tier, OpenAI-compatible API.

Supported free models (as of 2025):
  - llama-3.3-70b-versatile   (best quality, recommended)
  - llama-3.1-8b-instant      (fastest)
  - mixtral-8x7b-32768        (good for long context)
  - gemma2-9b-it              (Google Gemma 2)
  - llama3-groq-70b-8192-tool-use-preview  (tool use)

Get your free API key at: https://console.groq.com/keys
"""

from __future__ import annotations

import json

import tiktoken
from openai import AsyncOpenAI  # Groq uses the OpenAI-compatible SDK

from app.adapters.base import (
    BaseLLMAdapter,
    LLMRequest,
    LLMResponse,
    extract_code_block,
    strip_markdown_fences,
)
from app.core.logging import get_logger

logger = get_logger(__name__)

GROQ_BASE_URL = "https://api.groq.com/openai/v1"


class GroqAdapter(BaseLLMAdapter):
    """
    Adapter for Groq Cloud API (free tier).

    Groq exposes an OpenAI-compatible endpoint, so we reuse
    AsyncOpenAI with a custom base_url — zero extra dependencies.
    """

    PROVIDER_NAME = "groq"

    # Groq pricing per 1M tokens (input, output) — mostly free / very cheap
    PRICING = {
        "llama-3.3-70b-versatile":              (0.59, 0.79),
        "llama-3.1-70b-versatile":              (0.59, 0.79),
        "llama-3.1-8b-instant":                 (0.05, 0.08),
        "llama3-70b-8192":                      (0.59, 0.79),
        "llama3-8b-8192":                       (0.05, 0.08),
        "mixtral-8x7b-32768":                   (0.24, 0.24),
        "gemma2-9b-it":                         (0.20, 0.20),
        "gemma-7b-it":                          (0.07, 0.07),
        "llama3-groq-70b-8192-tool-use-preview": (0.89, 0.89),
    }

    def __init__(self, api_key: str) -> None:
        super().__init__(api_key)
        # Point the OpenAI client at Groq's endpoint
        self._client = AsyncOpenAI(
            api_key=api_key,
            base_url=GROQ_BASE_URL,
        )

    # ── Token counting ───────────────────────────────────────────────────

    def count_tokens(self, text: str, model: str | None = None) -> int:
        """Use cl100k_base encoding (Groq models are Llama/Mistral based ~same tokenizer)."""
        try:
            enc = tiktoken.get_encoding("cl100k_base")
            return len(enc.encode(text))
        except Exception:
            return max(1, len(text) // 4)

    # ── API call ─────────────────────────────────────────────────────────

    async def _call_api(self, request: LLMRequest) -> LLMResponse:
        model = request.model or self._default_model()
        user_content = self._build_full_prompt(request)

        messages = [
            {"role": "system", "content": request.system_prompt},
            {"role": "user", "content": user_content},
        ]

        logger.info("groq_request", model=model)

        # NOTE: Groq does NOT support response_format=json_object for all models.
        # We ask for JSON in the prompt instead and parse defensively.
        completion = await self._client.chat.completions.create(
            model=model,
            messages=messages,
            max_tokens=request.max_tokens,
            temperature=request.temperature,
            # Only enable JSON mode for models that support it
            **({"response_format": {"type": "json_object"}}
               if self._supports_json_mode(model) else {}),
        )

        choice = completion.choices[0]
        raw_text = choice.message.content or ""
        usage = completion.usage

        answer, rationale, confidence, provenance, code = self._parse_response(raw_text)

        return LLMResponse(
            provider=self.PROVIDER_NAME,
            model=model,
            answer=answer,
            rationale=rationale,
            confidence=confidence,
            provenance=provenance,
            executable_code=code,
            prompt_tokens=usage.prompt_tokens if usage else 0,
            completion_tokens=usage.completion_tokens if usage else 0,
            total_tokens=usage.total_tokens if usage else 0,
            model_version=completion.model,
            raw_response=completion.model_dump() if hasattr(completion, "model_dump") else None,
        )

    # ── Helpers ──────────────────────────────────────────────────────────

    def _default_model(self) -> str:
        return "llama-3.3-70b-versatile"

    @staticmethod
    def _supports_json_mode(model: str) -> bool:
        """Groq JSON mode is supported on these models only."""
        supported = {
            "llama-3.3-70b-versatile",
            "llama-3.1-70b-versatile",
            "llama-3.1-8b-instant",
            "llama3-70b-8192",
            "llama3-8b-8192",
            "mixtral-8x7b-32768",
            "gemma2-9b-it",
        }
        return model in supported

    @staticmethod
    def _parse_response(
        raw: str,
    ) -> tuple[str, list[str], float, list[str], str | None]:
        """Parse JSON-structured LLM response, stripping markdown fences if present."""
        cleaned = strip_markdown_fences(raw)

        try:
            data = json.loads(cleaned)
            answer = data.get("answer", raw)
            code = data.get("executable_code") or extract_code_block(answer) or extract_code_block(raw)
            return (
                answer,
                data.get("rationale", []),
                float(data.get("confidence", 0.0)),
                data.get("provenance", []),
                code,
            )
        except (json.JSONDecodeError, ValueError):
            return raw, [], 0.0, [], extract_code_block(raw)