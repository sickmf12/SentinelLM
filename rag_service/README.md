# SentinelLM External RAG Threat Intelligence Service

This directory contains the production-grade external vector intelligence microservice for SentinelLM 2.0.

## Overview
- **Framework**: FastAPI (Asynchronous Python ASGI server)
- **Vector Database**: ChromaDB with `PersistentClient` (Cosine metric HNSW index)
- **Embeddings**: `BAAI/bge-m3` multi-lingual dense vector representations
- **Relevance Threshold**: Cosine similarity $\ge 0.50$ counts as confirmed threat evidence; $< 0.50$ is retained only as untrusted candidate context.
- **Candidate Floor**: Cosine similarity $\ge 0.20$ floor for exploratory candidate logging.

## Installation & Deployment
```bash
# 1. Create a dedicated virtual environment
python3 -m venv .venv
source .venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Seed ChromaDB persistent vectors
python seed_data.py

# 4. Start the FastAPI microservice on port 8001
uvicorn app:app --host 127.0.0.1 --port 8001
```

## API Endpoints
- `GET /health`: Health status, model name, persist directory, and record count.
- `GET /heartbeat`: Millisecond timestamp for zero-downtime cluster heartbeat.
- `POST /query`: Semantic vector similarity query with metadata filtering (`top_k`, `category_filter`).

## Gateway Fallback Integration
SentinelLM probes `RAG_SERVICE_URL` (`http://127.0.0.1:8001`) and `CHROMA_HOST:PORT`. If the external Python service is offline, SentinelLM automatically activates its **Curated In-Memory Threat Vector Intelligence** fallback policy, ensuring zero gateway disruption and sub-millisecond threat detection.
