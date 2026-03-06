"""
RAG retriever — end-to-end: embed query → search vector DB → return context.
"""

from __future__ import annotations

import hashlib
from functools import lru_cache

from app.core.config import get_settings
from app.core.logging import get_logger
from app.retrieval.chunker import Chunk, chunk_text
from app.retrieval.embeddings import get_embedding_provider
from app.retrieval.vector_store import VectorRecord, get_vector_store

logger = get_logger(__name__)

# Simple in-memory cache for retrieval results keyed by (query_hash, doc_ids)
_retrieval_cache: dict[str, list[str]] = {}


def _cache_key(query: str, doc_ids: list[str] | None) -> str:
    payload = query + "|" + ",".join(sorted(doc_ids or []))
    return hashlib.sha256(payload.encode()).hexdigest()


async def index_document(
    doc_id: str,
    text: str,
    source: str = "",
    api_key: str | None = None,
) -> int:
    """
    Chunk, embed, and upsert a document into the vector store.

    Returns
    -------
    int
        Number of chunks indexed.
    """
    chunks = chunk_text(text, doc_id=doc_id, source=source)
    if not chunks:
        return 0

    embedder = get_embedding_provider(api_key=api_key)
    texts = [c.text for c in chunks]
    vectors = await embedder.embed(texts)

    records = [
        VectorRecord(
            id=f"{doc_id}_{c.chunk_index}",
            vector=vec,
            text=c.text,
            metadata={
                "doc_id": doc_id,
                "source": source,
                "chunk_index": c.chunk_index,
                "start_char": c.start_char,
                "end_char": c.end_char,
            },
        )
        for c, vec in zip(chunks, vectors)
    ]

    store = get_vector_store()
    count = await store.upsert(records)
    logger.info("document_indexed", doc_id=doc_id, chunks=count)
    return count


async def retrieve_context(
    query: str,
    doc_ids: list[str] | None = None,
    top_k: int | None = None,
    api_key: str | None = None,
) -> list[str]:
    """
    Retrieve relevant context chunks for a query.

    Parameters
    ----------
    query : str
        User query text.
    doc_ids : list[str] | None
        Optional filter to specific documents.
    top_k : int | None
        Number of chunks to retrieve.
    api_key : str | None
        Optional API key for embedding provider.

    Returns
    -------
    list[str]
        Ordered list of relevant text chunks.
    """
    settings = get_settings()
    k = top_k or settings.RETRIEVAL_TOP_K

    # Check cache
    ck = _cache_key(query, doc_ids)
    if ck in _retrieval_cache:
        logger.debug("retrieval_cache_hit", key=ck[:16])
        return _retrieval_cache[ck]

    # Embed query
    embedder = get_embedding_provider(api_key=api_key)
    query_vectors = await embedder.embed([query])
    query_vec = query_vectors[0]

    # Search vector DB
    filters = None
    if doc_ids:
        filters = {"doc_id": {"$in": doc_ids}}

    store = get_vector_store()
    results = await store.search(query_vec, top_k=k, filters=filters)

    chunks = [r.text for r in results]

    # Cache results
    _retrieval_cache[ck] = chunks
    logger.info("retrieval_complete", query_len=len(query), results=len(chunks))
    return chunks
