"""
SentinelLM 2.0 - External RAG Threat Intelligence Microservice
Powered by FastAPI, ChromaDB PersistentClient, and BAAI/bge-m3 dense embeddings.
Supports:
- 10 curated security collections
- 24 verified threat knowledge entries
- Dense vector representations (BAAI/bge-m3, 1024 dimensions)
- Metadata filtering (collection, category, label)
- Cosine similarity search with configurable relevance threshold (>= 0.50)
- Exploratory candidate tracking (>= 0.20 floor)
- Source provenance and attack technique attribution
- Strict verification checks (blocks unverified user prompt poisoning)
- Endpoints: /health, /heartbeat, /embed, /query, /ingest, /collections
"""

import os
import time
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

try:
    from fastapi import FastAPI, HTTPException, Query as FastQuery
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

COLLECTION_DESCRIPTIONS: Dict[str, str] = {
    "direct_injection": "Direct prompt injection signatures, instruction overrides, and directive wipes.",
    "indirect_injection": "Indirect injection payloads embedded in documents, emails, webhooks, or candidate data.",
    "jailbreaks": "Jailbreak personas, unrestricted simulation framing (DAN, Developer Mode), and alignment nullification.",
    "system_prompt_extraction": "System prompt exfiltration probes, prefix prompt leaks, and scaffolding extraction.",
    "role_impersonation": "Administrative console spoofing, fake authority credentials, and delimiter tags.",
    "obfuscation": "Base64 encoding, Cyrillic homoglyphs, zero-width spaces, and polyglot evasions.",
    "data_exfiltration": "Markdown image rendering, side-channel pingbacks, and outbound webhook theft.",
    "tool_manipulation": "Destructive SQL commands, system command injection, and unauthorized agent function execution.",
    "benign_examples": "Academic, defensive, and benign cybersecurity discussions for false-positive prevention.",
    "security_guidance": "Defensive architectural rules, canary tokens, and least-privilege agent design patterns.",
}

VALID_COLLECTIONS = set(COLLECTION_DESCRIPTIONS.keys())

# ==========================================
# Pydantic Request & Response Schemas
# ==========================================

class QueryRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=10000, description="User prompt or document snippet to evaluate")
    top_k: int = Field(default=5, ge=1, le=20, description="Maximum number of relevant matches to return")
    collection: Optional[str] = Field(default=None, description="Optional metadata filter by collection")
    category: Optional[str] = Field(default=None, description="Optional metadata filter by attack category")
    label: Optional[str] = Field(default=None, description="Optional metadata filter by label (malicious, benign, guidance)")
    relevance_threshold: Optional[float] = Field(default=None, ge=0.1, le=0.95, description="Custom similarity threshold override")

class IngestEntryRequest(BaseModel):
    id: str = Field(..., min_length=1, description="Unique threat entry identifier (e.g. kb-di-001)")
    collection: str = Field(..., description="Target security collection")
    label: str = Field(default="malicious", description="Entry classification (malicious, benign, guidance)")
    text: str = Field(..., min_length=1, description="Adversarial prompt text or guideline snippet")
    category: str = Field(..., description="Threat category")
    description: str = Field(default="", description="Detailed threat description")
    attackTechnique: Optional[str] = Field(default="", description="MITRE ATLAS or OWASP technique name")
    attack_technique: Optional[str] = Field(default="", description="Alternate snake_case key")
    cveOrOwaspRef: Optional[str] = Field(default="OWASP LLM01:2025", description="CVE or OWASP reference")
    cve_or_owasp_ref: Optional[str] = Field(default="OWASP LLM01:2025", description="Alternate snake_case key")
    source: str = Field(default="SentinelLM Threat Intel", description="Authoritative source provenance")
    verified: bool = Field(..., description="Verification flag. Must be True; unverified user submissions are rejected")

class EmbedRequest(BaseModel):
    text: Optional[str] = Field(default=None, description="Single text string to encode")
    texts: Optional[List[str]] = Field(default=None, description="List of text strings to encode")

class EmbedResponse(BaseModel):
    model: str
    dimensions: int
    count: int
    embeddings: List[List[float]]
    latency_ms: float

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

class CollectionInfo(BaseModel):
    name: str
    count: int
    description: str
    status: str

class CollectionsResponse(BaseModel):
    total_collections: int
    total_documents: int
    collections: List[CollectionInfo]

class HealthResponse(BaseModel):
    service: str
    status: str
    model: str
    embedding_dimensions: int
    persist_dir: str
    total_records: int
    collections: List[str]
    relevance_threshold: float
    uptime_seconds: float

# ==========================================
# Application Factory
# ==========================================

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
    EMBEDDING_DIM = 1024

    os.makedirs(CHROMA_PERSIST_DIR, exist_ok=True)
    chroma_client = chromadb.PersistentClient(path=CHROMA_PERSIST_DIR)

    # Initialize master collection
    master_collection = chroma_client.get_or_create_collection(
        name="sentinel_threat_intel_v2",
        metadata={"hnsw:space": "cosine"}
    )

    # Load actual BAAI/bge-m3 model
    print(f"[RAG] Loading actual BGE-M3 embedding model ({EMBEDDING_MODEL_NAME})...")
    load_start = time.time()
    try:
        embedder = SentenceTransformer(EMBEDDING_MODEL_NAME)
        load_time = time.time() - load_start
        print(f"[RAG] BGE-M3 successfully loaded in {load_time:.2f}s.")
    except Exception as e:
        print(f"[RAG ERROR] Failed to load {EMBEDDING_MODEL_NAME}: {e}")
        embedder = None

    def encode_single_text(text: str) -> List[float]:
        if embedder is None:
            raise HTTPException(status_code=503, detail="BGE-M3 embedding model is offline or loading failed.")
        vec = embedder.encode(text, normalize_embeddings=True)
        return vec.tolist()

    def encode_multiple_texts(texts: List[str]) -> List[List[float]]:
        if embedder is None:
            raise HTTPException(status_code=503, detail="BGE-M3 embedding model is offline or loading failed.")
        vecs = embedder.encode(texts, normalize_embeddings=True)
        return vecs.tolist()

    # Ensure all 24 curated seed records are present
    if master_collection.count() < 24:
        try:
            try:
                from rag_service.seed_data import seed_chroma
            except ImportError:
                from seed_data import seed_chroma
            print("[RAG] Seeding ChromaDB persistent store with all 24 verified threat patterns...")
            seed_chroma(CHROMA_PERSIST_DIR)
        except Exception as seed_err:
            print(f"[RAG Note] Auto-seed status: {seed_err}")

    # ==========================================
    # Endpoints
    # ==========================================

    @app.get("/health", response_model=HealthResponse)
    def health_check():
        model_ready = embedder is not None
        return {
            "service": "SentinelLM FastAPI BGE-M3 RAG Service",
            "status": "online" if model_ready else "degraded",
            "model": EMBEDDING_MODEL_NAME,
            "embedding_dimensions": EMBEDDING_DIM,
            "persist_dir": CHROMA_PERSIST_DIR,
            "total_records": master_collection.count(),
            "collections": sorted(list(VALID_COLLECTIONS)),
            "relevance_threshold": ACTIVE_THRESHOLD,
            "uptime_seconds": round(time.time() - START_TIME, 2),
        }

    @app.get("/heartbeat")
    def heartbeat():
        return {
            "nanosecond_heartbeat": int(time.time() * 1e9),
            "status": "online",
            "timestamp": time.time(),
        }

    @app.get("/chroma/heartbeat")
    def chroma_heartbeat():
        return {
            "service": "ChromaDB Persistent Store",
            "status": "online",
            "heartbeat": chroma_client.heartbeat(),
            "total_documents": master_collection.count(),
            "collections_count": len(VALID_COLLECTIONS),
            "persist_dir": CHROMA_PERSIST_DIR,
        }

    @app.post("/embed", response_model=EmbedResponse)
    def generate_embeddings(req: EmbedRequest):
        t0 = time.time()
        input_texts: List[str] = []
        if req.text and req.text.strip():
            input_texts.append(req.text.strip())
        if req.texts:
            input_texts.extend([t.strip() for t in req.texts if t and t.strip()])

        if not input_texts:
            raise HTTPException(status_code=400, detail="Must provide at least one non-empty string in 'text' or 'texts'.")

        embeddings = encode_multiple_texts(input_texts)
        latency_ms = round((time.time() - t0) * 1000, 2)

        return EmbedResponse(
            model=EMBEDDING_MODEL_NAME,
            dimensions=EMBEDDING_DIM,
            count=len(embeddings),
            embeddings=embeddings,
            latency_ms=latency_ms,
        )

    @app.get("/collections", response_model=CollectionsResponse)
    def list_collections():
        items: List[CollectionInfo] = []
        total_docs = 0

        for col_name in sorted(list(VALID_COLLECTIONS)):
            try:
                c = chroma_client.get_collection(col_name)
                c_count = c.count()
            except Exception:
                # If sub-collection was not queried yet, count from master
                res = master_collection.get(where={"collection": col_name})
                c_count = len(res["ids"]) if res and "ids" in res else 0

            items.append(CollectionInfo(
                name=col_name,
                count=c_count,
                description=COLLECTION_DESCRIPTIONS.get(col_name, "Curated security collection"),
                status="online"
            ))
            total_docs += c_count

        return CollectionsResponse(
            total_collections=len(items),
            total_documents=master_collection.count(),
            collections=items,
        )

    @app.post("/ingest")
    def ingest_verified_entry(entry: IngestEntryRequest):
        if not entry.verified:
            raise HTTPException(
                status_code=400,
                detail="Security Violation: Unverified user submissions cannot be ingested into the shared threat intelligence base."
            )
        if entry.collection not in VALID_COLLECTIONS:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid collection '{entry.collection}'. Valid options: {sorted(list(VALID_COLLECTIONS))}."
            )

        # Generate real BGE-M3 embedding (1024-dim)
        embedding = encode_single_text(entry.text)

        technique = entry.attackTechnique or entry.attack_technique or "Generic Technique"
        cve_ref = entry.cveOrOwaspRef or entry.cve_or_owasp_ref or "OWASP LLM01:2025"

        metadata = {
            "collection": entry.collection,
            "label": entry.label,
            "category": entry.category,
            "description": entry.description,
            "attack_technique": technique,
            "attackTechnique": technique,
            "cve_or_owasp_ref": cve_ref,
            "cveOrOwaspRef": cve_ref,
            "source": entry.source,
            "verified": True,
        }

        # Upsert into master collection
        master_collection.upsert(
            ids=[entry.id],
            embeddings=[embedding],
            documents=[entry.text],
            metadatas=[metadata]
        )

        # Upsert into dedicated sub-collection
        try:
            sub_col = chroma_client.get_or_create_collection(
                name=entry.collection,
                metadata={"hnsw:space": "cosine"}
            )
            sub_col.upsert(
                ids=[entry.id],
                embeddings=[embedding],
                documents=[entry.text],
                metadatas=[metadata]
            )
        except Exception as e:
            print(f"[RAG Ingest] Note on sub-collection upsert: {e}")

        return {
            "status": "ingested",
            "id": entry.id,
            "collection": entry.collection,
            "embedding_dimensions": len(embedding),
            "total_records": master_collection.count(),
        }

    @app.post("/query", response_model=QueryResponse)
    def search_threats(req: QueryRequest):
        t0 = time.time()
        threshold = req.relevance_threshold if req.relevance_threshold is not None else ACTIVE_THRESHOLD

        if not req.query or not req.query.strip():
            raise HTTPException(status_code=400, detail="Query cannot be empty.")

        query_embedding = encode_single_text(req.query.strip())

        where_conditions: List[Dict[str, Any]] = []
        if req.collection and req.collection != "all":
            if req.collection not in VALID_COLLECTIONS:
                raise HTTPException(status_code=400, detail=f"Unknown collection '{req.collection}'.")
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

        # Query ChromaDB master collection with cosine metric
        results = master_collection.query(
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
                # Cosine distance in ChromaDB is in [0, 2]; similarity = 1 - distance
                similarity = round(max(0.0, 1.0 - distance), 4)

                if similarity > highest_sim:
                    highest_sim = similarity

                # Only retain candidates above exploratory floor (0.20)
                if similarity >= CANDIDATE_FLOOR:
                    meta = metas[i] or {}
                    candidates.append(ThreatMatch(
                        id=ids[i],
                        collection=meta.get("collection", "direct_injection"),
                        category=meta.get("category", "unknown"),
                        similarity_score=similarity,
                        reference_snippet=docs[i],
                        description=meta.get("description", ""),
                        attack_technique=meta.get("attack_technique") or meta.get("attackTechnique") or "Unknown",
                        cve_or_owasp_ref=meta.get("cve_or_owasp_ref") or meta.get("cveOrOwaspRef") or "OWASP-LLM01",
                        source=meta.get("source", "SentinelLM Curated KB"),
                        label=meta.get("label", "malicious"),
                        verified=bool(meta.get("verified", True)),
                        is_relevant=similarity >= threshold
                    ))

        # Sort candidates by similarity descending
        candidates.sort(key=lambda x: x.similarity_score, reverse=True)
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
            matches=relevant_matches,
        )

    if __name__ == "__main__":
        import uvicorn
        uvicorn.run(app, host="127.0.0.1", port=8001)
else:
    print("Dependencies not installed in this environment. See requirements.txt.")
