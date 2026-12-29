import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { storage } from '../../storage';
import { adminStatsFilterSchema } from '../../../shared/schema';
import { AuditAction, AuditLogger, AuditStatus } from '../models/AuditLog';
import { getClientIp } from '../middleware/http';

const router = Router();
const auditLogger = new AuditLogger(storage);

const count = z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
  .pipe(z.number().int().nonnegative().safe());

const otpStatsSchema = z.object({
  total_requests: count,
  failed_attempts: count,
  lockouts_triggered: count,
  email_sends: count,
  sms_sends: count,
});

const twoFactorStatsSchema = z.object({
  total_users: count,
  users_with_2fa: count,
  email_2fa_users: count,
  sms_2fa_users: count,
});

async function getOtpStats(hours: number) {
  return otpStatsSchema.parse(await storage.getOtpStats(hours));
}

async function getTwoFactorStats() {
  return twoFactorStatsSchema.parse(await storage.get2FAStats());
}

interface AuthRequest extends Request {
  user?: {
    id: number;
    email: string;
    isAdmin?: boolean;
  };
}

const adminMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { user } = req;
    if (!user || !user.id) {
      return res.status(401).json({
        error: 'Authentication required',
        message: 'Please log in to access admin features.'
      });
    }

    const adminEmails = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map(email => email.trim().toLowerCase())
      .filter(Boolean);
    const isAdmin = adminEmails.length > 0 && adminEmails.includes(user.email.trim().toLowerCase());

    if (!isAdmin) {
      await auditLogger.log(
        'admin_access_denied',
        AuditStatus.FAILURE,
        {
          userId: user.id,
          ipAddress: getClientIp(req),
          userAgent: req.headers['user-agent'] || 'unknown',
          details: {
            email: auditLogger.maskEmail(user.email),
            attemptedRoute: req.path
          }
        }
      );

      return res.status(403).json({
        error: 'Access denied',
        message: 'Administrative privileges required.'
      });
    }

    await auditLogger.log(
      'admin_access_granted',
      AuditStatus.SUCCESS,
      {
        userId: user.id,
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'] || 'unknown',
        details: {
          email: auditLogger.maskEmail(user.email),
          route: req.path
        }
      }
    );

    next();
  } catch {
    console.error('Admin middleware error');
    res.status(500).json({
      error: 'Internal server error',
      message: 'Error checking admin privileges.'
    });
  }
};

/**
 * @route   GET /admin/stats/otp
 * @desc    Get OTP statistics for admin dashboard
 * @access  Admin only
 * @query   hours (optional) - Time window in hours (default: 24)
 */
router.get('/otp', adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    // Validate query parameters
    const validation = adminStatsFilterSchema.safeParse(req.query);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid parameters',
        message: 'Please provide valid query parameters.',
        details: validation.error.errors.map(e => e.message)
      });
    }

    const { hours } = validation.data;

    const stats = await getOtpStats(hours);

    const lockoutRate = stats.total_requests > 0
      ? (stats.lockouts_triggered / stats.total_requests * 100).toFixed(2)
      : 0;

    res.json({
      timeWindow: {
        hours,
        start: new Date(Date.now() - hours * 60 * 60 * 1000).toISOString(),
        end: new Date().toISOString()
      },
      requests: {
        total: stats.total_requests,
        failed: stats.failed_attempts
      },
      security: {
        lockoutsTriggered: stats.lockouts_triggered,
        lockoutRate: `${lockoutRate}%`
      },
      channels: {
        email: stats.email_sends,
        sms: stats.sms_sends
      },
      metadata: {
        generatedAt: new Date().toISOString(),
        requestedBy: req.user?.email
      }
    });

  } catch (error) {
    console.error('Error getting OTP stats:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to retrieve OTP statistics.'
    });
  }
});

/**
 * @route   GET /admin/stats/2fa
 * @desc    Get 2FA adoption and usage statistics
 * @access  Admin only
 */
router.get('/2fa', adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const {
      total_users: totalUsers,
      users_with_2fa: usersWith2FA,
      email_2fa_users: emailUsers,
      sms_2fa_users: smsUsers,
    } = await getTwoFactorStats();
    const adoptionRate = totalUsers > 0 
      ? (usersWith2FA / totalUsers * 100).toFixed(2)
      : 0;

    res.json({
      adoption: {
        totalUsers,
        usersWith2FA,
        adoptionRate: `${adoptionRate}%`,
        usersWithout2FA: totalUsers - usersWith2FA
      },
      channels: {
        email: {
          count: emailUsers,
          percentage: usersWith2FA > 0 ? `${(emailUsers / usersWith2FA * 100).toFixed(1)}%` : '0%'
        },
        sms: {
          count: smsUsers,
          percentage: usersWith2FA > 0 ? `${(smsUsers / usersWith2FA * 100).toFixed(1)}%` : '0%'
        }
      },
      metadata: {
        generatedAt: new Date().toISOString(),
        requestedBy: req.user?.email
      }
    });

  } catch (error) {
    console.error('Error getting 2FA stats:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to retrieve 2FA statistics.'
    });
  }
});

/**
 * @route   GET /admin/stats/security
 * @desc    Get security-related statistics and alerts
 * @access  Admin only
 */
router.get('/security', adminMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const validation = adminStatsFilterSchema.safeParse(req.query);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid parameters',
        message: 'Please provide valid query parameters.',
      });
    }
    const { hours } = validation.data;

    const [otpStats, securityEvents] = await Promise.all([
      getOtpStats(hours),
      auditLogger.getSecurityAlerts(hours)
    ]);
    const suspiciousIPs = new Set(securityEvents
      .filter(event => event.action === AuditAction.SUSPICIOUS_ACTIVITY && event.ip_address && event.ip_address !== 'unknown')
      .map(event => event.ip_address));

    res.json({
      timeWindow: {
        hours,
        start: new Date(Date.now() - hours * 60 * 60 * 1000).toISOString(),
        end: new Date().toISOString()
      },
      alerts: {
        recent: securityEvents.slice(0, 5)
      },
      threats: {
        failedAttempts: otpStats.failed_attempts,
        accountLockouts: otpStats.lockouts_triggered,
        suspiciousIPs: suspiciousIPs.size
      },
      metadata: {
        generatedAt: new Date().toISOString(),
        requestedBy: req.user?.email
      }
    });

  } catch (error) {
    console.error('Error getting security stats:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to retrieve security statistics.'
    });
  }
});

/**
 * @route   GET /admin/stats/overview
 * @desc    Get comprehensive dashboard overview
 * @access  Admin only
 */
router.get('/overview', adminMiddleware, async (req: Request, res: Response) => {
  try {
    const validation = adminStatsFilterSchema.safeParse(req.query);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid parameters',
        message: 'Please provide valid query parameters.',
      });
    }
    const { hours } = validation.data;

    // Get all statistics in parallel
    const [otpStats, twoFAStats, securityEvents] = await Promise.all([
      getOtpStats(hours),
      getTwoFactorStats(),
      auditLogger.getSecurityAlerts(hours)
    ]);

    res.json({
      timeWindow: {
        hours,
        start: new Date(Date.now() - hours * 60 * 60 * 1000).toISOString(),
        end: new Date().toISOString()
      },
      authentication: {
        otp: {
          totalRequests: otpStats.total_requests,
          failedAttempts: otpStats.failed_attempts,
          lockouts: otpStats.lockouts_triggered
        },
        twoFactor: {
          totalUsers: twoFAStats.total_users,
          enabledUsers: twoFAStats.users_with_2fa,
          adoptionRate: twoFAStats.total_users > 0
            ? `${(twoFAStats.users_with_2fa / twoFAStats.total_users * 100).toFixed(1)}%`
            : '0.0%'
        }
      },
      security: {
        alertsCount: securityEvents.length
      },
      system: {
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version
      }
    });

  } catch (error) {
    console.error('Error getting overview stats:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to retrieve overview statistics.'
    });
  }
});

export default router;
