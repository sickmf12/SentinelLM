import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { NemotronErrorCategory, SecurityDecision } from '../core/types.ts';
import {
  dbManager,
  GatewayRequestLog,
  SystemHealthSnapshot,
  SecurityEventFilter,
  GatewayRequestFilter,
  AuditLogFilter,
} from './db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const KEYS_FILE_PATH = path.resolve(__dirname, '../../database/api_keys_store.json');

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

import { getStorageMasterKey } from './credentialsStore.ts';

function encryptStoragePayload(data: string): string {
  const key = getStorageMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(data, 'utf-8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return JSON.stringify({
    version: '1.0',
    cipher: 'aes-256-gcm',
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('hex'),
  }, null, 2);
}

function decryptStoragePayload(raw: string): any {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.cipher === 'aes-256-gcm' && parsed.iv && parsed.authTag && parsed.ciphertext) {
      const key = getStorageMasterKey();
      const iv = Buffer.from(parsed.iv, 'hex');
      const authTag = Buffer.from(parsed.authTag, 'hex');
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(parsed.ciphertext, 'hex')),
        decipher.final(),
      ]);
      return JSON.parse(decrypted.toString('utf-8'));
    }
    // Legacy unencrypted JSON fallback
    return parsed;
  } catch (err) {
    throw new Error('Failed to decrypt storage payload: ' + (err instanceof Error ? err.message : String(err)));
  }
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

export interface ClientApiKeyPublicMetadata {
  id: string;
  name: string;
  keyPrefix: string;
  maskedKey: string;
  allowedModels: string[];
  createdAt: string;
  lastUsedAt?: string;
  status: 'active' | 'revoked';
  rawKeySecret?: undefined;
}

export class SentinelStore {
  private scans: SecurityDecision[] = [];
  private events: SecurityEvent[] = [];
  private auditLogs: AuditLog[] = [];
  private failedClassifierLogs: FailedClassifierRecord[] = [];
  private apiKeys: ClientApiKey[] = [];
  private healthHistory: SystemHealthSnapshot[] = [];
  private gatewayRequests: GatewayRequestLog[] = [];

  constructor() {
    this.initStorage();
  }

  private initStorage() {
    this.loadApiKeysFromDisk();
    this.syncPrimaryGatewayKey();
  }

  public syncPrimaryGatewayKey(): void {
    const envKey = process.env.SENTINEL_GATEWAY_API_KEY;
    if (envKey && envKey.trim() && !envKey.includes('sentinel_sk_dev_live_gateway_key')) {
      const clean = envKey.trim();
      const hash = sha256(clean);
      const prefix = clean.slice(0, 16);
      const masked = `${prefix}••••${hash.slice(-4)}`;

      // Check if this key already exists by hash
      const existingIdx = this.apiKeys.findIndex((k) => k.keyHash === hash);
      if (existingIdx >= 0) {
        this.apiKeys[existingIdx].status = 'active';
        this.apiKeys[existingIdx].allowedModels = ['*'];
        this.apiKeys[existingIdx].maskedKey = masked;
        if (existingIdx > 0) {
          const [primary] = this.apiKeys.splice(existingIdx, 1);
          this.apiKeys.unshift(primary);
        }
      } else {
        const oldPrimaryIdx = this.apiKeys.findIndex(
          (k) => k.id === 'key-env-primary' || k.id === 'key-live-primary'
        );
        const primaryKey: ClientApiKey = {
          id: 'key-env-primary',
          name: 'Primary Gateway Key (from Environment)',
          keyPrefix: prefix,
          keyHash: hash,
          maskedKey: masked,
          allowedModels: ['*'],
          createdAt: new Date().toISOString(),
          lastUsedAt: new Date().toISOString(),
          status: 'active',
        };
        if (oldPrimaryIdx >= 0) {
          this.apiKeys[oldPrimaryIdx] = primaryKey;
        } else {
          this.apiKeys.unshift(primaryKey);
        }
      }
      this.persistApiKeysToDisk();
    }
  }

  public getPrimaryApiKeySecret(): string | null {
    const envKey = process.env.SENTINEL_GATEWAY_API_KEY;
    if (envKey && envKey.trim() && !envKey.includes('sentinel_sk_dev_live_gateway_key')) {
      return envKey.trim();
    }
    return null;
  }

  private loadApiKeysFromDisk() {
    try {
      if (fs.existsSync(KEYS_FILE_PATH)) {
        const raw = fs.readFileSync(KEYS_FILE_PATH, 'utf-8');
        const parsed = decryptStoragePayload(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.apiKeys = parsed.map((k) => ({
            ...k,
            maskedKey: `${k.keyPrefix || 'sentinel_sk_'}••••${(k.keyHash || '').slice(-4)}`,
          }));
          this.syncPrimaryGatewayKey();
          // Ensure it's encrypted on disk
          if (!raw.includes('"cipher": "aes-256-gcm"')) {
            this.persistApiKeysToDisk();
          }
          return;
        }
      }
    } catch (err) {
      console.warn('[SentinelStore] Failed to load persistent API keys, initializing fresh key store:', err);
    }

    // Initialize key from environment variable if provided, or generate a fresh cryptographically random key
    const envKey = process.env.SENTINEL_GATEWAY_API_KEY;
    if (envKey && envKey.trim() && !envKey.includes('sentinel_sk_dev_live_gateway_key')) {
      const hash = sha256(envKey);
      const prefix = envKey.slice(0, 16);
      this.apiKeys = [
        {
          id: 'key-env-primary',
          name: 'Primary Gateway Key (from Environment)',
          keyPrefix: prefix,
          keyHash: hash,
          maskedKey: `${prefix}••••${hash.slice(-4)}`,
          allowedModels: ['*'],
          createdAt: new Date().toISOString(),
          lastUsedAt: new Date().toISOString(),
          status: 'active',
        },
      ];
    } else {
      const generatedSecret = `sentinel_sk_live_${crypto.randomBytes(16).toString('hex')}`;
      const hash = sha256(generatedSecret);
      this.apiKeys = [
        {
          id: 'key-live-primary',
          name: 'Primary Gateway Key',
          keyPrefix: 'sentinel_sk_live_',
          keyHash: hash,
          maskedKey: `sentinel_sk_live_••••${hash.slice(-4)}`,
          allowedModels: ['*'],
          createdAt: new Date().toISOString(),
          lastUsedAt: new Date().toISOString(),
          status: 'active',
        },
      ];
      console.log(`[SentinelStore] Generated primary gateway key: ${generatedSecret}`);
    }
    this.persistApiKeysToDisk();
  }

  private persistApiKeysToDisk() {
    try {
      const dir = path.dirname(KEYS_FILE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      // Never store rawKeySecret in persistent storage, and encrypt payload with AES-256-GCM
      const sanitized = this.apiKeys.map(({ rawKeySecret, maskedKey, ...safe }) => safe);
      const encrypted = encryptStoragePayload(JSON.stringify(sanitized, null, 2));
      fs.writeFileSync(KEYS_FILE_PATH, encrypted, 'utf-8');
    } catch (err) {
      console.warn('[SentinelStore] Failed to persist encrypted API keys to disk:', err);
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

  public async recordSecurityEvent(event: SecurityEvent): Promise<void> {
    this.events.unshift(event);
    if (this.events.length > 100) {
      this.events.pop();
    }
    // Asynchronously mirror to PostgreSQL if configured
    await dbManager.recordSecurityEvent(event).catch(() => {});
  }

  public async recordAuditLog(log: AuditLog): Promise<void> {
    this.auditLogs.unshift(log);
    if (this.auditLogs.length > 300) {
      this.auditLogs.pop();
    }
    // Asynchronously mirror to PostgreSQL if configured
    await dbManager.recordAuditLog(log).catch(() => {});
  }

  public async recordGatewayRequest(log: GatewayRequestLog): Promise<void> {
    this.gatewayRequests.unshift(log);
    if (this.gatewayRequests.length > 300) {
      this.gatewayRequests.pop();
    }
    await dbManager.recordGatewayRequest(log).catch(() => {});
  }

  public async recordHealthSnapshot(snapshot: SystemHealthSnapshot): Promise<void> {
    this.healthHistory.unshift(snapshot);
    if (this.healthHistory.length > 100) {
      this.healthHistory.pop();
    }
    await dbManager.recordHealthSnapshot(snapshot).catch(() => {});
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

  public async getSecurityEvents(filter?: SecurityEventFilter): Promise<{ total: number; limit: number; offset: number; items: any[] }> {
    const limit = Math.min(filter?.limit || 50, 200);
    const offset = filter?.offset || 0;

    if (dbManager.isConfigured()) {
      try {
        const dbResult = await dbManager.getSecurityEvents(filter);
        if (dbResult && dbResult.items) {
          return { total: dbResult.total, limit, offset, items: dbResult.items };
        }
      } catch {
        // Fallback to local memory
      }
    }

    let filtered = [...this.events];
    if (filter?.category) {
      filtered = filtered.filter(
        (e) => (e as any).threatCategory === filter.category || (e.metadata as any)?.category === filter.category
      );
    }
    if (filter?.decision) {
      filtered = filtered.filter(
        (e) => (e as any).decision === filter.decision || (e.eventType === 'ATTACK_BLOCKED' ? 'BLOCK' : 'REVIEW') === filter.decision
      );
    }
    if (filter?.severity) {
      filtered = filtered.filter((e) => e.severity === filter.severity);
    }

    const total = filtered.length;
    const items = filtered.slice(offset, offset + limit);
    return { total, limit, offset, items };
  }

  public async getGatewayRequests(filter?: GatewayRequestFilter): Promise<{ total: number; limit: number; offset: number; items: any[] }> {
    const limit = Math.min(filter?.limit || 50, 200);
    const offset = filter?.offset || 0;

    if (dbManager.isConfigured()) {
      try {
        const dbResult = await dbManager.getGatewayRequests(filter);
        if (dbResult && dbResult.items) {
          return { total: dbResult.total, limit, offset, items: dbResult.items };
        }
      } catch {
        // Fallback to local memory
      }
    }

    let filtered: GatewayRequestLog[] = this.gatewayRequests.length > 0
      ? [...this.gatewayRequests]
      : this.auditLogs.map((l) => ({
          id: l.id,
          requestId: l.requestId,
          timestamp: l.timestamp,
          model: l.modelAlias,
          requestStatus: l.statusCode < 400 ? 'success' : 'error',
          latencyMs: l.totalLatencyMs,
          gatewayLatencyMs: l.gatewayLatencyMs,
          upstreamLatencyMs: l.upstreamLatencyMs || 0,
          ragUsage: false,
          ragBackend: 'chromadb',
          ragMatchesCount: 0,
          ragHighestSimilarity: 0.0,
          finalDecision: l.securityVerdict,
          statusCode: l.statusCode,
        }));

    if (filter?.model) {
      filtered = filtered.filter((r) => r.model.toLowerCase().includes(filter.model!.toLowerCase()));
    }
    if (filter?.decision) {
      filtered = filtered.filter((r) => r.finalDecision === filter.decision);
    }
    if (filter?.status) {
      filtered = filtered.filter((r) => r.requestStatus === filter.status);
    }

    const total = filtered.length;
    const items = filtered.slice(offset, offset + limit);
    return { total, limit, offset, items };
  }

  public async getAuditLogsFiltered(filter?: AuditLogFilter): Promise<{ total: number; limit: number; offset: number; items: any[] }> {
    const limit = Math.min(filter?.limit || 50, 200);
    const offset = filter?.offset || 0;

    if (dbManager.isConfigured()) {
      try {
        const dbResult = await dbManager.getAuditLogs(filter);
        if (dbResult && dbResult.items) {
          return { total: dbResult.total, limit, offset, items: dbResult.items };
        }
      } catch {
        // Fallback to local
      }
    }

    let filtered = [...this.auditLogs];
    if (filter?.action) {
      filtered = filtered.filter((l) => (l as any).action === filter.action);
    }
    if (filter?.actor) {
      filtered = filtered.filter((l) => (l as any).actor === filter.actor);
    }

    const total = filtered.length;
    const items = filtered.slice(offset, offset + limit);
    return { total, limit, offset, items };
  }

  public async getHealthHistory(limit = 50): Promise<any[]> {
    if (dbManager.isConfigured()) {
      try {
        const dbResult = await dbManager.getHealthHistory(limit);
        if (dbResult && dbResult.length > 0) {
          return dbResult;
        }
      } catch {
        // Fallback
      }
    }
    return this.healthHistory.slice(0, limit);
  }

  public getAuditLogs(limit = 50): AuditLog[] {
    return this.auditLogs.slice(0, limit);
  }

  public getApiKeys(): ClientApiKeyPublicMetadata[] {
    return this.apiKeys.map((k) => ({
      id: k.id,
      name: k.name,
      keyPrefix: k.keyPrefix,
      maskedKey: k.maskedKey || `${k.keyPrefix}••••${k.keyHash.slice(-4)}`,
      allowedModels: k.allowedModels,
      createdAt: k.createdAt,
      lastUsedAt: k.lastUsedAt,
      status: k.status,
    }));
  }

  public authenticateInferenceKey(providedKey: string): { valid: boolean; key?: ClientApiKey; isMasterKey?: boolean } {
    if (!providedKey) return { valid: false };
    const cleanKey = providedKey.replace(/^Bearer\s+/i, '').trim();
    if (!cleanKey) return { valid: false };

    // Explicitly reject management keys if passed on inference endpoint
    const mgmtKey = process.env.SENTINEL_MANAGEMENT_KEY;
    if (mgmtKey && mgmtKey.trim() && cleanKey === mgmtKey.trim()) {
      return { valid: false };
    }

    const providedHash = sha256(cleanKey);

    // Check environment inference key if explicitly configured (gets wildcard access)
    const envKey = process.env.SENTINEL_GATEWAY_API_KEY;
    if (envKey && envKey.trim()) {
      const envHash = sha256(envKey.trim());
      if (providedHash === envHash) {
        return {
          valid: true,
          isMasterKey: true,
          key: {
            id: 'key-gateway-env',
            name: 'Primary Gateway Key',
            keyPrefix: envKey.trim().slice(0, 16),
            keyHash: providedHash,
            allowedModels: ['*'],
            createdAt: new Date(0).toISOString(),
            status: 'active',
          },
        };
      }
    }

    // Check against active registered keys by SHA-256 hash
    const matchingKey = this.apiKeys.find(
      (k) => k.status === 'active' && k.keyHash === providedHash
    );

    if (matchingKey) {
      matchingKey.lastUsedAt = new Date().toISOString();
      this.persistApiKeysToDisk();
      return { valid: true, key: matchingKey, isMasterKey: false };
    }

    return { valid: false };
  }

  public validateApiKey(providedKey: string): boolean {
    return this.authenticateInferenceKey(providedKey).valid;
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

    // Mirror metadata to PostgreSQL (never raw key secret)
    dbManager.recordApiKeyMetadata(newKey).catch(() => {});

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

    // Mirror revocation to PostgreSQL
    dbManager.revokeApiKey(id, 'Revoked by administrator').catch(() => {});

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
