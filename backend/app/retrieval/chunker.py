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


_CODE_MARKER_PATTERNS = (
    r"^\s*(def|class|async\s+def|function|const|let|var|import|from|return|if|for|while|try|catch|except|public|private|protected)\b",
    r"[{};<>]=|=>|::|#include|</\w+>|\bconsole\.log\b|\bprint\s*\(",
)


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


def _looks_like_code(text: str) -> bool:
    """Heuristically detect whether text is code or code-heavy markup."""
    cleaned = text.replace("\r\n", "\n").replace("\r", "\n")
    if "```" in cleaned:
        return True

    lines = [line for line in cleaned.splitlines() if line.strip()]
    if not lines:
        return False

    score = 0
    indented_lines = sum(1 for line in lines if line.startswith(("    ", "\t")))
    if indented_lines:
        score += 2

    marker_hits = 0
    for line in lines:
        if any(re.search(pattern, line) for pattern in _CODE_MARKER_PATTERNS):
            marker_hits += 1

    if marker_hits:
        score += 2 if marker_hits / len(lines) >= 0.2 else 1

    punctuation_lines = sum(1 for line in lines if line.rstrip().endswith(("{", "}", ";", ":")))
    if punctuation_lines and punctuation_lines / len(lines) >= 0.25:
        score += 1

    return score >= 2


def _normalize_prose_text(text: str) -> str:
    """Normalize prose while preserving paragraph boundaries."""
    cleaned = text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not cleaned:
        return ""

    paragraphs = [
        re.sub(r"[ \t]+", " ", paragraph).strip()
        for paragraph in re.split(r"\n{2,}", cleaned)
        if paragraph.strip()
    ]
    return "\n\n".join(paragraphs)


def _normalize_text(text: str) -> tuple[str, bool]:
    """Prepare text for chunking and preserve code formatting when needed."""
    cleaned = text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not cleaned:
        return "", False

    is_code = _looks_like_code(cleaned)
    if is_code:
        cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    else:
        cleaned = _normalize_prose_text(cleaned)
    return cleaned, is_code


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

    text, is_code = _normalize_text(text)

    chunks: list[Chunk] = []
    start = 0
    idx = 0

    while start < len(text):
        end = min(start + size, len(text))

        # Try to break at a natural boundary.
        if end < len(text):
            last_newline = text.rfind("\n", start, end)
            if is_code:
                break_point = last_newline
            else:
                last_period = text.rfind(".", start, end)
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

        if end >= len(text):
            start = len(text)
        elif is_code:
            next_start = max(end - overlap, 0)
            if next_start > 0:
                line_start = text.rfind("\n", 0, next_start)
                if line_start != -1:
                    next_start = line_start + 1
            start = next_start
        else:
            start = end - overlap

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
