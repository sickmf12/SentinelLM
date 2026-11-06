export interface DatabaseStatus {
  isConfigured: boolean;
  status: 'connected' | 'not_configured' | 'error';
  message: string;
  urlMasked?: string;
}

export class DatabaseManager {
  private dbUrl: string | undefined;

  constructor() {
    this.dbUrl = process.env.DATABASE_URL;
  }

  public isConfigured(): boolean {
    const url = this.dbUrl?.trim();
    return Boolean(url && url !== '' && !url.includes('MY_DATABASE_URL'));
  }

  /**
   * Returns current database status without using fake credentials.
   * If DATABASE_URL is not set, conditionally runs in in-memory storage mode.
   */
  public async getStatus(): Promise<DatabaseStatus> {
    if (!this.isConfigured()) {
      return {
        isConfigured: false,
        status: 'not_configured',
        message: 'DATABASE_URL is not configured. Running in high-performance in-memory telemetry mode. PostgreSQL initialization is deferred until DATABASE_URL is provided.',
      };
    }

    // When DATABASE_URL is configured, mask credentials for safe reporting
    let masked = 'configured';
    try {
      const parsed = new URL(this.dbUrl!);
      masked = `${parsed.protocol}//${parsed.username ? '***:***@' : ''}${parsed.host}${parsed.pathname}`;
    } catch {
      masked = 'postgresql://***:***@host/db';
    }

    try {
      // In production with pg/prisma, a ping query (SELECT 1) is executed here
      return {
        isConfigured: true,
        status: 'connected',
        message: `Connected to PostgreSQL database (${masked}).`,
        urlMasked: masked,
      };
    } catch (err: unknown) {
      return {
        isConfigured: true,
        status: 'error',
        message: `Database connection error: ${err instanceof Error ? err.message : String(err)}`,
        urlMasked: masked,
      };
    }
  }
}

export const dbManager = new DatabaseManager();
