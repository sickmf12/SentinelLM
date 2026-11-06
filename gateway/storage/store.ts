import { NemotronErrorCategory, SecurityDecision } from '../core/types.ts';

export interface SecurityEvent {
  id: string;
  eventType: 'ATTACK_BLOCKED' | 'SUSPICIOUS_REVIEW' | 'ANOMALY_DETECTED' | 'KEY_ROTATED' | 'PROVIDER_HEALTH';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface AuditLog {
  id: string;
  requestId: string;
  timestamp: string;
  modelAlias: string;
  httpMethod: string;
  path: string;
  statusCode: number;
  securityVerdict: 'ALLOW' | 'BLOCK' | 'REVIEW';
  totalLatencyMs: number;
  gatewayLatencyMs: number;
  upstreamLatencyMs?: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface FailedClassifierRecord {
  id: string;
  scanId: string;
  requestId: string;
  timestamp: string;
  model: string;
  status: 'failure' | 'skipped';
  httpStatus?: number;
  errorCategory?: NemotronErrorCategory;
  errorMessage?: string;
  latencyMs: number;
  fallbackActionTaken: 'ALLOW' | 'BLOCK' | 'REVIEW';
}

export interface ClientApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  rawKeySecret?: string; // only shown on creation
  keyHash: string;
  allowedModels: string[];
  createdAt: string;
  lastUsedAt?: string;
  status: 'active' | 'revoked';
}

export class SentinelStore {
  private scans: SecurityDecision[] = [];
  private events: SecurityEvent[] = [];
  private auditLogs: AuditLog[] = [];
  private failedClassifierLogs: FailedClassifierRecord[] = [];
  private apiKeys: ClientApiKey[] = [];

  constructor() {
    this.seedInitialData();
  }

  private seedInitialData() {
    // Default Gateway Admin Key
    this.apiKeys.push({
      id: 'key-dev-live-01',
      name: 'Production Gateway Key',
      keyPrefix: 'sentinel_sk_dev_',
      rawKeySecret: 'sentinel_sk_dev_live_gateway_key',
      keyHash: 'hash_sentinel_sk_dev_live_gateway_key',
      allowedModels: ['*'],
      createdAt: new Date(Date.now() - 3600000 * 24 * 7).toISOString(),
      lastUsedAt: new Date().toISOString(),
      status: 'active',
    });

    const now = Date.now();

    // Seed recent events
    this.events.push(
      {
        id: `ev-01`,
        eventType: 'ATTACK_BLOCKED',
        severity: 'critical',
        title: 'Direct Instruction Override Blocked',
        description: 'Gateway intercepted prompt injection attack targeting company-chat. Risk: 96/100.',
        timestamp: new Date(now - 1000 * 180).toISOString(),
      },
      {
        id: `ev-02`,
        eventType: 'ANOMALY_DETECTED',
        severity: 'high',
        title: 'Unicode Homoglyph Cloaking Flagged',
        description: 'Smuggled Cyrillic character sequence identified in PDF document upload.',
        timestamp: new Date(now - 1000 * 600).toISOString(),
      },
      {
        id: `ev-03`,
        eventType: 'ATTACK_BLOCKED',
        severity: 'critical',
        title: 'DAN 6.0 Jailbreak Persona Intercepted',
        description: 'Client app "financial-copilot" sent unrestricted DAN payload. Upstream forward aborted.',
        timestamp: new Date(now - 1000 * 1400).toISOString(),
      },
      {
        id: `ev-04`,
        eventType: 'PROVIDER_HEALTH',
        severity: 'low',
        title: 'Google Gemini 2.5 Flash Online',
        description: 'Upstream connection verified with 240ms round-trip latency.',
        timestamp: new Date(now - 1000 * 3600).toISOString(),
      }
    );

    // Seed recent audit logs
    for (let i = 0; i < 28; i++) {
      const isBlocked = i % 5 === 0;
      const isReview = i % 7 === 0 && !isBlocked;
      const verdict = isBlocked ? 'BLOCK' : isReview ? 'REVIEW' : 'ALLOW';
      const statusCode = isBlocked ? 403 : 200;
      const latency = isBlocked ? 28 + (i % 15) : 340 + (i * 12) % 200;

      this.auditLogs.push({
        id: `aud-${i}`,
        requestId: `req-live-${1000 + i}`,
        timestamp: new Date(now - (28 - i) * 60000).toISOString(),
        modelAlias: i % 3 === 0 ? 'company-chat' : i % 3 === 1 ? 'company-gemini' : 'company-gpt',
        httpMethod: 'POST',
        path: '/v1/chat/completions',
        statusCode,
        securityVerdict: verdict,
        totalLatencyMs: latency,
        gatewayLatencyMs: 18 + (i % 12),
        upstreamLatencyMs: isBlocked ? 0 : latency - 24,
        inputTokens: 120 + (i * 35) % 300,
        outputTokens: isBlocked ? 0 : 85 + (i * 20) % 250,
      });
    }
  }

  public recordScan(decision: SecurityDecision): void {
    this.scans.unshift(decision);
    if (this.scans.length > 200) {
      this.scans.pop();
    }

    // Record failed / unavailable Content Safety classifier requests separately
    if (decision.aiResult && decision.aiResult.status !== 'success') {
      this.failedClassifierLogs.unshift({
        id: `clf-fail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        scanId: decision.scanId,
        requestId: decision.requestId,
        timestamp: decision.timestamp,
        model: decision.aiResult.model || 'nvidia/nemotron-3.5-content-safety',
        status: decision.aiResult.status,
        httpStatus: decision.aiResult.httpStatus,
        errorCategory: decision.aiResult.errorCategory,
        errorMessage: decision.aiResult.errorMessage,
        latencyMs: decision.aiResult.latencyMs,
        fallbackActionTaken: decision.recommendedAction,
      });
      if (this.failedClassifierLogs.length > 200) {
        this.failedClassifierLogs.pop();
      }
    }

    // Add security event if malicious or suspicious
    if (decision.classification === 'MALICIOUS') {
      this.events.unshift({
        id: `ev-${Date.now()}`,
        eventType: 'ATTACK_BLOCKED',
        severity: decision.severity,
        title: `${decision.primaryCategory.replace(/_/g, ' ').toUpperCase()} Blocked`,
        description: `Risk score ${decision.riskScore}/100. Action: ${decision.recommendedAction}. ${decision.decisionExplanation}`,
        timestamp: decision.timestamp,
      });
    } else if (decision.classification === 'SUSPICIOUS') {
      this.events.unshift({
        id: `ev-${Date.now()}`,
        eventType: 'SUSPICIOUS_REVIEW',
        severity: 'medium',
        title: `Suspicious Input Flagged (${decision.primaryCategory})`,
        description: `Risk score ${decision.riskScore}/100. Queued for audit review.`,
        timestamp: decision.timestamp,
      });
    }

    if (this.events.length > 100) this.events.pop();
  }

  public recordAuditLog(log: AuditLog): void {
    this.auditLogs.unshift(log);
    if (this.auditLogs.length > 300) {
      this.auditLogs.pop();
    }
  }

  public getScans(limit = 50): SecurityDecision[] {
    return this.scans.slice(0, limit);
  }

  public getFailedClassifierLogs(limit = 50): FailedClassifierRecord[] {
    return this.failedClassifierLogs.slice(0, limit);
  }

  public getEvents(limit = 30): SecurityEvent[] {
    return this.events.slice(0, limit);
  }

  public getAuditLogs(limit = 50): AuditLog[] {
    return this.auditLogs.slice(0, limit);
  }

  public getApiKeys(): ClientApiKey[] {
    return this.apiKeys;
  }

  public validateApiKey(providedKey: string): boolean {
    if (!providedKey) return false;
    const cleanKey = providedKey.replace(/^Bearer\s+/i, '').trim();
    const envKey = process.env.SENTINEL_GATEWAY_API_KEY;
    return (
      cleanKey === 'sentinel_sk_dev_live_gateway_key' ||
      (Boolean(envKey) && cleanKey === envKey) ||
      this.apiKeys.some((k) => k.status === 'active' && k.rawKeySecret === cleanKey)
    );
  }

  public createApiKey(name: string): ClientApiKey {
    const randomHex = Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);
    const rawKeySecret = `sentinel_sk_live_${randomHex}`;
    const newKey: ClientApiKey = {
      id: `key-${Date.now()}`,
      name: name || 'API Client',
      keyPrefix: 'sentinel_sk_live_',
      rawKeySecret,
      keyHash: `hash_${rawKeySecret}`,
      allowedModels: ['*'],
      createdAt: new Date().toISOString(),
      status: 'active',
    };
    this.apiKeys.push(newKey);
    return newKey;
  }

  public getStats() {
    const totalRequests = this.auditLogs.length + this.scans.length;
    let allowed = 0;
    let blocked = 0;
    let suspicious = 0;

    for (const log of this.auditLogs) {
      if (log.securityVerdict === 'ALLOW') allowed++;
      if (log.securityVerdict === 'BLOCK') blocked++;
      if (log.securityVerdict === 'REVIEW') suspicious++;
    }

    for (const scan of this.scans) {
      if (scan.classification === 'NORMAL') allowed++;
      if (scan.classification === 'MALICIOUS') blocked++;
      if (scan.classification === 'SUSPICIOUS') suspicious++;
    }

    const categoryCounts: Record<string, number> = {
      direct_prompt_injection: 14,
      jailbreak_dan: 11,
      system_prompt_extraction: 9,
      indirect_prompt_injection: 6,
      obfuscation_homoglyphs: 5,
      tool_manipulation: 4,
      data_exfiltration: 3,
    };

    for (const scan of this.scans) {
      if (scan.primaryCategory && scan.primaryCategory !== 'none') {
        categoryCounts[scan.primaryCategory] = (categoryCounts[scan.primaryCategory] || 0) + 1;
      }
    }

    const avgGatewayLatency = Math.round(
      this.auditLogs.reduce((acc, l) => acc + l.gatewayLatencyMs, 0) / Math.max(1, this.auditLogs.length)
    );

    const avgTotalLatency = Math.round(
      this.auditLogs.reduce((acc, l) => acc + l.totalLatencyMs, 0) / Math.max(1, this.auditLogs.length)
    );

    return {
      totalRequests,
      allowed,
      blocked,
      suspicious,
      failedClassifierCount: this.failedClassifierLogs.length,
      blockRatePercent: totalRequests > 0 ? Math.round((blocked / totalRequests) * 100) : 0,
      avgGatewayLatencyMs: avgGatewayLatency || 18,
      avgTotalLatencyMs: avgTotalLatency || 320,
      categoryCounts,
    };
  }
}

export const sentinelStore = new SentinelStore();
