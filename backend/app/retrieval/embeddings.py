"""
Embedding providers — generate vector embeddings for text chunks.
"""

from __future__ import annotations

from abc import ABC, abstractmethod

import numpy as np

from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class EmbeddingProvider(ABC):
    """Abstract embedding provider."""

    @abstractmethod
    async def embed(self, texts: list[str]) -> list[list[float]]:
        """Embed a batch of texts and return vectors."""
        ...

    @abstractmethod
    def dimension(self) -> int:
        """Return embedding dimension."""
        ...


class OpenAIEmbeddingProvider(EmbeddingProvider):
    """Use OpenAI Embeddings API."""

    def __init__(self, api_key: str | None = None) -> None:
        from openai import AsyncOpenAI
        settings = get_settings()
        self._client = AsyncOpenAI(api_key=api_key or settings.OPENAI_API_KEY)
        self._model = settings.EMBEDDING_MODEL
        self._dim = settings.EMBEDDING_DIMENSION

    async def embed(self, texts: list[str]) -> list[list[float]]:
        response = await self._client.embeddings.create(
            model=self._model,
            input=texts,
        )
        return [item.embedding for item in response.data]

    def dimension(self) -> int:
        return self._dim


class SentenceTransformerEmbeddingProvider(EmbeddingProvider):
    """Use a local sentence-transformers model."""

    def __init__(self, model_name: str = "all-MiniLM-L6-v2") -> None:
        from sentence_transformers import SentenceTransformer
        self._model = SentenceTransformer(model_name)
        self._dim = self._model.get_sentence_embedding_dimension()

    async def embed(self, texts: list[str]) -> list[list[float]]:
        embeddings = self._model.encode(texts, show_progress_bar=False)
        return [emb.tolist() for emb in embeddings]

    def dimension(self) -> int:
        return self._dim


def get_embedding_provider(api_key: str | None = None) -> EmbeddingProvider:
    """Factory — return configured embedding provider."""
    settings = get_settings()
    if settings.EMBEDDING_PROVIDER == "openai":
        return OpenAIEmbeddingProvider(api_key=api_key)
    else:
        return SentenceTransformerEmbeddingProvider()
