"""SQLAlchemy ORM models for Postgres."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    JSON,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import DeclarativeBase, relationship


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    name = Column(String(255))
    role = Column(String(50), default="user")  # user | admin | reviewer
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    requests = relationship("RAGRequest", back_populates="user")
    api_keys = relationship("UserAPIKey", back_populates="user")
    usage_records = relationship("UsageRecord", back_populates="user")


class UserAPIKey(Base):
    """Encrypted user-supplied provider API keys."""
    __tablename__ = "user_api_keys"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    provider = Column(String(50), nullable=False)  # openai | gemini | claude
    encrypted_key = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    last_used_at = Column(DateTime)
    is_active = Column(Boolean, default=True)

    user = relationship("User", back_populates="api_keys")


class RAGRequest(Base):
    """Audit record for each multi-RAG pipeline request."""
    __tablename__ = "rag_requests"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    prompt_hash = Column(String(64), index=True)  # SHA-256 of prompt (no raw storage by default)
    task_type = Column(String(50), nullable=False)
    status = Column(String(50), default="pending")
    models_called = Column(JSON, default=list)
    debate_rounds = Column(Integer, default=0)
    final_answer_preview = Column(Text)  # first 500 chars of answer
    total_tokens = Column(Integer, default=0)
    total_cost_usd = Column(Float, default=0.0)
    latency_ms = Column(Integer, default=0)
    metadata_ = Column("metadata", JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime)

    user = relationship("User", back_populates="requests")
    model_outputs = relationship("ModelOutputRecord", back_populates="request")


class ModelOutputRecord(Base):
    """Per-model output for audit."""
    __tablename__ = "model_outputs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    request_id = Column(UUID(as_uuid=True), ForeignKey("rag_requests.id"), nullable=False)
    provider = Column(String(50), nullable=False)
    model = Column(String(100), nullable=False)
    answer_preview = Column(Text)  # first 500 chars
    confidence = Column(Float)
    tokens_used = Column(Integer, default=0)
    cost_usd = Column(Float, default=0.0)
    latency_ms = Column(Integer, default=0)
    is_adjudicator = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    request = relationship("RAGRequest", back_populates="model_outputs")


class Document(Base):
    """Uploaded documents indexed for RAG retrieval."""
    __tablename__ = "documents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    filename = Column(String(500), nullable=False)
    content_type = Column(String(100))
    s3_key = Column(String(1000))
    chunk_count = Column(Integer, default=0)
    status = Column(String(50), default="processing")  # processing | indexed | failed
    metadata_ = Column("metadata", JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)


class UsageRecord(Base):
    """Aggregated usage tracking per user per day per provider."""
    __tablename__ = "usage_records"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    provider = Column(String(50), nullable=False)
    date = Column(DateTime, nullable=False, index=True)
    total_tokens = Column(Integer, default=0)
    total_cost_usd = Column(Float, default=0.0)
    request_count = Column(Integer, default=0)

    user = relationship("User", back_populates="usage_records")
