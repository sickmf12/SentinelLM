# SentinelLM Development & Installation Guide (Windows)

This guide provides step-by-step instructions for installing, configuring, and running **SentinelLM** on Windows.

---

## 1. Prerequisites

| Software | Minimum Version | Verified Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Node.js** | `>= 18.0.0` | `v24.14.0` | Ingress Gateway, Express backend, React Vite frontend |
| **Python** | `>= 3.10` | `3.11.x` / `3.12.x` | FastAPI RAG microservice, BGE-M3 embeddings, ChromaDB |
| **PostgreSQL** | `>= 15.0` | `16.6 x64` | Relational storage (Tables A–E), connection pooling |
| **Git** | `>= 2.30` | `2.4x` | Version control |

---

## 2. Environment Configuration (`.env`)

1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```

2. Open `.env` and configure your credentials. **Never commit `.env` to Git.**

```ini
# Gateway Server Port & URL
PORT=3000
APP_URL="http://localhost:3000"

# ------------------------------------------------------------
# NVIDIA NIM API Credentials (Three-Key Architecture)
# ------------------------------------------------------------
# Primary Generation: NVIDIA Nemotron 3.5 Lightning 30B-A3B
NVIDIA_LIGHTNING_API_KEY="nvapi-your-lightning-key-here"

# Dedicated Safety Classifier: NVIDIA Llama 3.1 Nemotron Safety Guard 8B v3
NVIDIA_SAFETY_GUARD_8B_API_KEY="nvapi-your-safety-guard-8b-key-here"

# Optional Shared Fallback Key
NVIDIA_API_KEY="nvapi-your-shared-key-here"

# Base URL for NVIDIA NIM
NVIDIA_BASE_URL="https://integrate.api.nvidia.com/v1"

# ------------------------------------------------------------
# RAG Threat Intelligence Microservice
# ------------------------------------------------------------
RAG_SERVICE_URL="http://127.0.0.1:8001"

# ------------------------------------------------------------
# PostgreSQL 16 Relational Database (Dual-Mode)
# ------------------------------------------------------------
DATABASE_URL="postgresql://sentinel_app:YOUR_SECURE_PASSWORD@127.0.0.1:5432/sentinellm"

# ------------------------------------------------------------
# Gateway Authentication & Master Encryption Key
# ------------------------------------------------------------
SENTINEL_GATEWAY_API_KEY="sentinel_sk_live_your_gateway_key"
SENTINEL_STORAGE_KEY=""
```

> [!NOTE]
> If `SENTINEL_STORAGE_KEY` is omitted, SentinelLM automatically generates and persists a cryptographically secure 256-bit AES master key in `database/.master_key`.

---

## 3. Node.js & Frontend Installation

Install Node.js dependencies:

```powershell
npm install
```

---

## 4. PostgreSQL 16 Setup

SentinelLM supports standard PostgreSQL installations as well as portable user-space binaries.

### Step 4.1: Start the PostgreSQL Service
If PostgreSQL 16 is installed as a Windows service:
```powershell
Start-Service postgresql-x64-16
```
Or if running from a local binary directory (e.g. `C:\Users\yeshw\pgsql`):
```powershell
& "C:\Users\yeshw\pgsql\bin\postgres.exe" -D "C:\Users\yeshw\pgsql\data"
```

### Step 4.2: Create Database & Least-Privilege Application User
Connect via `psql` and execute:
```sql
CREATE DATABASE sentinellm;
CREATE USER sentinel_app WITH ENCRYPTED PASSWORD 'YOUR_SECURE_PASSWORD';
GRANT CONNECT ON DATABASE sentinellm TO sentinel_app;
GRANT USAGE, CREATE ON SCHEMA public TO sentinel_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO sentinel_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO sentinel_app;
```

### Step 4.3: Synchronize Schema
The SentinelLM gateway automatically synchronizes the 5 required tables from `database/schema.sql` on startup. You can also manually apply it:
```powershell
& psql -h 127.0.0.1 -p 5432 -U sentinel_app -d sentinellm -f database/schema.sql
```

---

## 5. Python RAG Threat Intelligence Setup

The RAG service uses FastAPI, ChromaDB, and BAAI/bge-m3 dense vector embeddings.

### Step 5.1: Install Python Requirements
```powershell
pip install fastapi uvicorn chromadb sentence-transformers torch numpy
```

### Step 5.2: Launch the FastAPI Service
Start the service on port `8001`:
```powershell
python -m uvicorn rag_service.app:app --host 127.0.0.1 --port 8001
```

On first startup:
- Downloads and caches `BAAI/bge-m3` locally via Hugging Face.
- Initializes persistent ChromaDB collections in `./chroma_db_data`.
- Ingests all 24 verified threat signatures across all 10 curated security collections.

Verify health:
```powershell
curl http://127.0.0.1:8001/health
```

---

## 6. Running SentinelLM

### Production Mode
Build the frontend and start the combined Express server:

```powershell
# Build React frontend
npm run build

# Start Gateway server with Windows System CA certificate support
$env:NODE_OPTIONS="--use-system-ca"
npx tsx server.ts
```

The application is now accessible at:
- **Web UI & Dashboard**: `http://localhost:3000`
- **Ingress Gateway Endpoint**: `http://localhost:3000/v1/chat/completions`

### Development Mode (with Vite HMR)
```powershell
$env:NODE_OPTIONS="--use-system-ca"
npm run dev
```

---

## 7. Running the Verification Test Suite

SentinelLM includes full end-to-end and regression test coverage:

### 1. Node.js Security & Gateway Suite (74 tests)
```powershell
npm test
```

### 2. TypeScript Static Typecheck
```powershell
npm run lint
```

### 3. Production Build Validation
```powershell
npm run build
```

### 4. Python RAG & Vector Intelligence Suite (9 tests)
```powershell
python tests/test_rag_pipeline.py
```

### 5. Live End-to-End Gateway Integration Suite (7 scenarios)
```powershell
$env:NODE_OPTIONS="--use-system-ca"
npx tsx scripts/verify_phase7_e2e.ts
```

### 6. Output Safety & Fail-Safe Regression Suite
```powershell
$env:NODE_OPTIONS="--use-system-ca"
npx tsx scripts/test_output_safety_regression.ts
```
