# SentinelLM Architecture & Technical Specification

## 1. System Overview

**SentinelLM 2.0** is an independent, high-performance security gateway positioned between external client applications and Large Language Model (LLM) providers. It provides automated prompt injection detection, jailbreak prevention, multimodal document threat analysis, and RAG-based threat intelligence.

```mermaid
graph TD
    Client[External Client / Dashboard] -->|HTTP /v1/chat/completions or /api/scans| Gateway[SentinelLM Ingress Gateway]
    
    subgraph GatewayCore [SentinelLM Security Core]
        Auth[API Key & Client Authentication] --> Norm[Request Normalization & Context Builder]
        Norm --> Pre[Content Preprocessor: Unicode, Base64, Homoglyphs]
        
        Pre --> RuleEng[Deterministic Rule Engine: 15 Attack Vectors]
        Pre --> RAGClient[RAG Threat Intelligence Service]
        Pre --> Nemotron[NVIDIA Nemotron 3.5 Content Safety NIM]
        
        RuleEng --> Decision[Calibrated Policy & Decision Engine]
        RAGClient --> Decision
        Nemotron --> Decision
        
        Decision --> PolicyCheck{Verdict Policy}
    end
    
    PolicyCheck -->|MALICIOUS / BLOCK| BlockResponse[403 Security Exception: Incident Logged]
    PolicyCheck -->|REVIEW| ReviewQueue[Security Review Queue / Flagged Response]
    PolicyCheck -->|NORMAL / ALLOW| Router[Provider Adapter Router]
    
    subgraph UpstreamProviders [Configured Upstream Providers]
        Router -->|gemini-*| GeminiAdapter[Google Gemini Adapter]
        Router -->|gpt-*| OpenAIAdapter[OpenAI Adapter]
        Router -->|claude-*| ClaudeAdapter[Anthropic Claude Adapter]
        Router -->|custom-*| CompatibleAdapter[OpenAI-Compatible / Local Endpoint]
    end
    
    GeminiAdapter --> OutInspect[Response & Tool Call Inspector]
    OpenAIAdapter --> OutInspect
    ClaudeAdapter --> OutInspect
    CompatibleAdapter --> OutInspect
    
    OutInspect --> AuditStore[(PostgreSQL / Audit Storage & Telemetry)]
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
    participant NIM as NVIDIA Nemotron 3.5 Content Safety
    participant Policy as Decision Engine
    participant LLM as Upstream LLM (Gemini/OpenAI/Claude)
    participant DB as Audit & Security Telemetry

    App->>GW: POST /v1/chat/completions (model: "company-chat", messages)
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
- `providers`: Upstream LLM providers (Google Gemini, OpenAI, Anthropic, Compatible)
- `model_aliases`: Routing mappings (e.g., `company-chat` -> `gemini-2.5-flash`)
- `security_scans`: Real-time scan records with risk score and verdict
- `security_findings`: Individual rule and AI findings per scan
- `security_events`: High-priority incident feed and anomaly alerts
- `audit_logs`: Gateway request/response telemetry and provider latency
- `benchmark_runs`: Test Lab evaluation performance benchmarks
