# Multi-RAG AI Pipeline

A production-grade system for **parallel Retrieval-Augmented Generation** using multiple LLM providers (OpenAI, Google Gemini, Anthropic Claude). The pipeline orchestrates debate/rebuttal rounds between models and adjudicates a final synthesised answer with provenance tracking, cost control, and sandboxed code execution.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Next.js Frontend                            │
│  PromptInput → SettingsPanel → ResultsPanel → DebateTimeline        │
└──────────────────────────────┬──────────────────────────────────────┘
                               │ REST / JSON
┌──────────────────────────────▼──────────────────────────────────────┐
│                        FastAPI Backend                               │
│                                                                      │
│  ┌───────────┐  ┌──────────────────┐  ┌──────────────────────────┐  │
│  │  Auth /    │  │  API Router      │  │  Middleware               │  │
│  │  JWT       │  │  /api/v1/*       │  │  Rate-limit · RequestID  │  │
│  └───────────┘  └────────┬─────────┘  └──────────────────────────┘  │
│                          │                                           │
│  ┌───────────────────────▼───────────────────────────────────────┐   │
│  │                  Pipeline Orchestrator                         │   │
│  │                                                                │   │
│  │  1. Retrieve context (Vector DB)                               │   │
│  │  2. Parallel LLM calls (OpenAI · Gemini · Claude)             │   │
│  │  3. Debate / Rebuttal rounds                                   │   │
│  │  4. Adjudication → Final answer                                │   │
│  │  5. Cost & latency metrics                                     │   │
│  └───────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────┐     │
│  │ Adapters     │  │ Retrieval    │  │ Sandbox (Docker)       │     │
│  │ OpenAI       │  │ Chunker      │  │ Code execution with    │     │
│  │ Gemini       │  │ Embeddings   │  │ memory / CPU / network │     │
│  │ Claude       │  │ Vector Store │  │ isolation              │     │
│  └──────────────┘  └──────────────┘  └────────────────────────┘     │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐                                  │
│  │ Celery       │  │ PostgreSQL   │                                  │
│  │ Workers      │  │ + Redis      │                                  │
│  └──────────────┘  └──────────────┘                                  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Features

| Feature | Description |
|---|---|
| **Multi-provider LLM** | Parallel calls to OpenAI, Gemini, Claude via adapter pattern |
| **Debate / Rebuttal** | Configurable rounds where models critique & revise each other's answers |
| **Adjudication** | A designated model synthesises the best final answer |
| **RAG / Vector Search** | FAISS (local) or Pinecone (managed) with chunking & embedding |
| **Provenance Tracking** | Every claim linked to source chunks with confidence scores |
| **Cost Control** | Per-request USD budget with pre-flight estimation and hard caps |
| **Sandboxed Code Execution** | Docker-isolated execution with memory, CPU, network, and timeout limits |
| **JWT Authentication** | Signup / login / refresh token flow with bcrypt password hashing |
| **Rate Limiting** | Sliding-window in-memory rate limiter with configurable thresholds |
| **Background Tasks** | Celery + Redis for async pipeline runs and document indexing |
| **Structured Logging** | structlog with JSON output (prod) and coloured console (dev) |
| **Observability** | Sentry integration, request ID tracing, timing middleware |

---

## Project Structure

```
Multi-RAG AI Pipeline/
├── backend/
│   ├── app/
│   │   ├── adapters/          # LLM provider adapters (OpenAI, Gemini, Claude)
│   │   ├── api/v1/            # FastAPI route modules
│   │   ├── core/              # Config, auth, database, logging, secrets
│   │   ├── middleware/        # Rate-limit, request-ID, timing
│   │   ├── models/            # Pydantic schemas & SQLAlchemy ORM models
│   │   ├── orchestrator/      # Pipeline orchestrator (debate, adjudication)
│   │   ├── prompts/           # Prompt templates (answer, rebuttal, adjudicator)
│   │   ├── retrieval/         # Chunker, embeddings, vector store, retriever
│   │   ├── sandbox/           # Docker-based sandboxed code execution
│   │   ├── workers/           # Celery task definitions
│   │   └── main.py            # FastAPI application factory
│   ├── alembic/               # Database migration scripts
│   ├── tests/
│   │   ├── unit/              # Unit tests
│   │   ├── integration/       # Integration / API tests
│   │   └── conftest.py        # Shared test fixtures
│   ├── .env.example           # Environment variable template
│   ├── requirements.txt       # Python dependencies
│   ├── pytest.ini             # Pytest configuration
│   └── alembic.ini            # Alembic migration config
├── frontend/
│   ├── src/
│   │   ├── app/               # Next.js app router (page, layout, globals)
│   │   ├── components/        # React components (chat, debate, settings)
│   │   ├── hooks/             # Custom React hooks
│   │   ├── lib/               # API client, utilities
│   │   └── types/             # TypeScript type definitions
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   └── next.config.js
├── infra/
│   ├── docker/                # Dockerfiles (backend, frontend)
│   ├── k8s/                   # Kubernetes manifests
│   └── terraform/             # Terraform IaC (AWS)
├── deploy/
│   └── deploy.sh              # Deployment script (staging / production)
├── .github/workflows/
│   └── ci.yml                 # GitHub Actions CI/CD pipeline
├── docker-compose.yml         # Local development stack
├── .gitignore
└── README.md
```

---

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- Docker & Docker Compose
- At least one LLM API key (OpenAI, Google AI, or Anthropic)

### 1. Clone & configure

```bash
git clone <repo-url> && cd "Multi-RAG AI Pipeline"
cp backend/.env.example backend/.env
# Edit backend/.env with your API keys and database credentials
```

### 2. Run with Docker Compose (recommended)

```bash
docker compose up --build
```

This starts:
| Service | URL |
|---|---|
| Backend API | http://localhost:8000 |
| Frontend | http://localhost:3000 |
| PostgreSQL | localhost:5432 |
| Redis | localhost:6379 |

### 3. Run locally (development)

**Backend:**
```bash
cd backend
python -m venv .venv && .venv\Scripts\activate   # Windows
# source .venv/bin/activate                       # macOS / Linux
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

**Celery worker** (for background tasks):
```bash
cd backend
celery -A app.workers.tasks worker --loglevel=info
```

### 4. Run database migrations

```bash
cd backend
alembic upgrade head
```

---

## API Contract

### `POST /api/v1/multi-rag`

Run the multi-provider RAG pipeline.

**Request:**
```json
{
  "prompt": "Explain how a B-tree differs from a binary search tree",
  "task_type": "explanation",
  "context": "Optional additional context string",
  "options": {
    "models": ["openai:gpt-4o", "gemini:gemini-1.5-pro", "claude:claude-sonnet-4-20250514"],
    "debate_rounds": 2,
    "max_cost_usd": 5.0,
    "max_tokens": 1024,
    "temperature": 0.7,
    "debate_strategy": "parallel_adjudicate",
    "include_provenance": true,
    "run_sandbox": false
  }
}
```

**Response:**
```json
{
  "request_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "final_answer": "A B-tree is a self-balancing tree optimized for disk access...",
  "model_outputs": [
    {
      "model_id": "openai:gpt-4o",
      "provider": "openai",
      "answer": "...",
      "confidence": 0.92,
      "latency_ms": 1830,
      "token_usage": { "prompt": 420, "completion": 512, "total": 932 },
      "cost_usd": 0.014
    }
  ],
  "debate_log": [
    {
      "round": 1,
      "model_id": "gemini:gemini-1.5-pro",
      "rebuttal_of": "openai:gpt-4o",
      "critique": "The response omits...",
      "revised_answer": "...",
      "confidence_delta": 0.05
    }
  ],
  "provenance": [
    {
      "claim": "B-trees have a branching factor of m",
      "source_chunks": ["chunk_abc123"],
      "confidence": 0.95
    }
  ],
  "metrics": {
    "total_latency_ms": 4200,
    "total_cost_usd": 0.042,
    "total_tokens": 2850,
    "models_used": 3
  }
}
```

### `POST /api/v1/auth/signup`

```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!",
  "name": "Jane Doe"
}
```

### `POST /api/v1/auth/login`

```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!"
}
```

### `POST /api/v1/documents/upload`

Upload a document (PDF, DOCX, TXT) for RAG indexing. Multipart form-data with a `file` field.

### `GET /api/v1/health`

Returns `{ "status": "ok", "version": "0.1.0", "environment": "development" }`.

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `OPENAI_API_KEY` | Yes* | — | OpenAI API key |
| `GOOGLE_AI_API_KEY` | Yes* | — | Google AI (Gemini) API key |
| `ANTHROPIC_API_KEY` | Yes* | — | Anthropic API key |
| `DATABASE_URL` | Yes | `postgresql+asyncpg://...` | PostgreSQL connection string |
| `REDIS_URL` | Yes | `redis://localhost:6379/0` | Redis connection string |
| `JWT_SECRET` | Yes | — | Secret key for JWT signing |
| `ENVIRONMENT` | No | `development` | `development`, `staging`, `production` |
| `MAX_COST_PER_REQUEST_USD` | No | `10.0` | Hard cost cap per request |
| `DEFAULT_DEBATE_ROUNDS` | No | `2` | Default debate rounds |
| `VECTOR_DB_BACKEND` | No | `faiss` | `faiss` or `pinecone` |
| `EMBEDDINGS_PROVIDER` | No | `openai` | `openai` or `sentence_transformers` |
| `SENTRY_DSN` | No | — | Sentry error tracking DSN |

*At least one LLM API key is required.

See [backend/.env.example](backend/.env.example) for the full list.

---

## Testing

```bash
cd backend

# Run all tests
pytest

# Run unit tests only
pytest tests/unit/ -v

# Run integration tests only
pytest tests/integration/ -v

# With coverage report
pytest --cov=app --cov-report=html
```

---

## Deployment

### Docker Compose (staging)

```bash
docker compose -f docker-compose.yml up -d
```

### Kubernetes (production)

```bash
# Apply infrastructure
cd infra/terraform && terraform init && terraform apply

# Deploy application
./deploy/deploy.sh production
# or dry-run first:
./deploy/deploy.sh production --dry-run
```

### CI/CD

The GitHub Actions pipeline (`.github/workflows/ci.yml`) runs:

1. **Backend tests** — lint (ruff + mypy) + pytest with coverage
2. **Frontend tests** — lint + build verification
3. **Security scan** — pip-audit + Trivy container scan
4. **Docker build** — multi-stage builds pushed to ECR
5. **Deploy** — Kubernetes rollout (staging auto, production manual)

---

## Security Checklist

| # | Control | Status |
|---|---|---|
| 1 | API keys stored in environment / secrets manager, never in code | ✅ |
| 2 | JWT authentication with bcrypt password hashing | ✅ |
| 3 | Rate limiting (sliding window) on all endpoints | ✅ |
| 4 | CORS restricted to allowed origins | ✅ |
| 5 | Input validation via Pydantic v2 strict schemas | ✅ |
| 6 | Sandboxed code execution (Docker isolation, no network) | ✅ |
| 7 | SQL injection prevention via ORM parameterised queries | ✅ |
| 8 | Dependency scanning in CI (pip-audit, Trivy) | ✅ |
| 9 | Request ID tracing for audit trail | ✅ |
| 10 | Non-root container users in Dockerfiles | ✅ |
| 11 | Cost caps to prevent runaway API spend | ✅ |
| 12 | Secrets manager abstraction (env / AWS / Vault) | ✅ |

---

## Risk & Mitigation

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| 1 | LLM provider outage | Pipeline failure | Multi-provider fallback; retry with exponential back-off |
| 2 | Prompt injection | Data exfiltration / hallucination | Input sanitisation; output validation; sandboxed execution |
| 3 | Runaway API costs | Budget overrun | Per-request cost cap; pre-flight estimation; daily budget alerts |
| 4 | Vector DB index corruption | Retrieval degradation | Periodic re-index; backup index snapshots |
| 5 | JWT key compromise | Unauthorised access | Short-lived tokens; rotation via secrets manager; refresh flow |
| 6 | Container escape (sandbox) | Host compromise | gVisor/Kata runtime; read-only FS; no network; resource limits |
| 7 | Database credential leak | Full data breach | Secrets manager; encrypted at rest; network policies |
| 8 | Supply-chain attack | Malicious dependencies | Lock files; pip-audit in CI; container image scanning |

---

## Roadmap

### Phase 1 — MVP (Weeks 1–4)

- [x] FastAPI backend with provider adapters
- [x] Orchestrator with parallel calls + basic debate
- [x] FAISS local vector store
- [x] Next.js frontend with prompt/results UI
- [x] Docker Compose local dev stack
- [x] JWT authentication
- [x] Unit & integration tests
- [ ] End-to-end testing with live providers
- [ ] OpenAPI docs polish

### Phase 2 — Production Hardening (Weeks 5–8)

- [ ] Pinecone managed vector DB integration
- [ ] Celery background pipeline execution
- [ ] WebSocket streaming for real-time results
- [ ] Advanced debate strategies (round-robin, tournament)
- [ ] User dashboard with history / analytics
- [ ] Alembic migration for production schema
- [ ] Observability: Prometheus metrics, Grafana dashboards
- [ ] Load testing (Locust / k6)

### Phase 3 — Scale & Extend (Weeks 9–12)

- [ ] Kubernetes autoscaling (HPA + cluster autoscaler)
- [ ] Multi-region deployment
- [ ] Plugin system for additional LLM providers
- [ ] Fine-tuned embedding models
- [ ] Admin panel for user management
- [ ] Billing / usage metering
- [ ] SOC 2 compliance alignment

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Write tests for new functionality
4. Ensure all tests pass: `pytest`
5. Lint: `ruff check .` and `mypy app/`
6. Submit a pull request with a clear description

---

## License

This project is licensed under the **MIT License**. See [LICENSE](LICENSE) for details.
