"""
Authentication endpoints — signup, login, refresh, profile.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from fastapi import APIRouter, HTTPException

from app.core.auth import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.core.config import get_settings
from app.models.schemas import (
    TokenResponse,
    UserCreate,
    UserLogin,
    UserProfile,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

# ── In-memory user store (replace with DB in production) ─────────────────────
_users: dict[str, dict] = {}


@router.post("/signup", response_model=TokenResponse, status_code=201)
async def signup(body: UserCreate) -> TokenResponse:
    """Register a new user."""
    if body.email in _users:
        raise HTTPException(status_code=409, detail="Email already registered.")

    user_id = str(uuid.uuid4())
    _users[body.email] = {
        "id": user_id,
        "email": body.email,
        "name": body.name,
        "hashed_password": hash_password(body.password),
        "role": "user",
        "created_at": datetime.utcnow().isoformat(),
    }

    settings = get_settings()
    access = create_access_token({"sub": user_id, "email": body.email})
    refresh = create_refresh_token({"sub": user_id})
    return TokenResponse(
        access_token=access,
        refresh_token=refresh,
        expires_in=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/login", response_model=TokenResponse)
async def login(body: UserLogin) -> TokenResponse:
    """Authenticate and return tokens."""
    user = _users.get(body.email)
    if not user or not verify_password(body.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials.")

    settings = get_settings()
    access = create_access_token({"sub": user["id"], "email": body.email})
    refresh = create_refresh_token({"sub": user["id"]})
    return TokenResponse(
        access_token=access,
        refresh_token=refresh,
        expires_in=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(refresh_token: str) -> TokenResponse:
    """Exchange a refresh token for a new access token."""
    try:
        payload = decode_token(refresh_token)
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid refresh token.")

    if payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Not a refresh token.")

    settings = get_settings()
    access = create_access_token({"sub": payload["sub"]})
    new_refresh = create_refresh_token({"sub": payload["sub"]})
    return TokenResponse(
        access_token=access,
        refresh_token=new_refresh,
        expires_in=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
