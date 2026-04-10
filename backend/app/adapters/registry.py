"""
Provider adapter registry / factory.

Maps provider identifiers (e.g. "openai", "gemini", "claude") to adapter
classes and handles key resolution (server-side or user-supplied).
"""

from __future__ import annotations

from typing import Type

from app.adapters.base import BaseLLMAdapter
from app.adapters.openai_adapter import OpenAIAdapter
from app.adapters.gemini_adapter import GeminiAdapter
from app.adapters.claude_adapter import ClaudeAdapter
from app.adapters.groq_adapter import GroqAdapter
from app.core.config import get_settings
from app.core.logging import get_logger
from app.models.schemas import UserAPIKeys

logger = get_logger(__name__)

# ── Registry ─────────────────────────────────────────────────────────────────

ADAPTER_REGISTRY: dict[str, Type[BaseLLMAdapter]] = {
    "openai": OpenAIAdapter,
    "gemini": GeminiAdapter,
    "claude": ClaudeAdapter,
    "groq": GroqAdapter,          # ← free tier open-source models
}

# Map model strings like "openai:gpt-4o" → (provider, model_id)
PROVIDER_ALIAS: dict[str, str] = {
    "openai": "openai",
    "gpt": "openai",
    "gemini": "gemini",
    "google": "gemini",
    "claude": "claude",
    "anthropic": "claude",
    "groq": "groq",               # ← "groq:llama-3.3-70b-versatile"
    "llama": "groq",              # ← "llama:llama-3.3-70b-versatile"
    "mixtral": "groq",            # ← "mixtral:mixtral-8x7b-32768"
    "gemma": "groq",              # ← "gemma:gemma2-9b-it"
}


def parse_model_spec(spec: str) -> tuple[str, str]:
    """
    Parse 'provider:model' string into (provider_key, model_id).
    Examples:
        "openai:gpt-4o"         → ("openai", "gpt-4o")
        "gemini-pro"            → ("gemini", "gemini-pro")
        "claude-sonnet-4-20250514" → ("claude", "claude-sonnet-4-20250514")
    """
    if ":" in spec:
        provider_hint, model_id = spec.split(":", 1)
    else:
        provider_hint = spec.split("-")[0]
        model_id = spec

    provider_key = PROVIDER_ALIAS.get(provider_hint.lower(), provider_hint.lower())

    if provider_key not in ADAPTER_REGISTRY:
        raise ValueError(f"Unknown provider: {provider_key} (from spec '{spec}')")

    return provider_key, model_id


def _resolve_api_key(
    provider: str, user_keys: UserAPIKeys | None = None
) -> str:
    """Return user-supplied key if present, otherwise fall back to server key."""
    settings = get_settings()

    if user_keys:
        key_attr_map = {
            "openai": "openai",
            "gemini": "gemini",
            "claude": "claude",
            "groq": "groq",
        }
        attr = key_attr_map.get(provider)
        if attr:
            user_key = getattr(user_keys, attr, None)
            if user_key:
                logger.debug("using_user_key", provider=provider)
                return user_key

    key_map = {
        "openai": settings.OPENAI_API_KEY,
        "gemini": settings.GOOGLE_API_KEY,
        "claude": settings.ANTHROPIC_API_KEY,
        "groq": settings.GROQ_API_KEY,
    }
    key = key_map.get(provider, "")
    if not key:
        raise ValueError(
            f"No API key available for provider '{provider}'. "
            "Supply a user key or configure a server-side key."
        )
    return key


def get_adapter(
    model_spec: str, user_keys: UserAPIKeys | None = None
) -> tuple[BaseLLMAdapter, str]:
    """
    Build and return (adapter_instance, model_id) for the given model spec.

    Parameters
    ----------
    model_spec : str
        e.g. "openai:gpt-4o", "gemini-pro", "claude-2.1"
    user_keys : UserAPIKeys | None
        Optional user-supplied keys.

    Returns
    -------
    tuple[BaseLLMAdapter, str]
        (adapter, model_id)
    """
    provider, model_id = parse_model_spec(model_spec)
    api_key = _resolve_api_key(provider, user_keys)
    adapter_cls = ADAPTER_REGISTRY[provider]
    adapter = adapter_cls(api_key=api_key)
    logger.debug("adapter_created", provider=provider, model=model_id)
    return adapter, model_id