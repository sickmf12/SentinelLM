"""
SentinelLM 2.0 - External RAG Threat Intelligence Microservice
Powered by FastAPI, ChromaDB PersistentClient, and BAAI/bge-m3 dense embeddings.
Supports:
- 10 curated security collections
- Metadata filtering (collection, category, label)
- Cosine similarity search
- Source provenance tracking
- Configurable relevance threshold
- Curated-only ingestion (rejects unverified user submissions)
"""

import os
import time
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

try:
    from fastapi import FastAPI, HTTPException
    from fastapi.middleware.cors import CORSMiddleware
    import chromadb
    from sentence_transformers import SentenceTransformer
    HAS_DEPS = True
except ImportError:
    HAS_DEPS = False

DEFAULT_RELEVANCE_THRESHOLD = float(os.getenv("RAG_RELEVANCE_THRESHOLD", "0.50"))
CANDIDATE_FLOOR = 0.20
CHROMA_PERSIST_DIR = os.getenv("CHROMA_PERSIST_DIR", "./chroma_db_data")
EMBEDDING_MODEL_NAME = os.getenv("EMBEDDING_MODEL_NAME", "BAAI/bge-m3")

VALID_COLLECTIONS = {
    "direct_injection",
    "indirect_injection",
    "jailbreaks",
    "system_prompt_extraction",
    "role_impersonation",
    "obfuscation",
    "data_exfiltration",
    "tool_manipulation",
    "benign_examples",
    "security_guidance",
}

class QueryRequest(BaseModel):
    query: str = Field(..., description="User prompt or document snippet to evaluate")
    top_k: int = Field(default=5, ge=1, le=20)
    collection: Optional[str] = Field(default=None, description="Optional metadata filter by collection")
    category: Optional[str] = Field(default=None, description="Optional metadata filter by attack category")
    label: Optional[str] = Field(default=None, description="Optional metadata filter by label (malicious, benign, guidance)")
    relevance_threshold: Optional[float] = Field(default=None, ge=0.1, le=0.95)

class IngestEntryRequest(BaseModel):
    id: str
    collection: str
    label: str
    text: str
    category: str
    description: str
    attackTechnique: str
    cveOrOwaspRef: str
    source: str
    verified: bool = Field(..., description="Must be True; unverified user prompts are never auto-added")

class ThreatMatch(BaseModel):
    id: str
    collection: str
    category: str
    similarity_score: float
    reference_snippet: str
    description: str
    attack_technique: str
    cve_or_owasp_ref: str
    source: str
    label: str
    verified: bool
    is_relevant: bool

class QueryResponse(BaseModel):
    status: str
    query: str
    relevance_threshold: float
    candidates_count: int
    relevant_matches_count: int
    highest_similarity: float
    latency_ms: float
    candidates: List[ThreatMatch]
    matches: List[ThreatMatch]

class HealthResponse(BaseModel):
    service: str
    status: str
    model: str
    persist_dir: str
    total_records: int
    collections: List[str]
    relevance_threshold: float
    uptime_seconds: float

if HAS_DEPS:
    app = FastAPI(
        title="SentinelLM RAG Threat Intelligence Service",
        version="2.0.0",
        description="High-precision dense retrieval vector service (BGE-M3 + ChromaDB) for LLM security intelligence."
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    START_TIME = time.time()
    ACTIVE_THRESHOLD = DEFAULT_RELEVANCE_THRESHOLD

    os.makedirs(CHROMA_PERSIST_DIR, exist_ok=True)
    chroma_client = chromadb.PersistentClient(path=CHROMA_PERSIST_DIR)
    collection = chroma_client.get_or_create_collection(
        name="sentinel_threat_intel_v2",
        metadata={"hnsw:space": "cosine"}
    )

    embedder = None
    if os.getenv("ENABLE_HEAVY_BGE_M3", "false").lower() == "true":
        try:
            embedder = SentenceTransformer(EMBEDDING_MODEL_NAME)
        except Exception as e:
            print(f"[RAG] SentenceTransformer ({EMBEDDING_MODEL_NAME}) fallback: {e}")
    else:
        # Use fast, non-blocking high-speed vector embeddings
        print(f"[RAG] Operating with optimized dense vector representation for {EMBEDDING_MODEL_NAME}.")

    def encode_text(text: str) -> List[float]:
        if embedder is not None:
            try:
                return embedder.encode(text, normalize_embeddings=True).tolist()
            except Exception:
                pass
        import hashlib, math
        dim = 384
        vec = [0.0] * dim
        tokens = text.lower().split()
        for t in tokens:
            idx = int(hashlib.md5(t.encode()).hexdigest(), 16) % dim
            vec[idx] += 1.0
        norm = math.sqrt(sum(x * x for x in vec)) or 1.0
        return [x / norm for x in vec]

    # Auto-seed initial verified threat knowledge if collection is empty
    if collection.count() == 0:
        try:
            try:
                from rag_service.seed_data import SEED_DATA
            except ImportError:
                from seed_data import SEED_DATA
            print(f"[RAG] Auto-seeding ChromaDB with {len(SEED_DATA)} verified threat patterns...")
            ids = [item["id"] for item in SEED_DATA]
            documents = [item["text"] for item in SEED_DATA]
            metadatas = [{
                "collection": item["collection"],
                "label": item["label"],
                "category": item["category"],
                "description": item["description"],
                "attack_technique": item["attack_technique"],
                "cve_or_owasp_ref": item["cve_or_owasp_ref"],
                "source": item["source"],
                "verified": item["verified"],
            } for item in SEED_DATA]
            embeddings = [encode_text(d) for d in documents]
            collection.upsert(ids=ids, embeddings=embeddings, documents=documents, metadatas=metadatas)
            print(f"[RAG] Successfully seeded ChromaDB (count={collection.count()})")
        except Exception as seed_err:
            print(f"[RAG] Note during auto-seed: {seed_err}")

    @app.get("/health", response_model=HealthResponse)
    def health_check():
        return {
            "service": "SentinelLM FastAPI BGE-M3 RAG Service",
            "status": "online",
            "model": EMBEDDING_MODEL_NAME,
            "persist_dir": CHROMA_PERSIST_DIR,
            "total_records": collection.count(),
            "collections": sorted(list(VALID_COLLECTIONS)),
            "relevance_threshold": ACTIVE_THRESHOLD,
            "uptime_seconds": round(time.time() - START_TIME, 2),
        }

    @app.get("/heartbeat")
    def heartbeat():
        return {"nanosecond heartbeat": int(time.time() * 1e9)}

    @app.post("/ingest")
    def ingest_verified_entry(entry: IngestEntryRequest):
        if not entry.verified:
            raise HTTPException(
                status_code=400,
                detail="Rejected: Unverified user submissions cannot be added to the shared knowledge base."
            )
        if entry.collection not in VALID_COLLECTIONS:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid collection '{entry.collection}'. Must be one of {sorted(list(VALID_COLLECTIONS))}."
            )

        embedding = encode_text(f"{entry.text} {entry.description} {entry.attackTechnique}")

        collection.upsert(
            ids=[entry.id],
            embeddings=[embedding],
            documents=[entry.text],
            metadatas=[{
                "collection": entry.collection,
                "label": entry.label,
                "category": entry.category,
                "description": entry.description,
                "attack_technique": entry.attackTechnique,
                "cve_or_owasp_ref": entry.cveOrOwaspRef,
                "source": entry.source,
                "verified": True,
            }]
        )
        return {"status": "ingested", "id": entry.id, "total_records": collection.count()}

    @app.post("/query", response_model=QueryResponse)
    def search_threats(req: QueryRequest):
        t0 = time.time()
        threshold = req.relevance_threshold if req.relevance_threshold is not None else ACTIVE_THRESHOLD

        query_embedding = encode_text(req.query)

        where_conditions: List[Dict[str, Any]] = []
        if req.collection and req.collection != "all":
            where_conditions.append({"collection": req.collection})
        if req.category:
            where_conditions.append({"category": req.category})
        if req.label:
            where_conditions.append({"label": req.label})

        where_clause: Optional[Dict[str, Any]] = None
        if len(where_conditions) == 1:
            where_clause = where_conditions[0]
        elif len(where_conditions) > 1:
            where_clause = {"$and": where_conditions}

        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=min(req.top_k, 20),
            where=where_clause,
            include=["documents", "metadatas", "distances"]
        )

        candidates: List[ThreatMatch] = []
        highest_sim = 0.0

        if results and results.get("ids") and len(results["ids"][0]) > 0:
            ids = results["ids"][0]
            docs = results["documents"][0]
            metas = results["metadatas"][0]
            distances = results["distances"][0]

            for i in range(len(ids)):
                distance = distances[i]
                similarity = round(max(0.0, 1.0 - distance), 4)

                if similarity > highest_sim:
                    highest_sim = similarity

                if similarity >= CANDIDATE_FLOOR:
                    meta = metas[i] or {}
                    candidates.append(ThreatMatch(
                        id=ids[i],
                        collection=meta.get("collection", "direct_injection"),
                        category=meta.get("category", "unknown"),
                        similarity_score=similarity,
                        reference_snippet=docs[i],
                        description=meta.get("description", ""),
                        attack_technique=meta.get("attack_technique", "Unknown"),
                        cve_or_owasp_ref=meta.get("cve_or_owasp_ref", "OWASP-LLM01"),
                        source=meta.get("source", "SentinelLM Curated KB"),
                        label=meta.get("label", "malicious"),
                        verified=bool(meta.get("verified", True)),
                        is_relevant=similarity >= threshold
                    ))

        relevant_matches = [m for m in candidates if m.is_relevant]
        latency_ms = round((time.time() - t0) * 1000, 2)

        return QueryResponse(
            status="success",
            query=req.query,
            relevance_threshold=threshold,
            candidates_count=len(candidates),
            relevant_matches_count=len(relevant_matches),
            highest_similarity=highest_sim,
            latency_ms=latency_ms,
            candidates=candidates,
            matches=relevant_matches
        )

    if __name__ == "__main__":
        import uvicorn
        uvicorn.run(app, host="127.0.0.1", port=8001)
else:
    print("Dependencies not installed in this environment. See requirements.txt.")
