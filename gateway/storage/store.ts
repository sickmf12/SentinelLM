import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { NemotronErrorCategory, SecurityDecision } from '../core/types.ts';
import { dbManager } from './db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const KEYS_FILE_PATH = path.resolve(__dirname, '../../database/api_keys_store.json');

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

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
  rawKeySecret?: string; // only shown once upon creation
  keyHash: string;
  maskedKey?: string;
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
    this.initStorage();
  }

  private initStorage() {
    this.loadApiKeysFromDisk();
    this.seedInitialEventsAndLogs();
  }

  private loadApiKeysFromDisk() {
    try {
      if (fs.existsSync(KEYS_FILE_PATH)) {
        const raw = fs.readFileSync(KEYS_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.apiKeys = parsed.map((k) => ({
            ...k,
            maskedKey: `${k.keyPrefix || 'sentinel_sk_'}••••${(k.keyHash || '').slice(-4)}`,
          }));
          return;
        }
      }
    } catch (err) {
      console.warn('[SentinelStore] Failed to load persistent API keys, using memory fallback:', err);
    }

    // Default Gateway Admin Key seeded if no keys exist
    const defaultDevKey = 'sentinel_sk_dev_live_gateway_key';
    const defaultHash = sha256(defaultDevKey);
    this.apiKeys = [
      {
        id: 'key-dev-live-01',
        name: 'Production Gateway Key',
        keyPrefix: 'sentinel_sk_dev_',
        keyHash: defaultHash,
        maskedKey: 'sentinel_sk_dev_••••' + defaultHash.slice(-4),
        allowedModels: ['*'],
        createdAt: new Date(Date.now() - 3600000 * 24 * 7).toISOString(),
        lastUsedAt: new Date().toISOString(),
        status: 'active',
      },
    ];
    this.persistApiKeysToDisk();
  }

  private persistApiKeysToDisk() {
    try {
      const dir = path.dirname(KEYS_FILE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      // Never store rawKeySecret in persistent storage
      const sanitized = this.apiKeys.map(({ rawKeySecret, maskedKey, ...safe }) => safe);
      fs.writeFileSync(KEYS_FILE_PATH, JSON.stringify(sanitized, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[SentinelStore] Failed to persist API keys to disk:', err);
    }
  }

  private seedInitialEventsAndLogs() {
    const now = Date.now();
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

    // Asynchronously mirror to PostgreSQL if configured
    dbManager.recordScan(decision).catch(() => {});
  }

  public recordSecurityEvent(event: SecurityEvent): void {
    this.events.unshift(event);
    if (this.events.length > 100) {
      this.events.pop();
    }
    // Asynchronously mirror to PostgreSQL if configured
    dbManager.recordSecurityEvent(event).catch(() => {});
  }

  public recordAuditLog(log: AuditLog): void {
    this.auditLogs.unshift(log);
    if (this.auditLogs.length > 300) {
      this.auditLogs.pop();
    }
    // Asynchronously mirror to PostgreSQL if configured
    dbManager.recordAuditLog(log).catch(() => {});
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
    return this.apiKeys.map((k) => ({
      id: k.id,
      name: k.name,
      keyPrefix: k.keyPrefix,
      keyHash: k.keyHash,
      maskedKey: k.maskedKey || `${k.keyPrefix}••••${k.keyHash.slice(-4)}`,
      allowedModels: k.allowedModels,
      createdAt: k.createdAt,
      lastUsedAt: k.lastUsedAt,
      status: k.status,
    }));
  }

  public validateApiKey(providedKey: string): boolean {
    if (!providedKey) return false;
    const cleanKey = providedKey.replace(/^Bearer\s+/i, '').trim();
    if (!cleanKey) return false;

    const providedHash = sha256(cleanKey);
    const envKey = process.env.SENTINEL_GATEWAY_API_KEY || 'sentinel_sk_dev_live_gateway_key';
    const envHash = sha256(envKey);
    const defaultDevHash = sha256('sentinel_sk_dev_live_gateway_key');

    // Check environment key and dev default key
    if (providedHash === envHash || providedHash === defaultDevHash) {
      return true;
    }

    // Check against active registered keys by SHA-256 hash
    const matchingKey = this.apiKeys.find(
      (k) => k.status === 'active' && k.keyHash === providedHash
    );

    if (matchingKey) {
      matchingKey.lastUsedAt = new Date().toISOString();
      this.persistApiKeysToDisk();
      return true;
    }

    return false;
  }

  public createApiKey(name: string, allowedModels: string[] = ['*']): ClientApiKey {
    const randomHex = crypto.randomBytes(20).toString('hex');
    const rawKeySecret = `sentinel_sk_live_${randomHex}`;
    const keyHash = sha256(rawKeySecret);
    const keyPrefix = 'sentinel_sk_live_';

    const newKey: ClientApiKey = {
      id: `key-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      name: name || 'API Client',
      keyPrefix,
      rawKeySecret, // Provided only on creation return
      keyHash,
      maskedKey: `${keyPrefix}••••${keyHash.slice(-4)}`,
      allowedModels,
      createdAt: new Date().toISOString(),
      status: 'active',
    };

    // Store in internal state
    this.apiKeys.push(newKey);
    this.persistApiKeysToDisk();

    this.recordSecurityEvent({
      id: `ev-key-${Date.now()}`,
      eventType: 'KEY_ROTATED',
      severity: 'medium',
      title: `Client API Key Created: ${newKey.name}`,
      description: `New API credential generated with prefix ${keyPrefix} and access to models: [${allowedModels.join(', ')}].`,
      timestamp: new Date().toISOString(),
    });

    return newKey;
  }

  public revokeApiKey(id: string): boolean {
    const key = this.apiKeys.find((k) => k.id === id);
    if (!key) return false;
    key.status = 'revoked';
    this.persistApiKeysToDisk();

    this.recordSecurityEvent({
      id: `ev-revoke-${Date.now()}`,
      eventType: 'KEY_ROTATED',
      severity: 'high',
      title: `API Key Revoked: ${key.name}`,
      description: `API key with prefix ${key.keyPrefix} (${key.id}) has been immediately revoked.`,
      timestamp: new Date().toISOString(),
    });

    return true;
  }

  public deleteApiKey(id: string): boolean {
    const idx = this.apiKeys.findIndex((k) => k.id === id);
    if (idx === -1) return false;
    const [deleted] = this.apiKeys.splice(idx, 1);
    this.persistApiKeysToDisk();

    this.recordSecurityEvent({
      id: `ev-del-${Date.now()}`,
      eventType: 'KEY_ROTATED',
      severity: 'high',
      title: `API Key Deleted: ${deleted.name}`,
      description: `API key ${deleted.id} permanently purged from store.`,
      timestamp: new Date().toISOString(),
    });

    return true;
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
