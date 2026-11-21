/**
 * SentinelLM In-Memory Sliding Window Rate Limiter
 * Provides thread-safe, memory-efficient request throttling per client key or IP address.
 */

interface RateLimitRecord {
  timestamps: number[];
}

export class SlidingWindowRateLimiter {
  private records = new Map<string, RateLimitRecord>();
  private windowMs: number;
  private maxRequests: number;

  constructor(windowMs = 60000, maxRequests = 120) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;

    // Periodic cleanup of stale records every 2 minutes
    setInterval(() => this.cleanup(), 120000).unref();
  }

  public check(key: string, limitOverride?: number): { allowed: boolean; remaining: number; resetMs: number; total: number } {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    const limit = limitOverride && limitOverride > 0 ? limitOverride : this.maxRequests;

    let record = this.records.get(key);
    if (!record) {
      record = { timestamps: [] };
      this.records.set(key, record);
    }

    // Filter timestamps within current window
    record.timestamps = record.timestamps.filter((ts) => ts > windowStart);

    if (record.timestamps.length >= limit) {
      const oldest = record.timestamps[0];
      const resetMs = Math.max(0, oldest + this.windowMs - now);
      return {
        allowed: false,
        remaining: 0,
        resetMs,
        total: record.timestamps.length,
      };
    }

    record.timestamps.push(now);
    return {
      allowed: true,
      remaining: Math.max(0, limit - record.timestamps.length),
      resetMs: this.windowMs,
      total: record.timestamps.length,
    };
  }

  private cleanup(): void {
    const cutoff = Date.now() - this.windowMs;
    for (const [key, record] of this.records.entries()) {
      record.timestamps = record.timestamps.filter((ts) => ts > cutoff);
      if (record.timestamps.length === 0) {
        this.records.delete(key);
      }
    }
  }
}

export const gatewayRateLimiter = new SlidingWindowRateLimiter(60000, 120);
