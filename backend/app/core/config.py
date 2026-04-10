"""
Application settings loaded from environment variables / .env.
All secrets should come from Secrets Manager in production — env vars are
used only for local development.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Application ──────────────────────────────────────────────────────
    APP_NAME: str = "Multi-RAG AI Pipeline"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: Literal["development", "staging", "production", "test"] = "development"
    DEBUG: bool = True
    LOG_LEVEL: str = "INFO"

    # ── Server ───────────────────────────────────────────────────────────
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    ALLOWED_ORIGINS: list[str] = ["http://localhost:3000"]

    # ── Database ─────────────────────────────────────────────────────────
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/multirag"
    DB_POOL_SIZE: int = 20
    DB_MAX_OVERFLOW: int = 10

    # ── Redis ────────────────────────────────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # ── Auth / JWT ───────────────────────────────────────────────────────
    JWT_SECRET_KEY: str = "CHANGE-ME-IN-PRODUCTION"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ── LLM Provider Keys (server-side defaults) ────────────────────────
    OPENAI_API_KEY: str = ""
    GOOGLE_API_KEY: str = ""
    ANTHROPIC_API_KEY: str = ""
    GROQ_API_KEY: str = ""        # Free tier — https://console.groq.com/keys

    # ── Secrets Manager (production) ─────────────────────────────────────
    SECRETS_BACKEND: Literal["env", "aws", "gcp", "vault"] = "env"
    AWS_REGION: str = "us-east-1"
    AWS_SECRET_NAME: str = "multi-rag/provider-keys"
    VAULT_URL: str = ""
    VAULT_TOKEN: str = ""

    # ── Vector DB ────────────────────────────────────────────────────────
    VECTOR_DB_PROVIDER: Literal["pinecone", "weaviate", "faiss"] = "faiss"
    PINECONE_API_KEY: str = ""
    PINECONE_INDEX: str = "multi-rag"
    PINECONE_ENVIRONMENT: str = "us-east-1-aws"
    WEAVIATE_URL: str = "http://localhost:8080"

    # ── Embeddings ───────────────────────────────────────────────────────
    EMBEDDING_PROVIDER: Literal["openai", "sentence-transformers"] = "openai"
    EMBEDDING_MODEL: str = "text-embedding-3-small"
    EMBEDDING_DIMENSION: int = 1536

    # ── Retrieval ────────────────────────────────────────────────────────
    CHUNK_SIZE: int = 1000
    CHUNK_OVERLAP: int = 150
    RETRIEVAL_TOP_K: int = 8

    # ── Orchestration ────────────────────────────────────────────────────
    DEFAULT_DEBATE_ROUNDS: int = 0
    MAX_DEBATE_ROUNDS: int = 3
    DEFAULT_MODELS: list[str] = [
        "groq:llama-3.1-8b-instant",
    ]
    ADJUDICATOR_MODEL: str = "groq:llama-3.1-8b-instant"

    # ── Cost Control ─────────────────────────────────────────────────────
    DEFAULT_MAX_TOKENS: int = 1500
    DEFAULT_MAX_COST_USD: float = 5.00
    GLOBAL_DAILY_COST_LIMIT_USD: float = 500.00
    PER_USER_DAILY_COST_LIMIT_USD: float = 50.00

    # ── S3 / Object Store ────────────────────────────────────────────────
    S3_BUCKET: str = "multi-rag-uploads"
    S3_REGION: str = "us-east-1"
    UPLOAD_MAX_SIZE_MB: int = 50

    # ── Sandbox ──────────────────────────────────────────────────────────
    SANDBOX_ENABLED: bool = False
    SANDBOX_TIMEOUT_SECONDS: int = 30
    SANDBOX_MEMORY_LIMIT_MB: int = 256

    # ── Observability ────────────────────────────────────────────────────
    SENTRY_DSN: str = ""
    PROMETHEUS_ENABLED: bool = True


@lru_cache()
def get_settings() -> Settings:
    """Return cached settings singleton."""
    return Settings()