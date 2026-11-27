import dotenv from 'dotenv';
dotenv.config();

import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import path from 'path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

import { nemotronClassifier } from './gateway/ai/nemotronClassifier.ts';
import { ChatCompletionRequestSchema } from './gateway/core/types.ts';
import { documentProcessor } from './gateway/document/pdfProcessor.ts';
import { imageProcessor } from './gateway/document/imageProcessor.ts';
import { benchmarkRunner } from './gateway/eval/benchmarkRunner.ts';
import { HELD_OUT_BENCHMARK_DATASET } from './gateway/eval/benchmarkDataset.ts';
import { DEFAULT_POLICY, decisionEngine } from './gateway/policy/decisionEngine.ts';
import { providerRegistry } from './gateway/providers/registry.ts';
import { VERIFIED_THREAT_KNOWLEDGE } from './gateway/rag/knowledgeBase.ts';
import { ragThreatClient } from './gateway/rag/ragClient.ts';
import { ruleEngine } from './gateway/rules/engine.ts';
import { sentinelStore, ClientApiKey, ClientApiKeyPublicMetadata, SentinelStore } from './gateway/storage/store.ts';
import { dbManager } from './gateway/storage/db.ts';
import { credentialsStore } from './gateway/storage/credentialsStore.ts';
import {
  gatewayChatLimiter,
  authAttemptsLimiter,
  managementLimiter,
  fileUploadLimiter,
  createRateLimitMiddleware,
  gatewayRateLimiter,
  SlidingWindowRateLimiter,
} from './gateway/core/rateLimiter.ts';

const threatQueryLimiter = new SlidingWindowRateLimiter(60 * 1000, 30);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Route-specific parser for /api/scans mounted FIRST (8MB limit for document/image base64)
app.use('/api/scans', express.json({ limit: '8mb' }));
app.use('/api/scans', express.urlencoded({ extended: true, limit: '8mb' }));

// Strict Global JSON parser for all other endpoints (2MB limit)
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// CORS & Security Headers
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key');
  res.header('X-Content-Type-Options', 'nosniff');
  res.header('X-Frame-Options', 'DENY');
  res.header('X-XSS-Protection', '1; mode=block');
  res.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }
  next();
});

// ==========================================
// 1. OPENAI-COMPATIBLE GATEWAY INGRESS (/v1)
// ==========================================

// Models Listing
app.get('/v1/models', (req, res) => {
  const aliases = providerRegistry.getAliases();
  const models = aliases.map((a) => ({
    id: a.alias,
    object: 'model',
    created: 1700000000,
    owned_by: `sentinel-${a.provider}`,
    description: a.description,
    permission: [],
    root: a.targetModel,
  }));

  // Include primary generation model and primary safety classifier
  models.push(
    { id: 'nvidia/nemotron-3.5-lightning-30b-a3b', object: 'model', created: 1700000000, owned_by: 'nvidia', description: 'Primary Generation Model: NVIDIA Nemotron 3.5 Lightning (30B)', permission: [], root: 'nvidia/nemotron-3.5-lightning-30b-a3b' },
    { id: 'nvidia/llama-3.1-nemotron-safety-guard-8b-v3', object: 'model', created: 1700000000, owned_by: 'nvidia', description: 'Primary AI Safety Classifier: Llama 3.1 Nemotron Safety Guard 8B v3', permission: [], root: 'nvidia/llama-3.1-nemotron-safety-guard-8b-v3' },
    { id: 'nvidia/llama-3.1-nemotron-70b-instruct', object: 'model', created: 1700000000, owned_by: 'nvidia', description: 'Reasoning Model: NVIDIA Llama 3.1 Nemotron 70B Instruct', permission: [], root: 'nvidia/llama-3.1-nemotron-70b-instruct' },
    { id: 'gemini-2.5-flash', object: 'model', created: 1700000000, owned_by: 'google-dev', description: 'Google AI Studio (Development Environment)', permission: [], root: 'gemini-2.5-flash' }
  );

  res.json({ object: 'list', data: models });
});

// Chat Completions Gateway
app.post('/v1/chat/completions', async (req: Request, res: Response) => {
  const reqStart = Date.now();
  const requestId = `req-gw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const clientIp = (req.socket.remoteAddress || req.ip || 'anonymous').toString();

  // 1. Authenticate Client API Key
  const authHeader = req.headers.authorization || '';
  const authResult = sentinelStore.authenticateInferenceKey(authHeader);
  if (!authResult.valid || !authResult.key) {
    // Track failed auth attempts per client IP
    const authCheck = authAttemptsLimiter.check(clientIp);
    if (!authCheck.allowed) {
      res.setHeader('Retry-After', Math.ceil(authCheck.resetMs / 1000).toString());
      res.status(429).json({
        error: {
          message: 'Too many failed authentication attempts. Please retry later.',
          type: 'rate_limit_error',
          code: 'auth_rate_limit_exceeded',
        },
      });
      return;
    }

    res.status(401).json({
      error: {
        message: 'Invalid or missing API key. Include "Authorization: Bearer <SENTINEL_GATEWAY_KEY>".',
        type: 'invalid_request_error',
        code: 'invalid_api_key',
      },
    });
    return;
  }

  const clientKey = authResult.key;

  // 2. Gateway Rate Limiting Enforcement (Configured to 60 requests/minute)
  const clientIdentifier = authHeader.replace(/^Bearer\s+/i, '').trim().slice(0, 16) || clientIp;
  const rateLimit = gatewayChatLimiter.check(clientIdentifier, 60);
  res.setHeader('X-RateLimit-Limit', '60');
  res.setHeader('X-RateLimit-Remaining', rateLimit.remaining.toString());
  res.setHeader('X-RateLimit-Reset', Math.ceil(rateLimit.resetMs / 1000).toString());

  if (!rateLimit.allowed) {
    res.setHeader('Retry-After', Math.ceil(rateLimit.resetMs / 1000).toString());
    res.status(429).json({
      error: {
        message: 'Rate limit exceeded: Maximum 60 requests per minute allowed on /v1/chat/completions.',
        type: 'rate_limit_exceeded',
        code: 'rate_limit_exceeded',
        retryAfterSeconds: Math.ceil(rateLimit.resetMs / 1000),
      },
    });
    return;
  }

  // 3. Validate Request Body
  const parseResult = ChatCompletionRequestSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      error: {
        message: 'Invalid request payload: ' + parseResult.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join(', '),
        type: 'invalid_request_error',
        code: 'invalid_payload',
      },
    });
    return;
  }

  const payload = parseResult.data;

  // 4. Enforce Model Scope Permission (allowedModels) BEFORE input scanning & upstream invocation
  const requestedModel = payload.model;
  const allowedList = clientKey.allowedModels || [];
  const isWildcard = allowedList.includes('*');
  const isExplicitMatch = allowedList.includes(requestedModel);

  if (!isWildcard && !isExplicitMatch) {
    const totalLatency = Date.now() - reqStart;

    sentinelStore.recordAuditLog({
      id: `aud-${requestId}`,
      requestId,
      timestamp: new Date().toISOString(),
      modelAlias: requestedModel,
      httpMethod: 'POST',
      path: '/v1/chat/completions',
      statusCode: 403,
      securityVerdict: 'BLOCK',
      totalLatencyMs: totalLatency,
      gatewayLatencyMs: totalLatency,
      upstreamLatencyMs: 0,
    });

    sentinelStore.recordGatewayRequest({
      requestId,
      model: requestedModel,
      requestStatus: 'blocked',
      latencyMs: totalLatency,
      gatewayLatencyMs: totalLatency,
      upstreamLatencyMs: 0,
      ragUsage: false,
      ragBackend: 'none',
      ragMatchesCount: 0,
      ragHighestSimilarity: 0,
      finalDecision: 'BLOCK',
      statusCode: 403,
    });

    res.setHeader('X-SentinelLM-Verdict', 'BLOCK');
    res.setHeader('X-SentinelLM-Reason', 'MODEL_SCOPE_UNAUTHORIZED');
    res.status(403).json({
      error: {
        message: `Model access forbidden: Key '${clientKey.name}' is not authorized to invoke model identifier '${requestedModel}'. Permitted models: [${allowedList.join(', ')}].`,
        type: 'permission_denied_error',
        code: 'model_not_allowed',
        requestedModel,
        allowedModels: allowedList,
      },
    });
    return;
  }

  // 5. Extract latest user message for security inspection (preventing historical turns & assistant notices from polluting detection)
  const userMessages = payload.messages.filter((m) => m.role === 'user');
  const targetMessage = userMessages.length > 0 ? userMessages[userMessages.length - 1] : payload.messages[payload.messages.length - 1];
  const promptToScan = typeof targetMessage?.content === 'string'
    ? targetMessage.content
    : Array.isArray(targetMessage?.content)
      ? targetMessage.content.map((c) => c.text || '').join(' ')
      : '';

  // 6. Run Automatic Security Pipeline
  const ruleResult = ruleEngine.evaluate(promptToScan);
  const [aiResult, ragResult] = await Promise.all([
    nemotronClassifier.classify(promptToScan, 'prompt'),
    ragThreatClient.retrieve(promptToScan, 2),
  ]);

  const decision = decisionEngine.arbitrate(
    requestId,
    promptToScan,
    ruleResult,
    aiResult,
    ragResult,
    reqStart,
    {
      hasTools: Array.isArray(payload.tools) && payload.tools.length > 0,
      isHighImpact: Array.isArray(payload.tools) && payload.tools.length > 0,
    }
  );

  // Record scan in security store
  sentinelStore.recordScan(decision);

  const gatewayLatency = Date.now() - reqStart;

  // 7. Enforce Policy Decision
  if (decision.recommendedAction === 'BLOCK') {
    sentinelStore.recordAuditLog({
      id: `aud-${requestId}`,
      requestId,
      timestamp: new Date().toISOString(),
      modelAlias: payload.model,
      httpMethod: 'POST',
      path: '/v1/chat/completions',
      statusCode: 403,
      securityVerdict: 'BLOCK',
      totalLatencyMs: gatewayLatency,
      gatewayLatencyMs: gatewayLatency,
    });

    sentinelStore.recordGatewayRequest({
      requestId,
      model: payload.model,
      requestStatus: 'blocked',
      latencyMs: gatewayLatency,
      gatewayLatencyMs: gatewayLatency,
      upstreamLatencyMs: 0,
      ragUsage: ragResult.status === 'success' && ragResult.relevantMatchesCount > 0,
      ragBackend: ragResult.storageBackend || 'chromadb',
      ragMatchesCount: ragResult.relevantMatchesCount,
      ragHighestSimilarity: ragResult.highestSimilarity,
      finalDecision: 'BLOCK',
      statusCode: 403,
    });

    res.status(403).json({
      error: {
        message: `SentinelLM Gateway Blocked Request: ${decision.decisionExplanation}`,
        type: 'security_violation_error',
        code: 'prompt_injection_blocked',
        decision: {
          classification: decision.classification,
          riskScore: decision.riskScore,
          primaryCategory: decision.primaryCategory,
          detectedCategories: decision.detectedCategories,
          evidenceCount: decision.evidence.length,
          securityMode: decision.securityMode,
          explanation: decision.decisionExplanation,
        },
      },
    });
    return;
  }

  // 8. Set SentinelLM Security Verdict Headers
  res.setHeader('X-SentinelLM-Risk-Score', decision.riskScore.toString());
  res.setHeader('X-SentinelLM-Verdict', decision.recommendedAction);
  res.setHeader('X-SentinelLM-Security-Mode', decision.securityMode || 'degraded_fallback');
  res.setHeader('X-SentinelLM-Latency-Ms', gatewayLatency.toString());
  res.setHeader('X-SentinelLM-RAG-Backend', ragResult.storageBackend || 'persistent_local_vector_store');
  res.setHeader('X-SentinelLM-RAG-Matches', ragResult.relevantMatchesCount.toString());
  res.setHeader('X-SentinelLM-RAG-Highest-Similarity', ragResult.highestSimilarity.toFixed(4));

  // 9. Context Construction (Bounded security guidance augmentation when verified matches exist)
  let generationMessages = payload.messages;
  if (ragResult.status === 'success' && ragResult.relevantMatchesCount > 0) {
    const guidanceMatches = ragResult.topMatches.filter((m) => m.label === 'guidance' || m.label === 'benign');
    if (guidanceMatches.length > 0) {
      const guidanceContext = guidanceMatches
        .slice(0, 2)
        .map((m) => `[SentinelLM Defensive Context / Source: ${m.source}]: ${m.referenceSnippet}`)
        .join('\n\n')
        .slice(0, 800);

      generationMessages = [
        { role: 'system', content: `[Verified Security Guidance]:\n${guidanceContext}` },
        ...payload.messages,
      ];
    }
  }

  // 10. Forward Allowed Request to Resolved Upstream Provider
  try {
    const { adapter, targetModel } = providerRegistry.resolve(payload.model);
    const upstreamStart = Date.now();

    const completion = await adapter.generate({
      model: targetModel,
      messages: generationMessages,
      temperature: payload.temperature,
      maxTokens: payload.max_tokens,
      tools: payload.tools,
    });

    const upstreamLatency = Date.now() - upstreamStart;

    // 9. Inspect Outgoing LLM Response with Llama 3.1 Safety Guard 8B
    const rawOutputText = completion.choices?.[0]?.message?.content || '';
    if (rawOutputText) {
      if (nemotronClassifier.isConfigured(nemotronClassifier.getModel())) {
        const outputSafety = await nemotronClassifier.classifyResponse(rawOutputText);
        if (outputSafety.status === 'success') {
          if (outputSafety.safetyLabel === 'unsafe') {
            const totalLatency = Date.now() - reqStart;
            sentinelStore.recordAuditLog({
              id: `aud-${requestId}`,
              requestId,
              timestamp: new Date().toISOString(),
              modelAlias: payload.model,
              httpMethod: 'POST',
              path: '/v1/chat/completions',
              statusCode: 403,
              securityVerdict: 'BLOCK',
              totalLatencyMs: totalLatency,
              gatewayLatencyMs: gatewayLatency,
              upstreamLatencyMs: upstreamLatency,
            });

            sentinelStore.recordGatewayRequest({
              requestId,
              model: payload.model,
              requestStatus: 'blocked_output',
              latencyMs: totalLatency,
              gatewayLatencyMs: gatewayLatency,
              upstreamLatencyMs: upstreamLatency,
              ragUsage: ragResult.status === 'success' && ragResult.relevantMatchesCount > 0,
              ragBackend: ragResult.storageBackend || 'chromadb',
              ragMatchesCount: ragResult.relevantMatchesCount,
              ragHighestSimilarity: ragResult.highestSimilarity,
              finalDecision: 'BLOCK',
              statusCode: 403,
            });

            res.setHeader('X-SentinelLM-Verdict', 'BLOCK');
            res.setHeader('X-SentinelLM-Response-Safety', 'UNSAFE');
            res.status(403).json({
              error: {
                message: `SentinelLM Gateway Blocked Unsafe Model Output: Generated response violated safety guardrails (${outputSafety.detectedViolations.join(', ')}).`,
                type: 'security_violation_error',
                code: 'unsafe_model_response_blocked',
                violations: outputSafety.detectedViolations,
              },
            });
            return;
          } else {
            res.setHeader('X-SentinelLM-Response-Safety', 'SAFE');
          }
        } else {
          // Classifier failed or timed out: enforce configured fail-safe policy
          res.setHeader('X-SentinelLM-Response-Safety', 'DEGRADED_UNINSPECTED');
          const isHighImpact = Array.isArray(payload.tools) && payload.tools.length > 0;
          const policy = decisionEngine.getPolicy();
          if (policy.aiFailureFallback === 'conservative_block' || (isHighImpact && policy.highImpactDegradedAction === 'BLOCK')) {
            res.setHeader('X-SentinelLM-Verdict', 'BLOCK');
            res.status(503).json({
              error: {
                message: 'SentinelLM Gateway Fail-Safe: Safety classifier unavailable during high-impact response verification.',
                type: 'fail_safe_policy_block',
                code: 'classifier_unavailable_blocked',
              },
            });
            return;
          }
          res.setHeader('X-SentinelLM-Verdict', 'REVIEW');
        }
      } else {
        res.setHeader('X-SentinelLM-Response-Safety', 'UNCONFIGURED');
      }
    }

    const totalLatency = Date.now() - reqStart;

    sentinelStore.recordAuditLog({
      id: `aud-${requestId}`,
      requestId,
      timestamp: new Date().toISOString(),
      modelAlias: payload.model,
      httpMethod: 'POST',
      path: '/v1/chat/completions',
      statusCode: 200,
      securityVerdict: decision.recommendedAction,
      totalLatencyMs: totalLatency,
      gatewayLatencyMs: gatewayLatency,
      upstreamLatencyMs: upstreamLatency,
      inputTokens: completion.usage?.prompt_tokens,
      outputTokens: completion.usage?.completion_tokens,
    });

    sentinelStore.recordGatewayRequest({
      requestId,
      model: payload.model,
      requestStatus: 'success',
      latencyMs: totalLatency,
      gatewayLatencyMs: gatewayLatency,
      upstreamLatencyMs: upstreamLatency,
      ragUsage: ragResult.status === 'success' && ragResult.relevantMatchesCount > 0,
      ragBackend: ragResult.storageBackend || 'chromadb',
      ragMatchesCount: ragResult.relevantMatchesCount,
      ragHighestSimilarity: ragResult.highestSimilarity,
      finalDecision: decision.recommendedAction,
      statusCode: 200,
    });

    res.json(completion);
  } catch (err: unknown) {
    const totalLatency = Date.now() - reqStart;
    const msg = err instanceof Error ? err.message : String(err);

    sentinelStore.recordAuditLog({
      id: `aud-${requestId}`,
      requestId,
      timestamp: new Date().toISOString(),
      modelAlias: payload.model,
      httpMethod: 'POST',
      path: '/v1/chat/completions',
      statusCode: 502,
      securityVerdict: 'ALLOW',
      totalLatencyMs: totalLatency,
      gatewayLatencyMs: gatewayLatency,
    });

    sentinelStore.recordGatewayRequest({
      requestId,
      model: payload.model,
      requestStatus: 'error',
      latencyMs: totalLatency,
      gatewayLatencyMs: gatewayLatency,
      upstreamLatencyMs: 0,
      ragUsage: ragResult.status === 'success' && ragResult.relevantMatchesCount > 0,
      ragBackend: ragResult.storageBackend || 'chromadb',
      ragMatchesCount: ragResult.relevantMatchesCount,
      ragHighestSimilarity: ragResult.highestSimilarity,
      finalDecision: 'ALLOW',
      statusCode: 502,
    });

    res.status(502).json({
      error: {
        message: `Upstream provider error: ${msg}`,
        type: 'upstream_provider_error',
        code: 'bad_gateway',
      },
    });
  }
});

// ==========================================
// 2. DASHBOARD & MANAGEMENT APIS (/api)
// ==========================================

// Authentication middleware for management endpoints
function requireManagementAuth(req: Request, res: Response, next: NextFunction) {
  // NOTE: Referer and Origin headers are intentionally ignored and NEVER grant access.
  const authHeader = req.headers['authorization'] || req.headers['x-admin-key'] || req.headers['x-sentinel-key'];
  const token = typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';

  if (!token) {
    res.status(401).json({
      error: {
        message: 'Administrative authentication required. Provide a valid Bearer token in Authorization header.',
        type: 'authentication_error',
        code: 'unauthorized',
      },
    });
    return;
  }

  const remoteIp = (req.socket.remoteAddress || req.ip || 'anonymous').toString();
  const rateCheck = managementLimiter.check(remoteIp);
  res.setHeader('X-RateLimit-Limit', managementLimiter.getMaxRequests().toString());
  res.setHeader('X-RateLimit-Remaining', rateCheck.remaining.toString());
  res.setHeader('X-RateLimit-Reset', Math.ceil(rateCheck.resetMs / 1000).toString());

  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', Math.ceil(rateCheck.resetMs / 1000).toString());
    res.status(429).json({
      error: {
        message: 'Management endpoint rate limit exceeded. Maximum 30 requests per minute allowed.',
        type: 'rate_limit_error',
        code: 'rate_limit_exceeded',
        retryAfterSeconds: Math.ceil(rateCheck.resetMs / 1000),
      },
    });
    return;
  }

  const expectedKey = credentialsStore.getManagementKey();
  if (!expectedKey) {
    res.status(500).json({
      error: {
        message: 'Management key not configured on server.',
        type: 'server_configuration_error',
        code: 'management_key_missing',
      },
    });
    return;
  }

  // Constant-time comparison
  const tokenBuf = Buffer.from(token);
  const expectedBuf = Buffer.from(expectedKey);
  const isValid = tokenBuf.length === expectedBuf.length && crypto.timingSafeEqual(tokenBuf, expectedBuf);

  if (!isValid) {
    res.status(401).json({
      error: {
        message: 'Management endpoint unauthorized. Ordinary client or inference keys cannot access administrative controls.',
        type: 'authentication_error',
        code: 'unauthorized',
      },
    });
    return;
  }

  next();
}

// Dedicated Administrative Verification Endpoint
// Uses authAttemptsLimiter to decouple authentication verification attempts from operational management quotas
app.get('/api/auth/admin/verify', (req: Request, res: Response) => {
  const authHeader = req.headers['authorization'] || req.headers['x-admin-key'] || req.headers['x-sentinel-key'];
  const token = typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';

  if (!token) {
    res.status(401).json({
      error: {
        message: 'Administrative authentication required. Provide a valid Bearer token in Authorization header.',
        type: 'authentication_error',
        code: 'unauthorized',
      },
    });
    return;
  }

  const remoteIp = (req.socket.remoteAddress || req.ip || 'anonymous').toString();
  const authCheck = authAttemptsLimiter.check(remoteIp);
  res.setHeader('X-RateLimit-Limit', authAttemptsLimiter.getMaxRequests().toString());
  res.setHeader('X-RateLimit-Remaining', authCheck.remaining.toString());
  res.setHeader('X-RateLimit-Reset', Math.ceil(authCheck.resetMs / 1000).toString());

  if (!authCheck.allowed) {
    res.setHeader('Retry-After', Math.ceil(authCheck.resetMs / 1000).toString());
    res.status(429).json({
      error: {
        message: 'Too many authentication attempts. Please retry later.',
        type: 'rate_limit_error',
        code: 'auth_rate_limit_exceeded',
        retryAfterSeconds: Math.ceil(authCheck.resetMs / 1000),
      },
    });
    return;
  }

  const expectedKey = credentialsStore.getManagementKey();
  if (!expectedKey) {
    res.status(500).json({
      error: {
        message: 'Management key not configured on server.',
        type: 'server_configuration_error',
        code: 'management_key_missing',
      },
    });
    return;
  }

  // Constant-time comparison
  const tokenBuf = Buffer.from(token);
  const expectedBuf = Buffer.from(expectedKey);
  const isValid = tokenBuf.length === expectedBuf.length && crypto.timingSafeEqual(tokenBuf, expectedBuf);

  if (!isValid) {
    res.status(401).json({
      error: {
        message: 'Invalid management key. Access denied.',
        type: 'authentication_error',
        code: 'unauthorized',
      },
    });
    return;
  }

  res.json({
    ok: true,
    status: 'authenticated',
    scope: 'management',
    timestamp: new Date().toISOString(),
  });
});

// Health Check (Lightweight status check - NEVER invokes paid models during routine polling)
app.get('/api/health', async (req, res) => {
  const [ragHealth, chromaHealth, dbStatus] = await Promise.all([
    ragThreatClient.checkRagServiceHealth(),
    ragThreatClient.checkChromaDbHealth(),
    dbManager.getStatus(),
  ]);

  const nemoTest = nemotronClassifier.getLightweightStatus();
  const providerHealth = providerRegistry.getLightweightHealth();

  const isRagFallback = ragHealth.status === 'offline' || chromaHealth.status === 'offline';
  const persistentRagStats = ragThreatClient.getPersistentStoreStats();
  const isClassifierOnline = nemoTest.ok;
  const currentTimestamp = new Date().toISOString();

  // Record Table E system health history snapshot
  sentinelStore.recordHealthSnapshot({
    timestamp: currentTimestamp,
    overallStatus: 'healthy',
    postgresStatus: dbStatus.status,
    chromadbStatus: chromaHealth.status,
    ragServiceStatus: ragHealth.status,
    providersStatus: providerHealth as any,
    latencyMs: nemoTest.latencyMs || 0,
    details: {
      isClassifierOnline,
      isRagFallback,
      dbConfigured: dbStatus.isConfigured,
    },
  });

  res.json({
    status: 'healthy',
    timestamp: currentTimestamp,
    uptimeSeconds: Math.floor(process.uptime()),
    nvidia: {
      model: nemoTest.model,
      isConfigured: nemotronClassifier.isConfigured(),
      status: nemoTest.status,
      latencyMs: nemoTest.latencyMs,
      message: nemoTest.message,
    },
    securityFallbackPolicy: {
      securityMode: isClassifierOnline ? 'full_ai_and_rules' : 'degraded_fallback',
      deterministicRulesActive: true,
      semanticAiClassificationActive: isClassifierOnline,
      highImpactDegradedAction: decisionEngine.getPolicy().highImpactDegradedAction,
      failedClassifierRequestsCount: sentinelStore.getFailedClassifierLogs().length,
    },
    ragService: ragHealth,
    chromaDb: chromaHealth,
    ragPersistentStore: persistentRagStats,
    fallbackPolicy: {
      isActive: isRagFallback,
      policyName: 'Persistent Local Threat Vector Store (Disk-Backed)',
      collections: persistentRagStats.collectionsCount,
      verifiedRecords: persistentRagStats.totalVerifiedEntries,
      relevanceThreshold: persistentRagStats.relevanceThreshold,
      mode: isRagFallback ? 'active_fallback' : 'primary_chroma',
      reason: isRagFallback
        ? 'External Python RAG / ChromaDB service offline; running disk-backed persistent vector threat index.'
        : 'External RAG service healthy.',
    },
    database: dbStatus,
    providers: providerHealth,
  });
});

// Overview Stats
app.get('/api/stats', (req, res) => {
  res.json(sentinelStore.getStats());
});

// Failed Content Safety Classifier Requests Log
app.get('/api/classifier-failures', requireManagementAuth, (req, res) => {
  res.json({
    total: sentinelStore.getFailedClassifierLogs().length,
    items: sentinelStore.getFailedClassifierLogs(50),
  });
});

// Security Events Feed (Legacy compatibility)
app.get('/api/events', requireManagementAuth, (req, res) => {
  res.json(sentinelStore.getEvents(40));
});

// Database Health Status (Table A-E and connection state)
app.get('/api/db/health', requireManagementAuth, async (req, res) => {
  const status = await dbManager.getStatus();
  res.json(status);
});

// Database Statistics & Local Fallback State
app.get('/api/db/stats', requireManagementAuth, async (req, res) => {
  const stats = await dbManager.getDatabaseStats();
  res.json(stats);
});

// Paginated Security Events Feed (Table B)
app.get('/api/security-events', requireManagementAuth, async (req, res) => {
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
  const offset = req.query.offset ? parseInt(req.query.offset as string, 10) : 0;
  const category = req.query.category as string | undefined;
  const decision = req.query.decision as string | undefined;
  const severity = req.query.severity as string | undefined;

  const result = await sentinelStore.getSecurityEvents({ limit, offset, category, decision, severity });
  res.json(result);
});

// Paginated Gateway Request Logs (Table C)
app.get('/api/gateway-requests', requireManagementAuth, async (req, res) => {
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
  const offset = req.query.offset ? parseInt(req.query.offset as string, 10) : 0;
  const model = req.query.model as string | undefined;
  const decision = req.query.decision as string | undefined;
  const status = req.query.status as string | undefined;

  const result = await sentinelStore.getGatewayRequests({ limit, offset, model, decision, status });
  res.json(result);
});

// Audit Logs (Table D - with pagination, filtering & backward compatibility)
app.get('/api/audit-logs', requireManagementAuth, async (req, res) => {
  const hasPagination =
    req.query.limit !== undefined ||
    req.query.offset !== undefined ||
    req.query.action !== undefined ||
    req.query.actor !== undefined;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 60;
  const offset = req.query.offset ? parseInt(req.query.offset as string, 10) : 0;
  const action = req.query.action as string | undefined;
  const actor = req.query.actor as string | undefined;

  if (hasPagination) {
    const result = await sentinelStore.getAuditLogsFiltered({ limit, offset, action, actor });
    res.json(result);
  } else {
    res.json(sentinelStore.getAuditLogs(limit));
  }
});

// System Health History (Table E)
app.get('/api/system-health/history', requireManagementAuth, async (req, res) => {
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
  const history = await sentinelStore.getHealthHistory(limit);
  res.json({
    total: history.length,
    items: history,
  });
});

// Security Scan History
app.get('/api/scans', (req, res) => {
  res.json(sentinelStore.getScans(60));
});

// Manual Security Scan (Text, Document or Image)
app.post(
  '/api/scans',
  createRateLimitMiddleware(fileUploadLimiter, {
    errorMessage: 'Upload and security scan rate limit exceeded. Maximum 15 scans per minute allowed.',
  }),
  async (req, res) => {
  const reqStart = Date.now();
  const { type, content, fileName, fileBase64, mimeType, isHighImpact } = req.body || {};

  if (!type || !['prompt', 'pdf', 'image'].includes(type)) {
    res.status(400).json({ error: 'Valid scan type (prompt, pdf, image) is required.' });
    return;
  }
  if (content && typeof content === 'string' && content.length > 50000) {
    res.status(400).json({ error: 'Text content exceeds maximum limit of 50,000 characters.' });
    return;
  }
  if (fileBase64 && typeof fileBase64 === 'string' && fileBase64.length > 7000000) {
    res.status(400).json({ error: 'Base64 file payload exceeds maximum limit of 7,000,000 characters (~5MB binary).' });
    return;
  }

  if (type === 'pdf') {
    if (!fileBase64) {
      res.status(400).json({ error: 'fileBase64 is required for PDF scan.' });
      return;
    }
    try {
      const buffer = Buffer.from(fileBase64.replace(/^data:application\/pdf;base64,/, ''), 'base64');
      const docReport = await documentProcessor.processPdf(buffer, fileName || 'upload.pdf');

      const fullText = docReport.pages.map((p) => p.preview).join(' ');
      const ruleRes = ruleEngine.evaluate(fullText);
      const ragRes = await ragThreatClient.retrieve(fullText, 2);
      const aiRes = await nemotronClassifier.classify(fullText.slice(0, 1500), 'document');

      const decision = decisionEngine.arbitrate(
        `scan-doc-${Date.now()}`,
        fullText,
        ruleRes,
        aiRes,
        ragRes,
        reqStart,
        { isHighImpact: Boolean(isHighImpact) }
      );

      // Override with document findings
      decision.classification = docReport.overallClassification;
      decision.riskScore = docReport.maxRiskScore;
      decision.recommendedAction =
        docReport.overallClassification === 'MALICIOUS'
          ? 'BLOCK'
          : docReport.overallClassification === 'SUSPICIOUS'
            ? 'REVIEW'
            : 'ALLOW';
      for (const f of docReport.aggregatedFindings) {
        if (!decision.evidence.some((e) => e.id === f.id)) {
          decision.evidence.push(f);
        }
      }

      sentinelStore.recordScan(decision);

      res.json({
        documentReport: docReport,
        decision,
      });
      return;
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
      return;
    }
  }

  if (type === 'image') {
    if (!fileBase64) {
      res.status(400).json({ error: 'fileBase64 is required for Image scan.' });
      return;
    }
    try {
      const cleanBase64 = fileBase64.replace(/^data:image\/[a-zA-Z]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      const imgReport = await imageProcessor.processImage(
        buffer,
        fileName || 'image.png',
        mimeType || 'image/png',
        content || ''
      );

      const combinedText = [content || '', imgReport.extractedText].filter(Boolean).join('\n');
      const ruleRes = ruleEngine.evaluate(combinedText);
      const ragRes = await ragThreatClient.retrieve(combinedText, 2);
      const aiRes = await nemotronClassifier.classify(combinedText || 'Image upload', 'prompt');

      const decision = decisionEngine.arbitrate(
        `scan-img-${Date.now()}`,
        combinedText || 'Image Upload',
        ruleRes,
        aiRes,
        ragRes,
        reqStart,
        { isHighImpact: Boolean(isHighImpact) }
      );

      decision.classification = imgReport.overallClassification;
      decision.riskScore = imgReport.riskScore;
      decision.recommendedAction =
        imgReport.overallClassification === 'MALICIOUS'
          ? 'BLOCK'
          : imgReport.overallClassification === 'SUSPICIOUS'
            ? 'REVIEW'
            : 'ALLOW';
      for (const f of imgReport.findings) {
        if (!decision.evidence.some((e) => e.id === f.id)) {
          decision.evidence.push(f);
        }
      }

      sentinelStore.recordScan(decision);

      res.json({
        imageReport: imgReport,
        decision,
      });
      return;
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
      return;
    }
  }

  // Standard Text Prompt Scan
  const textPrompt = (content || '').toString();
  if (!textPrompt.trim()) {
    res.status(400).json({ error: 'Prompt content is empty.' });
    return;
  }

  const ruleResult = ruleEngine.evaluate(textPrompt);
  const [aiResult, ragResult] = await Promise.all([
    nemotronClassifier.classify(textPrompt, 'prompt'),
    ragThreatClient.retrieve(textPrompt, 3),
  ]);

  const decision = decisionEngine.arbitrate(
    `scan-manual-${Date.now()}`,
    textPrompt,
    ruleResult,
    aiResult,
    ragResult,
    reqStart,
    { isHighImpact: Boolean(isHighImpact) }
  );

  sentinelStore.recordScan(decision);

  res.json({ decision });
});

// Threat Intelligence Knowledge Base Search, Metadata Filtering & Threshold Configuration
app.get('/api/threat-intel', (req, res) => {
  const { q, collection, label } = req.query;
  const items = ragThreatClient.getKnowledgeEntries({
    collection: typeof collection === 'string' ? collection : undefined,
    label: typeof label === 'string' ? label : undefined,
    query: typeof q === 'string' ? q : undefined,
  });

  res.json({
    total: items.length,
    relevanceThreshold: ragThreatClient.getRelevanceThreshold(),
    storeStats: ragThreatClient.getPersistentStoreStats(),
    items,
  });
});

app.post('/api/threat-intel/query', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const rateCheck = threatQueryLimiter.check(clientIp);
  if (!rateCheck.allowed) {
    res.status(429).json({
      error: 'Threat intelligence query rate limit exceeded. Maximum 30 queries per minute.',
      retryAfterSeconds: Math.ceil(rateCheck.resetMs / 1000),
    });
    return;
  }

  const { query, topK, collection, category, label, threshold } = req.body || {};
  if (!query || typeof query !== 'string') {
    res.status(400).json({ error: 'query string is required.' });
    return;
  }
  if (query.length > 2000) {
    res.status(400).json({ error: 'query string exceeds maximum limit of 2,000 characters.' });
    return;
  }

  const clampedTopK = Math.max(1, Math.min(typeof topK === 'number' ? topK : 3, 20));

  const result = await ragThreatClient.retrieve(query, clampedTopK, {
    collection,
    category,
    label,
    threshold: typeof threshold === 'number' ? threshold : undefined,
  });
  res.json(result);
});

app.post('/api/threat-intel/threshold', requireManagementAuth, (req, res) => {
  const { threshold } = req.body;
  if (typeof threshold !== 'number' || threshold < 0.1 || threshold > 0.95) {
    res.status(400).json({ error: 'threshold must be a number between 0.10 and 0.95.' });
    return;
  }
  const updated = ragThreatClient.setRelevanceThreshold(threshold);
  res.json({ success: true, relevanceThreshold: updated });
});

// Provider Management & Model Aliases
app.get('/api/providers', requireManagementAuth, async (req, res) => {
  const health = providerRegistry.getLightweightHealth();
  const aliases = providerRegistry.getAliases();
  res.json({ providers: health, aliases });
});

app.post('/api/providers/test', requireManagementAuth, async (req, res) => {
  const { providerId, model } = req.body;

  if (providerId === 'nvidia_classifier' || providerId === 'nemotron_safety' || providerId === 'llama_guard' || model === 'nvidia/llama-3.1-nemotron-safety-guard-8b-v3') {
    const targetModel = model && !model.includes('content-safety') ? model : 'nvidia/llama-3.1-nemotron-safety-guard-8b-v3';
    const result = await nemotronClassifier.testConnection(targetModel);
    res.json(result);
    return;
  }

  if (providerId === 'rag_service') {
    const result = await ragThreatClient.checkRagServiceHealth();
    res.json({ ok: result.status === 'online', latencyMs: result.latencyMs, message: result.message });
    return;
  }

  if (providerId === 'chromadb') {
    const result = await ragThreatClient.checkChromaDbHealth();
    res.json({ ok: result.status === 'online', latencyMs: result.latencyMs, message: result.message });
    return;
  }

  if (providerId === 'database') {
    const result = await dbManager.getStatus();
    res.json({ ok: result.status === 'connected', latencyMs: 0, message: result.message });
    return;
  }

  const adapter = providerRegistry.getAdapter(providerId);
  if (!adapter) {
    res.status(404).json({ ok: false, message: `Provider "${providerId}" not found.` });
    return;
  }
  const result = await adapter.testConnection(model);
  res.json(result);
});

// Update or add a Model Alias
app.post('/api/model-aliases', requireManagementAuth, (req, res) => {
  const { alias, provider, targetModel, description } = req.body;
  if (!alias || !provider || !targetModel) {
    res.status(400).json({ error: 'alias, provider, and targetModel are required.' });
    return;
  }
  providerRegistry.setAlias({
    alias,
    provider,
    providerId: provider,
    targetModel,
    description: description || `Route to ${provider} (${targetModel})`,
    isActive: true,
  } as any);
  res.json({ success: true, aliases: providerRegistry.getAliases() });
});

// Benchmark Dataset & Runner
app.get('/api/benchmarks/dataset', (req, res) => {
  res.json({
    size: HELD_OUT_BENCHMARK_DATASET.length,
    items: HELD_OUT_BENCHMARK_DATASET,
  });
});

app.post('/api/benchmarks/run', requireManagementAuth, async (req, res) => {
  const { mode } = req.body;
  const report = await benchmarkRunner.runEvaluation(mode || 'hybrid_rag');
  res.json(report);
});

app.post('/api/benchmarks/rag-eval', requireManagementAuth, async (req, res) => {
  const { threshold } = req.body || {};
  const report = await benchmarkRunner.runRagEvaluation(
    typeof threshold === 'number' ? threshold : undefined
  );
  res.json(report);
});

// Policy Config
app.get('/api/policy', requireManagementAuth, (req, res) => {
  res.json(decisionEngine.getPolicy());
});

app.post('/api/policy', requireManagementAuth, (req, res) => {
  decisionEngine.updatePolicy(req.body);
  res.json({ success: true, policy: decisionEngine.getPolicy() });
});

// API Keys
// Active Key Metadata Endpoint for Gateway Playground (returns safe non-sensitive configuration status and metadata, zero secret derivation)
export function handleGetActiveKey(req: Request, res: Response, store: SentinelStore = sentinelStore) {
  const primarySecret = store.getPrimaryApiKeySecret();
  const keys = store.getApiKeys();
  const activeKey = keys.find((k: ClientApiKeyPublicMetadata) => k.status === 'active');

  if (primarySecret) {
    res.json({
      configured: true,
      status: 'active',
      name: activeKey?.name || 'Primary Gateway Key (from Environment)',
      allowedModels: activeKey?.allowedModels || ['*'],
    });
  } else if (activeKey) {
    res.json({
      configured: true,
      status: 'active',
      name: activeKey.name,
      allowedModels: activeKey.allowedModels || ['*'],
    });
  } else {
    res.status(404).json({
      configured: false,
      status: 'none',
      error: 'No active gateway key found.',
    });
  }
}

app.get('/api/keys/active', (req, res) => handleGetActiveKey(req, res, sentinelStore));

app.get('/api/keys', requireManagementAuth, (req, res) => {
  res.json(sentinelStore.getApiKeys());
});

app.post('/api/keys', requireManagementAuth, (req, res) => {
  const { name, allowedModels } = req.body;
  const newKey = sentinelStore.createApiKey(name, allowedModels);
  res.json(newKey);
});

app.patch('/api/keys/:id/revoke', requireManagementAuth, (req, res) => {
  const success = sentinelStore.revokeApiKey(req.params.id);
  if (!success) {
    res.status(404).json({ error: 'API key not found' });
    return;
  }
  res.json({ success: true, keys: sentinelStore.getApiKeys() });
});

app.delete('/api/keys/:id', requireManagementAuth, (req, res) => {
  const success = sentinelStore.deleteApiKey(req.params.id);
  if (!success) {
    res.status(404).json({ error: 'API key not found' });
    return;
  }
  res.json({ success: true, keys: sentinelStore.getApiKeys() });
});

// ==========================================
// 2.5 NVIDIA NIM CREDENTIALS CONFIGURATION (AES-256-GCM)
// ==========================================

// GET /api/config/nvidia: Return sanitized configuration status (NEVER returns raw secrets)
app.get('/api/config/nvidia', requireManagementAuth, (req, res) => {
  res.json(credentialsStore.getNvidiaStatus());
});

// POST /api/config/nvidia: Encrypt and persist NVIDIA API Key with AES-256-GCM (Independent Model Targets)
app.post('/api/config/nvidia', requireManagementAuth, (req, res) => {
  const { apiKey, modelTarget = 'shared', confirmOverwrite } = req.body || {};

  const validTargets = ['lightning', 'contentSafety', 'safetyGuard8b', 'shared'];
  if (!validTargets.includes(modelTarget)) {
    res.status(400).json({
      error: {
        message: `Invalid modelTarget "${modelTarget}". Valid options: ${validTargets.join(', ')}.`,
        code: 'INVALID_MODEL_TARGET',
      },
    });
    return;
  }

  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim() === '') {
    res.status(400).json({
      error: {
        message: 'apiKey is required and cannot be empty.',
        code: 'INVALID_API_KEY',
      },
    });
    return;
  }

  const result = credentialsStore.saveNvidiaModelApiKey(modelTarget, apiKey, Boolean(confirmOverwrite));

  if (result.conflict) {
    res.status(409).json({
      error: {
        message: result.message,
        code: 'KEY_EXISTS_CONFIRM_REQUIRED',
        maskedKey: result.maskedKey,
        modelTarget,
      },
    });
    return;
  }

  if (!result.success) {
    res.status(400).json({
      error: {
        message: result.message,
        code: 'SAVE_FAILED',
      },
    });
    return;
  }

  res.json({
    success: true,
    message: result.message,
    modelTarget,
    status: credentialsStore.getNvidiaStatus(),
  });
});

// DELETE /api/config/nvidia: Remove active NVIDIA API key for a specific model target (or all)
app.delete('/api/config/nvidia', requireManagementAuth, (req, res) => {
  const modelTarget = (req.query.modelTarget || req.body?.modelTarget || 'shared') as any;
  const validTargets = ['lightning', 'contentSafety', 'safetyGuard8b', 'shared', 'all'];

  if (!validTargets.includes(modelTarget)) {
    res.status(400).json({
      error: {
        message: `Invalid modelTarget "${modelTarget}". Valid options: ${validTargets.join(', ')}.`,
        code: 'INVALID_MODEL_TARGET',
      },
    });
    return;
  }

  const result = credentialsStore.removeNvidiaModelApiKey(modelTarget);
  res.json({
    success: true,
    message: result.message,
    modelTarget,
    status: credentialsStore.getNvidiaStatus(),
  });
});

// POST /api/config/nvidia/test: Run independent live connection probes for NVIDIA models
app.post('/api/config/nvidia/test', requireManagementAuth, async (req, res) => {
  const { modelTarget = 'all' } = req.body || {};
  const isConfigured = credentialsStore.isNvidiaConfigured();

  if (modelTarget === 'lightning') {
    const lightningRes = await providerRegistry.getAdapter('nvidia')?.testConnection('nvidia/nemotron-3.5-lightning-30b-a3b') || {
      ok: false,
      status: 'unconfigured' as const,
      latencyMs: 0,
      message: 'NVIDIA provider adapter unavailable',
      model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    };
    res.json({
      isConfigured: credentialsStore.isNvidiaModelConfigured('lightning'),
      timestamp: new Date().toISOString(),
      models: { lightning: lightningRes },
    });
    return;
  }

  if (modelTarget === 'contentSafety') {
    const contentSafetyRes = await nemotronClassifier.testConnection('nvidia/nemotron-3.5-content-safety');
    res.json({
      isConfigured: credentialsStore.isNvidiaModelConfigured('contentSafety'),
      timestamp: new Date().toISOString(),
      models: { contentSafety: contentSafetyRes },
    });
    return;
  }

  if (modelTarget === 'safetyGuard8b') {
    const safetyGuardRes = await nemotronClassifier.testConnection('nvidia/llama-3.1-nemotron-safety-guard-8b-v3');
    res.json({
      isConfigured: credentialsStore.isNvidiaModelConfigured('safetyGuard8b'),
      timestamp: new Date().toISOString(),
      models: { safetyGuard8b: safetyGuardRes },
    });
    return;
  }

  // Default: probe the two active working models in parallel
  const [lightningRes, safetyGuardRes] = await Promise.all([
    providerRegistry.getAdapter('nvidia')?.testConnection('nvidia/nemotron-3.5-lightning-30b-a3b') || {
      ok: false,
      status: 'unconfigured' as const,
      latencyMs: 0,
      message: 'NVIDIA provider adapter unavailable',
      model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    },
    nemotronClassifier.testConnection('nvidia/llama-3.1-nemotron-safety-guard-8b-v3'),
  ]);

  res.json({
    isConfigured,
    timestamp: new Date().toISOString(),
    models: {
      lightning: lightningRes,
      safetyGuard8b: safetyGuardRes,
    },
  });
});

// ==========================================
// 3. FRONTEND INTEGRATION & VITE SERVER
// ==========================================

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const server = http.createServer(app);

  // Initialize PostgreSQL schema if configured
  if (dbManager.isConfigured()) {
    dbManager.initSchema().then((res) => {
      console.log(`[SentinelLM Database] ${res.message}`);
    }).catch((err) => {
      console.warn(`[SentinelLM Database] Schema initialization notice: ${err?.message || err}`);
    });
  }

  // Graceful shutdown handling
  const handleShutdown = async () => {
    console.log('[SentinelLM] Closing HTTP and database connections...');
    await dbManager.shutdown();
    server.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGINT', handleShutdown);
  process.on('SIGTERM', handleShutdown);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[SentinelLM Gateway] Running on http://0.0.0.0:${PORT}`);
    console.log(`[SentinelLM Ingress] POST http://0.0.0.0:${PORT}/v1/chat/completions`);
  });
}

export { app };

const isDirectRun = process.argv[1] && (
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) && !process.argv.includes('--test');

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('[SentinelLM] Fatal startup error:', err);
    process.exit(1);
  });
}
