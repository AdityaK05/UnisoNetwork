import type { Request, Response, NextFunction } from 'express';
import { OtpSecurity } from '../security/otpSecurity';
import type { AuditLogger } from '../models/AuditLog';

interface RateLimitStorage {
  getRateLimit(key: string): Promise<{
    requests: number;
    window_start: Date | string;
    expires_at: Date | string;
  } | null>;
  incrementRateLimit(key: string, windowStart: Date, expiresAt: Date): Promise<void>;
  deleteRateLimit(key: string): Promise<void>;
}

type RateLimitAudit = Pick<AuditLogger, 'logRateLimit'>;

export interface RateLimitConfig {
  windowMs: number;        // Time window in milliseconds
  maxRequests: number;     // Max requests per window
  keyGenerator?: (req: Request) => string;  // Custom key generation
  skipSuccessfulRequests?: boolean;         // Don't count successful requests
  skipFailedRequests?: boolean;             // Don't count failed requests
  message?: string;        // Custom error message
  statusCode?: number;     // HTTP status code for rate limit exceeded
  headers?: boolean;       // Include rate limit headers in response
}

export interface RateLimitInfo {
  key: string;
  requests: number;
  windowStart: Date;
  expiresAt: Date;
  remaining: number;
  resetTime: Date;
}

interface RateLimitedRequest extends Request {
  rateLimit?: RateLimitInfo;
}

export class RateLimit {
  private readonly config: Required<RateLimitConfig>;

  constructor(
    config: RateLimitConfig,
    private readonly storage: RateLimitStorage,
    private readonly auditLogger: RateLimitAudit
  ) {
    this.config = {
      keyGenerator: (req: Request) => this.defaultKeyGenerator(req),
      skipSuccessfulRequests: false,
      skipFailedRequests: false,
      message: 'Too many requests, please try again later',
      statusCode: 429,
      headers: true,
      ...config
    };
  }

  /**
   * Default key generator: IP + route
   */
  private defaultKeyGenerator(req: Request): string {
    const ip = this.getClientIp(req);
    const route = req.route?.path || req.path;
    return OtpSecurity.generateRateLimitKey(ip, route);
  }

  /**
   * Get client IP address from request
   */
  private getClientIp(req: Request): string {
    return (
      (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      (req.headers['x-real-ip'] as string) ||
      req.connection.remoteAddress ||
      req.socket.remoteAddress ||
      'unknown'
    );
  }

  /**
   * Get user agent from request
   */
  private getUserAgent(req: Request): string {
    return req.headers['user-agent'] || 'unknown';
  }

  /**
   * Create rate limit middleware
   */
  middleware() {
    return async (req: RateLimitedRequest, res: Response, next: NextFunction) => {
      try {
        const key = this.config.keyGenerator(req);
        const now = new Date();
        
        const rateLimitInfo = await this.getRateLimitInfo(key, now);

        if (rateLimitInfo && rateLimitInfo.requests >= this.config.maxRequests) {
          await this.auditLogger.logRateLimit(key, {
            ipAddress: this.getClientIp(req),
            userAgent: this.getUserAgent(req),
            details: {
              route: req.path,
              method: req.method,
              requests: rateLimitInfo.requests,
              limit: this.config.maxRequests,
              windowMs: this.config.windowMs
            }
          });

          if (this.config.headers) {
            this.addRateLimitHeaders(res, rateLimitInfo);
          }

          return res.status(this.config.statusCode).json({
            error: 'Rate limit exceeded',
            message: this.config.message,
            retryAfter: Math.ceil((rateLimitInfo.resetTime.getTime() - now.getTime()) / 1000)
          });
        }

        const expiresAt = new Date(now.getTime() + this.config.windowMs);
        await this.storage.incrementRateLimit(key, now, expiresAt);

        if (rateLimitInfo) {
          req.rateLimit = {
            ...rateLimitInfo,
            remaining: Math.max(0, this.config.maxRequests - rateLimitInfo.requests - 1)
          };
          if (this.config.headers) {
            this.addRateLimitHeaders(res, req.rateLimit);
          }
        }
      } catch (error) {
        console.error('Rate limit middleware error:', error);
      }
      next();
    };
  }

  /**
   * Get current rate limit information
   */
  private async getRateLimitInfo(key: string, now: Date): Promise<RateLimitInfo | null> {
    try {
      const existing = await this.storage.getRateLimit(key);
      const active = existing && now <= new Date(existing.expires_at) &&
        now.getTime() - new Date(existing.window_start).getTime() < this.config.windowMs;
      const requests = active ? existing.requests : 0;
      const expiresAt = active ? new Date(existing.expires_at) : new Date(now.getTime() + this.config.windowMs);

      return {
        key,
        requests,
        windowStart: active ? new Date(existing.window_start) : now,
        expiresAt,
        remaining: Math.max(0, this.config.maxRequests - requests),
        resetTime: expiresAt
      };
    } catch (error) {
      console.error('Error getting rate limit info:', error);
      return null;
    }
  }

  /**
   * Add rate limit headers to response
   */
  private addRateLimitHeaders(res: Response, info: RateLimitInfo): void {
    res.set({
      'X-RateLimit-Limit': this.config.maxRequests.toString(),
      'X-RateLimit-Remaining': info.remaining.toString(),
      'X-RateLimit-Reset': Math.ceil(info.resetTime.getTime() / 1000).toString(),
      'X-RateLimit-Window': Math.ceil(this.config.windowMs / 1000).toString()
    });
  }

  /**
   * Reset rate limit for a specific key (admin function)
   */
  async resetRateLimit(key: string): Promise<void> {
    try {
      await this.storage.deleteRateLimit(key);
    } catch (error) {
      console.error('Error resetting rate limit:', error);
      throw error;
    }
  }

  /**
   * Get rate limit status for a key
   */
  async getRateLimitStatus(key: string): Promise<RateLimitInfo | null> {
    return this.getRateLimitInfo(key, new Date());
  }
}

/**
 * Pre-configured rate limiters for common use cases
 */
export class RateLimiters {
  static createOtpRequestLimiter(storage: RateLimitStorage, auditLogger: RateLimitAudit): RateLimit {
    return new RateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 5, // 5 OTP requests per 15 minutes per IP
      message: 'Too many OTP requests. Please try again later.',
    }, storage, auditLogger);
  }

  static createOtpVerifyLimiter(storage: RateLimitStorage, auditLogger: RateLimitAudit): RateLimit {
    return new RateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 20, // 20 verification attempts per 15 minutes per IP
      message: 'Too many verification attempts. Please try again later.',
    }, storage, auditLogger);
  }

  static createApiLimiter(storage: RateLimitStorage, auditLogger: RateLimitAudit): RateLimit {
    return new RateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 100, // 100 API requests per 15 minutes per IP
      message: 'Too many API requests. Please try again later.',
    }, storage, auditLogger);
  }

  static createAuthLimiter(storage: RateLimitStorage, auditLogger: RateLimitAudit): RateLimit {
    return new RateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 10, // 10 auth attempts per 15 minutes per IP
      message: 'Too many authentication attempts. Please try again later.',
      keyGenerator: (req: Request) => {
        // Include email/phone in rate limit key for auth routes
        const ip = req.headers['x-forwarded-for'] as string || req.connection.remoteAddress;
        const identifier = req.body?.email || req.body?.phone || '';
        return `auth:${ip}:${identifier}`;
      }
    }, storage, auditLogger);
  }
}

export default RateLimit;
