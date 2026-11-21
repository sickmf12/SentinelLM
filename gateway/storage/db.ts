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
  tables?: {
    scansCount?: number;
    auditLogsCount?: number;
    eventsCount?: number;
    apiKeysCount?: number;
  };
}

export class DatabaseManager {
  private dbUrl: string | undefined;
  private pool: pg.Pool | null = null;
  private initialized: boolean = false;

  constructor() {
    this.dbUrl = process.env.DATABASE_URL;
    if (this.isConfigured()) {
      try {
        this.pool = new Pool({
          connectionString: this.dbUrl,
          connectionTimeoutMillis: 5000,
          idleTimeoutMillis: 10000,
          max: 10,
        });
      } catch (err) {
        console.warn('[DatabaseManager] Failed to create connection pool:', err);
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
      return `${parsed.protocol}//${parsed.username ? '***:***@' : ''}${parsed.host}${parsed.pathname}`;
    } catch {
      return 'postgresql://***:***@host/db';
    }
  }

  /**
   * Initializes database tables from database/schema.sql if not already present.
   */
  public async initSchema(): Promise<{ success: boolean; message: string }> {
    if (!this.isConfigured() || !this.pool) {
      return {
        success: false,
        message: 'DATABASE_URL is not configured; running in disk-backed store mode.',
      };
    }

    try {
      if (!fs.existsSync(SCHEMA_FILE_PATH)) {
        return { success: false, message: `Schema file not found at ${SCHEMA_FILE_PATH}` };
      }

      const sql = fs.readFileSync(SCHEMA_FILE_PATH, 'utf-8');
      await this.pool.query(sql);
      this.initialized = true;
      return { success: true, message: 'PostgreSQL schema verified and synchronized.' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, message: `Schema migration failed: ${msg}` };
    }
  }

  /**
   * Returns current database status.
   * Never leaks passwords in error messages or URL strings.
   */
  public async getStatus(): Promise<DatabaseStatus> {
    if (!this.isConfigured() || !this.pool) {
      return {
        isConfigured: false,
        status: 'not_configured',
        message:
          'DATABASE_URL is not configured. Running in high-performance in-memory and disk-backed telemetry mode.',
      };
    }

    const masked = this.getMaskedUrl();

    try {
      const pingStart = Date.now();
      const client = await this.pool.connect();
      try {
        await client.query('SELECT 1');
        const latencyMs = Date.now() - pingStart;

        // Query table counts if schema is initialized
        let scansCount = 0;
        let auditLogsCount = 0;
        let eventsCount = 0;
        let apiKeysCount = 0;

        try {
          const scanRes = await client.query('SELECT COUNT(*) FROM security_scans');
          scansCount = parseInt(scanRes.rows[0].count, 10);
          const auditRes = await client.query('SELECT COUNT(*) FROM audit_logs');
          auditLogsCount = parseInt(auditRes.rows[0].count, 10);
          const eventRes = await client.query('SELECT COUNT(*) FROM security_events');
          eventsCount = parseInt(eventRes.rows[0].count, 10);
          const keyRes = await client.query('SELECT COUNT(*) FROM api_keys');
          apiKeysCount = parseInt(keyRes.rows[0].count, 10);
        } catch {
          // Tables might not be initialized yet
        }

        return {
          isConfigured: true,
          status: 'connected',
          message: `Connected to PostgreSQL database (${masked}) in ${latencyMs}ms.`,
          urlMasked: masked,
          tables: {
            scansCount,
            auditLogsCount,
            eventsCount,
            apiKeysCount,
          },
        };
      } finally {
        client.release();
      }
    } catch (err: unknown) {
      return {
        isConfigured: true,
        status: 'error',
        message: `Database connection error: ${err instanceof Error ? err.message : String(err)}`,
        urlMasked: masked,
      };
    }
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
            request_id, source_type, prompt_hash, prompt_preview,
            classification, recommended_action, risk_score, severity,
            primary_category, detected_categories, latency_ms
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (request_id) DO NOTHING
          RETURNING id;
        `;

        const rawPrompt = (decision as any).inputPrompt || decision.ruleResult?.normalizedText || '';
        const promptPreview = rawPrompt.slice(0, 450);
        const promptHash = (decision as any).promptHash || (rawPrompt ? crypto.createHash('sha256').update(rawPrompt).digest('hex') : 'hash');

        const scanRes = await client.query(insertScanQuery, [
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
                scan_id, engine, category, severity, confidence, title, description, evidence
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [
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

  /**
   * Persists an audit log entry.
   */
  public async recordAuditLog(log: AuditLog): Promise<void> {
    if (!this.isConfigured() || !this.pool) return;

    try {
      await this.pool.query(
        `INSERT INTO audit_logs (
          request_id, model_alias, http_method, path, status_code,
          security_verdict, total_latency_ms, gateway_latency_ms, upstream_latency_ms,
          input_tokens, output_tokens
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          log.requestId,
          log.modelAlias,
          log.httpMethod,
          log.path,
          log.statusCode,
          log.securityVerdict,
          log.totalLatencyMs,
          log.gatewayLatencyMs,
          log.upstreamLatencyMs || 0,
          log.inputTokens || 0,
          log.outputTokens || 0,
        ]
      );
    } catch (err) {
      console.warn('[DatabaseManager] Error persisting audit log to PostgreSQL:', err);
    }
  }

  /**
   * Persists a security event entry.
   */
  public async recordSecurityEvent(event: SecurityEvent): Promise<void> {
    if (!this.isConfigured() || !this.pool) return;

    try {
      await this.pool.query(
        `INSERT INTO security_events (
          event_type, severity, title, description, metadata
        ) VALUES ($1, $2, $3, $4, $5)`,
        [
          event.eventType,
          event.severity,
          event.title,
          event.description,
          event.metadata ? JSON.stringify(event.metadata) : null,
        ]
      );
    } catch (err) {
      console.warn('[DatabaseManager] Error persisting security event to PostgreSQL:', err);
    }
  }
}

export const dbManager = new DatabaseManager();
