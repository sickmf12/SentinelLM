import { Request, Response, NextFunction } from 'express';

/**
 * SentinelLM Sliding Window Rate Limiter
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

  public getMaxRequests(): number {
    return this.maxRequests;
  }

  public getWindowMs(): number {
    return this.windowMs;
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

  public reset(key?: string): void {
    if (key) {
      this.records.delete(key);
    } else {
      this.records.clear();
    }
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

// 1. Gateway Chat Completions: 60 requests/min per client key or client IP
export const gatewayChatLimiter = new SlidingWindowRateLimiter(60000, 60);

// 2. Authentication Attempts: 10 requests/min per IP
export const authAttemptsLimiter = new SlidingWindowRateLimiter(60000, 10);

// 3. Management Endpoints: 30 requests/min per IP/token
export const managementLimiter = new SlidingWindowRateLimiter(60000, 30);

// 4. File Uploads (PDF/Image): 15 uploads/min per IP
export const fileUploadLimiter = new SlidingWindowRateLimiter(60000, 15);

// Default backwards-compatible limiter
export const gatewayRateLimiter = gatewayChatLimiter;

/**
 * Creates standard Express middleware enforcing rate limits and returning HTTP 429.
 * Does NOT accidentally block legitimate internal health polling.
 */
export function createRateLimitMiddleware(
  limiter: SlidingWindowRateLimiter,
  options: {
    keyGenerator?: (req: Request) => string;
    errorMessage?: string;
    exemptLoopback?: boolean;
    limitOverride?: number;
  } = {}
) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Exempt internal loopback if specified (avoids blocking dashboard health polling)
    if (options.exemptLoopback) {
      const remoteIp = (req.socket.remoteAddress || req.ip || '').toString();
      const isLoopback = remoteIp === '127.0.0.1' || remoteIp === '::1' || remoteIp.includes('127.0.0.1');
      const referer = (req.headers['referer'] || req.headers['origin'] || '').toString();
      const isLocalDashboard = isLoopback && (referer.includes('localhost:3000') || referer.includes('127.0.0.1:3000'));
      if (isLocalDashboard) {
        return next();
      }
    }

    const key = options.keyGenerator
      ? options.keyGenerator(req)
      : (req.headers['authorization'] || req.socket.remoteAddress || req.ip || 'anonymous').toString();

    const check = limiter.check(key, options.limitOverride);

    res.setHeader('X-RateLimit-Limit', limiter.getMaxRequests());
    res.setHeader('X-RateLimit-Remaining', check.remaining);
    res.setHeader('X-RateLimit-Reset', Math.ceil(check.resetMs / 1000));

    if (!check.allowed) {
      res.setHeader('Retry-After', Math.ceil(check.resetMs / 1000));
      res.status(429).json({
        error: {
          message: options.errorMessage || 'Too many requests. Rate limit exceeded, please retry later.',
          type: 'rate_limit_error',
          code: 'rate_limit_exceeded',
          retryAfterSeconds: Math.ceil(check.resetMs / 1000),
        },
      });
      return;
    }

    next();
  };
}
