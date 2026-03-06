"""
Shared fixtures for the Multi-RAG AI Pipeline test suite.
"""

import os
import pytest

# Force test environment
os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("JWT_SECRET", "test-jwt-secret-key-for-testing-only")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///./test.db")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379/1")


@pytest.fixture(scope="session")
def anyio_backend():
    return "asyncio"


@pytest.fixture
def sample_prompt():
    return "Explain the difference between a stack and a queue."


@pytest.fixture
def sample_context_chunks():
    return [
        "A stack is a LIFO (Last In, First Out) data structure.",
        "A queue is a FIFO (First In, First Out) data structure.",
        "Stacks support push and pop operations.",
        "Queues support enqueue and dequeue operations.",
    ]


@pytest.fixture
def sample_models():
    return ["openai:gpt-4o", "gemini:gemini-1.5-pro", "claude:claude-sonnet-4-20250514"]


@pytest.fixture
def sample_request_payload():
    return {
        "prompt": "Explain mergesort",
        "task_type": "explanation",
        "options": {
            "models": ["openai:gpt-4o"],
            "debate_rounds": 0,
            "max_cost_usd": 2.0,
            "max_tokens": 500,
            "temperature": 0.7,
            "debate_strategy": "parallel_adjudicate",
            "include_provenance": True,
            "run_sandbox": False,
        },
    }
