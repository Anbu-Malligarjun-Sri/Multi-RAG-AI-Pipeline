"""
OpenAI provider adapter (GPT-4o, GPT-4-turbo, etc.).
"""

from __future__ import annotations

import json

import tiktoken
from openai import AsyncOpenAI

from app.adapters.base import (
    BaseLLMAdapter,
    LLMRequest,
    LLMResponse,
    extract_code_block,
    strip_markdown_fences,
)
from app.core.logging import get_logger

logger = get_logger(__name__)


class OpenAIAdapter(BaseLLMAdapter):
    """Adapter for OpenAI Chat Completions API."""

    PROVIDER_NAME = "openai"

    # Pricing per 1 M tokens  (input, output)
    PRICING = {
        "gpt-4o": (2.50, 10.00),
        "gpt-4o-mini": (0.15, 0.60),
        "gpt-4-turbo": (10.00, 30.00),
        "gpt-4": (30.00, 60.00),
        "gpt-3.5-turbo": (0.50, 1.50),
    }

    def __init__(self, api_key: str) -> None:
        super().__init__(api_key)
        self._client = AsyncOpenAI(api_key=api_key)

    # ── Token counting ───────────────────────────────────────────────────

    def count_tokens(self, text: str, model: str | None = None) -> int:
        model = model or self._default_model()
        try:
            enc = tiktoken.encoding_for_model(model)
        except KeyError:
            enc = tiktoken.get_encoding("cl100k_base")
        return len(enc.encode(text))

    # ── API call ─────────────────────────────────────────────────────────

    async def _call_api(self, request: LLMRequest) -> LLMResponse:
        model = request.model or self._default_model()
        user_content = self._build_full_prompt(request)

        messages = [
            {"role": "system", "content": request.system_prompt},
            {"role": "user", "content": user_content},
        ]

        logger.info(
            "openai_request",
            model=model,
            prompt_tokens_est=self.count_tokens(
                request.system_prompt + user_content, model
            ),
        )

        completion = await self._client.chat.completions.create(
            model=model,
            messages=messages,
            max_tokens=request.max_tokens,
            temperature=request.temperature,
            response_format={"type": "json_object"} if request.response_format == "json" else None,
        )

        choice = completion.choices[0]
        raw_text = choice.message.content or ""
        usage = completion.usage

        # Parse structured response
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
        return "gpt-4o"

    @staticmethod
    def _parse_response(
        raw: str,
    ) -> tuple[str, list[str], float, list[str], str | None]:
        """Attempt to parse JSON-structured LLM response."""
        try:
            data = json.loads(strip_markdown_fences(raw))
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
