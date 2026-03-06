"""
Document upload and indexing endpoints.
"""

from __future__ import annotations

import io
import uuid

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.core.config import get_settings
from app.core.logging import get_logger
from app.models.schemas import DocumentUploadResponse
from app.retrieval.chunker import extract_text
from app.retrieval.retriever import index_document

logger = get_logger(__name__)
router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post("/upload", response_model=DocumentUploadResponse, status_code=201)
async def upload_document(file: UploadFile = File(...)) -> DocumentUploadResponse:
    """
    Upload a document (PDF, DOCX, TXT, MD), extract text, chunk, embed,
    and index into the vector store for RAG retrieval.
    """
    settings = get_settings()

    # Validate file size
    content = await file.read()
    if len(content) > settings.UPLOAD_MAX_SIZE_MB * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail=f"File too large. Max: {settings.UPLOAD_MAX_SIZE_MB} MB.",
        )

    # Extract text
    try:
        text = extract_text(io.BytesIO(content), file.filename or "upload.txt")
    except Exception as exc:
        logger.error("document_extract_error", filename=file.filename, error=str(exc))
        raise HTTPException(status_code=422, detail=f"Could not extract text: {exc}")

    if not text.strip():
        raise HTTPException(status_code=422, detail="Document appears to be empty.")

    # Index
    doc_id = str(uuid.uuid4())
    chunks_created = await index_document(
        doc_id=doc_id,
        text=text,
        source=file.filename or "upload",
    )

    logger.info("document_uploaded", doc_id=doc_id, filename=file.filename, chunks=chunks_created)

    return DocumentUploadResponse(
        document_id=doc_id,
        filename=file.filename or "upload",
        chunks_created=chunks_created,
    )
