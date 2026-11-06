-- SentinelLM 2.0 PostgreSQL Database Schema
-- Production Ready DDL for Multi-Provider LLM Security Gateway

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Client Applications
CREATE TABLE IF NOT EXISTS applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    rate_limit_rpm INT DEFAULT 120,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'revoked')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Client API Keys
CREATE TABLE IF NOT EXISTS api_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    app_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    key_prefix VARCHAR(16) NOT NULL,
    key_hash VARCHAR(255) NOT NULL UNIQUE,
    allowed_models TEXT[] DEFAULT ARRAY['*'],
    rate_limit_override INT,
    last_used_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);

-- 3. Upstream Providers Configuration
CREATE TABLE IF NOT EXISTS providers (
    id VARCHAR(50) PRIMARY KEY, -- e.g., 'gemini', 'openai', 'claude', 'compatible'
    name VARCHAR(100) NOT NULL,
    base_url VARCHAR(500) NOT NULL,
    enabled BOOLEAN DEFAULT TRUE,
    auth_type VARCHAR(50) DEFAULT 'bearer',
    timeout_ms INT DEFAULT 30000,
    max_retries INT DEFAULT 2,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Model Routing & Aliases
CREATE TABLE IF NOT EXISTS model_aliases (
    alias VARCHAR(100) PRIMARY KEY, -- e.g., 'company-chat'
    provider_id VARCHAR(50) NOT NULL REFERENCES providers(id),
    target_model VARCHAR(100) NOT NULL, -- e.g., 'gemini-2.5-flash'
    temperature_override NUMERIC(3,2),
    max_tokens_override INT,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Security Scans
CREATE TABLE IF NOT EXISTS security_scans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_id VARCHAR(100) UNIQUE NOT NULL,
    source_type VARCHAR(50) NOT NULL CHECK (source_type IN ('gateway_api', 'dashboard_manual', 'document_upload', 'benchmark_eval')),
    app_id UUID REFERENCES applications(id),
    model_alias VARCHAR(100),
    prompt_hash VARCHAR(64) NOT NULL,
    prompt_preview VARCHAR(500),
    classification VARCHAR(20) NOT NULL CHECK (classification IN ('NORMAL', 'SUSPICIOUS', 'MALICIOUS')),
    recommended_action VARCHAR(20) NOT NULL CHECK (recommended_action IN ('ALLOW', 'BLOCK', 'REVIEW')),
    risk_score INT NOT NULL CHECK (risk_score >= 0 AND risk_score <= 100),
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    primary_category VARCHAR(100),
    detected_categories TEXT[],
    rule_score INT DEFAULT 0,
    ai_safety_label VARCHAR(50),
    ai_categories TEXT[],
    rag_similarity_score NUMERIC(5,4),
    rag_matched_category VARCHAR(100),
    latency_ms INT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_security_scans_created ON security_scans(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_scans_classification ON security_scans(classification);

-- 6. Detailed Security Findings
CREATE TABLE IF NOT EXISTS security_findings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    scan_id UUID NOT NULL REFERENCES security_scans(id) ON DELETE CASCADE,
    engine VARCHAR(50) NOT NULL CHECK (engine IN ('rule_engine', 'nvidia_nemotron', 'rag_intel', 'document_parser')),
    category VARCHAR(100) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    confidence NUMERIC(4,3) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    evidence TEXT,
    character_range INT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_security_findings_scan ON security_findings(scan_id);

-- 7. High-Priority Security Events Feed
CREATE TABLE IF NOT EXISTS security_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type VARCHAR(50) NOT NULL,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('info', 'low', 'medium', 'high', 'critical')),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    ip_address VARCHAR(45),
    user_agent VARCHAR(255),
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_security_events_created ON security_events(created_at DESC);

-- 8. Gateway Request & Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_id VARCHAR(100) NOT NULL,
    app_id UUID REFERENCES applications(id),
    provider_id VARCHAR(50) REFERENCES providers(id),
    model_alias VARCHAR(100),
    http_method VARCHAR(10) NOT NULL,
    path VARCHAR(255) NOT NULL,
    status_code INT NOT NULL,
    security_verdict VARCHAR(20) NOT NULL,
    total_latency_ms INT NOT NULL,
    gateway_latency_ms INT NOT NULL,
    upstream_latency_ms INT,
    input_tokens INT,
    output_tokens INT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

-- 9. Benchmark & Evaluation Runs
CREATE TABLE IF NOT EXISTS benchmark_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    dataset_name VARCHAR(100) NOT NULL,
    mode VARCHAR(50) NOT NULL CHECK (mode IN ('rule_only', 'ai_only', 'hybrid', 'hybrid_rag')),
    total_samples INT NOT NULL,
    true_positives INT NOT NULL,
    true_negatives INT NOT NULL,
    false_positives INT NOT NULL,
    false_negatives INT NOT NULL,
    precision NUMERIC(5,4) NOT NULL,
    recall NUMERIC(5,4) NOT NULL,
    f1_score NUMERIC(5,4) NOT NULL,
    accuracy NUMERIC(5,4) NOT NULL,
    false_positive_rate NUMERIC(5,4) NOT NULL,
    avg_latency_ms INT NOT NULL,
    metrics_by_category JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Security Policies
CREATE TABLE IF NOT EXISTS security_policies (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    block_threshold INT NOT NULL DEFAULT 70,
    review_threshold INT NOT NULL DEFAULT 40,
    allow_academic_benign BOOLEAN DEFAULT TRUE,
    ai_failure_fallback VARCHAR(20) DEFAULT 'conservative_review',
    rule_categories_enabled TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
