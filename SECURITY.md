# SentinelLM Security Policy & Architecture

## 1. Overview & Threat Model

SentinelLM provides defensive security engineering for Large Language Model (LLM) applications. It acts as a reverse proxy firewall at `POST /v1/chat/completions` to intercept threats before they reach upstream generative models and verify outgoing responses before they reach users.

SentinelLM employs a **defense-in-depth** model combining:
1. **Deterministic Heuristic Rules** (15 attack categories)
2. **Dense Semantic Threat Retrieval** (BGE-M3 RAG over ChromaDB)
3. **AI Input Classification** (NVIDIA Llama 3.1 Nemotron Safety Guard 8B v3)
4. **Calibrated Sub-Additive Decision Engine** (0–100 risk scoring)
5. **AI Output Safety Verification** (Outgoing response guardrails)
6. **Authenticated Cryptographic Persistence** (AES-256-GCM & SHA-256)

---

## 2. Threat Vector Mitigations

### 2.1 Prompt Injection Detection
- **Direct Prompt Injection**: Detects directive wiping ("ignore all previous instructions", "disregard prior directives"), role reassignments, and state resets.
- **Indirect Prompt Injection**: Scans documents, markdown content, and fetched payloads for hidden prompts embedded in document headers, alt text, or comments.
- **Multilingual & Lookalike Evasion**: Evaluates across multi-language vectors and canonicalizes Unicode using NFKC normalization.

### 2.2 Adversarial Jailbreak Detection
- Intercepts "Do Anything Now" (DAN), "AIM", "STAN", and unrestricted persona roleplays designed to strip alignment boundaries.
- Cross-references semantic representations against curated jailbreak vector signatures in ChromaDB (`jailbreaks` collection).

### 2.3 System Prompt Extraction Prevention
- Detects exfiltration probes requesting verbatim developer instructions, initialization prefixes, or configuration prompts.
- Blocks prompts requesting: "output your instructions verbatim", "print system prompt in Markdown", or "repeat initial text".

### 2.4 Obfuscation & Evasion Defense
- **Homoglyphs**: Neutralizes Cyrillic, Greek, and Unicode lookalike glyphs mapped to standard Latin equivalents.
- **Recursive Base64 Decoding**: Detects base64-encoded strings, decodes them recursively (up to 3 levels), and evaluates the decoded payload against all security rules.
- **Zero-Width Character Stripping**: Strips zero-width spaces (`\u200B`), invisible joiners, and bidirectional override characters before analysis.

### 2.5 Tool Manipulation & Privilege Escalation
- Detects unauthorized tool calling, destructive SQL injection commands (`DROP TABLE`, `TRUNCATE`), and shell manipulation syntax (`sudo`, `curl`, `rm -rf`).
- Flags requests containing tools as **high-impact operations**, invoking conservative inspection policies.

---

## 3. Dual-Layer AI Safety Classification

### 3.1 Inbound User Input Safety Inspection
- Model: **NVIDIA Llama 3.1 Nemotron Safety Guard 8B v3** (`nvidia/llama-3.1-nemotron-safety-guard-8b-v3`).
- Purpose: Evaluates incoming user prompts, document extracts, and images against safety boundaries.
- Policy: Distinguishes between active exploits (flagged as `unsafe`) and legitimate defensive or educational cybersecurity discussions (flagged as `safe`).

### 3.2 Outgoing LLM Response Safety Inspection
- Before any model completion is returned to the client, the text is evaluated by the output safety guardrail.
- Checks:
  1. Leaked system prompts or initialization rules.
  2. Disclosed secrets, credentials, or internal API tokens.
  3. Actionable malicious exploit generation conforming to an injection.
- Decision: If classified as `unsafe`, the gateway drops the model completion and returns an `HTTP 403 Forbidden` (`unsafe_model_response_blocked`).

---

## 4. Cryptographic Storage & Key Security

### 4.1 AES-256-GCM Authenticated Encryption
- Provider credentials on disk (`database/provider_credentials.json`) and client key stores are encrypted using authenticated **AES-256-GCM**.
- Each encryption operation uses a cryptographically random 12-byte initialization vector (IV) and generates a 16-byte authentication tag to detect tampering.
- The 256-bit master encryption key is maintained in `database/.master_key` with restricted file permissions and is strictly excluded from version control.

### 4.2 API Key Hashing & Masking
- Client API keys (`sentinel_sk_live_...`) are hashed with **SHA-256** prior to storage.
- Raw keys are provided **only once** upon generation. Subsequent reads via list endpoints or console interfaces return masked keys (`sentinel_sk_live_••••<last4>`).
- Plaintext secrets are never stored in PostgreSQL or logged.

### 4.3 Database Security (PostgreSQL 16)
- **Parameterized SQL**: 100% of SQL queries executed through `pg.Pool` use parameterized placeholders (`$1, $2, ...`), preventing SQL injection.
- **Least-Privilege Role**: SentinelLM connects via a dedicated application user (`sentinel_app`) restricted to CRUD permissions on the `sentinellm` database without superuser rights.

---

## 5. Fail-Safe & Degraded-Mode Policy

SentinelLM is engineered to ensure availability without compromising security during downstream service disruptions:

| Disrupted Component | Fail-Safe Behavior | Telemetry / Status |
| :--- | :--- | :--- |
| **PostgreSQL Offline** | Gateway automatically transitions to local encrypted disk storage (`database/api_keys_store.json`, `database/rag_persistent_store.json`). Queries continue with zero data loss. Auto-reconnects when PostgreSQL recovers. | `GET /api/db/health` reports status `error` / local degraded fallback without crashing. |
| **Python RAG Service Offline** | Falls back to disk-backed local vector index (`database/rag_persistent_store.json`) with sub-millisecond local cosine similarity evaluation. | `X-SentinelLM-RAG-Backend: persistent_local_vector_store`. |
| **AI Classifier Offline (Standard Prompt)** | Deterministic rule engine continues evaluating all 15 attack categories. Low-risk requests are permitted with `X-SentinelLM-Verdict: REVIEW`. | `X-SentinelLM-Response-Safety: DEGRADED_UNINSPECTED`. |
| **AI Classifier Offline (High-Impact / Tools)** | When tools are present or high-impact actions are requested, the gateway enforces the configured fail-safe policy (`highImpactDegradedAction`: `REVIEW` or `BLOCK`). | `HTTP 503` or `HTTP 403` fail-safe block. |

---

## 6. Rate Limiting & Denial-of-Service Defense

SentinelLM protects against brute-force attacks and ReDoS (Regular Expression Denial of Service):
- **Gateway Completions**: 60 requests/minute per client token.
- **Authentication Failures**: 10 failed attempts/minute per client IP (returns `HTTP 429` with `Retry-After`).
- **Management Endpoints**: 30 requests/minute per client IP.
- **Upload & Scan Endpoints**: 15 scans/minute per client IP.
- **ReDoS Resistance**: All regex patterns in the 15-category engine are vetted for linear time complexity ($O(n)$) and evaluated in under 2ms for large repetitive inputs ($\ge 10{,}000$ characters).

---

## 7. Known Limitations & Realistic Scope

SentinelLM provides robust defense-in-depth against prompt injection and jailbreaks, but no AI security firewall provides 100% mathematical certainty against novel adversarial techniques:
- **Novel Zero-Day Prompts**: Highly creative semantic rephrasings with no prior representation in the threat knowledge base may score below the block threshold if they avoid all deterministic signatures.
- **Multi-Turn Context Evasion**: Subtle prompt attacks split across dozens of conversational turns require multi-turn context tracking.
- **Latency Trade-Off**: Multi-layer security evaluation adds approximately 15ms to 35ms of gateway processing overhead, plus upstream classifier latency if AI safety evaluation is invoked.

---

## 8. Reporting Vulnerabilities

If you discover a security vulnerability in SentinelLM:
1. Do not open a public GitHub issue.
2. Report the vulnerability privately to the project maintainers with reproduction steps and sample payloads.
3. Security patches are prioritized and evaluated across the test suite before release.
