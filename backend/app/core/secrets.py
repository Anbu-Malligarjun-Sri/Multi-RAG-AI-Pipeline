"""
Secrets manager abstraction.
Supports: env vars (dev), AWS Secrets Manager, GCP Secret Manager, HashiCorp Vault.
"""

from __future__ import annotations

import json
from abc import ABC, abstractmethod

from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class SecretsBackend(ABC):
    """Abstract secrets backend."""

    @abstractmethod
    async def get_secret(self, key: str) -> str:
        ...

    @abstractmethod
    async def store_secret(self, key: str, value: str) -> None:
        ...

    @abstractmethod
    async def delete_secret(self, key: str) -> None:
        ...


class EnvSecretsBackend(SecretsBackend):
    """Read secrets from environment / settings (dev only)."""

    async def get_secret(self, key: str) -> str:
        settings = get_settings()
        return getattr(settings, key, "")

    async def store_secret(self, key: str, value: str) -> None:
        logger.warning("EnvSecretsBackend.store_secret is a no-op in dev mode.")

    async def delete_secret(self, key: str) -> None:
        logger.warning("EnvSecretsBackend.delete_secret is a no-op in dev mode.")


class AWSSecretsBackend(SecretsBackend):
    """AWS Secrets Manager backend."""

    def __init__(self) -> None:
        import boto3
        settings = get_settings()
        self._client = boto3.client("secretsmanager", region_name=settings.AWS_REGION)
        self._secret_name = settings.AWS_SECRET_NAME

    async def get_secret(self, key: str) -> str:
        try:
            response = self._client.get_secret_value(SecretId=self._secret_name)
            secrets = json.loads(response["SecretString"])
            return secrets.get(key, "")
        except Exception as exc:
            logger.error("aws_secrets_error", key=key, error=str(exc))
            raise

    async def store_secret(self, key: str, value: str) -> None:
        try:
            response = self._client.get_secret_value(SecretId=self._secret_name)
            secrets = json.loads(response["SecretString"])
        except self._client.exceptions.ResourceNotFoundException:
            secrets = {}

        secrets[key] = value
        self._client.put_secret_value(
            SecretId=self._secret_name,
            SecretString=json.dumps(secrets),
        )
        logger.info("aws_secret_stored", key=key)

    async def delete_secret(self, key: str) -> None:
        try:
            response = self._client.get_secret_value(SecretId=self._secret_name)
            secrets = json.loads(response["SecretString"])
            secrets.pop(key, None)
            self._client.put_secret_value(
                SecretId=self._secret_name,
                SecretString=json.dumps(secrets),
            )
        except Exception as exc:
            logger.error("aws_secret_delete_error", key=key, error=str(exc))


class VaultSecretsBackend(SecretsBackend):
    """HashiCorp Vault backend (KV v2)."""

    def __init__(self) -> None:
        import hvac
        settings = get_settings()
        self._client = hvac.Client(url=settings.VAULT_URL, token=settings.VAULT_TOKEN)

    async def get_secret(self, key: str) -> str:
        response = self._client.secrets.kv.v2.read_secret_version(path="multi-rag")
        return response["data"]["data"].get(key, "")

    async def store_secret(self, key: str, value: str) -> None:
        try:
            existing = self._client.secrets.kv.v2.read_secret_version(path="multi-rag")
            data = existing["data"]["data"]
        except Exception:
            data = {}
        data[key] = value
        self._client.secrets.kv.v2.create_or_update_secret(path="multi-rag", secret=data)

    async def delete_secret(self, key: str) -> None:
        try:
            existing = self._client.secrets.kv.v2.read_secret_version(path="multi-rag")
            data = existing["data"]["data"]
            data.pop(key, None)
            self._client.secrets.kv.v2.create_or_update_secret(path="multi-rag", secret=data)
        except Exception as exc:
            logger.error("vault_delete_error", key=key, error=str(exc))


def get_secrets_backend() -> SecretsBackend:
    """Factory — returns the configured secrets backend."""
    settings = get_settings()
    backends = {
        "env": EnvSecretsBackend,
        "aws": AWSSecretsBackend,
        "vault": VaultSecretsBackend,
    }
    backend_cls = backends.get(settings.SECRETS_BACKEND, EnvSecretsBackend)
    return backend_cls()
