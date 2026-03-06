"""
Integration tests for API endpoints (with mocked LLM providers).
"""

import json
import pytest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    return TestClient(app)


class TestHealthEndpoint:
    def test_health_ok(self, client):
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert "version" in data
        assert "environment" in data


class TestAuthEndpoints:
    def test_signup(self, client):
        response = client.post(
            "/api/v1/auth/signup",
            json={
                "email": "test@example.com",
                "password": "SecurePassword123!",
                "name": "Test User",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert "access_token" in data
        assert "refresh_token" in data
        assert data["token_type"] == "bearer"

    def test_login_after_signup(self, client):
        # Signup first
        client.post(
            "/api/v1/auth/signup",
            json={"email": "login@example.com", "password": "SecurePassword123!"},
        )
        # Login
        response = client.post(
            "/api/v1/auth/login",
            json={"email": "login@example.com", "password": "SecurePassword123!"},
        )
        assert response.status_code == 200
        assert "access_token" in response.json()

    def test_login_wrong_password(self, client):
        client.post(
            "/api/v1/auth/signup",
            json={"email": "wrongpw@example.com", "password": "CorrectPassword1!"},
        )
        response = client.post(
            "/api/v1/auth/login",
            json={"email": "wrongpw@example.com", "password": "WrongPassword1!"},
        )
        assert response.status_code == 401


class TestMultiRAGEndpoint:
    @patch("app.orchestrator.pipeline.PipelineOrchestrator.run")
    def test_basic_request(self, mock_run, client):
        from app.models.schemas import MultiRAGResponse, RequestStatus

        mock_run.return_value = MultiRAGResponse(
            request_id="test-123",
            status=RequestStatus.COMPLETED,
            final_answer="Mergesort is a divide-and-conquer algorithm.",
        )

        response = client.post(
            "/api/v1/multi-rag",
            json={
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
            },
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "completed"
        assert "mergesort" in data["final_answer"].lower()

    def test_empty_prompt_rejected(self, client):
        response = client.post(
            "/api/v1/multi-rag",
            json={
                "prompt": "",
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
            },
        )
        assert response.status_code == 422  # Validation error

    def test_excessive_models_rejected(self, client):
        response = client.post(
            "/api/v1/multi-rag",
            json={
                "prompt": "Test prompt",
                "task_type": "explanation",
                "options": {
                    "models": [f"openai:gpt-{i}" for i in range(10)],
                    "debate_rounds": 3,
                    "max_cost_usd": 2.0,
                    "max_tokens": 500,
                    "temperature": 0.7,
                    "debate_strategy": "parallel_adjudicate",
                    "include_provenance": True,
                    "run_sandbox": False,
                },
            },
        )
        assert response.status_code == 400
