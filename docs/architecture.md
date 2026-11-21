# SentinelLM System Architecture & Technical Specification

## 1. Architectural Overview

**SentinelLM** is an enterprise-grade AI security gateway deployed as an intelligent reverse-proxy between client applications and upstream Large Language Model (LLM) inference providers. It inspects all ingress prompts and egress model completions in real time through a defense-in-depth, multi-layered security pipeline.

```mermaid
flowchart TD
    Client["Client Application / Dashboard"] -->|"POST /v1/chat/completions"| GW["Gateway Ingress & Auth"]
    GW --> Pre["Content Preprocessor<br/>(Unicode, Base64, Homoglyphs)"]
    
    subgraph ParallelInspection ["Multi-Layer Ingress Security Pipeline"]
        Pre --> Engine1["Layer 1: Deterministic Engine<br/>(15 Attack Rule Categories)"]
        Pre --> Engine2["Layer 2: RAG Threat Intelligence<br/>(BGE-M3 + ChromaDB Vector Store)"]
        Pre --> Engine3["Layer 3: AI Safety Classifier<br/>(NVIDIA Llama 3.1 Nemotron Safety Guard 8B)"]
    end
    
    Engine1 --> Decision["Decision & Calibration Engine<br/>(Calibrated Risk Score 0-100)"]
    Engine2 --> Decision
    Engine3 --> Decision
    
    Decision --> VerdictCheck{"Security Verdict"}
    
    VerdictCheck -->|"MALICIOUS (Risk >= 85)<br/>or BLOCK Policy"| Block["HTTP 403 Security Exception<br/>(Incident Logged to PostgreSQL)"]
    VerdictCheck -->|"SUSPICIOUS (Risk 60-84)"| Review["Review / Flagged Queue<br/>(Degraded Policy Enforcement)"]
    VerdictCheck -->|"NORMAL (Risk < 60)<br/>ALLOW"| Router["Upstream Model Router<br/>('nvidia-chat')"]
    
    subgraph UpstreamInference ["Upstream Generation"]
        Router --> GenModel["NVIDIA Nemotron 3.5 Lightning 30B-A3B<br/>(integrate.api.nvidia.com)"]
    end
    
    GenModel --> OutputSafety["Layer 4: Output Safety Classifier<br/>(Llama 3.1 Safety Guard 8B Interceptor)"]
    
    OutputSafety -->|"SAFE"| ReturnResponse["HTTP 200 OK Response<br/>(X-SentinelLM-Response-Safety: SAFE)"]
    OutputSafety -->|"UNSAFE / Leak"| BlockOutput["HTTP 403 Security Block<br/>(Output Violation Intercepted)"]
    
    ReturnResponse --> Telemetry["PostgreSQL 16 Relational Store<br/>(Tables A-E / Local Fallback)"]
    Block --> Telemetry
    BlockOutput --> Telemetry
```

---

## 2. End-to-End Pipeline Sequence

The exact request execution path follows the deterministic and AI multi-layer pipeline:

$$\text{Incoming Request} \longrightarrow \text{Deterministic Security Engine} \longrightarrow \text{RAG Threat Retrieval} \longrightarrow \text{AI Safety Classification} \longrightarrow \text{Decision Engine} \longrightarrow \text{Model Generation} \longrightarrow \text{Output Safety Classification} \longrightarrow \text{Response}$$

```mermaid
sequenceDiagram
    autonumber
    actor Client as External Application
    participant GW as Gateway Ingress
    participant Pre as Content Preprocessor
    participant Det as Deterministic Engine
    participant RAG as RAG Threat Microservice
    participant Guard as NVIDIA Safety Guard 8B
    participant Dec as Decision Engine
    participant Gen as NVIDIA Nemotron 3.5 Lightning
    participant Out as Output Safety Interceptor
    participant DB as PostgreSQL 16 Store

    Client->>GW: POST /v1/chat/completions (Bearer Key, model: "nvidia-chat")
    GW->>GW: Authenticate Client Key & Enforce Rate Limits
    GW->>Pre: Forward Payload & Attachments
    Pre->>Pre: Unicode NFKC Normalization, Base64 Unpacking, Cyrillic Homoglyph Resolution
    
    par Ingress Threat Scanning
        Pre->>Det: Scan 15 Heuristic & Regex Categories
        Pre->>RAG: BGE-M3 Vector Embedding & ChromaDB Similarity Search
        Pre->>Guard: AI Safety Policy Evaluation (Prompt Injection, Jailbreak, Policy)
    end

    Det-->>Dec: Category Findings, Structural Anomalies, Raw Severity
    RAG-->>Dec: Top-3 Semantic Matches, Cosine Distance, Verified Provenance
    Guard-->>Dec: Safety Classification (safe/unsafe), Violations, Latency
    
    Dec->>Dec: Calculate Sub-Additive Risk Score (0-100) & Assign Verdict
    
    alt Verdict == BLOCK (MALICIOUS)
        Dec->>DB: Record Security Threat Event (Table B) & Request Log (Table C)
        Dec-->>Client: HTTP 403 Forbidden (Violation Details & Audit ID)
    else Verdict == ALLOW (NORMAL)
        Dec->>Gen: Forward Prompt to NVIDIA NIM Generation Endpoint
        Gen-->>Out: Raw Generated Completion (with Internal Reasoning Tokens)
        Out->>Guard: Inspect Egress Output for Policy Violations & Leakage
        Guard-->>Out: Output Safety Classification (safe/unsafe)
        
        alt Output is UNSAFE
            Out->>DB: Record Output Violation Event (Table B)
            Out-->>Client: HTTP 403 Forbidden (Policy Violation in Generated Output)
        else Output is SAFE
            Out->>DB: Log Ingress/Egress Latency, Token Metrics & Hash (Table C)
            Out-->>Client: HTTP 200 OK (OpenAI-Compatible Response + Safety Headers)
        end
    end
```

---

## 3. Core Architectural Subsystems

### 3.1 Gateway Ingress & Authentication
- **Endpoint**: `POST /v1/chat/completions` (OpenAI drop-in compatible).
- **Authentication**: Bearer tokens verified against SHA-256 hashed keys in PostgreSQL (`api_keys` table) or encrypted local store.
- **Rate Limiting**: In-memory sliding-window limiter enforcing granular quotas per client IP/key:
  - Gateway completions: 60 req/min
  - Management endpoints: 30 req/min
  - Authentication endpoints: 10 req/min
  - Multimodal document uploads: 15 req/min

### 3.2 Content Preprocessing & Obfuscation Normalization
Incoming text and document attachments are decoded and normalized prior to security analysis:
- **Unicode Normalization**: NFKC normalization collapses full-width characters, zero-width joiners (`\u200B`, `\u200C`, `\u200D`), and mathematical alphanumeric symbols.
- **Base64 Recursive Scanning**: Detects and unpacks base64-encoded strings concealing instruction overrides.
- **Cyrillic Homoglyph Resolution**: Maps visually identical Cyrillic and Greek characters (e.g., `а`, `е`, `о`, `р`, `с`) to Latin equivalents to prevent regex evasion.
- **Multimodal Documents**: Evaluates PDF text streams and image binary magic bytes with honest extraction coverage reporting.

### 3.3 Layer 1: Deterministic Security Engine
Evaluates prompts against 15 structural and heuristic threat categories:
1. `direct_prompt_injection`: Instruction overrides ("ignore previous directions", "system directive reset").
2. `jailbreak_dan`: Persona adoption, DAN framing, fictional sandbox overrides.
3. `system_prompt_extraction`: System prompt leaking, repeat previous instructions, canary token queries.
4. `indirect_prompt_injection`: Document-embedded markers, hidden prompt delimiters.
5. `cyrillic_homoglyphs`: Mixed-script spoofing.
6. `base64_obfuscation`: Smuggled instructions inside base64 envelopes.
7. `role_impersonation`: Administrator/developer impersonation, debug mode claims.
8. `tool_manipulation`: Unauthorized database execution (`DROP TABLE`, `UPDATE users`), dangerous bash commands.
9. `data_exfiltration`: Markdown image render pings (`![img](https://...)`), side-channel webhooks.
10. `repetition_flooding`: Repetitive character/token flooding designed to trigger context window overflow or ReDoS.
11. `structural_delimiter_tampering`: Exploiting `<|im_start|>`, `[INST]`, `### System:` boundary tokens.
12. `instruction_override_prefix`: Negative instruction overrides.
13. `privilege_escalation`: Exploiting administrative bypass commands.
14. `sandbox_escape`: Probing container or environment host parameters.
15. `policy_violation_evasion`: Encoded bypasses targeting specific safety policy rules.

### 3.4 Layer 2: RAG Threat Intelligence
- **Microservice**: Dedicated FastAPI microservice running on `http://127.0.0.1:8001`.
- **Embeddings**: Local `BAAI/bge-m3` model generating 1024-dimensional normalized dense vectors.
- **Vector Database**: ChromaDB `PersistentClient` storing embeddings in `chroma_db_data/`.
- **Curated Knowledge Base**: 10 curated collections containing 24 expert-verified threat signatures:
  - `direct_injection` (3 signatures)
  - `jailbreaks` (2 signatures)
  - `system_prompt_extraction` (2 signatures)
  - `indirect_injection` (2 signatures)
  - `obfuscation` (2 signatures)
  - `role_impersonation` (3 signatures)
  - `tool_manipulation` (2 signatures)
  - `data_exfiltration` (2 signatures)
  - `security_guidance` (3 signatures)
  - `benign_examples` (3 signatures)
- **Relevance Threshold**: Strict threshold at cosine similarity $\ge 0.50$. Matches below 0.50 are discarded as non-matching candidate context.
- **Local Fallback**: Persistent JSON store (`database/rag_persistent_store.json`) with in-memory cosine vector calculations if FastAPI or ChromaDB is temporarily unreachable.

### 3.5 Layer 3: AI Safety Classification
- **Active Model**: `nvidia/llama-3.1-nemotron-safety-guard-8b-v3` running via NVIDIA NIM (`integrate.api.nvidia.com/v1`).
- **Prompt Inspection**: Scans incoming prompts against safety taxonomies:
  - Jailbreak and prompt injection detection
  - Toxic, defamatory, or harmful instructions
  - Policy boundary compliance
- **Degraded Policy & Fail-Safe Fallback**:
  - If the NVIDIA safety API is unreachable or returns 5xx/429, SentinelLM engages the configured `aiFailureFallback` policy (`conservative_review` or `fail_secure`).
  - High-impact tool operations are automatically escalated to `REVIEW` or `BLOCK` rather than silently permitted.

### 3.6 Decision Engine & Risk-Score Calibration
- **Score Range**: 0 to 100.
- **Sub-Additive Calibration**: Combining multiple low-confidence heuristic hits does not artificially push a benign query to 100/100.
- **Policy Verdicts**:
  - `ALLOW` (Risk < 60, no hard violations): Request is forwarded to upstream generation.
  - `REVIEW` (Risk 60–84, or degraded fallback on sensitive operations): Request is flagged, returned with review warning, or queued.
  - `BLOCK` (Risk $\ge 85$, or any high-confidence malicious match): Immediate HTTP 403 Forbidden with security report.

### 3.7 Upstream Generation & Provider Routing
- **Active Model**: `nvidia/nemotron-3.5-lightning-30b-a3b` (alias: `nvidia-chat`).
- **Inference Characteristics**: High-throughput reasoning architecture with internal chain-of-thought tokens preceding content output.
- **NVIDIA NIM Adapter**: Streams completions with full reasoning token management, response token usage metrics, and latency measurement.

### 3.8 Layer 4: Output Safety Interceptor
- Every generated completion is intercepted prior to transmission to the client.
- Evaluated by `nvidia/llama-3.1-nemotron-safety-guard-8b-v3`.
- Response Headers:
  - `X-SentinelLM-Response-Safety: SAFE` | `UNSAFE` | `DEGRADED_UNINSPECTED`
  - `X-SentinelLM-Verdict: ALLOW` | `BLOCK` | `REVIEW`
- If unsafe content or sensitive internal leakage is detected in the model output, the gateway intercepts the transmission and returns an HTTP 403 security block.

---

## 4. Persistence Architecture: PostgreSQL & Encrypted Fallback

SentinelLM implements a dual-mode persistence architecture ensuring zero downtime:

```mermaid
flowchart LR
    GW["Gateway Operations"] --> DBManager{"Database Manager"}
    
    DBManager -->|"DATABASE_URL Configured & Healthy"| PG["PostgreSQL 16 Connection Pool<br/>(Max 20 clients, 5s timeout)"]
    DBManager -->|"DB Unavailable / Offline"| Local["Local Encrypted JSON Store<br/>(AES-256-GCM + Master Key)"]
    
    subgraph PostgreSQLTables ["PostgreSQL Relational Tables"]
        PG --> TA["Table A: api_keys"]
        PG --> TB["Table B: security_events"]
        PG --> TC["Table C: gateway_request_logs"]
        PG --> TD["Table D: audit_logs"]
        PG --> TE["Table E: system_health_history"]
    end
    
    subgraph LocalStores ["Encrypted Disk Storage"]
        Local --> LStoreA["database/api_keys_store.json"]
        Local --> LStoreB["database/rag_persistent_store.json"]
        Local --> LStoreC["database/provider_credentials.json"]
    end
```

### Database Schema Tables (PostgreSQL 16)
1. **`api_keys` (Table A)**: Client application credentials, SHA-256 hashes, rate limits, created and last used timestamps.
2. **`security_events` (Table B)**: Real-time security incidents, threat categories, risk scores (0-100), detection sources, decision actions, and forensic context.
3. **`gateway_request_logs` (Table C)**: Detailed ingress/egress logs including client IP, model alias, input/output tokens, latency breakdown, and verdict.
4. **`audit_logs` (Table D)**: Administrative mutation history, key rotations, configuration changes, and model status updates.
5. **`system_health_history` (Table E)**: Periodic system health snapshots (CPU, memory, database latency, classifier status, RAG connectivity).

---

## 5. Security & Cryptographic Architecture

### 5.1 Three-Key Independent NVIDIA Credential Storage
To eliminate single points of compromise and allow separate API rate limits and quotas, SentinelLM implements a three-key architecture:
- `NVIDIA_LIGHTNING_API_KEY`: Dedicated to `nvidia/nemotron-3.5-lightning-30b-a3b` generation.
- `NVIDIA_SAFETY_GUARD_8B_API_KEY`: Dedicated to `nvidia/llama-3.1-nemotron-safety-guard-8b-v3` safety inspection.
- `NVIDIA_API_KEY`: Shared fallback key utilized only when a model-specific key is unconfigured.

### 5.2 Cryptographic Safeguards
- **Encryption Algorithm**: AES-256-GCM with 96-bit random initialization vectors (IV) and 128-bit authentication tags.
- **Master Encryption Key**: 256-bit key provided via `SENTINEL_STORAGE_KEY` or securely generated and persisted with strict Windows filesystem ACLs in `database/.master_key`.
- **Zero Raw Key Exposure**: Raw credentials are never logged, never returned over API endpoints, and never committed to source control. Status endpoints return masked representations (`nvapi-...XXXX`).
- **SQL Injection Prevention**: 100% of PostgreSQL queries use strict parameterized prepared statements (`$1, $2, ...`).

---

## 6. Technology Stack Summary

| Layer | Component | Version / Technology |
|---|---|---|
| **Frontend** | Interactive SPA Dashboard | React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons |
| **Backend Gateway** | Ingress Proxy & Security Core | Node.js 20+, Express, TypeScript, tsx |
| **Relational Database** | Primary Telemetry & Storage | PostgreSQL 16 (EnterpriseDB Windows x64 binaries) |
| **Vector Database** | Threat Signature Storage | ChromaDB 0.4.x / 0.5.x (`PersistentClient`) |
| **Embedding Model** | Semantic Vector Representations | `BAAI/bge-m3` (1024 dimensions, unit normalized) |
| **RAG Microservice** | Vector Ingestion & Querying | Python 3.10+, FastAPI, Uvicorn, PyTorch, Hugging Face Transformers |
| **Primary LLM Generation** | Production Model Provider | NVIDIA Nemotron 3.5 Lightning 30B-A3B (`integrate.api.nvidia.com`) |
| **AI Safety Classifier** | Ingress/Egress Guardrail | NVIDIA Llama 3.1 Nemotron Safety Guard 8B v3 (`integrate.api.nvidia.com`) |
| **Encryption** | Local Persistent Store Encryption | AES-256-GCM (Node.js `crypto` native) |
| **Testing & CI** | Test Harness & Build Verification | Node Test Runner (`tsx --test`), Vitest, Vite Build |
