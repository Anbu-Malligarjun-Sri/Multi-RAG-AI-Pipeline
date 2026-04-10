"""
Unit tests for document chunking.
"""

import pytest

from app.retrieval.chunker import Chunk, chunk_text


class TestChunkText:
    def test_basic_chunking(self):
        text = "A" * 3000  # 3000 chars
        chunks = chunk_text(text, doc_id="test-doc", chunk_size=1000, chunk_overlap=100)
        assert len(chunks) >= 3
        assert all(isinstance(c, Chunk) for c in chunks)

    def test_small_text_single_chunk(self):
        text = "This is a short text."
        chunks = chunk_text(text, doc_id="test-doc", chunk_size=1000, chunk_overlap=100)
        assert len(chunks) == 1
        assert chunks[0].text == text

    def test_chunk_metadata(self):
        text = "Hello world. " * 100
        chunks = chunk_text(text, doc_id="doc-123", source="test.pdf")
        for chunk in chunks:
            assert chunk.doc_id == "doc-123"
            assert chunk.source == "test.pdf"
            assert chunk.chunk_index >= 0

    def test_fingerprint_uniqueness(self):
        text = "\n".join(
            f"Section {i}: unique content about topic {i}." for i in range(1, 80)
        )
        chunks = chunk_text(text, doc_id="test", chunk_size=200, chunk_overlap=20)
        fingerprints = [c.fingerprint for c in chunks]
        assert len(set(fingerprints)) == len(fingerprints)  # All unique

    def test_overlap(self):
        text = "word " * 500  # 2500 chars
        chunks = chunk_text(text, doc_id="test", chunk_size=500, chunk_overlap=100)
        # With overlap, chunks should overlap
        assert len(chunks) > 1
        for chunk in chunks:
            assert len(chunk.text) <= 600  # some flexibility for boundary

    def test_empty_text(self):
        chunks = chunk_text("", doc_id="empty")
        assert len(chunks) == 0

    def test_whitespace_normalization(self):
        text = "Hello   world.\n\n\nFoo   bar."
        chunks = chunk_text(text, doc_id="test", chunk_size=1000, chunk_overlap=0)
        assert len(chunks) == 1
        assert "  " not in chunks[0].text  # No double spaces

    def test_code_block_preserves_indentation_and_newlines(self):
        text = """def hello_world():
    value = 1
    if value:
        return value

print(hello_world())
"""
        chunks = chunk_text(text, doc_id="code-doc", chunk_size=1000, chunk_overlap=0)

        assert len(chunks) == 1
        assert chunks[0].text.startswith("def hello_world():\n    value = 1")
        assert "\n        return value\n" in chunks[0].text
        assert "print(hello_world())" in chunks[0].text
