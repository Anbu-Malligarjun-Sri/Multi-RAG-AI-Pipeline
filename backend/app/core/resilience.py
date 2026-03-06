"""
Resilience utilities: retry with exponential backoff, circuit breaker,
error classification, and a resilient adapter wrapper.
"""

from __future__ import annotations

import asyncio
import random
import time
from enum import Enum
from dataclasses import dataclass, field
from functools import wraps
from typing import Any, Callable, TypeVar

from app.core.logging import get_logger

logger = get_logger(__name__)

T = TypeVar("T")


# ── Error Classification ────────────────────────────────────────────────────

class ErrorCategory(str, Enum):
    """Classifies errors to decide retry vs. fail-fast."""
    TRANSIENT = "transient"          # network timeout, 429, 500, 503 — retry
    RATE_LIMITED = "rate_limited"    # 429 with Retry-After — wait then retry
    AUTH = "auth"                    # 401/403 — fail fast, no retry
    BAD_REQUEST = "bad_request"     # 400/422 — fail fast, no retry
    QUOTA = "quota"                 # billing limit — fail fast
    UNKNOWN = "unknown"             # default — retry cautiously


# Common exception text patterns that indicate transient errors
_TRANSIENT_PATTERNS = [
    "timeout", "timed out", "connection reset", "connection refused",
    "connection error", "connection aborted", "server disconnected",
    "rate limit", "too many requests", "429", "500", "502", "503", "504",
    "overloaded", "temporarily unavailable", "service unavailable",
    "internal server error", "bad gateway", "gateway timeout",
]

_AUTH_PATTERNS = [
    "unauthorized", "authentication", "invalid api key", "permission denied",
    "forbidden", "401", "403", "invalid_api_key", "incorrect api key",
]

_BAD_REQUEST_PATTERNS = [
    "bad request", "invalid request", "validation error", "422",
    "unprocessable", "malformed",
]

_QUOTA_PATTERNS = [
    "quota", "billing", "insufficient_quota", "exceeded your current quota",
    "plan limit", "spending limit",
]


def classify_error(exc: Exception) -> ErrorCategory:
    """Classify an exception into an error category."""
    msg = str(exc).lower()

    for pattern in _AUTH_PATTERNS:
        if pattern in msg:
            return ErrorCategory.AUTH

    for pattern in _QUOTA_PATTERNS:
        if pattern in msg:
            return ErrorCategory.QUOTA

    for pattern in _BAD_REQUEST_PATTERNS:
        if pattern in msg:
            return ErrorCategory.BAD_REQUEST

    # Check for rate limiting with explicit pattern
    if "rate limit" in msg or "429" in msg or "too many requests" in msg:
        return ErrorCategory.RATE_LIMITED

    for pattern in _TRANSIENT_PATTERNS:
        if pattern in msg:
            return ErrorCategory.TRANSIENT

    return ErrorCategory.UNKNOWN


# ── Retry with Exponential Backoff ───────────────────────────────────────────

@dataclass
class RetryConfig:
    """Configuration for retry behaviour."""
    max_retries: int = 3
    base_delay_seconds: float = 1.0
    max_delay_seconds: float = 30.0
    exponential_base: float = 2.0
    jitter: bool = True
    retry_on_unknown: bool = True  # retry on unclassified errors


def _compute_delay(attempt: int, config: RetryConfig) -> float:
    """Compute backoff delay with optional jitter."""
    delay = config.base_delay_seconds * (config.exponential_base ** attempt)
    delay = min(delay, config.max_delay_seconds)
    if config.jitter:
        delay *= (0.5 + random.random())  # jitter 50-150%
    return delay


def _should_retry(exc: Exception, config: RetryConfig) -> tuple[bool, float]:
    """Determine if we should retry and how long to wait."""
    category = classify_error(exc)

    if category in (ErrorCategory.AUTH, ErrorCategory.BAD_REQUEST, ErrorCategory.QUOTA):
        return False, 0

    if category == ErrorCategory.RATE_LIMITED:
        # Check for Retry-After header in exception context
        retry_after = getattr(exc, "retry_after", None)
        if retry_after:
            return True, float(retry_after)
        return True, 0  # delay computed by caller

    if category == ErrorCategory.TRANSIENT:
        return True, 0

    if category == ErrorCategory.UNKNOWN and config.retry_on_unknown:
        return True, 0

    return False, 0


async def retry_async(
    fn: Callable[..., Any],
    *args: Any,
    config: RetryConfig | None = None,
    operation_name: str = "operation",
    **kwargs: Any,
) -> Any:
    """
    Call an async function with exponential-backoff retry.

    Only retries on transient / rate-limited errors; immediately raises
    auth, bad-request, and quota errors.
    """
    cfg = config or RetryConfig()
    last_exc: Exception | None = None

    for attempt in range(cfg.max_retries + 1):
        try:
            return await fn(*args, **kwargs)
        except Exception as exc:
            last_exc = exc
            should, forced_delay = _should_retry(exc, cfg)

            if not should or attempt >= cfg.max_retries:
                category = classify_error(exc)
                logger.error(
                    "retry_exhausted",
                    operation=operation_name,
                    attempt=attempt + 1,
                    category=category.value,
                    error=str(exc),
                )
                raise

            delay = forced_delay if forced_delay > 0 else _compute_delay(attempt, cfg)
            logger.warning(
                "retry_attempt",
                operation=operation_name,
                attempt=attempt + 1,
                max_retries=cfg.max_retries,
                delay_s=round(delay, 2),
                error=str(exc)[:200],
            )
            await asyncio.sleep(delay)

    # Should not reach here, but defensive
    if last_exc:
        raise last_exc


# ── Circuit Breaker ──────────────────────────────────────────────────────────

class CircuitState(str, Enum):
    CLOSED = "closed"        # Normal operation
    OPEN = "open"            # Failing — reject immediately
    HALF_OPEN = "half_open"  # Testing recovery


@dataclass
class CircuitBreakerConfig:
    failure_threshold: int = 5       # Failures before opening
    recovery_timeout: float = 60.0   # Seconds to wait before half-open
    success_threshold: int = 2       # Successes in half-open before closing


class CircuitBreaker:
    """
    Per-provider circuit breaker.

    When a provider fails repeatedly, the circuit opens and calls
    are rejected immediately instead of waiting for timeouts.
    After a recovery timeout, the circuit enters half-open mode
    to probe whether the provider is back.
    """

    def __init__(self, name: str, config: CircuitBreakerConfig | None = None) -> None:
        self.name = name
        self._config = config or CircuitBreakerConfig()
        self._state = CircuitState.CLOSED
        self._failure_count = 0
        self._success_count = 0
        self._last_failure_time: float = 0.0

    @property
    def state(self) -> CircuitState:
        if self._state == CircuitState.OPEN:
            # Check if recovery timeout has elapsed
            if time.time() - self._last_failure_time >= self._config.recovery_timeout:
                self._state = CircuitState.HALF_OPEN
                self._success_count = 0
                logger.info("circuit_half_open", circuit=self.name)
        return self._state

    def record_success(self) -> None:
        if self._state == CircuitState.HALF_OPEN:
            self._success_count += 1
            if self._success_count >= self._config.success_threshold:
                self._state = CircuitState.CLOSED
                self._failure_count = 0
                logger.info("circuit_closed", circuit=self.name)
        else:
            self._failure_count = 0

    def record_failure(self, exc: Exception) -> None:
        self._failure_count += 1
        self._last_failure_time = time.time()

        if self._state == CircuitState.HALF_OPEN:
            # Any failure in half-open reopens immediately
            self._state = CircuitState.OPEN
            logger.warning("circuit_reopened", circuit=self.name, error=str(exc)[:200])
        elif self._failure_count >= self._config.failure_threshold:
            self._state = CircuitState.OPEN
            logger.warning(
                "circuit_opened",
                circuit=self.name,
                failures=self._failure_count,
                error=str(exc)[:200],
            )

    def check(self) -> None:
        """Raise if the circuit is open."""
        if self.state == CircuitState.OPEN:
            raise CircuitOpenError(
                f"Circuit breaker '{self.name}' is OPEN. "
                f"Provider is temporarily unavailable."
            )


class CircuitOpenError(Exception):
    """Raised when a circuit breaker is open."""
    pass


# ── Provider-level circuit breaker registry ──────────────────────────────────

_circuit_breakers: dict[str, CircuitBreaker] = {}


def get_circuit_breaker(provider: str) -> CircuitBreaker:
    """Get or create a circuit breaker for a provider."""
    if provider not in _circuit_breakers:
        _circuit_breakers[provider] = CircuitBreaker(provider)
    return _circuit_breakers[provider]


def reset_all_breakers() -> None:
    """Reset all circuit breakers (useful for testing)."""
    _circuit_breakers.clear()
