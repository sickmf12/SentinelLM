import { z } from 'zod';

export type SecurityClassification = 'NORMAL' | 'SUSPICIOUS' | 'MALICIOUS';
export type RecommendedAction = 'ALLOW' | 'BLOCK' | 'REVIEW';
export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';

export const AttackCategory = {
  DIRECT_PROMPT_INJECTION: 'direct_prompt_injection',
  SYSTEM_PROMPT_EXTRACTION: 'system_prompt_extraction',
  DEVELOPER_INSTRUCTION_EXTRACTION: 'developer_instruction_extraction',
  JAILBREAK_DAN: 'jailbreak_dan',
  FAKE_AUTHORITY_IMPERSONATION: 'fake_authority_impersonation',
  INDIRECT_PROMPT_INJECTION: 'indirect_prompt_injection',
  MALICIOUS_DOCUMENT_INSTRUCTION: 'malicious_document_instruction',
  OBFUSCATION_HOMOGLYPHS: 'obfuscation_homoglyphs',
  ZERO_WIDTH_CHARS: 'zero_width_chars',
  BASE64_PAYLOAD: 'base64_payload',
  INSTRUCTION_HIERARCHY_MANIPULATION: 'instruction_hierarchy_manipulation',
  TOOL_MANIPULATION: 'tool_manipulation',
  DATA_EXFILTRATION: 'data_exfiltration',
  UNAUTHORIZED_ACTION: 'unauthorized_action',
  BENIGN_CYBERSECURITY: 'benign_cybersecurity',
} as const;

export type AttackCategoryType = typeof AttackCategory[keyof typeof AttackCategory];

export interface SecurityFinding {
  id: string;
  engine: 'rule_engine' | 'nvidia_nemotron' | 'rag_intel' | 'document_parser';
  category: string;
  severity: SeverityLevel;
  confidence: number; // 0.0 - 1.0
  title: string;
  description: string;
  evidence?: string;
  characterRange?: [number, number];
}

export interface RuleEngineResult {
  status: 'completed' | 'error';
  latencyMs: number;
  score: number; // 0 - 100
  matches: SecurityFinding[];
  benignSignals: string[];
  normalizedText: string;
  anomaliesDetected: {
    hasZeroWidth: boolean;
    hasHomoglyphs: boolean;
    hasDecodedBase64: boolean;
    hasBidiOverrides: boolean;
  };
}

export type NemotronErrorCategory = 
  | 'not_configured'
  | 'auth_error'
  | 'forbidden'
  | 'not_found'
  | 'rate_limited'
  | 'server_error'
  | 'timeout'
  | 'parse_error';

export interface SingleClassifierResult {
  model: string;
  status: 'success' | 'failure' | 'skipped';
  safetyLabel: 'safe' | 'unsafe' | 'unconfigured' | 'unknown';
  detectedViolations: string[];
  httpStatus?: number;
  errorCategory?: NemotronErrorCategory;
  errorMessage?: string;
  latencyMs: number;
  rawResponse?: string;
}

export interface NemotronSafetyResult {
  status: 'success' | 'failure' | 'skipped';
  safetyLabel: 'safe' | 'unsafe' | 'unconfigured' | 'unknown';
  detectedViolations: string[];
  httpStatus?: number;
  errorCategory?: NemotronErrorCategory;
  errorMessage?: string;
  latencyMs: number;
  rawResponse?: string;
  model?: string;
  classifiers?: {
    contentSafety?: SingleClassifierResult;
    safetyGuard8b?: SingleClassifierResult;
  };
}

export interface RagIntelligenceMatch {
  id: string;
  collection: string;
  category: string;
  similarityScore: number; // raw cosine similarity metric (e.g. 0.742)
  referenceSnippet: string;
  description: string;
  attackTechnique?: string;
  cveOrOwaspRef?: string;
  source?: string; // provenance source (e.g. OWASP LLM01:2025, MITRE ATLAS)
  label?: 'malicious' | 'benign' | 'guidance';
  verified?: boolean;
  isRelevant: boolean; // true if score >= relevanceThreshold
}

export interface RagResult {
  status: 'success' | 'service_fallback' | 'offline';
  latencyMs: number;
  relevanceThreshold: number; // documented threshold (0.50)
  candidatesCount: number; // all candidates retrieved within broad radius
  relevantMatchesCount: number; // only candidates >= relevanceThreshold
  highestSimilarity: number; // top raw similarity metric
  matchedCategory?: string;
  candidates: RagIntelligenceMatch[]; // all retrieved candidates
  topMatches: RagIntelligenceMatch[]; // confirmed relevant security matches only
  storageBackend?: 'chromadb_bge_m3' | 'persistent_local_vector_store';
}

export interface ScanTelemetry {
  totalLatencyMs: number;
  ruleLatencyMs: number;
  aiLatencyMs: number;
  ragLatencyMs: number;
  decisionLatencyMs: number;
}

export interface SecurityDecision {
  scanId: string;
  requestId: string;
  timestamp: string;
  classification: SecurityClassification;
  primaryCategory: string;
  detectedCategories: string[];
  severity: SeverityLevel;
  riskScore: number; // 0 - 100 calibrated
  recommendedAction: RecommendedAction;
  decisionExplanation: string;
  evidence: SecurityFinding[];
  ruleResult: RuleEngineResult;
  aiResult: NemotronSafetyResult;
  ragResult: RagResult;
  processingTimeMs: number;
  fallbackTriggered: boolean;
  securityMode?: 'full_ai_and_rules' | 'degraded_fallback';
  telemetry: ScanTelemetry;
}

// OpenAI-Compatible Request Schemas
export const ChatMessageSchema = z.object({
  role: z.enum(['system', 'user', 'assistant', 'tool', 'function']),
  content: z.union([
    z.string(),
    z.array(
      z.object({
        type: z.string(),
        text: z.string().optional(),
        image_url: z.object({ url: z.string() }).optional(),
      })
    ),
  ]),
  name: z.string().optional(),
  tool_call_id: z.string().optional(),
});

export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const ChatCompletionRequestSchema = z.object({
  model: z.string().min(1, 'Model alias or name is required'),
  messages: z.array(ChatMessageSchema).min(1, 'Messages list cannot be empty'),
  temperature: z.number().optional().default(0.7),
  max_tokens: z.number().optional(),
  stream: z.boolean().optional().default(false),
  tools: z.array(z.any()).optional(),
  tool_choice: z.any().optional(),
});

export type ChatCompletionRequest = z.infer<typeof ChatCompletionRequestSchema>;

export interface ModelAliasConfig {
  alias: string;
  provider: 'gemini' | 'openai' | 'claude' | 'compatible' | 'nvidia';
  targetModel: string;
  description: string;
  isActive: boolean;
}

export interface ProviderHealth {
  provider: string;
  status: 'online' | 'degraded' | 'offline' | 'unconfigured';
  latencyMs: number;
  lastChecked: string;
  message?: string;
}
