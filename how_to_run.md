# How to Run the Multi-RAG AI Pipeline

This guide provides detailed step-by-step instructions for running the backend and frontend of the Multi-RAG AI Pipeline.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Backend Setup](#backend-setup)
3. [Frontend Setup](#frontend-setup)
4. [Running the Full Stack](#running-the-full-stack)
5. [Verification & Testing](#verification--testing)
6. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Software

- **Python 3.11+** - [Download](https://www.python.org/downloads/)
- **Node.js 18+** - [Download](https://nodejs.org/)
- **PostgreSQL 15+** - [Download](https://www.postgresql.org/download/)
- **Redis 7+** - [Download](https://redis.io/download)
  - Windows: Use [Memurai](https://www.memurai.com/) or [WSL2](https://learn.microsoft.com/en-us/windows/wsl/install)
- **Docker** (optional, for sandboxed code execution) - [Download](https://www.docker.com/products/docker-desktop/)

### API Keys (Optional but Recommended)

You'll need at least one of these API keys for LLM providers:

- **OpenAI**: [Get API Key](https://platform.openai.com/api-keys)
- **Google Gemini**: [Get API Key](https://makersuite.google.com/app/apikey)
- **Anthropic Claude**: [Get API Key](https://console.anthropic.com/)

---

## Backend Setup

### Step 1: Navigate to Backend Directory

```powershell
cd "c:\MY_FOLDER\Projects\Multi-RAG AI Pipeline\backend"
```

### Step 2: Create Python Virtual Environment

```powershell
# Create virtual environment
python -m venv .venv

# Activate virtual environment (PowerShell)
.venv\Scripts\Activate.ps1

# Or for Command Prompt
.venv\Scripts\activate.bat
```

You should see `(.venv)` prefix in your terminal prompt.

### Step 3: Install Python Dependencies

```powershell
# Upgrade pip first
python -m pip install --upgrade pip

# Install all dependencies
pip install -r requirements.txt
```

This will install:
- FastAPI & Uvicorn (web framework)
- LLM SDKs (OpenAI, Google, Anthropic)
- Database drivers (PostgreSQL, Redis)
- Vector store clients (Pinecone, Weaviate, FAISS)
- Document processing libraries
- Celery for background tasks

**Expected time**: 2-5 minutes depending on your internet speed.

### Step 4: Configure Environment Variables

```powershell
# Copy the example environment file
cp .env.example .env

# Edit the .env file with your preferred editor
notepad .env
# or
code .env
```

**Minimum Configuration**:

```dotenv
# ── Environment ──
ENVIRONMENT=development
DEBUG=true
LOG_LEVEL=INFO

# ── Server ──
HOST=0.0.0.0
PORT=8000
ALLOWED_ORIGINS=["http://localhost:3000"]

# ── Database ──
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/multirag

# ── Redis ──
REDIS_URL=redis://localhost:6379/0
CELERY_BROKER_URL=redis://localhost:6379/1
CELERY_RESULT_BACKEND=redis://localhost:6379/2

# ── Auth ──
JWT_SECRET_KEY=your-secret-key-here-change-in-production

# ── LLM Provider API Keys ──
OPENAI_API_KEY=sk-...
GOOGLE_API_KEY=AIza...
ANTHROPIC_API_KEY=sk-ant-...

# ── Vector DB ──
VECTOR_DB_PROVIDER=faiss
EMBEDDING_PROVIDER=openai
EMBEDDING_MODEL=text-embedding-3-small
```

**Important Notes**:
- Never commit real API keys to git
- For production, use a secrets manager (AWS Secrets Manager, HashiCorp Vault, etc.)
- FAISS is file-based and doesn't require external services
- At least one LLM provider API key is required

### Step 5: Setup PostgreSQL Database

#### Option A: Using Existing PostgreSQL Installation

```powershell
# Connect to PostgreSQL (Windows)
psql -U postgres

# Create database
CREATE DATABASE multirag;

# Create user (optional)
CREATE USER multirag_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE multirag TO multirag_user;

# Exit psql
\q
```

#### Option B: Using Docker

```powershell
docker run -d \
  --name multirag-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=multirag \
  -p 5432:5432 \
  postgres:15-alpine
```

### Step 6: Setup Redis

#### Option A: Using Memurai (Windows)

1. Download and install [Memurai](https://www.memurai.com/get-memurai)
2. Start Memurai service
3. Redis will be available at `localhost:6379`

#### Option B: Using Docker

```powershell
docker run -d \
  --name multirag-redis \
  -p 6379:6379 \
  redis:7-alpine
```

#### Option C: Using WSL2

```bash
# In WSL2 terminal
sudo apt update
sudo apt install redis-server
sudo service redis-server start
```

### Step 7: Run Database Migrations

```powershell
# Ensure you're in the backend directory with venv activated
cd "c:\MY_FOLDER\Projects\Multi-RAG AI Pipeline\backend"
.venv\Scripts\Activate.ps1

# Run Alembic migrations
alembic upgrade head
```

This creates all necessary database tables for:
- User authentication
- Document storage
- Query history
- Cost tracking
- Pipeline execution logs

### Step 8: Start the Backend Server

**IMPORTANT**: Make sure you're in the `backend` directory before running these commands!

```powershell
# Ensure you're in the backend directory
cd "c:\MY_FOLDER\Projects\Multi-RAG AI Pipeline\backend"

# Activate virtual environment if not already active
.venv\Scripts\Activate.ps1

# Method 1: Using Uvicorn directly (recommended)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Method 2: Using Python module
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Expected Output**:
```
INFO:     Will watch for changes in these directories: ['c:\\MY_FOLDER\\Projects\\Multi-RAG AI Pipeline\\backend']
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
INFO:     Started reloader process [12345] using WatchFiles
INFO:     Started server process [67890]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
```

The backend API is now running at:
- **Backend API**: http://localhost:8000
- **API Docs (Swagger)**: http://localhost:8000/docs
- **API Docs (ReDoc)**: http://localhost:8000/redoc

### Step 9: Start Celery Workers (Optional)

For background tasks like document processing:

```powershell
# Open a new terminal
cd "c:\MY_FOLDER\Projects\Multi-RAG AI Pipeline\backend"
.venv\Scripts\Activate.ps1

# Start Celery worker
celery -A app.workers.tasks worker --loglevel=info --pool=solo
```

**Note**: Use `--pool=solo` on Windows. On Linux/Mac, you can omit this flag.

---

## Frontend Setup

### Step 1: Navigate to Frontend Directory

```powershell
cd "c:\MY_FOLDER\Projects\Multi-RAG AI Pipeline\frontend"
```

### Step 2: Install Node Dependencies

```powershell
# Install dependencies
npm install

# Or using yarn
yarn install

# Or using pnpm
pnpm install
```

This will install:
- Next.js 16.1.6
- React 19
- TypeScript
- Tailwind CSS
- Framer Motion
- Recharts (for analytics dashboard)

**Expected time**: 1-3 minutes.

### Step 3: Configure Frontend Environment (Optional)

The frontend is pre-configured to connect to `http://localhost:8000`. If you need to change this:

```powershell
# Create .env.local file
notepad .env.local
```

Add:
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

### Step 4: Start the Frontend Development Server

```powershell
# Start Next.js dev server with Turbopack
npm run dev

# Or
yarn dev

# Or
pnpm dev
```

**Expected Output**:
```
  ▲ Next.js 16.1.6 (Turbopack)
  - Local:        http://localhost:3000
  - Network:      http://192.168.1.x:3000

 ✓ Starting...
 ✓ Ready in 1.2s
```

The frontend is now running at:
- **Main App**: http://localhost:3000
- **Dashboard**: http://localhost:3000/dashboard

---

## Running the Full Stack

### Quick Start Script (PowerShell)

Create a file `start.ps1` in the project root:

```powershell
# Start Backend
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location 'c:\MY_FOLDER\Projects\Multi-RAG AI Pipeline\backend'; .venv\Scripts\Activate.ps1; uvicorn app.main:app --reload"

# Start Frontend
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location 'c:\MY_FOLDER\Projects\Multi-RAG AI Pipeline\frontend'; npm run dev"

# Start Celery Worker (optional)
# Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location 'c:\MY_FOLDER\Projects\Multi-RAG AI Pipeline\backend'; .venv\Scripts\Activate.ps1; celery -A app.workers.tasks worker --loglevel=info --pool=solo"
```

Run with:
```powershell
.\start.ps1
```

**Note**: Update the paths in the script to match your actual project location.

### Using Docker Compose

```powershell
# Start all services (PostgreSQL, Redis, Backend, Frontend)
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down
```

---

## Verification & Testing

### 1. Check Backend Health

```powershell
# Using curl
curl http://localhost:8000/api/v1/health

# Using PowerShell
Invoke-WebRequest http://localhost:8000/api/v1/health | Select-Object -ExpandProperty Content
```

**Expected Response**:
```json
{
  "status": "healthy",
  "version": "0.1.0",
  "environment": "development"
}
```

### 2. Browse API Documentation

Open in your browser:
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

### 3. Test Frontend Pages

- **Main Pipeline**: http://localhost:3000
- **Dashboard**: http://localhost:3000/dashboard

### 4. Test WebSocket Connection

```javascript
// Open browser console on http://localhost:3000
const ws = new WebSocket('ws://localhost:8000/api/v1/ws/pipeline');
ws.onopen = () => console.log('WebSocket connected');
ws.onmessage = (e) => console.log('Message:', JSON.parse(e.data));
```

### 5. Run Backend Tests

```powershell
cd backend

# Run all tests
pytest

# Run with coverage
pytest --cov=app --cov-report=html

# Run specific test file
pytest tests/unit/test_adapters.py -v
```

### 6. Run Frontend Build

```powershell
cd frontend

# Build production version
npm run build

# Check for TypeScript errors
npm run build
```

---

## Troubleshooting

### Backend Issues

#### Port 8000 Already in Use

```powershell
# Find process using port 8000
Get-Process -Id (Get-NetTCPConnection -LocalPort 8000).OwningProcess

# Kill the process
Stop-Process -Id <PID> -Force

# Or use a different port
uvicorn app.main:app --reload --port 8001
```

#### Database Connection Failed

```powershell
# Check if PostgreSQL is running
Get-Service postgresql*

# Or using Docker
docker ps | Select-String postgres

# Test connection
psql -U postgres -h localhost -p 5432 -d multirag
```

#### Redis Connection Failed

```powershell
# Check if Redis/Memurai is running
Get-Service Memurai

# Or using Docker
docker ps | Select-String redis

# Test connection
redis-cli ping
```

#### Missing API Keys

If you see errors about missing API keys:
1. Check your `.env` file
2. Ensure at least one provider key is set: `OPENAI_API_KEY`, `GOOGLE_API_KEY`, or `ANTHROPIC_API_KEY`
3. Restart the backend server after adding keys

#### Import Errors

```powershell
# Ensure virtual environment is activated
.venv\Scripts\Activate.ps1

# Reinstall dependencies
pip install -r requirements.txt --force-reinstall
```

### Frontend Issues

#### Port 3000 Already in Use

```powershell
# Find process using port 3000
Get-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess

# Kill the process
Stop-Process -Id <PID> -Force

# Or set a different port
$env:PORT=3001; npm run dev
```

#### Module Not Found Errors

```powershell
# Clear npm cache
npm cache clean --force

# Delete node_modules and reinstall
Remove-Item -Recurse -Force node_modules
Remove-Item -Force package-lock.json
npm install
```

#### Build Errors

```powershell
# Clear Next.js cache
Remove-Item -Recurse -Force .next

# Rebuild
npm run build
```

#### WebSocket Connection Failed

1. Ensure backend is running on port 8000
2. Check CORS settings in backend `.env`:
   ```
   ALLOWED_ORIGINS=["http://localhost:3000"]
   ```
3. Check browser console for specific error messages

### Database Migration Issues

```powershell
# Check current migration status
alembic current

# Rollback to previous version
alembic downgrade -1

# Upgrade to latest
alembic upgrade head

# Reset database (WARNING: deletes all data)
alembic downgrade base
alembic upgrade head
```

### Common Error Messages

#### `ModuleNotFoundError: No module named 'app'`
- Ensure you're in the `backend` directory
- Activate virtual environment
- Reinstall dependencies

#### `ECONNREFUSED localhost:8000`
- Backend server is not running
- Check firewall settings
- Try using `127.0.0.1` instead of `localhost`

#### `OperationalError: could not connect to server`
- PostgreSQL is not running
- Check connection string in `.env`
- Verify database exists: `psql -U postgres -l`

#### `ConnectionRefusedError: [Errno 111] Connection refused` (Redis)
- Redis/Memurai is not running
- Check Redis URL in `.env`
- Start Redis service

---

## Next Steps

1. **Upload Documents**: Use the `/api/v1/documents/upload` endpoint to add documents for RAG
2. **Configure Models**: Adjust model selection in the Settings Panel
3. **Try Different Tasks**: Test `rag-query`, `code-generation`, `summarization`, etc.
4. **Enable Debate Mode**: Configure debate rounds for more thorough answers
5. **Monitor Costs**: Check the dashboard for usage analytics

---

## Additional Resources

- **Backend API Docs**: http://localhost:8000/docs
- **Project README**: [README.md](README.md)
- **Backend Code**: [backend/](backend/)
- **Frontend Code**: [frontend/](frontend/)

---

## Production Deployment

For production deployment, see:
- **Kubernetes**: [infra/k8s/](infra/k8s/)
- **Terraform**: [infra/terraform/](infra/terraform/)
- **Docker**: [infra/docker/](infra/docker/)
- **Deployment Script**: [deploy/deploy.sh](deploy/deploy.sh)

---

**Last Updated**: March 5, 2026
**Version**: 0.1.0
