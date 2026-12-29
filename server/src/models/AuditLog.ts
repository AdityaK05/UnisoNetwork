import { auditLogSchema } from '../../../shared/schema';
import type { z } from 'zod';

export type AuditLogData = z.infer<typeof auditLogSchema>;

interface AuditLogRow {
  id: number;
  user_id: number | null;
  action: string;
  channel: string | null;
  purpose: string | null;
  status: AuditLogData['status'];
  ip_address: string | null;
  user_agent: string | null;
  details: unknown;
  timestamp: Date | string;
}

interface AuditStorage {
  createAuditLog(data: AuditLogData): Promise<unknown>;
  getUserAuditLogs(userId: number, limit: number, offset: number, actions?: string[]): Promise<AuditLogRow[]>;
  getAuditLogsByActions(actions: string[], hours: number, limit: number): Promise<AuditLogRow[]>;
}

export interface AuditContext {
  userId?: number;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, unknown>;
  purpose?: AuditPurpose;
  channel?: AuditChannel;
}

export enum AuditAction {
  // OTP Actions
  OTP_SEND = 'otp_send',
  OTP_VERIFY = 'otp_verify',
  OTP_VERIFY_FAIL = 'otp_verify_fail',
  OTP_RESEND = 'otp_resend',
  OTP_EXPIRED = 'otp_expired',
  OTP_LOCKED = 'otp_locked',
  OTP_RATE_LIMITED = 'otp_rate_limited',
  
  // Authentication Actions
  USER_REGISTER = 'user_register',
  USER_LOGIN = 'user_login',
  USER_LOGIN_FAIL = 'user_login_fail',
  USER_LOGOUT = 'user_logout',
  
  // Password Reset Actions
  PASSWORD_RESET = 'password_reset',
  PASSWORD_RESET_REQUEST = 'password_reset_request',
  PASSWORD_RESET_COMPLETE = 'password_reset_complete',
  PASSWORD_RESET_ATTEMPT = 'password_reset_attempt',
  PASSWORD_RESET_TOKEN_VALIDATION = 'password_reset_token_validation',
  PASSWORD_CHANGE = 'password_change',
  
  // Security Events
  SUSPICIOUS_ACTIVITY = 'suspicious_activity',
  ACCOUNT_LOCKED = 'account_locked',
  RATE_LIMIT_EXCEEDED = 'rate_limit_exceeded',
  INVALID_TOKEN = 'invalid_token',
}

export enum AuditStatus {
  SUCCESS = 'success',
  FAILURE = 'failure',
  BLOCKED = 'blocked',
}

export enum AuditChannel {
  EMAIL = 'email',
  SMS = 'sms',
}

export enum AuditPurpose {
  SIGNUP = 'signup',
  LOGIN = 'login',
  RESET = 'reset',
}

/**
 * Audit logging service for security events
 */
export class AuditLogger {
  constructor(private readonly storage: AuditStorage) {}

  /**
   * Log a security event
   */
  async log(
    action: AuditAction | string,
    status: AuditStatus,
    context: AuditContext = {},
    channel?: AuditChannel,
    purpose?: AuditPurpose
  ): Promise<void> {
    try {
      const auditData: AuditLogData = {
        user_id: context.userId,
        action,
        channel,
        purpose,
        status,
        ip_address: context.ipAddress,
        user_agent: context.userAgent,
        details: context.details ? JSON.stringify(context.details) : undefined,
      };

      await this.storage.createAuditLog(auditLogSchema.parse(auditData));
      this.logToConsole(action, status, context, channel, purpose);
    } catch (error) {
      console.error('Failed to create audit log:', error);
      // Don't throw - audit logging should not break the main flow
    }
  }

  /**
   * Log OTP send event
   */
  async logOtpSend(
    contactInfo: string,
    channel: AuditChannel,
    purpose: AuditPurpose,
    status: AuditStatus,
    context: AuditContext = {}
  ): Promise<void> {
    await this.log(
      AuditAction.OTP_SEND,
      status,
      {
        ...context,
        details: {
          ...context.details,
          contactInfo: this.maskContactInfo(contactInfo),
          timestamp: new Date().toISOString(),
        }
      },
      channel,
      purpose
    );
  }

  /**
   * Log OTP verification attempt
   */
  async logOtpVerify(
    contactInfo: string,
    channel: AuditChannel,
    purpose: AuditPurpose,
    status: AuditStatus,
    context: AuditContext = {},
    attempts?: number
  ): Promise<void> {
    const action = status === AuditStatus.SUCCESS ? 
      AuditAction.OTP_VERIFY : 
      AuditAction.OTP_VERIFY_FAIL;

    await this.log(
      action,
      status,
      {
        ...context,
        details: {
          ...context.details,
          contactInfo: this.maskContactInfo(contactInfo),
          attempts,
          timestamp: new Date().toISOString(),
        }
      },
      channel,
      purpose
    );
  }

  /**
   * Log account lockout
   */
  async logAccountLock(
    contactInfo: string,
    channel: AuditChannel,
    purpose: AuditPurpose,
    context: AuditContext = {},
    lockDurationMinutes?: number
  ): Promise<void> {
    await this.log(
      AuditAction.OTP_LOCKED,
      AuditStatus.BLOCKED,
      {
        ...context,
        details: {
          ...context.details,
          contactInfo: this.maskContactInfo(contactInfo),
          lockDurationMinutes,
          timestamp: new Date().toISOString(),
        }
      },
      channel,
      purpose
    );
  }

  /**
   * Log rate limiting event
   */
  async logRateLimit(
    rateLimitKey: string,
    context: AuditContext = {}
  ): Promise<void> {
    await this.log(
      AuditAction.RATE_LIMIT_EXCEEDED,
      AuditStatus.BLOCKED,
      {
        ...context,
        details: {
          ...context.details,
          rateLimitKey,
          timestamp: new Date().toISOString(),
        }
      }
    );
  }

  /**
   * Log user registration
   */
  async logUserRegistration(
    userId: number,
    email: string,
    channel: AuditChannel,
    status: AuditStatus,
    context: AuditContext = {}
  ): Promise<void> {
    await this.log(
      AuditAction.USER_REGISTER,
      status,
      {
        ...context,
        userId,
        details: {
          ...context.details,
          email: this.maskEmail(email),
          timestamp: new Date().toISOString(),
        }
      },
      channel,
      AuditPurpose.SIGNUP
    );
  }

  /**
   * Get audit logs for a user (with pagination)
   */
  async getUserAuditLogs(
    userId: number,
    limit: number = 50,
    offset: number = 0,
    actions?: AuditAction[]
  ): Promise<AuditLogRow[]> {
    return this.storage.getUserAuditLogs(userId, limit, offset, actions);
  }

  /**
   * Get security alerts (failed attempts, locked accounts, etc.)
   */
  async getSecurityAlerts(
    hours: number = 24,
    limit: number = 100
  ): Promise<AuditLogRow[]> {
    return this.storage.getAuditLogsByActions([
      AuditAction.OTP_VERIFY_FAIL,
      AuditAction.OTP_LOCKED,
      AuditAction.RATE_LIMIT_EXCEEDED,
      AuditAction.SUSPICIOUS_ACTIVITY,
    ], hours, limit);
  }

  /**
   * Mask contact information for privacy
   */
  public maskContactInfo(contactInfo: string): string {
    if (contactInfo.includes('@')) {
      // Email
      const [local, domain] = contactInfo.split('@');
      const maskedLocal = local.length > 2 ? 
        local.substring(0, 2) + '*'.repeat(local.length - 2) : 
        local;
      return `${maskedLocal}@${domain}`;
    } else {
      // Phone number
      const cleaned = contactInfo.replace(/\D/g, '');
      if (cleaned.length >= 10) {
        return `${cleaned.substring(0, 3)}-***-${cleaned.substring(cleaned.length - 4)}`;
      }
      return '***-***-' + cleaned.substring(cleaned.length - 4);
    }
  }

  /**
   * Mask email for logging
   */
  public maskEmail(email: string): string {
    return this.maskContactInfo(email);
  }

  /**
   * Console logging for development
   */
  private logToConsole(
    action: string,
    status: AuditStatus,
    context: AuditContext,
    channel?: AuditChannel,
    purpose?: AuditPurpose
  ): void {
    const timestamp = new Date().toISOString();
    const statusEmoji = status === AuditStatus.SUCCESS ? '✅' : 
                       status === AuditStatus.FAILURE ? '❌' : '🚫';
    
    console.log(`${statusEmoji} [AUDIT] ${timestamp} - ${action}`, {
      status,
      channel,
      purpose,
      userId: context.userId,
      ip: context.ipAddress?.substring(0, 8) + '***', // Partial IP for privacy
      details: context.details
    });
  }
}
