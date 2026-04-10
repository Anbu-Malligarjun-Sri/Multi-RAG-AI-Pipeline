"""
Unit tests for provider adapters.
"""

import json
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from app.adapters.base import LLMRequest, LLMResponse, extract_code_block
from app.adapters.openai_adapter import OpenAIAdapter
from app.adapters.gemini_adapter import GeminiAdapter
from app.adapters.claude_adapter import ClaudeAdapter
from app.adapters.registry import parse_model_spec, get_adapter


# ── parse_model_spec tests ───────────────────────────────────────────────────


class TestParseModelSpec:
    def test_openai_with_colon(self):
        provider, model = parse_model_spec("openai:gpt-4o")
        assert provider == "openai"
        assert model == "gpt-4o"

    def test_gemini_without_colon(self):
        provider, model = parse_model_spec("gemini-pro")
        assert provider == "gemini"
        assert model == "gemini-pro"

    def test_claude_without_colon(self):
        provider, model = parse_model_spec("claude-sonnet-4-20250514")
        assert provider == "claude"
        assert model == "claude-sonnet-4-20250514"

    def test_unknown_provider_raises(self):
        with pytest.raises(ValueError, match="Unknown provider"):
            parse_model_spec("unknown:model")


# ── OpenAI adapter tests ────────────────────────────────────────────────────


class TestOpenAIAdapter:
    def test_token_counting(self):
        adapter = OpenAIAdapter(api_key="test-key")
        count = adapter.count_tokens("Hello, world!")
        assert count > 0
        assert isinstance(count, int)

    def test_parse_valid_json(self):
        raw = json.dumps({
            "answer": "Test answer",
            "rationale": ["reason1", "reason2"],
            "confidence": 0.85,
            "provenance": ["DOC_1"],
            "executable_code": "print('hello')",
        })
        answer, rationale, conf, prov, code = OpenAIAdapter._parse_response(raw)
        assert answer == "Test answer"
        assert len(rationale) == 2
        assert conf == 0.85
        assert code == "print('hello')"

    def test_parse_invalid_json_fallback(self):
        raw = "This is just plain text"
        answer, rationale, conf, prov, code = OpenAIAdapter._parse_response(raw)
        assert answer == raw
        assert rationale == []
        assert conf == 0.0

    def test_parse_plain_text_with_code_fence(self):
        raw = "Use this:\n```python\nprint('hello')\n```"
        answer, rationale, conf, prov, code = OpenAIAdapter._parse_response(raw)
        assert answer == raw
        assert code == "print('hello')"

    def test_cost_estimation(self):
        adapter = OpenAIAdapter(api_key="test-key")
        cost = adapter._estimate_cost("gpt-4o", 1000, 500)
        # 1000 * 2.50 / 1M + 500 * 10.00 / 1M = 0.0025 + 0.005 = 0.0075
        assert abs(cost - 0.0075) < 0.001


# ── Gemini adapter tests ────────────────────────────────────────────────────


class TestGeminiAdapter:
    def test_parse_json_with_code_fences(self):
        raw = '```json\n{"answer": "Test", "confidence": 0.9}\n```'
        answer, rationale, conf, prov, code = GeminiAdapter._parse_response(raw)
        assert answer == "Test"
        assert conf == 0.9


# ── Claude adapter tests ────────────────────────────────────────────────────


class TestClaudeAdapter:
    def test_parse_valid_response(self):
        raw = json.dumps({
            "answer": "Claude answer",
            "rationale": ["point1"],
            "confidence": 0.92,
            "provenance": [],
        })
        answer, rationale, conf, prov, code = ClaudeAdapter._parse_response(raw)
        assert answer == "Claude answer"
        assert conf == 0.92

    def test_cost_estimation(self):
        adapter = ClaudeAdapter(api_key="test-key")
        cost = adapter._estimate_cost("claude-sonnet-4-20250514", 1000, 500)
        # 1000 * 3.00 / 1M + 500 * 15.00 / 1M = 0.003 + 0.0075 = 0.0105
        assert abs(cost - 0.0105) < 0.001


class TestResponseCodeExtraction:
    def test_extract_code_block(self):
        text = "Here is code:\n```python\nprint('hello')\n```"
        assert extract_code_block(text) == "print('hello')"


# ── LLMRequest tests ────────────────────────────────────────────────────────


class TestLLMRequest:
    def test_defaults(self):
        req = LLMRequest(system_prompt="sys", user_prompt="user")
        assert req.max_tokens == 1500
        assert req.temperature == 0.7
        assert req.context_chunks == []

    def test_build_prompt(self):
        adapter = OpenAIAdapter(api_key="test")
        req = LLMRequest(
            system_prompt="sys",
            user_prompt="What is Python?",
            context_chunks=["Python is a programming language."],
            max_tokens=500,
        )
        prompt = adapter._build_full_prompt(req)
        assert "CONTEXT:" in prompt
        assert "[1]" in prompt
        assert "What is Python?" in prompt
        assert "500" in prompt
