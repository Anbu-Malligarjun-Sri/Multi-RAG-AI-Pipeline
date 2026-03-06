"""
Document chunking utilities.

Splits documents into overlapping chunks suitable for embedding and retrieval.
Supports: plain text, PDF, DOCX.
"""

from __future__ import annotations

import hashlib
import io
import re
from dataclasses import dataclass, field
from typing import BinaryIO

from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)


@dataclass
class Chunk:
    """A single text chunk with metadata."""
    text: str
    chunk_index: int
    doc_id: str
    source: str = ""
    page: int | None = None
    start_char: int = 0
    end_char: int = 0
    metadata: dict = field(default_factory=dict)

    @property
    def fingerprint(self) -> str:
        """SHA-256 of chunk text for dedup / cache keying."""
        return hashlib.sha256(self.text.encode()).hexdigest()


def chunk_text(
    text: str,
    doc_id: str,
    source: str = "",
    chunk_size: int | None = None,
    chunk_overlap: int | None = None,
) -> list[Chunk]:
    """
    Split plain text into chunks with overlap.

    Parameters
    ----------
    text : str
        Raw text to chunk.
    doc_id : str
        Document identifier.
    source : str
        Human-readable source label.
    chunk_size : int | None
        Max characters per chunk. Default from settings.
    chunk_overlap : int | None
        Overlap characters. Default from settings.

    Returns
    -------
    list[Chunk]
    """
    settings = get_settings()
    size = chunk_size or settings.CHUNK_SIZE
    overlap = chunk_overlap or settings.CHUNK_OVERLAP

    # Normalize whitespace
    text = re.sub(r"\s+", " ", text).strip()

    chunks: list[Chunk] = []
    start = 0
    idx = 0

    while start < len(text):
        end = min(start + size, len(text))

        # Try to break at sentence boundary
        if end < len(text):
            last_period = text.rfind(".", start, end)
            last_newline = text.rfind("\n", start, end)
            break_point = max(last_period, last_newline)
            if break_point > start + size // 2:
                end = break_point + 1

        chunk_text_str = text[start:end].strip()
        if chunk_text_str:
            chunks.append(
                Chunk(
                    text=chunk_text_str,
                    chunk_index=idx,
                    doc_id=doc_id,
                    source=source,
                    start_char=start,
                    end_char=end,
                )
            )
            idx += 1

        start = end - overlap if end < len(text) else len(text)

    logger.info("chunking_complete", doc_id=doc_id, chunks=len(chunks))
    return chunks


def extract_text_from_pdf(file: BinaryIO) -> str:
    """Extract text from a PDF file object."""
    from pypdf import PdfReader

    reader = PdfReader(file)
    pages = [page.extract_text() or "" for page in reader.pages]
    return "\n\n".join(pages)


def extract_text_from_docx(file: BinaryIO) -> str:
    """Extract text from a DOCX file object."""
    from docx import Document

    doc = Document(file)
    return "\n\n".join(p.text for p in doc.paragraphs if p.text.strip())


def extract_text(file: BinaryIO, filename: str) -> str:
    """Auto-detect format and extract text."""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext == "pdf":
        return extract_text_from_pdf(file)
    elif ext in ("docx", "doc"):
        return extract_text_from_docx(file)
    else:
        # Plain text / markdown / unknown
        content = file.read()
        if isinstance(content, bytes):
            return content.decode("utf-8", errors="replace")
        return content
