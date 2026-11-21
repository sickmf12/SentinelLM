import dotenv from 'dotenv';
dotenv.config();

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { SecurityDecision } from '../core/types.ts';
import { AuditLog, ClientApiKey, SecurityEvent } from './store.ts';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_FILE_PATH = path.resolve(__dirname, '../../database/schema.sql');

export interface DatabaseStatus {
  isConfigured: boolean;
  status: 'connected' | 'not_configured' | 'error';
  message: string;
  urlMasked?: string;
  latencyMs?: number;
  tables?: {
    scansCount?: number;
    auditLogsCount?: number;
    eventsCount?: number;
    apiKeysCount?: number;
    gatewayRequestsCount?: number;
    healthHistoryCount?: number;
  };
}

export interface GatewayRequestLog {
  id?: string;
  requestId: string;
  timestamp?: string;
  model: string;
  requestStatus: string;
  latencyMs: number;
  gatewayLatencyMs: number;
  upstreamLatencyMs?: number;
  ragUsage: boolean;
  ragBackend?: string;
  ragMatchesCount?: number;
  ragHighestSimilarity?: number;
  finalDecision: 'ALLOW' | 'REVIEW' | 'BLOCK';
  statusCode: number;
}

export interface SystemHealthSnapshot {
  id?: string;
  timestamp?: string;
  overallStatus: string;
  postgresStatus: string;
  chromadbStatus: string;
  ragServiceStatus: string;
  providersStatus?: Record<string, unknown>;
  latencyMs?: number;
  details?: Record<string, unknown>;
}

export interface PaginationOptions {
  limit?: number;
  offset?: number;
}

export interface SecurityEventFilter extends PaginationOptions {
  category?: string;
  decision?: string;
  severity?: string;
}

export interface GatewayRequestFilter extends PaginationOptions {
  model?: string;
  decision?: string;
  status?: string;
}

export interface AuditLogFilter extends PaginationOptions {
  action?: string;
  actor?: string;
}

export class DatabaseManager {
  private dbUrl: string | undefined;
  private pool: pg.Pool | null = null;
  private initialized: boolean = false;
  private isDegradedMode: boolean = true;
  private lastError: string | null = null;

  constructor(customUrl?: string) {
    this.dbUrl = customUrl !== undefined ? customUrl : process.env.DATABASE_URL;
    this.initPool();
  }

  private initPool(): void {
    if (this.isConfigured()) {
      try {
        this.pool = new Pool({
          connectionString: this.dbUrl,
          connectionTimeoutMillis: 4000,
          idleTimeoutMillis: 10000,
          max: 10,
        });

        // Error handler to prevent unhandled background pool terminations
        this.pool.on('error', (err) => {
          this.lastError = err.message;
          this.isDegradedMode = true;
          console.warn('[DatabaseManager] Background PostgreSQL pool error:', err.message);
        });
      } catch (err) {
        this.lastError = err instanceof Error ? err.message : String(err);
        console.warn('[DatabaseManager] Failed to create connection pool:', this.lastError);
      }
    }
  }

  public isConfigured(): boolean {
    const url = this.dbUrl?.trim();
    return Boolean(url && url !== '' && !url.includes('MY_DATABASE_URL'));
  }

  public getMaskedUrl(): string {
    if (!this.dbUrl) return 'not_configured';
    try {
      const parsed = new URL(this.dbUrl);
      const user = parsed.username ? '***' : '';
      const pass = parsed.password ? ':***@' : (user ? '@' : '');
      return `${parsed.protocol}//${user}${pass}${parsed.host}${parsed.pathname}`;
    } catch {
      return 'postgresql://***:***@host/db';
    }
  }

  public getPool(): pg.Pool | null {
    return this.pool;
  }

  /**
   * Graceful pool disconnection during server shutdown.
   */
  public async shutdown(): Promise<void> {
    if (this.pool) {
      try {
        await this.pool.end();
        this.pool = null;
      } catch {
        // ignore
      }
    }
  }

  /**
   * Safe parameterized query executor with connection acquisition and release.
   */
  public async query<T extends pg.QueryResultRow = any>(
    text: string,
    params: any[] = []
  ): Promise<pg.QueryResult<T> | null> {
    if (!this.isConfigured() || !this.pool) {
      return null;
    }

    let client: pg.PoolClient | null = null;
    try {
      client = await this.pool.connect();
      const res = await client.query<T>(text, params);
      this.isDegradedMode = false;
      this.lastError = null;
      return res;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      this.isDegradedMode = true;
      console.warn('[DatabaseManager] Parameterized query failed; operating in local fallback:', this.lastError);
      return null;
    } finally {
      if (client) {
        client.release();
      }
    }
  }

  /**
   * Executes database schema migrations from database/schema.sql.
   */
  public async initSchema(): Promise<{ success: boolean; message: string }> {
    if (!this.isConfigured() || !this.pool) {
      return {
        success: false,
        message: 'DATABASE_URL is not configured; running in local encrypted disk fallback mode.',
      };
    }

    try {
      if (!fs.existsSync(SCHEMA_FILE_PATH)) {
        return { success: false, message: `Schema file not found at ${SCHEMA_FILE_PATH}` };
      }

      const sql = fs.readFileSync(SCHEMA_FILE_PATH, 'utf-8');
      const client = await this.pool.connect();
      try {
        await client.query(sql);
        this.initialized = true;
        this.isDegradedMode = false;
        return { success: true, message: 'PostgreSQL schema verified and synchronized.' };
      } finally {
        client.release();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.lastError = msg;
      return { success: false, message: `Schema migration failed: ${msg}` };
    }
  }

  /**
   * Returns current database status.
   * Never leaks raw passwords or credentials.
   */
  public async getStatus(): Promise<DatabaseStatus> {
    if (!this.isConfigured() || !this.pool) {
      return {
        isConfigured: false,
        status: 'not_configured',
        message:
          'DATABASE_URL is not configured. Running in local encrypted disk fallback mode (zero data loss).',
      };
    }

    const masked = this.getMaskedUrl();

    try {
      const pingStart = Date.now();
      const client = await this.pool.connect();
      try {
        await client.query('SELECT 1');
        const latencyMs = Date.now() - pingStart;

        let scansCount = 0;
        let auditLogsCount = 0;
        let eventsCount = 0;
        let apiKeysCount = 0;
        let gatewayRequestsCount = 0;
        let healthHistoryCount = 0;

        try {
          const scanRes = await client.query('SELECT COUNT(*) FROM security_scans');
          scansCount = parseInt(scanRes.rows[0].count, 10);
          const auditRes = await client.query('SELECT COUNT(*) FROM audit_logs');
          auditLogsCount = parseInt(auditRes.rows[0].count, 10);
          const eventRes = await client.query('SELECT COUNT(*) FROM security_events');
          eventsCount = parseInt(eventRes.rows[0].count, 10);
          const keyRes = await client.query('SELECT COUNT(*) FROM api_key_metadata');
          apiKeysCount = parseInt(keyRes.rows[0].count, 10);
          const reqRes = await client.query('SELECT COUNT(*) FROM gateway_request_logs');
          gatewayRequestsCount = parseInt(reqRes.rows[0].count, 10);
          const hlthRes = await client.query('SELECT COUNT(*) FROM system_health_history');
          healthHistoryCount = parseInt(hlthRes.rows[0].count, 10);
        } catch {
          // Tables might be initializing
        }

        this.isDegradedMode = false;
        return {
          isConfigured: true,
          status: 'connected',
          latencyMs,
          message: `Connected to PostgreSQL database (${masked}) in ${latencyMs}ms.`,
          urlMasked: masked,
          tables: {
            scansCount,
            auditLogsCount,
            eventsCount,
            apiKeysCount,
            gatewayRequestsCount,
            healthHistoryCount,
          },
        };
      } finally {
        client.release();
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      this.lastError = errMsg;
      this.isDegradedMode = true;
      return {
        isConfigured: true,
        status: 'error',
        message: `Database connection error: ${errMsg}`,
        urlMasked: masked,
      };
    }
  }

  // ==========================================
  // TABLE A: Client API Key Metadata (NEVER stores raw secrets)
  // ==========================================

  public async recordApiKeyMetadata(key: ClientApiKey): Promise<void> {
    const queryText = `
      INSERT INTO api_key_metadata (
        id, key_name, key_prefix, key_hash, allowed_models, is_revoked, last_used_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (key_hash) DO UPDATE SET
        key_name = EXCLUDED.key_name,
        allowed_models = EXCLUDED.allowed_models,
        last_used_at = EXCLUDED.last_used_at,
        is_revoked = EXCLUDED.is_revoked;
    `;
    await this.query(queryText, [
      key.id,
      key.name,
      key.keyPrefix,
      key.keyHash,
      key.allowedModels || ['*'],
      key.status === 'revoked',
      key.lastUsedAt || null,
      key.createdAt || new Date().toISOString(),
    ]);
  }

  public async getApiKeyMetadata(limit = 50, offset = 0): Promise<Array<Record<string, unknown>>> {
    const res = await this.query(
      `SELECT id, key_name, key_prefix, key_hash, allowed_models, is_revoked, revoked_reason, revoked_at, last_used_at, created_at
       FROM api_key_metadata ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return res?.rows || [];
  }

  public async revokeApiKey(keyId: string, reason?: string): Promise<boolean> {
    const res = await this.query(
      `UPDATE api_key_metadata SET is_revoked = TRUE, revoked_at = CURRENT_TIMESTAMP, revoked_reason = $1 WHERE id = $2`,
      [reason || 'Revoked by administrator', keyId]
    );
    return Boolean(res && res.rowCount && res.rowCount > 0);
  }

  // ==========================================
  // TABLE B: High-Priority Security Events
  // ==========================================

  public async recordSecurityEvent(event: SecurityEvent): Promise<void> {
    const queryText = `
      INSERT INTO security_events (
        id, request_id, timestamp, event_type, threat_category, risk_score, decision,
        model_used, detection_source, severity, title, description, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      ON CONFLICT (id) DO NOTHING;
    `;
    const metadata = event.metadata ? JSON.stringify(event.metadata) : null;
    const cat = (event as any).threatCategory || (event.metadata as any)?.category || 'general_adversarial';
    const score = typeof (event as any).riskScore === 'number' ? (event as any).riskScore : 70;
    const dec = (event as any).decision || (event.eventType === 'ATTACK_BLOCKED' ? 'BLOCK' : 'REVIEW');
    const model = (event as any).modelUsed || (event.metadata as any)?.model || 'nvidia/nemotron-3.5-lightning-30b-a3b';
    const source = (event as any).detectionSource || (event.metadata as any)?.engine || 'rule_engine';

    await this.query(queryText, [
      event.id,
      (event as any).requestId || null,
      event.timestamp || new Date().toISOString(),
      event.eventType,
      cat,
      score,
      dec,
      model,
      source,
      event.severity,
      event.title,
      event.description,
      metadata,
    ]);
  }

  public async getSecurityEvents(filter?: SecurityEventFilter): Promise<{ total: number; items: Array<Record<string, unknown>> }> {
    const limit = Math.min(filter?.limit || 50, 200);
    const offset = filter?.offset || 0;

    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (filter?.category) {
      conditions.push(`threat_category = $${idx++}`);
      params.push(filter.category);
    }
    if (filter?.decision) {
      conditions.push(`decision = $${idx++}`);
      params.push(filter.decision);
    }
    if (filter?.severity) {
      conditions.push(`severity = $${idx++}`);
      params.push(filter.severity);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await this.query(`SELECT COUNT(*) FROM security_events ${whereClause}`, params);
    const total = parseInt(countRes?.rows[0]?.count || '0', 10);

    params.push(limit, offset);
    const rowsRes = await this.query(
      `SELECT id, request_id, timestamp, event_type, threat_category, risk_score, decision,
              model_used, detection_source, severity, title, description, metadata, created_at
       FROM security_events ${whereClause} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx++}`,
      params
    );

    return { total, items: rowsRes?.rows || [] };
  }

  // ==========================================
  // TABLE C: Gateway Request Logs
  // ==========================================

  public async recordGatewayRequest(log: GatewayRequestLog): Promise<void> {
    const id = log.id || `req-log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const queryText = `
      INSERT INTO gateway_request_logs (
        id, request_id, timestamp, model, request_status, latency_ms, gateway_latency_ms, upstream_latency_ms,
        rag_usage, rag_backend, rag_matches_count, rag_highest_similarity, final_decision, status_code
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      ON CONFLICT (request_id) DO NOTHING;
    `;
    await this.query(queryText, [
      id,
      log.requestId,
      log.timestamp || new Date().toISOString(),
      log.model,
      log.requestStatus,
      log.latencyMs,
      log.gatewayLatencyMs,
      log.upstreamLatencyMs || 0,
      log.ragUsage,
      log.ragBackend || null,
      log.ragMatchesCount || 0,
      log.ragHighestSimilarity || 0.0,
      log.finalDecision,
      log.statusCode,
    ]);
  }

  public async getGatewayRequests(filter?: GatewayRequestFilter): Promise<{ total: number; items: Array<Record<string, unknown>> }> {
    const limit = Math.min(filter?.limit || 50, 200);
    const offset = filter?.offset || 0;

    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (filter?.model) {
      conditions.push(`model ILIKE $${idx++}`);
      params.push(`%${filter.model}%`);
    }
    if (filter?.decision) {
      conditions.push(`final_decision = $${idx++}`);
      params.push(filter.decision);
    }
    if (filter?.status) {
      conditions.push(`request_status = $${idx++}`);
      params.push(filter.status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await this.query(`SELECT COUNT(*) FROM gateway_request_logs ${whereClause}`, params);
    const total = parseInt(countRes?.rows[0]?.count || '0', 10);

    params.push(limit, offset);
    const rowsRes = await this.query(
      `SELECT id, request_id, timestamp, model, request_status, latency_ms, gateway_latency_ms, upstream_latency_ms,
              rag_usage, rag_backend, rag_matches_count, rag_highest_similarity, final_decision, status_code, created_at
       FROM gateway_request_logs ${whereClause} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx++}`,
      params
    );

    return { total, items: rowsRes?.rows || [] };
  }

  // ==========================================
  // TABLE D: Administrative Audit Logs
  // ==========================================

  public async recordAuditLog(log: AuditLog): Promise<void> {
    const action = (log as any).action || `HTTP_${log.httpMethod || 'POST'}_${log.securityVerdict || 'ALLOW'}`;
    const actor = (log as any).actor || 'gateway_client';
    const queryText = `
      INSERT INTO audit_logs (
        id, action, actor, details, request_id, model_alias, http_method, path, status_code,
        security_verdict, total_latency_ms, gateway_latency_ms, upstream_latency_ms
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      ON CONFLICT (id) DO NOTHING;
    `;
    await this.query(queryText, [
      log.id,
      action,
      actor,
      (log as any).details || null,
      log.requestId,
      log.modelAlias,
      log.httpMethod,
      log.path,
      log.statusCode,
      log.securityVerdict,
      log.totalLatencyMs,
      log.gatewayLatencyMs,
      log.upstreamLatencyMs || 0,
    ]);
  }

  public async getAuditLogs(filter?: AuditLogFilter): Promise<{ total: number; items: Array<Record<string, unknown>> }> {
    const limit = Math.min(filter?.limit || 50, 200);
    const offset = filter?.offset || 0;

    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (filter?.action) {
      conditions.push(`action = $${idx++}`);
      params.push(filter.action);
    }
    if (filter?.actor) {
      conditions.push(`actor = $${idx++}`);
      params.push(filter.actor);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await this.query(`SELECT COUNT(*) FROM audit_logs ${whereClause}`, params);
    const total = parseInt(countRes?.rows[0]?.count || '0', 10);

    params.push(limit, offset);
    const rowsRes = await this.query(
      `SELECT id, action, actor, details, request_id, model_alias, http_method, path, status_code,
              security_verdict, total_latency_ms, gateway_latency_ms, upstream_latency_ms, created_at
       FROM audit_logs ${whereClause} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx++}`,
      params
    );

    return { total, items: rowsRes?.rows || [] };
  }

  // ==========================================
  // TABLE E: System Health History
  // ==========================================

  public async recordHealthSnapshot(snapshot: SystemHealthSnapshot): Promise<void> {
    const id = snapshot.id || `hlth-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const queryText = `
      INSERT INTO system_health_history (
        id, timestamp, overall_status, postgres_status, chromadb_status, rag_service_status,
        providers_status, latency_ms, details
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (id) DO NOTHING;
    `;
    await this.query(queryText, [
      id,
      snapshot.timestamp || new Date().toISOString(),
      snapshot.overallStatus,
      snapshot.postgresStatus,
      snapshot.chromadbStatus,
      snapshot.ragServiceStatus,
      snapshot.providersStatus ? JSON.stringify(snapshot.providersStatus) : null,
      snapshot.latencyMs || 0,
      snapshot.details ? JSON.stringify(snapshot.details) : null,
    ]);
  }

  public async getHealthHistory(limit = 50): Promise<Array<Record<string, unknown>>> {
    const res = await this.query(
      `SELECT id, timestamp, overall_status, postgres_status, chromadb_status, rag_service_status,
              providers_status, latency_ms, details, created_at
       FROM system_health_history ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return res?.rows || [];
  }

  // ==========================================
  // Database Statistics
  // ==========================================

  public async getDatabaseStats(): Promise<Record<string, unknown>> {
    const status = await this.getStatus();
    return {
      databaseStatus: status.status,
      isConfigured: status.isConfigured,
      isDegradedMode: this.isDegradedMode,
      maskedEndpoint: status.urlMasked || 'none',
      connectionLatencyMs: status.latencyMs || 0,
      tableCounts: status.tables || {},
      lastError: this.lastError,
    };
  }

  /**
   * Persists a security scan record and its detailed findings.
   */
  public async recordScan(decision: SecurityDecision): Promise<void> {
    if (!this.isConfigured() || !this.pool) return;

    try {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');

        const insertScanQuery = `
          INSERT INTO security_scans (
            id, request_id, source_type, prompt_hash, prompt_preview,
            classification, recommended_action, risk_score, severity,
            primary_category, detected_categories, latency_ms
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          ON CONFLICT (request_id) DO NOTHING
          RETURNING id;
        `;

        const rawPrompt = (decision as any).inputPrompt || decision.ruleResult?.normalizedText || '';
        const promptPreview = rawPrompt.slice(0, 450);
        const promptHash =
          (decision as any).promptHash ||
          (rawPrompt ? crypto.createHash('sha256').update(rawPrompt).digest('hex') : 'hash');

        const scanRes = await client.query(insertScanQuery, [
          decision.scanId || `scan-${decision.requestId}`,
          decision.requestId,
          'gateway_api',
          promptHash,
          promptPreview,
          decision.classification,
          decision.recommendedAction,
          decision.riskScore,
          decision.severity,
          decision.primaryCategory,
          decision.detectedCategories,
          decision.processingTimeMs || 0,
        ]);

        const scanId = scanRes.rows[0]?.id;
        if (scanId && decision.evidence.length > 0) {
          for (const finding of decision.evidence) {
            await client.query(
              `INSERT INTO security_findings (
                id, scan_id, engine, category, severity, confidence, title, description, evidence
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
              [
                finding.id || `fnd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                scanId,
                finding.engine || 'rule_engine',
                finding.category,
                finding.severity,
                finding.confidence,
                finding.title,
                finding.description,
                finding.evidence || '',
              ]
            );
          }
        }

        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        console.warn('[DatabaseManager] Error persisting scan to PostgreSQL:', err);
      } finally {
        client.release();
      }
    } catch (err) {
      console.warn('[DatabaseManager] Failed to get client for scan insert:', err);
    }
  }
}

export const dbManager = new DatabaseManager();
