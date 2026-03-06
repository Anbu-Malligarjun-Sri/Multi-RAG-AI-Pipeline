"""
Celery worker configuration and task definitions.
"""

from __future__ import annotations

from celery import Celery

from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "multi_rag_workers",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_soft_time_limit=300,  # 5 min
    task_time_limit=600,  # 10 min
)


@celery_app.task(bind=True, name="workers.run_pipeline", max_retries=2)
def run_pipeline_task(self, request_data: dict) -> dict:
    """
    Background task to run the Multi-RAG pipeline.

    Used for async / queued execution when the request is long-running.
    """
    import asyncio
    from app.models.schemas import MultiRAGRequest
    from app.orchestrator.pipeline import PipelineOrchestrator

    request = MultiRAGRequest(**request_data)
    orchestrator = PipelineOrchestrator()

    loop = asyncio.new_event_loop()
    try:
        result = loop.run_until_complete(orchestrator.run(request))
        return result.model_dump(mode="json")
    except Exception as exc:
        self.retry(exc=exc, countdown=5)
    finally:
        loop.close()


@celery_app.task(name="workers.index_document")
def index_document_task(doc_id: str, text: str, source: str = "") -> dict:
    """Background task to chunk, embed, and index a document."""
    import asyncio
    from app.retrieval.retriever import index_document

    loop = asyncio.new_event_loop()
    try:
        count = loop.run_until_complete(index_document(doc_id, text, source))
        return {"doc_id": doc_id, "chunks_indexed": count}
    finally:
        loop.close()
