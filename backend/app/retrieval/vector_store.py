"""
Vector database abstraction layer.

Supports FAISS (local/dev), Pinecone (managed), and Weaviate (managed/self-hosted).
"""

from __future__ import annotations

import json
import os
import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)


@dataclass
class VectorRecord:
    """A stored vector with metadata."""
    id: str
    vector: list[float]
    text: str
    metadata: dict = field(default_factory=dict)
    score: float = 0.0


class VectorStore(ABC):
    """Abstract vector store."""

    @abstractmethod
    async def upsert(self, records: list[VectorRecord]) -> int:
        """Insert or update records. Returns count upserted."""
        ...

    @abstractmethod
    async def search(
        self, query_vector: list[float], top_k: int = 5, filters: dict | None = None
    ) -> list[VectorRecord]:
        """Return top-k most similar records."""
        ...

    @abstractmethod
    async def delete(self, ids: list[str]) -> int:
        """Delete records by ID. Returns count deleted."""
        ...


# ── FAISS (local / dev) ─────────────────────────────────────────────────────

class FAISSVectorStore(VectorStore):
    """
    FAISS-backed vector store for local development.
    Stores metadata in a companion JSON file.
    """

    def __init__(self, index_path: str = "data/faiss_index", dimension: int | None = None) -> None:
        import faiss

        settings = get_settings()
        self._dim = dimension or settings.EMBEDDING_DIMENSION
        self._index_path = Path(index_path)
        self._meta_path = self._index_path.with_suffix(".meta.json")
        self._metadata: dict[str, dict] = {}

        if self._index_path.exists():
            self._index = faiss.read_index(str(self._index_path))
            if self._meta_path.exists():
                with open(self._meta_path) as f:
                    self._metadata = json.load(f)
        else:
            self._index = faiss.IndexFlatIP(self._dim)  # Inner product (cosine after norm)
            self._index_path.parent.mkdir(parents=True, exist_ok=True)

    async def upsert(self, records: list[VectorRecord]) -> int:
        import faiss

        vectors = np.array([r.vector for r in records], dtype="float32")
        # Normalise for cosine similarity
        faiss.normalize_L2(vectors)
        self._index.add(vectors)

        for i, record in enumerate(records):
            self._metadata[record.id] = {
                "text": record.text,
                "metadata": record.metadata,
            }

        self._save()
        return len(records)

    async def search(
        self, query_vector: list[float], top_k: int = 5, filters: dict | None = None
    ) -> list[VectorRecord]:
        import faiss

        qv = np.array([query_vector], dtype="float32")
        faiss.normalize_L2(qv)
        scores, indices = self._index.search(qv, min(top_k, self._index.ntotal))

        results: list[VectorRecord] = []
        meta_keys = list(self._metadata.keys())
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(meta_keys):
                continue
            record_id = meta_keys[idx]
            meta = self._metadata[record_id]
            results.append(
                VectorRecord(
                    id=record_id,
                    vector=[],
                    text=meta["text"],
                    metadata=meta.get("metadata", {}),
                    score=float(score),
                )
            )
        return results

    async def delete(self, ids: list[str]) -> int:
        # FAISS flat index doesn't support deletion easily; rebuild
        count = 0
        for rid in ids:
            if rid in self._metadata:
                del self._metadata[rid]
                count += 1
        # Note: actual FAISS vectors remain — full rebuild needed for prod
        self._save()
        return count

    def _save(self) -> None:
        import faiss
        faiss.write_index(self._index, str(self._index_path))
        with open(self._meta_path, "w") as f:
            json.dump(self._metadata, f)


# ── Pinecone ─────────────────────────────────────────────────────────────────

class PineconeVectorStore(VectorStore):
    """Pinecone managed vector store."""

    def __init__(self) -> None:
        from pinecone import Pinecone

        settings = get_settings()
        self._pc = Pinecone(api_key=settings.PINECONE_API_KEY)
        self._index = self._pc.Index(settings.PINECONE_INDEX)

    async def upsert(self, records: list[VectorRecord]) -> int:
        vectors = [
            {
                "id": r.id,
                "values": r.vector,
                "metadata": {**r.metadata, "text": r.text[:1000]},
            }
            for r in records
        ]
        # Batch in groups of 100
        batch_size = 100
        total = 0
        for i in range(0, len(vectors), batch_size):
            batch = vectors[i : i + batch_size]
            self._index.upsert(vectors=batch)
            total += len(batch)
        return total

    async def search(
        self, query_vector: list[float], top_k: int = 5, filters: dict | None = None
    ) -> list[VectorRecord]:
        results = self._index.query(
            vector=query_vector,
            top_k=top_k,
            include_metadata=True,
            filter=filters,
        )
        return [
            VectorRecord(
                id=m["id"],
                vector=[],
                text=m.get("metadata", {}).get("text", ""),
                metadata=m.get("metadata", {}),
                score=m.get("score", 0.0),
            )
            for m in results.get("matches", [])
        ]

    async def delete(self, ids: list[str]) -> int:
        self._index.delete(ids=ids)
        return len(ids)


# ── Factory ──────────────────────────────────────────────────────────────────

def get_vector_store() -> VectorStore:
    """Factory — return configured vector store."""
    settings = get_settings()
    if settings.VECTOR_DB_PROVIDER == "pinecone":
        return PineconeVectorStore()
    elif settings.VECTOR_DB_PROVIDER == "faiss":
        return FAISSVectorStore()
    else:
        return FAISSVectorStore()
