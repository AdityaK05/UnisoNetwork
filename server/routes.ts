// ...existing code...

import { Express, Request, Response } from "express";
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createServer, Server } from "http";
import { storage } from "./storage";
import bcrypt from 'bcryptjs';
import { ZodError } from 'zod';
import { createSessions, parseCookies, publicUser, type Identity } from './src/middleware/session';
import { notifier } from './src/notifications/notifier';
import { OtpSecurity } from './src/security/otpSecurity';
import { AuditLogger, AuditAction, AuditStatus, AuditChannel, AuditPurpose } from './src/models/AuditLog';
import { RateLimiters } from './src/middleware/rateLimit';
import {
  sendOtpSchema, loginSchema, twoFactorRequestSchema, loginWith2FASchema,
  twoFactorSetupSchema, backupCodeVerifySchema, verifyOtpRegisterSchema, directRegisterSchema,
  updateProfileSchema, changePasswordSchema, deleteAccountSchema, supportMessageSchema,
} from '../shared/schema';
import { getClientIp } from './src/middleware/http';
import authRoutes from './src/routes/authRoutes';
import adminStatsRoutes from './src/routes/adminStats';
import CaptchaMiddleware from './src/middleware/captcha';

// Initialize audit logger and rate limiters
const auditLogger = new AuditLogger(storage);
const otpRequestLimiter = RateLimiters.createOtpRequestLimiter(storage, auditLogger);
const otpVerifyLimiter = RateLimiters.createOtpVerifyLimiter(storage, auditLogger);
const authLimiter = RateLimiters.createAuthLimiter(storage, auditLogger);

interface AuthRequest extends Request {
  user?: Identity;
}

function accountId(request: AuthRequest) {
  if (!request.user) throw new Error('Missing account context');
  return request.user.id;
}

// Helper function to get client info
function getClientInfo(req: Request) {
  return {
    ipAddress: getClientIp(req),
    userAgent: req.headers['user-agent'] || 'unknown'
  };
}

function publicDeviceId(deviceId: string) {
  return createHash('sha256').update(deviceId).digest('hex');
}

export async function registerRoutes(app: Express): Promise<Server> {
  const sessions = createSessions(process.env.JWT_SECRET, process.env.NODE_ENV === 'production');
  const authMiddleware = sessions.authenticate;
  app.use('/api', parseCookies);
  app.post('/api/users/logout', sessions.logout);

  async function pendingUser(req: Request, userId: number) {
    const channel = sessions.pendingChannel(req, userId);
    if (!channel) return null;
    const user = await storage.get2FASettings(userId);
    if (!user?.two_factor_enabled || user.id !== userId || user.two_factor_channel !== channel) return null;
    return user;
  }

  // Mount auth routes
  app.use('/api/auth', authRoutes);
  
  // Mount admin routes (always authenticated first)
  app.use('/api/admin/stats', authMiddleware, adminStatsRoutes);

  // Public capability flags (no secrets)
  app.get('/api/config/channels', (_req: Request, res: Response) => {
    const email = notifier.isEmailConfigured();
    res.json({ email, sms: notifier.isSmsConfigured(), directSignup: !email });
  });

  // Direct account registration (active when email verification provider is not configured)
  app.post('/api/auth/register', authLimiter.middleware(), async (req: Request, res: Response) => {
    const clientInfo = getClientInfo(req);
    if (notifier.isEmailConfigured()) {
      return res.status(403).json({ message: 'Email verification is required to sign up.' });
    }
    try {
      const parsed = directRegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid signup details' });
      }
      const { name, email, password } = parsed.data;
      const normalizedEmail = email.toLowerCase();
      const existing = await storage.getUserByEmail(normalizedEmail);
      if (existing) {
        return res.status(409).json({ message: 'An account with this email already exists' });
      }
      const hashed = await bcrypt.hash(password, 12);
      const user = await storage.createUser({
        name,
        email: normalizedEmail,
        phone: null,
        password_hash: hashed,
        is_verified: false,
        avatar_url: null,
      });
      await auditLogger.logUserRegistration(user.id, user.email, AuditChannel.EMAIL, AuditStatus.SUCCESS, clientInfo);
      return sessions.complete(res, user);
    } catch {
      res.status(500).json({ message: 'Could not create your account. Please try again.' });
    }
  });

  // Auth/OTP routes
  
  // Send OTP with hardened security
  app.post('/api/auth/send-otp', otpRequestLimiter.middleware(), async (req: Request, res: Response) => {
    const clientInfo = getClientInfo(req);
    
    try {
      // Validate input
      const validatedData = sendOtpSchema.parse(req.body);
      const { email, phone, channel, purpose } = validatedData;
      if (purpose === 'login') {
        return res.status(400).json({ message: 'Request a login code through two-factor authentication.' });
      }
      
      const contactInfo = channel === 'email' ? email : phone;
      if (!contactInfo) {
        await auditLogger.log(
          AuditAction.OTP_SEND,
          AuditStatus.FAILURE,
          { ...clientInfo, details: { error: 'Missing contact info', channel, purpose } }
        );
        return res.status(400).json({ message: 'Contact information is required' });
      }

      // Check daily limit
      const dailyCount = await storage.getDailyOtpCount(contactInfo, channel);
      const dailyLimit = 10; // configurable
      
      if (!OtpSecurity.checkDailyLimit(dailyCount, dailyLimit)) {
        await auditLogger.logRateLimit(`daily:${channel}`, {
          ...clientInfo,
          details: { dailyCount, dailyLimit, contactInfo: auditLogger['maskContactInfo'](contactInfo) }
        });
        return res.status(429).json({ 
          message: 'Daily OTP limit exceeded. Please try again tomorrow or contact support.',
          code: 'DAILY_LIMIT_EXCEEDED'
        });
      }

      // Check for existing OTP and resend cooldown
      const existingOtp = await storage.getOtpRecord(contactInfo, channel, purpose);
      if (existingOtp) {
        const canResend = OtpSecurity.canResend(new Date(existingOtp.last_sent_at), 1); // 1 minute cooldown
        if (!canResend) {
          await auditLogger.log(
            AuditAction.OTP_RESEND,
            AuditStatus.BLOCKED,
            { 
              ...clientInfo, 
              details: { 
                contactInfo: auditLogger['maskContactInfo'](contactInfo),
                cooldownRemaining: Math.ceil((60000 - (Date.now() - new Date(existingOtp.last_sent_at).getTime())) / 1000)
              }
            },
            channel as AuditChannel,
            purpose as AuditPurpose
          );
          return res.status(429).json({ 
            message: 'Please wait before requesting another OTP',
            retryAfter: Math.ceil((60000 - (Date.now() - new Date(existingOtp.last_sent_at).getTime())) / 1000)
          });
        }
      }

      // Generate secure OTP
      const otp = OtpSecurity.generateOtp();
      const { hash, salt } = OtpSecurity.hashOtp(otp);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

      // Store secure OTP
      await storage.storeSecureOtp({
        contactInfo,
        channel,
        purpose,
        otpHash: hash,
        salt,
        expiresAt,
        ipAddress: clientInfo.ipAddress,
        userAgent: clientInfo.userAgent
      });

      // Send OTP
      let sendSuccess: boolean;
      try {
        await notifier.sendOtp(channel, contactInfo, otp);
        sendSuccess = true;
      } catch {
        sendSuccess = false;
      }

      if (sendSuccess) {
        await auditLogger.logOtpSend(
          contactInfo,
          channel as AuditChannel,
          purpose as AuditPurpose,
          AuditStatus.SUCCESS,
          clientInfo
        );

        res.json({ 
          success: true, 
          message: 'Verification code sent successfully',
          expiresIn: 300 // 5 minutes in seconds
        });
      } else {
        await auditLogger.logOtpSend(
          contactInfo,
          channel as AuditChannel,
          purpose as AuditPurpose,
          AuditStatus.FAILURE,
          { ...clientInfo, details: { error: 'Send failed' } }
        );

        res.status(500).json({ 
          message: 'Failed to send verification code. Please try again.' 
        });
      }
    } catch (err) {
      await auditLogger.log(
        AuditAction.OTP_SEND,
        AuditStatus.FAILURE,
        { ...clientInfo, details: { error: 'OTP request failed' } }
      );

      res.status(err instanceof ZodError ? 400 : 500).json({ message: 'Unable to request a code.' });
    }
  });

  // Verify OTP and register user with hardened security
  app.post('/api/auth/verify-otp-register', otpVerifyLimiter.middleware(), async (req: Request, res: Response) => {
    const clientInfo = getClientInfo(req);
    
    try {
      const parsed = verifyOtpRegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        await auditLogger.log(
          AuditAction.OTP_VERIFY_FAIL,
          AuditStatus.FAILURE,
          { ...clientInfo, details: { error: 'Invalid registration payload' } }
        );
        return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid registration details' });
      }
      const { name, email, phone, password_hash, otp_code, otp_type, purpose } = parsed.data;

      // Determine contact info and channel
      const contactInfo = otp_type === 'email' ? email : phone!;
      const channel = otp_type;

      // Get OTP record
      const otpRecord = await storage.getOtpRecord(contactInfo, channel, purpose);
      if (!otpRecord) {
        await auditLogger.logOtpVerify(
          contactInfo,
          channel as AuditChannel,
          purpose as AuditPurpose,
          AuditStatus.FAILURE,
          { ...clientInfo, details: { error: 'OTP not found or expired' } }
        );
        return res.status(400).json({ message: 'Invalid or expired verification code' });
      }

      // Check if OTP is locked due to too many attempts
      const isLocked = await storage.isOtpLocked(otpRecord.id);
      if (isLocked) {
        await auditLogger.logAccountLock(
          contactInfo,
          channel as AuditChannel,
          purpose as AuditPurpose,
          clientInfo,
          15
        );
        return res.status(423).json({ 
          message: 'Too many failed attempts. Please try again later.',
          code: 'ACCOUNT_LOCKED'
        });
      }

      // Verify OTP using constant-time comparison
      const isValidOtp = OtpSecurity.verifyOtp(otp_code, otpRecord.otp_hash, otpRecord.salt);
      
      if (!isValidOtp) {
        // Increment attempts and check for lockout
        const { attempts, shouldLock } = await storage.incrementOtpAttempts(otpRecord.id);
        
        await auditLogger.logOtpVerify(
          contactInfo,
          channel as AuditChannel,
          purpose as AuditPurpose,
          AuditStatus.FAILURE,
          { ...clientInfo, details: { attempts, shouldLock } },
          attempts
        );

        if (shouldLock) {
          await auditLogger.logAccountLock(
            contactInfo,
            channel as AuditChannel,
            purpose as AuditPurpose,
            clientInfo,
            15
          );
          return res.status(423).json({ 
            message: 'Too many failed attempts. Account locked for 15 minutes.',
            code: 'ACCOUNT_LOCKED'
          });
        }

        const remainingAttempts = otpRecord.max_attempts - attempts;
        return res.status(400).json({ 
          message: `Invalid verification code. ${remainingAttempts} attempts remaining.`,
          attemptsRemaining: remainingAttempts
        });
      }

      // OTP verified successfully - proceed with registration
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        await auditLogger.log(
          AuditAction.USER_REGISTER,
          AuditStatus.FAILURE,
          { ...clientInfo, details: { error: 'Email already exists' } }
        );
        return res.status(409).json({ message: 'An account with this email already exists' });
      }

      // Hash password
      const hashed = await bcrypt.hash(password_hash, 12);

      // Create user with verified status
      const user = await storage.createUser({
        name,
        email,
        phone: phone || null,
        password_hash: hashed,
        is_verified: true, // Mark as verified since OTP was successful
        avatar_url: null
      });

      // Clear OTP after successful verification
      await storage.clearOtpRecord(contactInfo, channel, purpose);

      // Log successful verification and registration
      await auditLogger.logOtpVerify(
        contactInfo,
        channel as AuditChannel,
        purpose as AuditPurpose,
        AuditStatus.SUCCESS,
        { ...clientInfo, userId: user.id }
      );

      await auditLogger.logUserRegistration(
        user.id,
        user.email,
        AuditChannel.EMAIL,
        AuditStatus.SUCCESS,
        clientInfo
      );

      // Send welcome email (non-blocking)
      setImmediate(async () => {
        try {
          await notifier.sendWelcomeEmail(user.email, user.name);
        } catch {
          console.error('Failed to send welcome email');
        }
      });

      return sessions.complete(res, user);
    } catch {
      await auditLogger.log(
        AuditAction.OTP_VERIFY_FAIL,
        AuditStatus.FAILURE,
        { ...clientInfo, details: { error: 'Registration failed' } }
      );

      res.status(500).json({
        message: 'An error occurred during verification. Please try again.'
      });
    }
  });

  // Login
  app.post('/api/users/login', authLimiter.middleware(), async (req: Request, res: Response) => {
    const clientInfo = getClientInfo(req);
    
    try {
      // Validate request body
      const validatedData = loginSchema.parse(req.body);
      const { email, password } = validatedData;

      // Get user with 2FA info
      const user = await storage.getUserWith2FA(email);
      if (!user) {
        await auditLogger.log(
          AuditAction.USER_LOGIN_FAIL,
          AuditStatus.FAILURE,
          { 
            ...clientInfo, 
            details: { email: auditLogger.maskEmail(email), error: 'User not found' } 
          }
        );
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      // Verify password
      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) {
        await auditLogger.log(
          AuditAction.USER_LOGIN_FAIL,
          AuditStatus.FAILURE,
          { 
            ...clientInfo, 
            userId: user.id,
            details: { email: auditLogger.maskEmail(email), error: 'Invalid password' } 
          }
        );
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      // Check if 2FA is enabled
      if (user.two_factor_enabled) {
        // Check for trusted device cookie
        const trustedDeviceId = req.cookies?.trusted_device;
        if (trustedDeviceId) {
          const trustedDevice = await storage.getTrustedDevice(trustedDeviceId);
          if (trustedDevice && trustedDevice.user_id === user.id) {
            // Update last used timestamp
            await storage.updateTrustedDeviceLastUsed(trustedDeviceId);
            
            // Log trusted device login
            await auditLogger.log(
              'login_trusted_device',
              AuditStatus.SUCCESS,
              { 
                ...clientInfo, 
                userId: user.id,
                details: { 
                  email: auditLogger.maskEmail(email),
                  skipped2FA: true
                } 
              }
            );

            await auditLogger.log(
              AuditAction.USER_LOGIN,
              AuditStatus.SUCCESS,
              { 
                ...clientInfo, 
                userId: user.id,
                details: { 
                  email: auditLogger.maskEmail(email),
                  viaTrustedDevice: true 
                } 
              }
            );

            return sessions.complete(res, user);
          }
        }

        if (user.two_factor_channel !== 'email' && user.two_factor_channel !== 'sms') {
          return res.status(400).json({ message: 'No valid two-factor channel configured.' });
        }
        await auditLogger.log(
          'login_2fa_required',
          AuditStatus.SUCCESS,
          { 
            ...clientInfo, 
            userId: user.id,
            details: { 
              email: auditLogger.maskEmail(email), 
              twoFactorChannel: user.two_factor_channel 
            } 
          }
        );

        return sessions.beginChallenge(res, user.id, user.two_factor_channel);
      }

      await auditLogger.log(
        AuditAction.USER_LOGIN,
        AuditStatus.SUCCESS,
        { 
          ...clientInfo, 
          userId: user.id,
          details: { email: auditLogger.maskEmail(email) } 
        }
      );

      return sessions.complete(res, user);
    } catch (error) {
      await auditLogger.log(
        AuditAction.USER_LOGIN_FAIL,
        AuditStatus.FAILURE,
        { ...clientInfo, details: { error: 'Login failed' } }
      );

      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'Validation error',
          message: 'Please provide valid email and password.'
        });
      } else {
        res.status(500).json({ message: 'Login failed' });
      }
    }
  });

  // 2FA OTP Request - Send OTP for login verification
  app.post('/api/auth/2fa/request', authLimiter.middleware(), CaptchaMiddleware.optionalMiddleware(), async (req: Request, res: Response) => {
    const clientInfo = getClientInfo(req);
    
    try {
      // Validate request body
      const validatedData = twoFactorRequestSchema.parse(req.body);
      const { userId } = validatedData;

      const user = await pendingUser(req, userId);
      if (!user) {
        await auditLogger.log(
          AuditAction.OTP_SEND,
          AuditStatus.FAILURE,
          { 
            ...clientInfo, 
            details: { error: 'Pending login required' },
            purpose: AuditPurpose.LOGIN
          }
        );
        return res.status(401).json({ message: 'Please sign in again.' });
      }

      const otpChannel = user.two_factor_channel;

      // Check daily 2FA limit
      const dailyCount = await storage.get2FACount(userId, 24);
      if (dailyCount >= 10) {
        await auditLogger.log(
          AuditAction.RATE_LIMIT_EXCEEDED,
          AuditStatus.BLOCKED,
          { 
            ...clientInfo, 
            userId,
            details: { dailyCount, limit: 10 },
            purpose: AuditPurpose.LOGIN,
            channel: otpChannel as AuditChannel
          }
        );
        return res.status(429).json({
          error: 'Daily 2FA limit exceeded',
          message: 'You have exceeded the daily limit for 2FA requests. Please try again tomorrow.'
        });
      }

      // Check for existing OTP with resend cooldown
      const contactInfo = otpChannel === 'email' ? user.email : user.phone;
      if (!contactInfo) {
        return res.status(400).json({ 
          error: 'Contact information missing',
          message: `${otpChannel === 'email' ? 'Email' : 'Phone number'} is required for ${otpChannel.toUpperCase()} 2FA.`
        });
      }

      const existingOtp = await storage.getOtpRecord(contactInfo, otpChannel, 'login');
      if (existingOtp && !OtpSecurity.canResend(existingOtp.last_sent_at, 1)) {
        return res.status(429).json({
          error: 'Resend cooldown active',
          message: 'Please wait before requesting another code.',
          retryAfter: 60
        });
      }

      // Generate and store secure OTP
      const otp = OtpSecurity.generateOtp();
      const salt = OtpSecurity.generateSalt();
      const { hash } = OtpSecurity.hashOtp(otp, salt);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

      await storage.storeSecureOtp({
        userId,
        contactInfo,
        channel: otpChannel,
            purpose: AuditPurpose.LOGIN,
        otpHash: hash,
        salt,
        expiresAt: expiresAt,
        ipAddress: clientInfo.ipAddress,
        userAgent: clientInfo.userAgent
      });

      // Send OTP
      try {
        await notifier.sendOtp(otpChannel, contactInfo, otp);

        await auditLogger.log(
          AuditAction.OTP_SEND,
          AuditStatus.SUCCESS,
          { 
            ...clientInfo, 
            userId,
            details: { 
              contactInfo: auditLogger.maskContactInfo(contactInfo),
              expiresAt: expiresAt.toISOString()
            },
            purpose: AuditPurpose.LOGIN,
            channel: otpChannel as AuditChannel
          }
        );

        res.json({
          success: true,
          message: `2FA code sent to your ${otpChannel}`,
          channel: otpChannel,
          expiresIn: 300 // 5 minutes
        });

      } catch {
        await auditLogger.log(
          AuditAction.OTP_SEND,
          AuditStatus.FAILURE,
          { 
            ...clientInfo, 
            userId,
            details: { error: 'Send failed' },
            purpose: AuditPurpose.LOGIN,
            channel: otpChannel as AuditChannel
          }
        );

        res.status(500).json({
          error: 'Failed to send 2FA code',
          message: 'Unable to send verification code. Please try again.'
        });
      }

    } catch (error) {
      await auditLogger.log(
        AuditAction.OTP_SEND,
        AuditStatus.FAILURE,
        { 
          ...clientInfo, 
          details: { error: '2FA request failed' },
          purpose: AuditPurpose.LOGIN
        }
      );

      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'Validation error',
          message: 'Invalid request data.'
        });
      } else {
        res.status(500).json({
          error: 'Internal server error',
          message: 'An error occurred while processing your request.'
        });
      }
    }
  });

  // 2FA OTP Verification - Complete login with OTP
  app.post('/api/auth/2fa/verify', authLimiter.middleware(), async (req: Request, res: Response) => {
    const clientInfo = getClientInfo(req);
    
    try {
      // Validate request body
      const validatedData = loginWith2FASchema.parse(req.body);
      const { userId, otp, trustDevice } = validatedData;

      const user = await pendingUser(req, userId);
      if (!user) {
        await auditLogger.log(
          AuditAction.OTP_VERIFY_FAIL,
          AuditStatus.FAILURE,
          { 
            ...clientInfo, 
            details: { error: 'Pending login required' },
            purpose: AuditPurpose.LOGIN
          }
        );
        return res.status(401).json({ message: 'Please sign in again.' });
      }

      const contactInfo = user.two_factor_channel === 'email' ? user.email : user.phone;
      if (!contactInfo) {
        return res.status(400).json({ 
          error: 'Contact information missing',
          message: 'Required contact information is not configured.'
        });
      }

      // Get OTP record
      const otpRecord = await storage.getOtpRecord(contactInfo, user.two_factor_channel, 'login');
      if (!otpRecord || otpRecord.user_id !== userId) {
        await auditLogger.log(
          AuditAction.OTP_VERIFY_FAIL,
          AuditStatus.FAILURE,
          { 
            ...clientInfo, 
            userId,
            details: { error: 'No OTP found' },
            purpose: AuditPurpose.LOGIN,
            channel: user.two_factor_channel as AuditChannel
          }
        );
        return res.status(400).json({
          error: 'No verification code found',
          message: 'Please request a new verification code.'
        });
      }

      // Check if account is locked
      const isLocked = await storage.isOtpLocked(otpRecord.id);
      if (isLocked) {
        await auditLogger.log(
          AuditAction.OTP_LOCKED,
          AuditStatus.BLOCKED,
          { 
            ...clientInfo, 
            userId,
            details: { otpId: otpRecord.id },
            purpose: AuditPurpose.LOGIN,
            channel: user.two_factor_channel as AuditChannel
          }
        );
        return res.status(423).json({
          error: 'Account temporarily locked',
          message: 'Too many failed attempts. Please wait 15 minutes before trying again.'
        });
      }

      // Verify OTP with constant-time comparison
      const isValid = OtpSecurity.verifyOtp(otp, otpRecord.otp_hash, otpRecord.salt);
      
      if (!isValid) {
        // Increment failed attempts
        const { attempts, shouldLock } = await storage.incrementOtpAttempts(otpRecord.id);
        
        // Check for suspicious activity (multiple failed attempts in short time)
        const suspiciousActivityCount = await storage.getSuspiciousActivity(userId, 10);
        if (suspiciousActivityCount >= 3) {
          // Send suspicious activity alert email (non-blocking)
          setTimeout(async () => {
            try {
              await notifier.sendSuspiciousActivityAlert(
                user.email,
                user.name,
                suspiciousActivityCount,
                '10 minutes'
              );
              
              await auditLogger.log(
                'suspicious_activity_alert_sent',
                AuditStatus.SUCCESS,
                { 
                  ...clientInfo, 
                  userId,
                  details: { 
                    email: auditLogger.maskEmail(user.email),
                    attemptCount: suspiciousActivityCount
                  }
                }
              );
            } catch {
              console.error('Failed to send suspicious activity alert');
            }
          }, 1000);
        }
        
        await auditLogger.log(
          AuditAction.OTP_VERIFY_FAIL,
          AuditStatus.FAILURE,
          { 
            ...clientInfo, 
            userId,
            details: { 
              attempts, 
              shouldLock,
              suspiciousActivityCount,
              contactInfo: auditLogger.maskContactInfo(contactInfo)
            },
            purpose: AuditPurpose.LOGIN,
            channel: user.two_factor_channel as AuditChannel
          }
        );

        if (shouldLock) {
          // Send account lockout notification (non-blocking)
          setTimeout(async () => {
            try {
              await notifier.sendAccountLockoutAlert(
                user.email,
                user.name,
                '15 minutes'
              );
            } catch {
              console.error('Failed to send lockout notification');
            }
          }, 1000);

          return res.status(423).json({
            error: 'Account temporarily locked',
            message: 'Too many failed attempts. Your account has been temporarily locked for 15 minutes.'
          });
        }

        return res.status(400).json({
          error: 'Invalid verification code',
          message: 'The code you entered is incorrect. Please try again.',
          attemptsRemaining: 5 - attempts
        });
      }

      // Success! Clear OTP and complete login
      await storage.clearOtpRecord(contactInfo, user.two_factor_channel, 'login');
      await storage.update2FASuccess(userId);

      // Create trusted device if requested
      let trustedDeviceId = null;
      if (trustDevice) {
        try {
          trustedDeviceId = randomUUID();
          
          await storage.createTrustedDevice(
            userId,
            trustedDeviceId,
            req.headers['user-agent'] || 'Unknown Device',
            clientInfo.ipAddress,
            clientInfo.userAgent
          );

          // Set httpOnly cookie for trusted device (30 days)
          res.cookie('trusted_device', trustedDeviceId, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            path: '/',
            maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
          });

          await auditLogger.log(
            'trusted_device_created',
            AuditStatus.SUCCESS,
            { 
              ...clientInfo, 
              userId
            }
          );
        } catch {
          trustedDeviceId = null;
          console.error('Error creating trusted device');
        }
      }

      await auditLogger.log(
        AuditAction.OTP_VERIFY,
        AuditStatus.SUCCESS,
        { 
          ...clientInfo, 
          userId,
          details: { 
            contactInfo: auditLogger.maskContactInfo(contactInfo),
            trustedDevice: !!trustedDeviceId
          },
            purpose: AuditPurpose.LOGIN,
          channel: user.two_factor_channel as AuditChannel
        }
      );

      await auditLogger.log(
        AuditAction.USER_LOGIN,
        AuditStatus.SUCCESS,
        { 
          ...clientInfo, 
          userId,
          details: { 
            email: auditLogger.maskEmail(user.email),
            via2FA: true,
            trustedDevice: !!trustedDeviceId
          }
        }
      );

      return sessions.complete(res, user);
    } catch (error) {
      await auditLogger.log(
        AuditAction.OTP_VERIFY_FAIL,
        AuditStatus.FAILURE,
        { 
          ...clientInfo, 
          details: { error: '2FA verification failed' },
          purpose: AuditPurpose.LOGIN
        }
      );

      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'Validation error',
          message: 'Invalid request data.'
        });
      } else {
        res.status(500).json({
          error: 'Internal server error',
          message: 'An error occurred while verifying your code.'
        });
      }
    }
  });

  app.get('/api/session', async (req, res, next) => {
    const identity = sessions.currentIdentity(req);
    try {
      const user = identity ? await storage.getUser(identity.id) : null;
      res.json({ user: user ? publicUser(user) : null });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/users/me', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const user = await storage.getUserProfile(accountId(req));
      if (!user) return res.status(404).json({ message: 'User not found' });
      res.json({
        ...publicUser(user),
        phone: user.phone ?? null,
        is_verified: Boolean(user.is_verified),
        two_factor_enabled: Boolean(user.two_factor_enabled),
        updated_at: user.updated_at ?? null,
      });
    } catch {
      res.status(500).json({ message: 'Error fetching current user' });
    }
  });

  app.patch('/api/users/me', authMiddleware, async (req: AuthRequest, res: Response) => {
    const clientInfo = getClientInfo(req);
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid profile details' });
    }
    try {
      const updated = await storage.updateUserProfile(accountId(req), {
        name: parsed.data.name,
        phone: parsed.data.phone ? parsed.data.phone : null,
      });
      if (!updated) return res.status(404).json({ message: 'User not found' });
      await auditLogger.log('profile_updated', AuditStatus.SUCCESS, { ...clientInfo, userId: accountId(req) });
      res.json({
        ...publicUser(updated),
        phone: updated.phone ?? null,
        updated_at: updated.updated_at ?? null,
      });
    } catch {
      res.status(500).json({ message: 'Could not update profile' });
    }
  });

  app.post('/api/users/me/password', authMiddleware, authLimiter.middleware(), async (req: AuthRequest, res: Response) => {
    const clientInfo = getClientInfo(req);
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid password details' });
    }
    try {
      const userId = accountId(req);
      const currentHash = await storage.getUserPasswordHash(userId);
      if (!currentHash) return res.status(404).json({ message: 'User not found' });
      const valid = await bcrypt.compare(parsed.data.currentPassword, currentHash);
      if (!valid) {
        await auditLogger.log(AuditAction.PASSWORD_CHANGE, AuditStatus.FAILURE, { ...clientInfo, userId });
        return res.status(401).json({ message: 'Current password is incorrect' });
      }
      const nextHash = await bcrypt.hash(parsed.data.newPassword, 12);
      await storage.updateUserPassword(userId, nextHash);
      await auditLogger.log(AuditAction.PASSWORD_CHANGE, AuditStatus.SUCCESS, { ...clientInfo, userId });
      res.json({ success: true, message: 'Password updated.' });
    } catch {
      res.status(500).json({ message: 'Could not update password' });
    }
  });

  app.delete('/api/users/me', authMiddleware, authLimiter.middleware(), async (req: AuthRequest, res: Response) => {
    const clientInfo = getClientInfo(req);
    const parsed = deleteAccountSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid confirmation' });
    }
    try {
      const userId = accountId(req);
      const currentHash = await storage.getUserPasswordHash(userId);
      if (!currentHash) return res.status(404).json({ message: 'User not found' });
      const valid = await bcrypt.compare(parsed.data.password, currentHash);
      if (!valid) {
        await auditLogger.log('account_delete_failed', AuditStatus.FAILURE, { ...clientInfo, userId });
        return res.status(401).json({ message: 'Password is incorrect' });
      }
      await storage.deleteUserAccount(userId);
      res.clearCookie('trusted_device', { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/' });
      return sessions.logout(req, res, () => {});
    } catch {
      res.status(500).json({ message: 'Could not delete account' });
    }
  });

  app.get('/api/users/me/activity', authMiddleware, async (req: AuthRequest, res: Response) => {
    const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 25;
    const rawOffset = typeof req.query.offset === 'string' ? Number(req.query.offset) : 0;
    const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 25;
    const offset = Number.isInteger(rawOffset) && rawOffset >= 0 && rawOffset <= 10000 ? rawOffset : 0;
    try {
      const events = await storage.getUserActivity(accountId(req), limit, offset);
      res.json(events);
    } catch {
      res.status(500).json({ message: 'Could not load activity history' });
    }
  });

  app.post('/api/support', otpRequestLimiter.middleware(), async (req: Request, res: Response) => {
    const parsed = supportMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid message' });
    }
    try {
      const identity = sessions.currentIdentity(req);
      const created = await storage.createSupportMessage({
        user_id: identity?.id ?? null,
        ...parsed.data,
      });
      res.status(201).json({ success: true, reference: created.id, createdAt: created.created_at });
    } catch {
      res.status(500).json({ message: 'Could not submit message' });
    }
  });

  // 2FA Management Endpoints

  // Get 2FA settings for current user
  app.get('/api/users/me/2fa', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const settings = await storage.get2FASettings(accountId(req));
      if (!settings) {
        return res.status(404).json({ message: 'User not found' });
      }

      res.json({
        two_factor_enabled: settings.two_factor_enabled,
        two_factor_channel: settings.two_factor_channel,
        two_factor_backup_enabled: settings.two_factor_backup_enabled,
        last_2fa_at: settings.last_2fa_at,
        phone: settings.phone ? `***-***-${settings.phone.slice(-4)}` : null // Masked phone
      });
    } catch {
      res.status(500).json({ message: 'Error fetching 2FA settings' });
    }
  });

  // Backup Code Verification - Alternative to OTP for 2FA
  app.post('/api/auth/2fa/backup-verify', authLimiter.middleware(), async (req: Request, res: Response) => {
    const clientInfo = getClientInfo(req);
    
    try {
      // Validate request body
      const validatedData = backupCodeVerifySchema.parse(req.body);
      const { userId, backupCode } = validatedData;

      const user = await pendingUser(req, userId);
      if (!user) {
        await auditLogger.log(
          'backup_code_verify_fail',
          AuditStatus.FAILURE,
          { 
            ...clientInfo, 
            details: { error: 'Pending login required' },
            purpose: AuditPurpose.LOGIN
          }
        );
        return res.status(401).json({ message: 'Please sign in again.' });
      }

      // Verify backup code
      const { valid, codeId } = await storage.verifyBackupCode(userId, backupCode);
      
      if (!valid) {
        await auditLogger.log(
          'backup_code_verify_fail',
          AuditStatus.FAILURE,
          { 
            ...clientInfo, 
            userId,
            details: { 
              email: auditLogger.maskEmail(user.email),
              error: 'Invalid backup code'
            },
            purpose: AuditPurpose.LOGIN
          }
        );

        return res.status(400).json({
          error: 'Invalid backup code',
          message: 'The backup code you entered is invalid or has already been used.'
        });
      }

      await storage.update2FASuccess(userId);

      await auditLogger.log(
        'backup_code_verify_success',
        AuditStatus.SUCCESS,
        { 
          ...clientInfo, 
          userId,
          details: { 
            email: auditLogger.maskEmail(user.email),
            codeId
          },
          purpose: AuditPurpose.LOGIN
        }
      );

      await auditLogger.log(
        AuditAction.USER_LOGIN,
        AuditStatus.SUCCESS,
        { 
          ...clientInfo, 
          userId,
          details: { 
            email: auditLogger.maskEmail(user.email),
            viaBackupCode: true
          }
        }
      );

      return sessions.complete(res, user);
    } catch (error) {
      await auditLogger.log(
        'backup_code_verify_fail',
        AuditStatus.FAILURE,
        { 
          ...clientInfo, 
          details: { error: 'Backup code verification failed' },
          purpose: AuditPurpose.LOGIN
        }
      );

      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'Validation error',
          message: 'Invalid request data.'
        });
      } else {
        res.status(500).json({
          error: 'Internal server error',
          message: 'An error occurred while verifying your backup code.'
        });
      }
    }
  });

  // Get backup codes for current user
  app.get('/api/users/me/2fa/backup-codes', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const unusedCount = await storage.getUnusedBackupCodeCount(accountId(req));
      
      res.json({
        unusedCount,
        message: unusedCount > 0 
          ? `You have ${unusedCount} unused backup codes remaining.`
          : 'No backup codes available. Generate new ones to ensure account recovery.'
      });
    } catch {
      res.status(500).json({ message: 'Error fetching backup codes information' });
    }
  });

  // Generate new backup codes (replaces existing ones)
  app.post('/api/users/me/2fa/backup-codes', authMiddleware, async (req: AuthRequest, res: Response) => {
    const clientInfo = getClientInfo(req);
    
    try {
      // Check if user has 2FA enabled
      const user = await storage.get2FASettings(accountId(req));
      if (!user || !user.two_factor_enabled) {
        return res.status(400).json({
          error: '2FA not enabled',
          message: 'Please enable two-factor authentication before generating backup codes.'
        });
      }

      // Generate 8 backup codes
      const backupCodes = Array.from({ length: 8 }, () => {
        return randomBytes(4).toString('hex').toUpperCase();
      });

      // Store hashed backup codes
      const success = await storage.generateBackupCodes(accountId(req), backupCodes);
      
      if (!success) {
        throw new Error('Failed to generate backup codes');
      }

      await auditLogger.log(
        'backup_codes_generated',
        AuditStatus.SUCCESS,
        { 
          ...clientInfo, 
          userId: accountId(req),
          details: { 
            email: auditLogger.maskEmail(user.email),
            codeCount: backupCodes.length
          }
        }
      );

      res.json({
        success: true,
        backupCodes,
        message: 'New backup codes generated. Store these securely - they will not be shown again.',
        warning: 'These codes can be used to access your account if you lose access to your 2FA device.'
      });

    } catch {
      await auditLogger.log(
        'backup_codes_generation_failed',
        AuditStatus.FAILURE,
        { 
          ...clientInfo, 
          userId: accountId(req),
          details: { error: 'Backup code generation failed' }
        }
      );

      res.status(500).json({ message: 'Error generating backup codes' });
    }
  });

  // Trusted device management
  app.get('/api/users/me/trusted-devices', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const devices = await storage.getUserTrustedDevices(accountId(req));
      
      res.json({
        devices: devices.map(device => ({
          deviceId: publicDeviceId(device.device_id),
          deviceName: device.device_name,
          ipAddress: device.ip_address,
          createdAt: device.created_at,
          lastUsedAt: device.last_used_at,
          expiresAt: device.expires_at
        }))
      });
    } catch {
      res.status(500).json({ message: 'Error fetching trusted devices' });
    }
  });

  // Revoke trusted device
  app.delete('/api/users/me/trusted-devices/:deviceId', authMiddleware, async (req: AuthRequest, res: Response) => {
    const clientInfo = getClientInfo(req);
    
    try {
      const { deviceId } = req.params;
      if (!/^[a-f0-9]{64}$/i.test(deviceId)) {
        return res.status(400).json({ error: 'Invalid device ID', message: 'Invalid trusted device identifier.' });
      }
      const devices = await storage.getUserTrustedDevices(accountId(req));
      const device = devices.find((entry: { device_id: string }) => publicDeviceId(entry.device_id) === deviceId);
      const success = device && await storage.revokeTrustedDevice(accountId(req), device.device_id);
      
      if (!success) {
        return res.status(404).json({
          error: 'Device not found',
          message: 'Trusted device not found or already revoked.'
        });
      }

      await auditLogger.log(
        'trusted_device_revoked',
        AuditStatus.SUCCESS,
        { 
          ...clientInfo, 
          userId: accountId(req)
        }
      );

      res.json({
        success: true,
        message: 'Trusted device revoked successfully.'
      });

    } catch {
      res.status(500).json({ message: 'Error revoking trusted device' });
    }
  });

  // Enable/Disable 2FA
  app.post('/api/users/me/2fa', authMiddleware, async (req: Request, res: Response) => {
    const clientInfo = getClientInfo(req);
    
    try {
      const validatedData = twoFactorSetupSchema.parse(req.body);
      const { enabled, channel, phone } = validatedData;

      if (enabled) {
        // Enable 2FA
        if (!channel) {
          return res.status(400).json({
            error: 'Channel required',
            message: 'Please specify email or SMS for 2FA.'
          });
        }

        if (channel === 'email' && !notifier.isEmailConfigured()) {
          return res.status(503).json({
            error: 'Email provider not configured',
            message: 'Email verification is not configured yet. Please try again later.'
          });
        }

        if (channel === 'sms' && (!phone || !notifier.isSmsConfigured())) {
          return res.status(channel === 'sms' && !phone ? 400 : 503).json({
            error: !phone ? 'Phone number required' : 'SMS provider not configured',
            message: !phone ? 'Phone number is required for SMS 2FA.' : 'SMS verification is not configured yet.'
          });
        }

        const updatedUser = await storage.enable2FA(accountId(req), channel, phone);
        if (!updatedUser) {
          throw new Error('Failed to enable 2FA');
        }

        await auditLogger.log(
          'user_2fa_enabled',
          AuditStatus.SUCCESS,
          { 
            ...clientInfo, 
            userId: accountId(req),
            details: { 
              channel,
              phone: phone ? auditLogger.maskContactInfo(phone) : undefined
            }
          }
        );

        res.json({
          success: true,
          message: `Two-factor authentication enabled via ${channel}`,
          two_factor_enabled: true,
          two_factor_channel: channel
        });

      } else {
        // Disable 2FA
        const updatedUser = await storage.disable2FA(accountId(req));
        if (!updatedUser) {
          throw new Error('Failed to disable 2FA');
        }

        await auditLogger.log(
          'user_2fa_disabled',
          AuditStatus.SUCCESS,
          { 
            ...clientInfo, 
            userId: accountId(req)
          }
        );

        res.json({
          success: true,
          message: 'Two-factor authentication disabled',
          two_factor_enabled: false
        });
      }

    } catch (error) {
      await auditLogger.log(
        'user_2fa_change_failed',
        AuditStatus.FAILURE,
        { 
          ...clientInfo, 
          userId: accountId(req),
          details: { error: '2FA settings update failed' }
        }
      );

      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'Validation error',
          message: 'Invalid 2FA configuration data.'
        });
      } else {
        res.status(500).json({
          error: 'Internal server error',
          message: 'Failed to update 2FA settings.'
        });
      }
    }
  });

  app.get('/api/users/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
    const rawId = req.params.id;
    if (!/^[1-9]\d{0,9}$/.test(rawId) || Number(rawId) > 2147483647) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    try {
      const user = await storage.getUser(Number(rawId));
      if (!user) return res.status(404).json({ message: 'User not found' });
      const { id, name, avatar_url, created_at } = user;
      res.json({ id, name, avatar_url, created_at });
    } catch {
      res.status(500).json({ message: 'Error fetching user' });
    }
  });

  const { registerCampusRoutes } = await import('./src/routes/campus');
  registerCampusRoutes(app, authMiddleware, storage);

  const httpServer = createServer(app);
  return httpServer;
}
