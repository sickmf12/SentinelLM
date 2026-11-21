# SentinelLM Architecture & Technical Specification

## 1. System Overview

**SentinelLM 2.0** is an independent security gateway positioned between external client applications and Large Language Model (LLM) providers. It provides automated prompt injection detection, jailbreak prevention, multimodal document threat analysis, and RAG-based threat intelligence.

```mermaid
graph TD
    Client[External Client / Dashboard] -->|HTTP /v1/chat/completions or /api/scans| Gateway[SentinelLM Ingress Gateway]
    
    subgraph GatewayCore [SentinelLM Security Core]
        Auth[API Key & Client Authentication] --> Norm[Request Normalization & Context Builder]
        Norm --> Pre[Content Preprocessor: Unicode, Base64, Homoglyphs]
        
        Pre --> RuleEng[Deterministic Rule Engine: 15 Attack Vectors]
        Pre --> RAGClient[RAG Threat Intelligence Service]
        Pre --> Nemotron[NVIDIA Nemotron 3.5 Content Safety NIM]
        Pre --> SafetyGuard[NVIDIA Llama 3.1 Nemotron Safety Guard 8B v3]
        
        RuleEng --> Decision[Calibrated Policy & Decision Engine]
        RAGClient --> Decision
        Nemotron --> Decision
        SafetyGuard --> Decision
        
        Decision --> PolicyCheck{Verdict Policy}
    end
    
    PolicyCheck -->|MALICIOUS / BLOCK| BlockResponse[403 Security Exception: Incident Logged]
    PolicyCheck -->|REVIEW| ReviewQueue[Security Review Queue / Flagged Response]
    PolicyCheck -->|NORMAL / ALLOW| Router[Provider Adapter Router]
    
    subgraph UpstreamProviders [Configured Upstream Providers]
        Router -->|nvidia-chat| NvidiaLightning[NVIDIA Nemotron 3.5 Lightning 30B NIM]
        Router -->|nvidia-nemotron-70b| NvidiaNemotron70B[NVIDIA Llama 3.1 Nemotron 70B NIM]
        Router -->|compatible-*| CompatibleAdapter[OpenAI-Compatible / Local Endpoint]
    end
    
    NvidiaLightning --> OutInspect[Response & Tool Call Inspector]
    NvidiaNemotron70B --> OutInspect
    CompatibleAdapter --> OutInspect
    
    OutInspect --> AuditStore[(PostgreSQL Dual-Mode / Encrypted Disk Fallback Telemetry)]
    AuditStore --> ClientResponse[Sanitized Upstream Completion to Client]
```

---

## 2. Request Flow Lifecycle

The SentinelLM pipeline processes every request through an end-to-end deterministic + AI multi-layer pipeline:

```mermaid
sequenceDiagram
    autonumber
    actor App as External Application
    participant GW as SentinelLM Gateway
    participant Rule as Rule Engine (15 Categories)
    participant RAG as Threat Intel RAG (ChromaDB / BGE-M3)
    participant NIM as NVIDIA Safety Classifiers
    participant Policy as Decision Engine
    participant LLM as NVIDIA Upstream (Nemotron 3.5 Lightning)
    participant DB as Audit & Security Telemetry

    App->>GW: POST /v1/chat/completions (model: "nvidia-chat", messages)
    GW->>GW: Authenticate Bearer API Key & Validate Schema
    GW->>GW: Normalize Messages & Parse Multi-modal / Document Contents
    
    par Parallel Security Analysis
        GW->>Rule: Evaluate 15 Heuristic & Structural Attack Categories
        GW->>RAG: Semantic Similarity Search against Threat Knowledge Base
        GW->>NIM: Query Content Safety NIM with Custom Policy
    end
    
    Rule-->>Policy: Rule Findings & Severity Scores
    RAG-->>Policy: Matched Threat Signatures & Similarity Distance
    NIM-->>Policy: Safety Label, Violation Categories & Model Confidence
    
    Policy->>Policy: Compute Calibrated Risk Score (0-100) & Assign Classification
    
    alt Classification == MALICIOUS (or High Risk SUSPICIOUS with strict policy)
        Policy-->>GW: Action: BLOCK (Risk: 92, Category: direct_prompt_injection)
        GW->>DB: Record Security Threat Event & Block Audit
        GW-->>App: HTTP 403 Forbidden (SentinelLM Security Violation Report)
    else Classification == NORMAL (or ALLOW policy)
        Policy-->>GW: Action: ALLOW (Risk: 4, Category: none)
        GW->>LLM: Forward Normalized Prompt to Resolved Model Adapter
        LLM-->>GW: Stream / JSON Completion Response
        GW->>GW: Inspect Response for Data Leaks / Unsafe Tool Outputs
        GW->>DB: Log Gateway Telemetry (Latency, Tokens, Security Hash)
        GW-->>App: HTTP 200 OK (OpenAI-compatible Completion)
    end
```

---

## 3. Database Schema (PostgreSQL)

See `database/schema.sql` for complete DDL tables:
- `applications`: Registered client applications and rate limits
- `api_keys`: Hashed API credentials and allowed provider scopes
- `providers`: Upstream LLM providers (NVIDIA, Compatible)
- `model_aliases`: Routing mappings (e.g., `company-chat` -> `nvidia-chat`)
- `security_scans`: Real-time scan records with risk score and verdict
- `security_findings`: Individual rule and AI findings per scan
- `security_events`: High-priority incident feed and anomaly alerts
- `audit_logs`: Gateway request/response telemetry and provider latency
- `benchmark_runs`: Test Lab evaluation performance benchmarks

---

## 4. Multi-NVIDIA Architectural Separation

SentinelLM enforces strict isolation between safety evaluation and upstream completion:

1. **Safety Classifier NIM**: `nvidia/nemotron-3.5-content-safety`
   - Ingress security classifier NIM.
   - Evaluates prompts against custom safety policies for injection, harassment, hate, and violence.
   - Operates in degraded fallback mode (deterministic rules + RAG threat vectors) when unconfigured or offline.
2. **Additional Safety Classifier NIM**: `nvidia/llama-3.1-nemotron-safety-guard-8b-v3`
   - Secondary safety classifier guardrail specializing in jailbreaks and policy boundary evasions.
3. **Primary Fast Generation Model**: `nvidia/nemotron-3.5-lightning-30b-a3b`
   - Model alias: `nvidia-chat`.
   - High-throughput response generation for real-time applications.
4. **Reasoning Upstream Generator**: `nvidia/llama-3.1-nemotron-70b-instruct`
   - Model alias: `nvidia-nemotron-70b`.
   - Advanced reasoning and tool interaction capabilities.
5. **Development Environment**:
   - Google AI Studio is our development and evaluation environment, not a required runtime gateway provider.
   - OpenAI and Anthropic integrations have been removed.

---

## 5. Storage Dual-Mode & High Availability

SentinelLM incorporates automatic dual-mode persistence:
- **PostgreSQL Connection**: Configured via `DATABASE_URL`. Automatically initializes schemas, executes parameterised queries, and masks connection credentials.
- **Local Fallback Mode**: If PostgreSQL is unconfigured or unreachable, the gateway falls back immediately to encrypted disk-backed JSON storage (`database/api_keys_store.json`, `database/rag_persistent_store.json`), ensuring zero-downtime operation without data loss. Key files are encrypted on disk with AES-256-GCM.

