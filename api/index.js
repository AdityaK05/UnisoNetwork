var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/src/middleware/http.ts
import { randomUUID } from "node:crypto";
import helmet from "helmet";
function productionOrigin(value) {
  if (!value?.trim()) throw new Error("PUBLIC_SITE_URL is required");
  const site = new URL(value);
  if (site.protocol !== "https:" || site.username || site.password || site.pathname !== "/" || site.search || site.hash || site.hostname.includes("*")) {
    throw new Error("PUBLIC_SITE_URL must be an HTTPS origin");
  }
  return site.origin;
}
function securityHeaders(production) {
  return helmet({
    contentSecurityPolicy: {
      reportOnly: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: production ? [] : null
      }
    },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    xFrameOptions: { action: "deny" },
    xContentTypeOptions: true,
    strictTransportSecurity: production ? { maxAge: 31536e3 } : false
  });
}
function localOrigin(req) {
  const host = req.get("host");
  if (!host || !["localhost", "127.0.0.1", "[::1]"].includes(req.hostname)) return;
  return `${req.protocol}://${host}`;
}
function apiPolicy(siteOrigin) {
  return (req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const origin = req.get("origin");
    const fetchSite = req.get("sec-fetch-site");
    const allowedOrigin = siteOrigin ?? localOrigin(req);
    const matchesAllowed = origin === allowedOrigin || Boolean(process.env.VERCEL_URL) && origin === `https://${process.env.VERCEL_URL}`;
    if (req.get("X-UNiSO-Request") !== "1" || !origin || !matchesAllowed || fetchSite !== void 0 && fetchSite !== "same-origin") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    next();
  };
}
function readiness(check) {
  return async (_req, res) => {
    let ready;
    try {
      ready = await check();
    } catch {
      ready = false;
    }
    res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "unavailable" });
  };
}
var getClientIp, requestHeaders, notFound, handleError;
var init_http = __esm({
  "server/src/middleware/http.ts"() {
    "use strict";
    getClientIp = (req) => {
      return req.ip || req.socket?.remoteAddress || "unknown";
    };
    requestHeaders = (_req, res, next) => {
      res.setHeader("X-Request-ID", randomUUID());
      res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
      next();
    };
    notFound = (_req, res) => {
      res.status(404).json({ message: "Not found" });
    };
    handleError = (error, _req, res, next) => {
      if (res.headersSent) {
        next(error);
        return;
      }
      const code = error?.status ?? error?.statusCode;
      const status = Number.isInteger(code) && code >= 400 && code < 600 ? code : 500;
      res.status(status).json({ message: status >= 500 ? "Internal server error" : "Request rejected" });
    };
  }
});

// shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  adminStatsFilterSchema: () => adminStatsFilterSchema,
  auditLogSchema: () => auditLogSchema,
  audit_logs: () => audit_logs,
  backupCodeVerifySchema: () => backupCodeVerifySchema,
  backup_codes: () => backup_codes,
  captchaSchema: () => captchaSchema,
  changePasswordSchema: () => changePasswordSchema,
  companies: () => companies,
  deleteAccountSchema: () => deleteAccountSchema,
  directRegisterSchema: () => directRegisterSchema,
  events: () => events,
  forgotPasswordSchema: () => forgotPasswordSchema,
  forum_replies: () => forum_replies,
  forum_threads: () => forum_threads,
  groups: () => groups,
  insertEventSchema: () => insertEventSchema,
  insertForumThreadSchema: () => insertForumThreadSchema,
  insertGroupSchema: () => insertGroupSchema,
  insertInternshipSchema: () => insertInternshipSchema,
  insertResourceSchema: () => insertResourceSchema,
  insertUserSchema: () => insertUserSchema,
  internships: () => internships,
  loginSchema: () => loginSchema,
  loginWith2FASchema: () => loginWith2FASchema,
  otpVerificationSchema: () => otpVerificationSchema,
  otp_storage: () => otp_storage,
  rate_limits: () => rate_limits,
  resetPasswordSchema: () => resetPasswordSchema,
  resources: () => resources,
  secureOtpSchema: () => secureOtpSchema,
  sendOtpSchema: () => sendOtpSchema,
  supportMessageSchema: () => supportMessageSchema,
  support_messages: () => support_messages,
  trustedDeviceSchema: () => trustedDeviceSchema,
  trusted_devices: () => trusted_devices,
  twoFactorRequestSchema: () => twoFactorRequestSchema,
  twoFactorSetupSchema: () => twoFactorSetupSchema,
  twoFactorVerifySchema: () => twoFactorVerifySchema,
  updateProfileSchema: () => updateProfileSchema,
  users: () => users,
  verifyOtpRegisterSchema: () => verifyOtpRegisterSchema
});
import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
var users, companies, internships, events, groups, resources, forum_threads, forum_replies, otp_storage, audit_logs, trusted_devices, backup_codes, support_messages, rate_limits, insertUserSchema, otpVerificationSchema, sendOtpSchema, secureOtpSchema, auditLogSchema, forgotPasswordSchema, resetPasswordSchema, changePasswordSchema, twoFactorSetupSchema, twoFactorRequestSchema, twoFactorVerifySchema, loginSchema, loginWith2FASchema, trustedDeviceSchema, backupCodeVerifySchema, captchaSchema, adminStatsFilterSchema, directRegisterSchema, verifyOtpRegisterSchema, updateProfileSchema, deleteAccountSchema, supportMessageSchema, insertInternshipSchema, insertEventSchema, insertGroupSchema, insertResourceSchema, insertForumThreadSchema;
var init_schema = __esm({
  "shared/schema.ts"() {
    "use strict";
    users = pgTable("users", {
      id: serial("id").primaryKey(),
      name: text("name").notNull(),
      email: text("email").notNull().unique(),
      phone: text("phone"),
      // Optional phone number for OTP
      password_hash: text("password_hash").notNull(),
      avatar_url: text("avatar_url"),
      is_verified: boolean("is_verified").default(false).notNull(),
      // Email/phone verification status
      otp_code: text("otp_code"),
      // Current OTP code (deprecated - use otp_storage)
      otp_expires_at: timestamp("otp_expires_at"),
      // OTP expiration time (deprecated - use otp_storage)
      otp_type: text("otp_type"),
      // 'email' or 'sms' - which method was used for OTP (deprecated - use otp_storage)
      reset_password_token: text("reset_password_token"),
      // SHA-256 hash of reset token
      reset_password_expires: timestamp("reset_password_expires"),
      // Reset token expiration
      last_password_reset: timestamp("last_password_reset"),
      // Track when password was last reset
      two_factor_enabled: boolean("two_factor_enabled").default(false).notNull(),
      // 2FA enabled flag
      two_factor_channel: text("two_factor_channel"),
      // 'email' or 'sms' - preferred 2FA method
      two_factor_backup_enabled: boolean("two_factor_backup_enabled").default(false).notNull(),
      // Backup codes enabled
      last_2fa_at: timestamp("last_2fa_at"),
      // Last successful 2FA timestamp
      created_at: timestamp("created_at").defaultNow().notNull(),
      updated_at: timestamp("updated_at").defaultNow().notNull()
    });
    companies = pgTable("companies", {
      id: serial("id").primaryKey(),
      name: text("name").notNull(),
      logo_url: text("logo_url"),
      website: text("website"),
      description: text("description"),
      created_at: timestamp("created_at").defaultNow().notNull()
    });
    internships = pgTable("internships", {
      id: serial("id").primaryKey(),
      role: text("role").notNull(),
      company_id: integer("company_id").references(() => companies.id),
      location: text("location").notNull(),
      type: text("type").notNull(),
      // full-time, part-time, internship, contract
      domain: text("domain").notNull(),
      // tech, design, marketing, etc.
      description: text("description").notNull(),
      requirements: text("requirements"),
      salary_range: text("salary_range"),
      apply_link: text("apply_link").notNull(),
      posted_date: timestamp("posted_date").defaultNow().notNull(),
      deadline: timestamp("deadline"),
      logo: text("logo"),
      company_color: text("company_color"),
      is_active: boolean("is_active").default(true).notNull(),
      created_by: integer("created_by").references(() => users.id),
      created_at: timestamp("created_at").defaultNow().notNull()
    });
    events = pgTable("events", {
      id: serial("id").primaryKey(),
      title: text("title").notNull(),
      description: text("description").notNull(),
      event_date: timestamp("event_date").notNull(),
      location: text("location").notNull(),
      event_type: text("event_type").notNull(),
      // workshop, seminar, networking, etc.
      organizer: text("organizer").notNull(),
      registration_link: text("registration_link"),
      max_participants: integer("max_participants"),
      is_active: boolean("is_active").default(true).notNull(),
      created_by: integer("created_by").references(() => users.id),
      created_at: timestamp("created_at").defaultNow().notNull()
    });
    groups = pgTable("groups", {
      id: serial("id").primaryKey(),
      name: text("name").notNull(),
      description: text("description").notNull(),
      category: text("category").notNull(),
      // study, project, social, etc.
      privacy: text("privacy").notNull(),
      // public, private
      max_members: integer("max_members"),
      created_by: integer("created_by").references(() => users.id),
      created_at: timestamp("created_at").defaultNow().notNull()
    });
    resources = pgTable("resources", {
      id: serial("id").primaryKey(),
      title: text("title").notNull(),
      description: text("description").notNull(),
      resource_type: text("resource_type").notNull(),
      // pdf, link, video, etc.
      resource_url: text("resource_url").notNull(),
      category: text("category").notNull(),
      // academic, career, skill-building, etc.
      tags: text("tags"),
      // JSON array of tags
      upvotes: integer("upvotes").default(0).notNull(),
      posted_by: integer("posted_by").references(() => users.id),
      created_at: timestamp("created_at").defaultNow().notNull()
    });
    forum_threads = pgTable("forum_threads", {
      id: serial("id").primaryKey(),
      title: text("title").notNull(),
      content: text("content").notNull(),
      category: text("category").notNull(),
      // general, academic, career, tech, etc.
      tags: text("tags"),
      // JSON array of tags
      upvotes: integer("upvotes").default(0).notNull(),
      reply_count: integer("reply_count").default(0).notNull(),
      created_by: integer("created_by").references(() => users.id),
      created_at: timestamp("created_at").defaultNow().notNull(),
      updated_at: timestamp("updated_at").defaultNow().notNull()
    });
    forum_replies = pgTable("forum_replies", {
      id: serial("id").primaryKey(),
      thread_id: integer("thread_id").references(() => forum_threads.id),
      content: text("content").notNull(),
      upvotes: integer("upvotes").default(0).notNull(),
      created_by: integer("created_by").references(() => users.id),
      created_at: timestamp("created_at").defaultNow().notNull()
    });
    otp_storage = pgTable("otp_storage", {
      id: serial("id").primaryKey(),
      user_id: integer("user_id").references(() => users.id),
      // For tracking per-user limits
      contact_info: text("contact_info").notNull(),
      // email or phone (not unique for multiple purposes)
      channel: text("channel").notNull(),
      // 'email' or 'sms'
      purpose: text("purpose").notNull(),
      // 'signup', 'login', 'reset'
      otp_hash: text("otp_hash").notNull(),
      // SHA-256 hash of OTP
      salt: text("salt").notNull(),
      // Random salt for hashing
      expires_at: timestamp("expires_at").notNull(),
      attempts: integer("attempts").default(0).notNull(),
      // Failed verification attempts
      max_attempts: integer("max_attempts").default(5).notNull(),
      // Max attempts before lock
      locked_until: timestamp("locked_until"),
      // Hard lock timestamp
      last_sent_at: timestamp("last_sent_at").defaultNow().notNull(),
      // For resend cooldown
      ip_address: text("ip_address"),
      // Request IP for security
      user_agent: text("user_agent"),
      // User agent for tracking
      created_at: timestamp("created_at").defaultNow().notNull()
    });
    audit_logs = pgTable("audit_logs", {
      id: serial("id").primaryKey(),
      user_id: integer("user_id").references(() => users.id),
      action: text("action").notNull(),
      // 'otp_send', 'otp_verify', 'otp_fail', etc.
      channel: text("channel"),
      // 'email', 'sms'
      purpose: text("purpose"),
      // 'signup', 'login', 'reset'
      status: text("status").notNull(),
      // 'success', 'failure', 'blocked'
      ip_address: text("ip_address"),
      user_agent: text("user_agent"),
      details: text("details"),
      // JSON string with additional context
      timestamp: timestamp("timestamp").defaultNow().notNull()
    });
    trusted_devices = pgTable("trusted_devices", {
      id: serial("id").primaryKey(),
      user_id: integer("user_id").references(() => users.id).notNull(),
      device_id: text("device_id").notNull().unique(),
      // UUID for device identification
      device_name: text("device_name"),
      // Optional user-friendly name
      ip_address: text("ip_address"),
      user_agent: text("user_agent"),
      created_at: timestamp("created_at").defaultNow().notNull(),
      expires_at: timestamp("expires_at").notNull(),
      // 30 days from creation
      last_used_at: timestamp("last_used_at").defaultNow().notNull(),
      is_active: boolean("is_active").default(true).notNull()
    });
    backup_codes = pgTable("backup_codes", {
      id: serial("id").primaryKey(),
      user_id: integer("user_id").references(() => users.id).notNull(),
      code_hash: text("code_hash").notNull(),
      // SHA-256 hash of the backup code
      used: boolean("used").default(false).notNull(),
      used_at: timestamp("used_at"),
      created_at: timestamp("created_at").defaultNow().notNull()
    });
    support_messages = pgTable("support_messages", {
      id: serial("id").primaryKey(),
      user_id: integer("user_id").references(() => users.id),
      name: text("name").notNull(),
      email: text("email").notNull(),
      topic: text("topic").notNull(),
      message: text("message").notNull(),
      status: text("status").default("open").notNull(),
      created_at: timestamp("created_at").defaultNow().notNull()
    });
    rate_limits = pgTable("rate_limits", {
      id: serial("id").primaryKey(),
      key: text("key").notNull().unique(),
      // IP + route or user + action
      requests: integer("requests").default(1).notNull(),
      window_start: timestamp("window_start").defaultNow().notNull(),
      expires_at: timestamp("expires_at").notNull()
    });
    insertUserSchema = createInsertSchema(users).pick({
      name: true,
      email: true,
      phone: true,
      password_hash: true,
      avatar_url: true
    });
    otpVerificationSchema = z.object({
      email: z.string().email().optional(),
      phone: z.string().optional(),
      otp_code: z.string().length(6),
      purpose: z.enum(["signup", "login", "reset"]).default("signup")
    }).refine((data) => data.email || data.phone, {
      message: "Either email or phone must be provided"
    });
    sendOtpSchema = z.object({
      email: z.string().email().optional(),
      phone: z.string().optional(),
      channel: z.enum(["email", "sms"]),
      purpose: z.enum(["signup", "login", "reset"]).default("signup")
    }).refine((data) => data.email || data.phone, {
      message: "Either email or phone must be provided"
    });
    secureOtpSchema = z.object({
      user_id: z.number().optional(),
      contact_info: z.string(),
      channel: z.enum(["email", "sms"]),
      purpose: z.enum(["signup", "login", "reset"]),
      otp_hash: z.string(),
      salt: z.string(),
      expires_at: z.date(),
      ip_address: z.string().optional(),
      user_agent: z.string().optional()
    });
    auditLogSchema = z.object({
      user_id: z.number().optional(),
      action: z.string(),
      channel: z.enum(["email", "sms"]).optional(),
      purpose: z.enum(["signup", "login", "reset"]).optional(),
      status: z.enum(["success", "failure", "blocked"]),
      ip_address: z.string().optional(),
      user_agent: z.string().optional(),
      details: z.string().optional()
    });
    forgotPasswordSchema = z.object({
      email: z.string().email({ message: "Valid email is required" })
    });
    resetPasswordSchema = z.object({
      token: z.string().min(64, { message: "Invalid reset token" }),
      password: z.string().min(8, { message: "Password must be at least 8 characters" }).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
        message: "Password must contain at least one uppercase letter, one lowercase letter, and one number"
      }),
      confirmPassword: z.string()
    }).refine((data) => data.password === data.confirmPassword, {
      message: "Passwords don't match",
      path: ["confirmPassword"]
    });
    changePasswordSchema = z.object({
      currentPassword: z.string().min(1, { message: "Current password is required" }),
      newPassword: z.string().min(8, { message: "Password must be at least 8 characters" }).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
        message: "Password must contain at least one uppercase letter, one lowercase letter, and one number"
      }),
      confirmPassword: z.string()
    }).refine((data) => data.newPassword === data.confirmPassword, {
      message: "Passwords don't match",
      path: ["confirmPassword"]
    });
    twoFactorSetupSchema = z.object({
      enabled: z.boolean(),
      channel: z.enum(["email", "sms"]).optional(),
      phone: z.string().optional()
    }).refine((data) => {
      if (data.enabled && data.channel === "sms") {
        return data.phone && data.phone.length > 0;
      }
      return true;
    }, {
      message: "Phone number is required for SMS 2FA",
      path: ["phone"]
    });
    twoFactorRequestSchema = z.object({
      userId: z.number().positive(),
      channel: z.enum(["email", "sms"]).optional()
      // Optional override of user's preferred channel
    });
    twoFactorVerifySchema = z.object({
      userId: z.number().positive(),
      otp: z.string().length(6, { message: "OTP must be exactly 6 digits" }).regex(/^\d+$/, { message: "OTP must contain only numbers" })
    });
    loginSchema = z.object({
      email: z.string().email({ message: "Valid email is required" }),
      password: z.string().min(1, { message: "Password is required" })
    });
    loginWith2FASchema = z.object({
      userId: z.number().positive(),
      otp: z.string().length(6, { message: "OTP must be exactly 6 digits" }).regex(/^\d+$/, { message: "OTP must contain only numbers" }),
      trustDevice: z.boolean().optional()
      // Flag to trust this device
    });
    trustedDeviceSchema = z.object({
      deviceId: z.string().uuid({ message: "Valid device ID required" }),
      deviceName: z.string().min(1).max(100).optional()
    });
    backupCodeVerifySchema = z.object({
      userId: z.number().positive(),
      backupCode: z.string().length(8, { message: "Backup code must be exactly 8 characters" }).regex(/^[A-Z0-9]+$/, { message: "Invalid backup code format" })
    });
    captchaSchema = z.object({
      captchaToken: z.string().min(1, { message: "CAPTCHA verification required" })
    });
    adminStatsFilterSchema = z.object({
      hours: z.coerce.number().int().min(1).max(168).optional().default(24),
      // 1 hour to 1 week
      channel: z.enum(["email", "sms"]).optional(),
      purpose: z.enum(["signup", "login", "reset"]).optional()
    }).strict();
    directRegisterSchema = z.object({
      name: z.string().trim().min(1, { message: "Name is required" }).max(100),
      email: z.string().trim().email({ message: "Valid email is required" }).max(254),
      password: z.string().min(8, { message: "Password must be at least 8 characters" }).max(128).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
        message: "Password must contain at least one uppercase letter, one lowercase letter, and one number"
      })
    }).strict();
    verifyOtpRegisterSchema = z.object({
      name: z.string().trim().min(1, { message: "Name is required" }).max(100),
      email: z.string().trim().email({ message: "Valid email is required" }).max(254),
      phone: z.string().trim().regex(/^\+?[0-9]{7,15}$/, { message: "Invalid phone number" }).optional(),
      password_hash: z.string().min(8, { message: "Password must be at least 8 characters" }).max(128).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
        message: "Password must contain at least one uppercase letter, one lowercase letter, and one number"
      }),
      otp_code: z.string().trim().length(6).regex(/^\d{6}$/, { message: "OTP must be 6 digits" }),
      otp_type: z.enum(["email", "sms"]),
      purpose: z.literal("signup").default("signup")
    }).strict().refine((data) => data.otp_type === "email" || Boolean(data.phone), {
      message: "Phone number is required for SMS verification",
      path: ["phone"]
    });
    updateProfileSchema = z.object({
      name: z.string().trim().min(1, { message: "Name is required" }).max(100),
      phone: z.union([
        z.string().trim().regex(/^\+?[0-9]{7,15}$/, { message: "Enter 7 to 15 digits, optionally starting with +" }),
        z.literal(""),
        z.null()
      ]).optional()
    }).strict();
    deleteAccountSchema = z.object({
      password: z.string().min(1, { message: "Password is required" }).max(128),
      confirmText: z.literal("DELETE", { errorMap: () => ({ message: "Type DELETE to confirm" }) })
    }).strict();
    supportMessageSchema = z.object({
      name: z.string().trim().min(1, { message: "Name is required" }).max(100),
      email: z.string().trim().email({ message: "Valid email is required" }).max(254),
      topic: z.enum(["bug", "account", "feedback", "security", "other"]),
      message: z.string().trim().min(10, { message: "Please share at least 10 characters" }).max(4e3)
    }).strict();
    insertInternshipSchema = createInsertSchema(internships).pick({
      role: true,
      company_id: true,
      location: true,
      type: true,
      domain: true,
      description: true,
      requirements: true,
      salary_range: true,
      apply_link: true,
      deadline: true
    });
    insertEventSchema = createInsertSchema(events).pick({
      title: true,
      description: true,
      event_date: true,
      location: true,
      event_type: true,
      organizer: true,
      registration_link: true,
      max_participants: true
    });
    insertGroupSchema = createInsertSchema(groups).pick({
      name: true,
      description: true,
      category: true,
      privacy: true,
      max_members: true
    });
    insertResourceSchema = createInsertSchema(resources).pick({
      title: true,
      description: true,
      resource_type: true,
      resource_url: true,
      category: true,
      tags: true
    });
    insertForumThreadSchema = createInsertSchema(forum_threads).pick({
      title: true,
      content: true,
      category: true,
      tags: true
    });
  }
});

// server/db/index.ts
var db_exports = {};
__export(db_exports, {
  db: () => db,
  default: () => db_default,
  pool: () => pool,
  testConnection: () => testConnection
});
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import dotenv from "dotenv";
async function testConnection() {
  try {
    const result = await pool.query(
      "SELECT to_regclass('public.users') IS NOT NULL AS ready"
    );
    return result.rows[0]?.ready === true;
  } catch {
    return false;
  }
}
var connectionString, isProduction, sslEnabled, rejectUnauthorized, poolMax, pool, db, db_default;
var init_db = __esm({
  "server/db/index.ts"() {
    "use strict";
    init_schema();
    if (!process.env.NODE_ENV || process.env.NODE_ENV === "development") {
      dotenv.config({ quiet: true });
    }
    connectionString = process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim() || process.env.POSTGRES_PRISMA_URL?.trim();
    if (!connectionString) {
      throw new Error("DATABASE_URL environment variable is required");
    }
    isProduction = process.env.NODE_ENV === "production";
    sslEnabled = isProduction && process.env.DATABASE_SSL !== "false";
    rejectUnauthorized = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false";
    poolMax = Number.parseInt(process.env.DATABASE_POOL_MAX ?? "", 10);
    pool = new Pool({
      connectionString,
      ssl: sslEnabled ? { rejectUnauthorized } : false,
      max: Number.isInteger(poolMax) && poolMax >= 1 && poolMax <= 20 ? poolMax : process.env.VERCEL ? 5 : 10,
      connectionTimeoutMillis: 5e3,
      idleTimeoutMillis: 3e4,
      statement_timeout: 1e4,
      query_timeout: 12e3,
      idle_in_transaction_session_timeout: 15e3
    });
    pool.on("error", () => console.error("Idle PostgreSQL connection failed"));
    db = drizzle(pool, { schema: schema_exports });
    db_default = pool;
  }
});

// server/storage.ts
import { createHash } from "node:crypto";
function campusPattern(value) {
  return value ? `%${value.replace(/[\\%_]/g, "\\$&")}%` : null;
}
function hashBackupCode(code) {
  return createHash("sha256").update(code).digest("hex");
}
var PostgreSQLStorage, storage;
var init_storage = __esm({
  "server/storage.ts"() {
    "use strict";
    init_db();
    PostgreSQLStorage = class {
      // Get groups for a user (member or creator)
      async getGroupsForUser(userId, filters = {}) {
        return this.getGroups(filters, userId, true);
      }
      // Join a group
      async joinGroup(userId, groupId) {
        const result = await db_default.query(
          `WITH eligible AS (
         SELECT g.id, g.created_by FROM groups g
         WHERE g.id = $2 AND (g.privacy = 'public' OR g.created_by = $1 OR EXISTS (
           SELECT 1 FROM group_members gm WHERE gm.group_id = g.id AND gm.user_id = $1
         ))
       ), joined AS (
         INSERT INTO group_members (group_id, user_id, role)
         SELECT id, $1, CASE WHEN created_by = $1 THEN 'admin' ELSE 'member' END FROM eligible
         ON CONFLICT (group_id, user_id) DO NOTHING
       )
       SELECT id FROM eligible`,
          [userId, groupId]
        );
        return result.rows.length > 0;
      }
      // Leave a group
      async leaveGroup(userId, groupId) {
        const result = await db_default.query(
          `DELETE FROM group_members WHERE group_id = $2 AND user_id = $1 RETURNING id`,
          [userId, groupId]
        );
        return result.rows.length > 0;
      }
      // Delete a group (creator only)
      async deleteGroup(userId, groupId) {
        const result = await db_default.query(
          `DELETE FROM groups WHERE id = $2 AND created_by = $1 RETURNING id`,
          [userId, groupId]
        );
        return result.rows.length > 0;
      }
      // User operations
      async getUser(id2) {
        try {
          const res = await db_default.query("SELECT id, name, email, avatar_url, created_at FROM users WHERE id = $1", [id2]);
          return res.rows[0] || null;
        } catch {
          console.error("Error getting user");
          return null;
        }
      }
      async getUserProfile(id2) {
        try {
          const res = await db_default.query(
            "SELECT id, name, email, phone, avatar_url, is_verified, two_factor_enabled, created_at, updated_at FROM users WHERE id = $1",
            [id2]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error getting user profile");
          return null;
        }
      }
      async updateUserProfile(userId, data) {
        const res = await db_default.query(
          `UPDATE users
       SET name = $2, phone = $3, updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, email, phone, avatar_url, created_at, updated_at`,
          [userId, data.name, data.phone || null]
        );
        return res.rows[0] || null;
      }
      async getUserPasswordHash(userId) {
        const res = await db_default.query("SELECT password_hash FROM users WHERE id = $1", [userId]);
        return res.rows[0]?.password_hash ?? null;
      }
      async updateUserPassword(userId, passwordHash) {
        const res = await db_default.query(
          `UPDATE users
       SET password_hash = $2, last_password_reset = NOW(), updated_at = NOW()
       WHERE id = $1
       RETURNING id`,
          [userId, passwordHash]
        );
        return res.rows.length > 0;
      }
      async deleteUserAccount(userId) {
        const client = await db_default.connect();
        try {
          await client.query("BEGIN");
          await client.query("DELETE FROM otp_storage WHERE user_id = $1", [userId]);
          await client.query("DELETE FROM trusted_devices WHERE user_id = $1", [userId]);
          await client.query("DELETE FROM backup_codes WHERE user_id = $1", [userId]);
          await client.query("DELETE FROM group_members WHERE user_id = $1", [userId]);
          const deleted = await client.query("DELETE FROM users WHERE id = $1 RETURNING id", [userId]);
          await client.query("COMMIT");
          return deleted.rows.length > 0;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        } finally {
          client.release();
        }
      }
      async getUserActivity(userId, limit2 = 25, offset = 0) {
        const res = await db_default.query(
          `SELECT id, action, channel, purpose, status, timestamp
       FROM audit_logs
       WHERE user_id = $1
       ORDER BY timestamp DESC, id DESC
       LIMIT $2 OFFSET $3`,
          [userId, limit2, offset]
        );
        return res.rows;
      }
      async createSupportMessage(data) {
        const res = await db_default.query(
          `INSERT INTO support_messages (user_id, name, email, topic, message)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, topic, status, created_at`,
          [data.user_id ?? null, data.name, data.email, data.topic, data.message]
        );
        return res.rows[0];
      }
      async getUserByEmail(email) {
        try {
          const res = await db_default.query("SELECT * FROM users WHERE email = $1", [email]);
          return res.rows[0] || null;
        } catch {
          console.error("Error getting user by email");
          return null;
        }
      }
      async createUser(userData) {
        try {
          const res = await db_default.query(
            "INSERT INTO users (name, email, phone, password_hash, avatar_url, is_verified) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name, email, phone, avatar_url, is_verified, created_at",
            [userData.name, userData.email, userData.phone || null, userData.password_hash, userData.avatar_url || null, userData.is_verified || false]
          );
          return res.rows[0];
        } catch (cause) {
          if (cause && typeof cause === "object" && "code" in cause) {
            if (cause.code === "23505") {
              throw new Error("Email already registered", { cause });
            }
            if (cause.code === "23502") {
              const column = "column" in cause && typeof cause.column === "string" ? cause.column : void 0;
              const message = "message" in cause && typeof cause.message === "string" ? cause.message : "";
              const field = column || message.match(/null value in column "([^"]+)"/)?.[1] || "unknown";
              throw new Error(`Missing required field: ${field}`, { cause });
            }
          }
          throw new Error("Failed to create user", { cause });
        }
      }
      // Company operations
      async getCompanies({ q, limit: limit2 = 25, offset = 0 } = {}) {
        const result = await db_default.query(
          `SELECT * FROM companies WHERE ($1::text IS NULL OR name ILIKE $1)
       ORDER BY name, id LIMIT $2 OFFSET $3`,
          [campusPattern(q), limit2, offset]
        );
        return result.rows;
      }
      async createCompany(companyData) {
        try {
          const res = await db_default.query(
            "INSERT INTO companies (name, logo_url, website, description) VALUES ($1, $2, $3, $4) RETURNING *",
            [companyData.name, companyData.logo_url, companyData.website, companyData.description]
          );
          return res.rows[0];
        } catch (cause) {
          throw new Error("Failed to create company", { cause });
        }
      }
      // Internship operations
      async getInternships(filters = {}) {
        const result = await db_default.query(
          `SELECT i.*, c.name AS company_name, c.logo_url AS company_logo, c.website AS company_website
       FROM internships i LEFT JOIN companies c ON i.company_id = c.id
       WHERE i.is_active AND ($1::text IS NULL OR i.domain = $1)
         AND ($2::text IS NULL OR i.type = $2)
         AND ($3::text IS NULL OR i.location ILIKE $3)
         AND ($4::text IS NULL OR concat_ws(' ', i.role, c.name, i.description, i.location, i.domain, i.type) ILIKE $4)
       ORDER BY i.posted_date DESC NULLS LAST, i.id DESC LIMIT $5 OFFSET $6`,
          [
            filters.category ?? filters.domain,
            filters.type,
            campusPattern(filters.location),
            campusPattern(filters.q),
            filters.limit ?? 25,
            filters.offset ?? 0
          ]
        );
        return result.rows;
      }
      async createInternship(internshipData) {
        try {
          const res = await db_default.query(
            `INSERT INTO internships 
         (role, company_id, location, type, domain, description, requirements, salary_range, apply_link, deadline, logo, company_color, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`,
            [
              internshipData.role,
              internshipData.company_id,
              internshipData.location,
              internshipData.type,
              internshipData.domain,
              internshipData.description,
              internshipData.requirements,
              internshipData.salary_range,
              internshipData.apply_link,
              internshipData.deadline,
              internshipData.logo,
              internshipData.company_color,
              internshipData.created_by
            ]
          );
          return res.rows[0];
        } catch (cause) {
          throw new Error("Failed to create internship", { cause });
        }
      }
      // Event operations
      async getEvents(filters = {}) {
        const result = await db_default.query(
          `SELECT e.*, u.name AS creator_name FROM events e LEFT JOIN users u ON e.created_by = u.id
       WHERE e.is_active AND ($1::text IS NULL OR e.event_type = $1)
         AND ($2::text IS NULL OR concat_ws(' ', e.title, e.description, e.event_type, e.location, e.organizer) ILIKE $2)
       ORDER BY e.event_date, e.id LIMIT $3 OFFSET $4`,
          [filters.category ?? filters.event_type, campusPattern(filters.q), filters.limit ?? 25, filters.offset ?? 0]
        );
        return result.rows;
      }
      async createEvent(eventData) {
        try {
          const res = await db_default.query(
            `INSERT INTO events 
         (title, description, event_date, location, event_type, organizer, registration_link, max_participants, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
            [
              eventData.title,
              eventData.description,
              eventData.event_date,
              eventData.location,
              eventData.event_type,
              eventData.organizer,
              eventData.registration_link,
              eventData.max_participants,
              eventData.created_by
            ]
          );
          return res.rows[0];
        } catch (cause) {
          throw new Error("Failed to create event", { cause });
        }
      }
      // Group operations
      async getGroups(filters, userId, mineOnly = false) {
        const result = await db_default.query(
          `SELECT g.*, u.name AS creator_name,
         (SELECT count(DISTINCT gm.user_id)::int FROM group_members gm WHERE gm.group_id = g.id) AS member_count
       FROM groups g LEFT JOIN users u ON g.created_by = u.id
       WHERE ((NOT $2::boolean AND g.privacy = 'public') OR g.created_by = $1 OR EXISTS (
         SELECT 1 FROM group_members gm WHERE gm.group_id = g.id AND gm.user_id = $1
       ))
         AND ($3::text IS NULL OR g.category = $3)
         AND ($4::text IS NULL OR g.privacy = $4)
         AND ($5::text IS NULL OR concat_ws(' ', g.name, g.description, g.category, u.name) ILIKE $5)
       ORDER BY g.created_at DESC, g.id DESC LIMIT $6 OFFSET $7`,
          [
            userId,
            mineOnly,
            filters.category,
            filters.privacy,
            campusPattern(filters.q),
            filters.limit ?? 25,
            filters.offset ?? 0
          ]
        );
        return result.rows;
      }
      async createGroup(groupData) {
        try {
          const res = await db_default.query(
            `WITH created AS (
           INSERT INTO groups (name, description, category, privacy, max_members, created_by)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING *
         ), membership AS (
           INSERT INTO group_members (group_id, user_id, role)
           SELECT id, created_by, 'admin' FROM created
         )
         SELECT * FROM created`,
            [
              groupData.name,
              groupData.description,
              groupData.category,
              groupData.privacy,
              groupData.max_members,
              groupData.created_by
            ]
          );
          return res.rows[0];
        } catch (cause) {
          throw new Error("Failed to create group", { cause });
        }
      }
      // Resource operations
      async getResources(filters = {}) {
        const result = await db_default.query(
          `SELECT r.*, u.name AS poster_name FROM resources r LEFT JOIN users u ON r.posted_by = u.id
       WHERE ($1::text IS NULL OR r.category = $1)
         AND ($2::text IS NULL OR r.resource_type = $2)
         AND ($3::text IS NULL OR concat_ws(' ', r.title, r.description, r.category, r.tags) ILIKE $3)
       ORDER BY r.upvotes DESC, r.created_at DESC, r.id DESC LIMIT $4 OFFSET $5`,
          [filters.category, filters.resource_type, campusPattern(filters.q), filters.limit ?? 25, filters.offset ?? 0]
        );
        return result.rows;
      }
      async createResource(resourceData) {
        try {
          const res = await db_default.query(
            `INSERT INTO resources (title, resource_url, description, resource_type, category, tags, posted_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [
              resourceData.title,
              resourceData.resource_url,
              resourceData.description,
              resourceData.resource_type,
              resourceData.category,
              resourceData.tags,
              resourceData.posted_by
            ]
          );
          return res.rows[0];
        } catch (cause) {
          throw new Error("Failed to create resource", { cause });
        }
      }
      // Forum operations (using forum_threads table)
      async getForumThreads({ category: category2, q, limit: limit2 = 25, offset = 0 } = {}) {
        const result = await db_default.query(
          `SELECT ft.id, ft.title, ft.content, ft.category, ft.tags, ft.upvotes, ft.created_by, ft.created_at,
         u.name AS author_name, u.avatar_url AS author_avatar,
         (SELECT count(*)::int FROM forum_replies fr WHERE fr.thread_id = ft.id) AS reply_count
       FROM forum_threads ft LEFT JOIN users u ON ft.created_by = u.id
       WHERE ($1::text IS NULL OR ft.category = $1)
         AND ($2::text IS NULL OR concat_ws(' ', ft.title, ft.content, ft.category, u.name) ILIKE $2)
       ORDER BY ft.created_at DESC, ft.id DESC LIMIT $3 OFFSET $4`,
          [category2, campusPattern(q), limit2, offset]
        );
        return result.rows;
      }
      async createForumThread(threadData) {
        try {
          const res = await db_default.query(
            `INSERT INTO forum_threads (title, content, category, tags, created_by)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
            [
              threadData.title,
              threadData.content,
              threadData.category,
              threadData.tags,
              threadData.created_by
            ]
          );
          return res.rows[0];
        } catch (cause) {
          throw new Error("Failed to create forum thread", { cause });
        }
      }
      async getForumReplies(threadId, limit2 = 25, offset = 0) {
        const result = await db_default.query(
          `SELECT fr.*, u.name AS author_name, u.avatar_url AS author_avatar
       FROM forum_replies fr LEFT JOIN users u ON fr.created_by = u.id
       WHERE fr.thread_id = $1 ORDER BY fr.created_at DESC, fr.id DESC LIMIT $2 OFFSET $3`,
          [threadId, limit2, offset]
        );
        return result.rows;
      }
      async createForumReply(replyData) {
        try {
          const res = await db_default.query(
            `INSERT INTO forum_replies (thread_id, content, created_by)
         SELECT id, $2, $3 FROM forum_threads WHERE id = $1 RETURNING *`,
            [
              replyData.thread_id,
              replyData.content,
              replyData.created_by
            ]
          );
          return res.rows[0];
        } catch (cause) {
          throw new Error("Failed to create forum reply", { cause });
        }
      }
      // Search operations
      async searchContent(query, type, limit2 = 20, offset = 0) {
        const result = await db_default.query(
          `SELECT * FROM (
         SELECT 'internship' AS type, id, role AS title, description, created_at FROM internships
         WHERE is_active AND ($2::text IS NULL OR $2 = 'internships')
           AND concat_ws(' ', role, description, domain) ILIKE $1
         UNION ALL
         SELECT 'event', id, title, description, created_at FROM events
         WHERE is_active AND ($2 IS NULL OR $2 = 'events')
           AND concat_ws(' ', title, description, event_type) ILIKE $1
         UNION ALL
         SELECT 'resource', id, title, description, created_at FROM resources
         WHERE ($2 IS NULL OR $2 = 'resources') AND concat_ws(' ', title, description, category) ILIKE $1
       ) AS matches ORDER BY created_at DESC, type, id DESC LIMIT $3 OFFSET $4`,
          [campusPattern(query), type, limit2, offset]
        );
        return result.rows;
      }
      // Secure OTP operations
      async storeSecureOtp(data) {
        try {
          await db_default.query(
            "DELETE FROM otp_storage WHERE contact_info = $1 AND channel = $2 AND purpose = $3",
            [data.contactInfo, data.channel, data.purpose]
          );
          const res = await db_default.query(
            `INSERT INTO otp_storage (
          user_id, contact_info, channel, purpose, otp_hash, salt, 
          expires_at, ip_address, user_agent, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW()) 
        RETURNING id`,
            [
              data.userId || null,
              data.contactInfo,
              data.channel,
              data.purpose,
              data.otpHash,
              data.salt,
              data.expiresAt,
              data.ipAddress || null,
              data.userAgent || null
            ]
          );
          return res.rows[0];
        } catch (cause) {
          throw new Error("Failed to store OTP", { cause });
        }
      }
      async getOtpRecord(contactInfo, channel, purpose) {
        try {
          const res = await db_default.query(
            `SELECT * FROM otp_storage 
         WHERE contact_info = $1 AND channel = $2 AND purpose = $3 
         AND expires_at > NOW()
         ORDER BY created_at DESC 
         LIMIT 1`,
            [contactInfo, channel, purpose]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error getting OTP record");
          return null;
        }
      }
      async incrementOtpAttempts(otpId) {
        try {
          const res = await db_default.query(
            `UPDATE otp_storage 
         SET attempts = attempts + 1 
         WHERE id = $1 
         RETURNING attempts, max_attempts`,
            [otpId]
          );
          if (res.rows.length === 0) {
            throw new Error("OTP record not found");
          }
          const { attempts, max_attempts } = res.rows[0];
          const shouldLock = attempts >= max_attempts;
          if (shouldLock) {
            const lockDuration = 15 * 60 * 1e3;
            const lockedUntil = new Date(Date.now() + lockDuration);
            await db_default.query(
              "UPDATE otp_storage SET locked_until = $1 WHERE id = $2",
              [lockedUntil, otpId]
            );
          }
          return { attempts, shouldLock };
        } catch (error) {
          console.error("Error incrementing OTP attempts");
          throw error;
        }
      }
      async isOtpLocked(otpId) {
        try {
          const res = await db_default.query(
            "SELECT locked_until FROM otp_storage WHERE id = $1",
            [otpId]
          );
          if (res.rows.length === 0) {
            return false;
          }
          const lockedUntil = res.rows[0].locked_until;
          if (!lockedUntil) {
            return false;
          }
          return /* @__PURE__ */ new Date() < new Date(lockedUntil);
        } catch {
          console.error("Error checking OTP lock status");
          return false;
        }
      }
      async clearOtpRecord(contactInfo, channel, purpose) {
        try {
          await db_default.query(
            "DELETE FROM otp_storage WHERE contact_info = $1 AND channel = $2 AND purpose = $3",
            [contactInfo, channel, purpose]
          );
        } catch {
          console.error("Error clearing OTP record");
        }
      }
      async getDailyOtpCount(contactInfo, channel) {
        try {
          const res = await db_default.query(
            `SELECT COUNT(*) as count FROM otp_storage 
         WHERE contact_info = $1 AND channel = $2 
         AND created_at > NOW() - INTERVAL '24 hours'`,
            [contactInfo, channel]
          );
          return parseInt(res.rows[0].count) || 0;
        } catch {
          console.error("Error getting daily OTP count");
          return 0;
        }
      }
      // Audit log operations
      async createAuditLog(data) {
        try {
          const res = await db_default.query(
            `INSERT INTO audit_logs (
          user_id, action, channel, purpose, status, 
          ip_address, user_agent, details, timestamp
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW()) 
        RETURNING id`,
            [
              data.user_id || null,
              data.action,
              data.channel || null,
              data.purpose || null,
              data.status,
              data.ip_address || null,
              data.user_agent || null,
              data.details || null
            ]
          );
          return res.rows[0];
        } catch (error) {
          console.error("Error creating audit log");
          throw error;
        }
      }
      async getUserAuditLogs(userId, limit2 = 50, offset = 0, actions) {
        try {
          let query = `
        SELECT * FROM audit_logs 
        WHERE user_id = $1
      `;
          const params = [userId];
          if (actions && actions.length > 0) {
            query += ` AND action = ANY($${params.length + 1})`;
            params.push(actions);
          }
          query += ` ORDER BY timestamp DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
          params.push(limit2, offset);
          const res = await db_default.query(query, params);
          return res.rows;
        } catch {
          console.error("Error getting user audit logs");
          return [];
        }
      }
      async getAuditLogsByActions(actions, hours = 24, limit2 = 100) {
        try {
          const res = await db_default.query(
            `SELECT * FROM audit_logs 
         WHERE action = ANY($1) 
         AND timestamp > NOW() - ($2::int * INTERVAL '1 hour')
         ORDER BY timestamp DESC 
         LIMIT $3`,
            [actions, hours, limit2]
          );
          return res.rows;
        } catch {
          console.error("Error getting audit logs by actions");
          return [];
        }
      }
      // Rate limiting operations
      async getRateLimit(key) {
        try {
          const res = await db_default.query(
            "SELECT * FROM rate_limits WHERE key = $1",
            [key]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error getting rate limit");
          return null;
        }
      }
      async incrementRateLimit(key, windowStart, expiresAt) {
        try {
          await db_default.query(
            `INSERT INTO rate_limits (key, requests, window_start, expires_at) 
         VALUES ($1, 1, $2, $3) 
         ON CONFLICT (key) 
         DO UPDATE SET 
           requests = rate_limits.requests + 1,
           window_start = CASE 
             WHEN rate_limits.expires_at < NOW() THEN $2 
             ELSE rate_limits.window_start 
           END,
           expires_at = CASE 
             WHEN rate_limits.expires_at < NOW() THEN $3 
             ELSE rate_limits.expires_at 
           END`,
            [key, windowStart, expiresAt]
          );
        } catch (error) {
          console.error("Error incrementing rate limit");
          throw error;
        }
      }
      async deleteRateLimit(key) {
        try {
          await db_default.query("DELETE FROM rate_limits WHERE key = $1", [key]);
        } catch (error) {
          console.error("Error deleting rate limit");
          throw error;
        }
      }
      // Password reset operations
      async setPasswordResetToken(email, tokenHash, expiresAt) {
        try {
          const res = await db_default.query(
            `UPDATE users 
         SET reset_password_token = $1, reset_password_expires = $2, updated_at = NOW() 
         WHERE email = $3 
         RETURNING id, email, name`,
            [tokenHash, expiresAt, email]
          );
          return res.rows[0] || null;
        } catch (cause) {
          throw new Error("Failed to set password reset token", { cause });
        }
      }
      async getUserByResetToken(tokenHash) {
        try {
          const res = await db_default.query(
            `SELECT id, email, name, reset_password_expires 
         FROM users 
         WHERE reset_password_token = $1 
         AND reset_password_expires > NOW()`,
            [tokenHash]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error getting user by reset token");
          return null;
        }
      }
      async updatePasswordByResetToken(tokenHash, newPasswordHash) {
        try {
          const res = await db_default.query(
            `UPDATE users 
         SET password_hash = $1, 
             reset_password_token = NULL, 
             reset_password_expires = NULL,
             last_password_reset = NOW(),
             updated_at = NOW()
         WHERE reset_password_token = $2 
         AND reset_password_expires > NOW()
         RETURNING id, email, name`,
            [newPasswordHash, tokenHash]
          );
          return res.rows[0] || null;
        } catch (cause) {
          throw new Error("Failed to update password", { cause });
        }
      }
      async clearExpiredResetTokens() {
        try {
          const res = await db_default.query(
            `UPDATE users 
         SET reset_password_token = NULL, reset_password_expires = NULL 
         WHERE reset_password_expires < NOW() 
         AND reset_password_token IS NOT NULL`
          );
          return res.rowCount || 0;
        } catch {
          console.error("Error clearing expired reset tokens");
          return 0;
        }
      }
      async clearPasswordResetToken(email) {
        try {
          await db_default.query(
            `UPDATE users
         SET reset_password_token = NULL, reset_password_expires = NULL, updated_at = NOW()
         WHERE email = $1`,
            [email]
          );
        } catch {
          console.error("Error clearing password reset token");
        }
      }
      async getPasswordResetCount(email, hours = 24) {
        try {
          const res = await db_default.query(
            `SELECT COUNT(*) as count FROM audit_logs 
         WHERE details->>'email' = $1 
         AND action = 'password_reset_request'
         AND timestamp > NOW() - ($2::int * INTERVAL '1 hour')`,
            [email, hours]
          );
          return parseInt(res.rows[0].count) || 0;
        } catch {
          console.error("Error getting password reset count");
          return 0;
        }
      }
      async getUserPasswordHistory(userId) {
        try {
          const res = await db_default.query(
            "SELECT last_password_reset FROM users WHERE id = $1",
            [userId]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error getting password history");
          return null;
        }
      }
      // Two-Factor Authentication operations
      async enable2FA(userId, channel, phone) {
        try {
          const smsPhone = channel === "sms" ? phone : void 0;
          const res = await db_default.query(
            `UPDATE users
         SET two_factor_enabled = true, two_factor_channel = $2, updated_at = NOW()${smsPhone ? ", phone = $3" : ""}
         WHERE id = $1
         RETURNING id, email, name, two_factor_enabled, two_factor_channel`,
            smsPhone ? [userId, channel, smsPhone] : [userId, channel]
          );
          return res.rows[0] || null;
        } catch (cause) {
          throw new Error("Failed to enable 2FA", { cause });
        }
      }
      async disable2FA(userId) {
        try {
          const res = await db_default.query(
            `UPDATE users 
         SET two_factor_enabled = false, 
             two_factor_channel = NULL,
             two_factor_backup_enabled = false,
             updated_at = NOW()
         WHERE id = $1 
         RETURNING id, email, name, two_factor_enabled`,
            [userId]
          );
          return res.rows[0] || null;
        } catch (cause) {
          throw new Error("Failed to disable 2FA", { cause });
        }
      }
      async get2FASettings(userId) {
        try {
          const res = await db_default.query(
            `SELECT id, email, name, phone, two_factor_enabled, two_factor_channel, 
                two_factor_backup_enabled, last_2fa_at
         FROM users 
         WHERE id = $1`,
            [userId]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error getting 2FA settings");
          return null;
        }
      }
      async update2FASuccess(userId) {
        try {
          const res = await db_default.query(
            `UPDATE users 
         SET last_2fa_at = NOW(), updated_at = NOW()
         WHERE id = $1 
         RETURNING last_2fa_at`,
            [userId]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error updating 2FA success timestamp");
          return null;
        }
      }
      async getUserWith2FA(email) {
        try {
          const res = await db_default.query(
            `SELECT id, email, name, phone, password_hash, is_verified,
                two_factor_enabled, two_factor_channel, two_factor_backup_enabled
         FROM users 
         WHERE email = $1`,
            [email]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error getting user with 2FA info");
          return null;
        }
      }
      async get2FACount(userId, hours = 24) {
        try {
          const res = await db_default.query(
            `SELECT COUNT(*) as count FROM audit_logs 
         WHERE user_id = $1 
         AND action = 'otp_send'
         AND purpose = 'login'
         AND timestamp > NOW() - ($2::int * INTERVAL '1 hour')`,
            [userId, hours]
          );
          return parseInt(res.rows[0].count) || 0;
        } catch {
          console.error("Error getting 2FA count");
          return 0;
        }
      }
      // Trusted Device operations
      async createTrustedDevice(userId, deviceId, deviceName, ipAddress, userAgent) {
        try {
          const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1e3);
          const res = await db_default.query(
            `INSERT INTO trusted_devices (user_id, device_id, device_name, ip_address, user_agent, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, device_id, device_name, created_at, expires_at`,
            [userId, deviceId, deviceName, ipAddress, userAgent, expiresAt]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error creating trusted device");
          return null;
        }
      }
      async getTrustedDevice(deviceId) {
        try {
          const res = await db_default.query(
            `SELECT td.*, u.email, u.name 
         FROM trusted_devices td
         JOIN users u ON td.user_id = u.id
         WHERE td.device_id = $1 
         AND td.is_active = true 
         AND td.expires_at > NOW()`,
            [deviceId]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error getting trusted device");
          return null;
        }
      }
      async updateTrustedDeviceLastUsed(deviceId) {
        try {
          const res = await db_default.query(
            `UPDATE trusted_devices 
         SET last_used_at = NOW() 
         WHERE device_id = $1 
         RETURNING last_used_at`,
            [deviceId]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error updating trusted device last used");
          return null;
        }
      }
      async getUserTrustedDevices(userId) {
        try {
          const res = await db_default.query(
            `SELECT device_id, device_name, ip_address, created_at, last_used_at, expires_at
         FROM trusted_devices 
         WHERE user_id = $1 
         AND is_active = true 
         AND expires_at > NOW()
         ORDER BY last_used_at DESC`,
            [userId]
          );
          return res.rows;
        } catch {
          console.error("Error getting user trusted devices");
          return [];
        }
      }
      async revokeTrustedDevice(userId, deviceId) {
        try {
          const res = await db_default.query(
            `UPDATE trusted_devices 
         SET is_active = false 
         WHERE user_id = $1 AND device_id = $2 
         RETURNING device_id`,
            [userId, deviceId]
          );
          return res.rows[0] || null;
        } catch {
          console.error("Error revoking trusted device");
          return null;
        }
      }
      // Backup Codes operations
      async generateBackupCodes(userId, codes) {
        try {
          await db_default.query("DELETE FROM backup_codes WHERE user_id = $1", [userId]);
          const hashes = codes.map(hashBackupCode);
          const values = hashes.map((_, index) => `($1, $${index + 2})`).join(", ");
          const query = `INSERT INTO backup_codes (user_id, code_hash) VALUES ${values}`;
          await db_default.query(query, [userId, ...hashes]);
          return true;
        } catch {
          console.error("Error generating backup codes");
          return false;
        }
      }
      async verifyBackupCode(userId, code) {
        try {
          const res = await db_default.query(
            `SELECT id FROM backup_codes 
         WHERE user_id = $1 
         AND code_hash = $2 
         AND used = false`,
            [userId, hashBackupCode(code)]
          );
          if (res.rows.length === 0) {
            return { valid: false, codeId: null };
          }
          const codeId = res.rows[0].id;
          await db_default.query(
            `UPDATE backup_codes 
         SET used = true, used_at = NOW() 
         WHERE id = $1`,
            [codeId]
          );
          return { valid: true, codeId };
        } catch {
          console.error("Error verifying backup code");
          return { valid: false, codeId: null };
        }
      }
      async getUnusedBackupCodeCount(userId) {
        try {
          const res = await db_default.query(
            `SELECT COUNT(*) as count FROM backup_codes 
         WHERE user_id = $1 AND used = false`,
            [userId]
          );
          return parseInt(res.rows[0].count) || 0;
        } catch {
          console.error("Error getting unused backup code count");
          return 0;
        }
      }
      // Admin Statistics
      async getOtpStats(hours = 24) {
        try {
          const res = await db_default.query(
            `SELECT 
           COUNT(*) FILTER (WHERE action = 'otp_send') as total_requests,
           COUNT(*) FILTER (WHERE action = 'otp_verify_fail') as failed_attempts,
           COUNT(*) FILTER (WHERE action = 'otp_locked') as lockouts_triggered,
           COUNT(*) FILTER (WHERE action = 'otp_send' AND channel = 'email') as email_sends,
           COUNT(*) FILTER (WHERE action = 'otp_send' AND channel = 'sms') as sms_sends
         FROM audit_logs 
         WHERE timestamp > NOW() - ($1::int * INTERVAL '1 hour')
         AND action IN ('otp_send', 'otp_verify_fail', 'otp_locked')`,
            [hours]
          );
          return res.rows[0] || {};
        } catch {
          console.error("Error getting OTP stats");
          return {};
        }
      }
      async get2FAStats() {
        try {
          const res = await db_default.query(
            `SELECT 
           COUNT(*) as total_users,
           COUNT(*) FILTER (WHERE two_factor_enabled = true) as users_with_2fa,
           COUNT(*) FILTER (WHERE two_factor_enabled = true AND two_factor_channel = 'email') as email_2fa_users,
           COUNT(*) FILTER (WHERE two_factor_enabled = true AND two_factor_channel = 'sms') as sms_2fa_users
         FROM users`
          );
          return res.rows[0] || {};
        } catch {
          console.error("Error getting 2FA stats");
          return {};
        }
      }
      async getSuspiciousActivity(userId, minutes = 10) {
        try {
          const res = await db_default.query(
            `SELECT COUNT(*) as count FROM audit_logs 
         WHERE user_id = $1 
         AND action IN ('otp_verify_fail', 'user_login_fail')
         AND timestamp > NOW() - ($2::int * INTERVAL '1 minute')`,
            [userId, minutes]
          );
          return parseInt(res.rows[0].count) || 0;
        } catch {
          console.error("Error getting suspicious activity");
          return 0;
        }
      }
      async cleanupExpiredRecords() {
        try {
          const now = /* @__PURE__ */ new Date();
          await db_default.query("DELETE FROM otp_storage WHERE expires_at < $1", [now]);
          await db_default.query("DELETE FROM rate_limits WHERE expires_at < $1", [now]);
          await this.clearExpiredResetTokens();
          const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1e3);
          await db_default.query("DELETE FROM audit_logs WHERE timestamp < $1", [ninetyDaysAgo]);
        } catch {
          console.error("Error during cleanup");
        }
      }
    };
    storage = new PostgreSQLStorage();
  }
});

// server/src/middleware/session.ts
import { parse } from "cookie";
import jwt from "jsonwebtoken";
function publicUser({ id: id2, name, email, avatar_url, created_at }) {
  return { id: id2, name, email, avatar_url, created_at };
}
function createSessions(secret, production) {
  if (!secret?.trim()) throw new Error("JWT_SECRET is required");
  const key = secret;
  const options = { httpOnly: true, sameSite: "lax", secure: production, path: "/" };
  function verify(value, purpose) {
    if (typeof value !== "string") return;
    try {
      const claims = jwt.verify(value, key, { algorithms: ["HS256"] });
      if (typeof claims !== "string" && claims.purpose === purpose && typeof claims.exp === "number") {
        return claims;
      }
    } catch {
      return;
    }
  }
  function currentIdentity(req) {
    const claims = verify(req.cookies?.[sessionCookie], "session");
    if (!claims || !Number.isSafeInteger(claims.id) || claims.id < 1 || typeof claims.email !== "string") {
      return;
    }
    return { id: claims.id, email: claims.email };
  }
  const authenticate = (req, res, next) => {
    const user = currentIdentity(req);
    if (!user) return res.status(401).json({ message: "Authentication required" });
    Object.assign(req, { user });
    next();
  };
  function beginChallenge(res, userId, channel) {
    const pending = jwt.sign({ purpose: "login-2fa", userId, channel }, key, { expiresIn: pendingSeconds });
    res.cookie(pendingCookie, pending, { ...options, maxAge: pendingSeconds * 1e3 });
    return res.json({ require_otp: true, user_id: userId, two_factor_channel: channel });
  }
  function pendingChannel(req, userId) {
    const claims = verify(req.cookies?.[pendingCookie], "login-2fa");
    if (!claims || claims.userId !== userId || !Number.isSafeInteger(userId) || userId < 1) return;
    if (req.body?.channel !== void 0 && req.body.channel !== claims.channel) return;
    if (claims.channel === "email" || claims.channel === "sms") return claims.channel;
  }
  function complete(res, account) {
    const { id: id2, email } = account;
    const session = jwt.sign({ purpose: "session", id: id2, email }, key, { expiresIn: sessionSeconds });
    res.clearCookie(pendingCookie, options);
    res.cookie(sessionCookie, session, { ...options, maxAge: sessionSeconds * 1e3 });
    return res.json({ user: publicUser(account) });
  }
  const logout = (_req, res) => {
    res.clearCookie(sessionCookie, options);
    res.clearCookie(pendingCookie, options);
    res.status(204).end();
  };
  return { authenticate, currentIdentity, beginChallenge, pendingChannel, complete, logout };
}
var sessionCookie, pendingCookie, sessionSeconds, pendingSeconds, parseCookies;
var init_session = __esm({
  "server/src/middleware/session.ts"() {
    "use strict";
    sessionCookie = "session";
    pendingCookie = "pending_2fa";
    sessionSeconds = 7 * 24 * 60 * 60;
    pendingSeconds = 5 * 60;
    parseCookies = (req, _res, next) => {
      req.cookies = parse(req.headers.cookie ?? "");
      next();
    };
  }
});

// server/src/notifications/email/brevoProvider.ts
var BrevoProvider;
var init_brevoProvider = __esm({
  "server/src/notifications/email/brevoProvider.ts"() {
    "use strict";
    BrevoProvider = class {
      constructor(apiKey, fromEmail) {
        this.apiKey = apiKey;
        this.fromEmail = fromEmail;
      }
      async send(payload) {
        if (!this.apiKey?.trim()) throw new Error("BREVO_API_KEY is required for Brevo");
        if (!this.fromEmail?.trim()) throw new Error("FROM_EMAIL is required for Brevo");
        let response;
        try {
          response = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
              "api-key": this.apiKey.trim(),
              "content-type": "application/json",
              accept: "application/json"
            },
            body: JSON.stringify({
              sender: { email: this.fromEmail.trim(), name: "UNiSO" },
              to: [{ email: payload.to }],
              subject: payload.subject,
              textContent: payload.text || "",
              htmlContent: payload.html
            }),
            signal: AbortSignal.timeout(1e4)
          });
        } catch {
          throw new Error("Brevo email submission failed");
        }
        if (response.status >= 200 && response.status < 300) return;
        throw new Error("Brevo did not accept the email");
      }
    };
  }
});

// server/src/notifications/email/resendProvider.ts
var ResendProvider;
var init_resendProvider = __esm({
  "server/src/notifications/email/resendProvider.ts"() {
    "use strict";
    ResendProvider = class {
      constructor(apiKey, fromEmail) {
        this.apiKey = apiKey;
        this.fromEmail = fromEmail;
      }
      async send(payload) {
        if (!this.apiKey?.trim()) throw new Error("RESEND_API_KEY is required for Resend");
        if (!this.fromEmail?.trim()) throw new Error("FROM_EMAIL is required for Resend");
        let response;
        try {
          response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              authorization: `Bearer ${this.apiKey.trim()}`,
              "content-type": "application/json",
              accept: "application/json"
            },
            body: JSON.stringify({
              from: this.fromEmail.trim(),
              to: [payload.to],
              subject: payload.subject,
              text: payload.text || "",
              html: payload.html
            }),
            signal: AbortSignal.timeout(1e4)
          });
        } catch {
          throw new Error("Resend email submission failed");
        }
        if (response.status >= 200 && response.status < 300) return;
        throw new Error("Resend did not accept the email");
      }
    };
  }
});

// server/src/notifications/email/sendgridProvider.ts
import sgMail from "@sendgrid/mail";
var SendGridProvider;
var init_sendgridProvider = __esm({
  "server/src/notifications/email/sendgridProvider.ts"() {
    "use strict";
    SendGridProvider = class {
      constructor(apiKey, fromEmail) {
        this.apiKey = apiKey;
        this.fromEmail = fromEmail;
      }
      async send(payload) {
        if (!this.apiKey?.trim()) throw new Error("SENDGRID_API_KEY is required for SendGrid");
        if (!this.fromEmail?.trim()) throw new Error("FROM_EMAIL is required for SendGrid");
        try {
          sgMail.setApiKey(this.apiKey);
          const [response] = await sgMail.send({
            to: payload.to,
            from: this.fromEmail,
            subject: payload.subject,
            text: payload.text || "",
            html: payload.html
          });
          if (response.statusCode === 202) return;
        } catch {
          throw new Error("SendGrid email submission failed");
        }
        throw new Error("SendGrid did not accept the email");
      }
    };
  }
});

// server/src/notifications/sms/twilioProvider.ts
import twilio from "twilio";
var TwilioProvider;
var init_twilioProvider = __esm({
  "server/src/notifications/sms/twilioProvider.ts"() {
    "use strict";
    TwilioProvider = class {
      constructor(accountSid, authToken, fromNumber) {
        this.accountSid = accountSid;
        this.authToken = authToken;
        this.fromNumber = fromNumber;
      }
      client = null;
      async send(payload) {
        if (!this.accountSid?.trim()) throw new Error("TWILIO_ACCOUNT_SID is required for Twilio");
        if (!this.authToken?.trim()) throw new Error("TWILIO_AUTH_TOKEN is required for Twilio");
        if (!this.fromNumber?.trim()) throw new Error("TWILIO_FROM_NUMBER is required for Twilio");
        try {
          this.client ??= twilio(this.accountSid, this.authToken, { logLevel: "error" });
          const message = await this.client.messages.create({
            body: payload.body,
            from: this.fromNumber,
            to: payload.to
          });
          if (message.sid && !message.errorCode && ["accepted", "scheduled", "queued", "sending", "sent", "delivered", "read"].includes(message.status)) {
            return;
          }
        } catch {
          throw new Error("Twilio SMS submission failed");
        }
        throw new Error("Twilio did not accept the SMS");
      }
      // Utility method to validate phone number format
      static isValidPhoneNumber(phone) {
        const e164Regex = /^\+[1-9]\d{1,14}$/;
        return e164Regex.test(phone);
      }
      // Utility method to format phone number to E.164
      static formatToE164(phone, defaultCountryCode = "+1") {
        const digits = phone.replace(/\D/g, "");
        if (digits.length > 10) {
          return "+" + digits;
        }
        if (digits.length === 10) {
          return defaultCountryCode + digits;
        }
        return phone;
      }
    };
  }
});

// server/src/notifications/notifier.ts
var Notifier, notifier;
var init_notifier = __esm({
  "server/src/notifications/notifier.ts"() {
    "use strict";
    init_brevoProvider();
    init_resendProvider();
    init_sendgridProvider();
    init_twilioProvider();
    Notifier = class {
      email;
      sms;
      emailConfigured;
      smsConfigured;
      clientUrl;
      constructor(config = process.env) {
        const fromEmail = config.FROM_EMAIL?.trim() ?? "";
        const hasBrevo = Boolean(config.BREVO_API_KEY?.trim());
        const hasResend = Boolean(config.RESEND_API_KEY?.trim());
        const hasSendGrid = Boolean(config.SENDGRID_API_KEY?.trim());
        this.emailConfigured = Boolean(fromEmail && (hasBrevo || hasResend || hasSendGrid));
        if (hasBrevo) {
          this.email = new BrevoProvider(config.BREVO_API_KEY, fromEmail);
        } else if (hasResend) {
          this.email = new ResendProvider(config.RESEND_API_KEY, fromEmail);
        } else {
          this.email = new SendGridProvider(config.SENDGRID_API_KEY ?? "", fromEmail);
        }
        this.smsConfigured = Boolean(
          config.TWILIO_ACCOUNT_SID?.trim() && config.TWILIO_AUTH_TOKEN?.trim() && config.TWILIO_FROM_NUMBER?.trim()
        );
        this.sms = new TwilioProvider(
          config.TWILIO_ACCOUNT_SID ?? "",
          config.TWILIO_AUTH_TOKEN ?? "",
          config.TWILIO_FROM_NUMBER ?? ""
        );
        this.clientUrl = (config.PUBLIC_SITE_URL?.trim() || config.CLIENT_URL?.trim())?.replace(/\/+$/, "");
      }
      isEmailConfigured() {
        return this.emailConfigured;
      }
      isSmsConfigured() {
        return this.smsConfigured;
      }
      async sendOtp(channel, contact, otp, appName) {
        if (channel === "email") return this.sendOtpEmail(contact, otp, appName);
        if (channel === "sms") return this.sendOtpSms(contact, otp, appName);
        throw new Error("Unsupported notification channel");
      }
      // Convenience method for sending OTP emails
      async sendOtpEmail(email, otp, appName = "Uniso") {
        await this.email.send({
          to: email,
          subject: `Your ${appName} Verification Code`,
          text: `Your verification code is: ${otp}. This code will expire in 5 minutes.`,
          html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333; text-align: center;">Your ${appName} Verification Code</h2>
          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
            <h1 style="color: #007bff; font-size: 32px; margin: 0; letter-spacing: 4px;">${otp}</h1>
          </div>
          <p style="color: #666; text-align: center;">
            Enter this code to complete your registration. This code will expire in 5 minutes.
          </p>
          <p style="color: #999; font-size: 12px; text-align: center;">
            If you didn't request this code, please ignore this email.
          </p>
        </div>
      `
        });
      }
      // Convenience method for sending OTP SMS
      async sendOtpSms(phone, otp, appName = "Uniso") {
        await this.sms.send({
          to: phone,
          body: `Your ${appName} verification code is: ${otp}. This code will expire in 5 minutes.`
        });
      }
      // Convenience method for sending welcome emails
      async sendWelcomeEmail(email, name, appName = "Uniso") {
        await this.email.send({
          to: email,
          subject: `Welcome to ${appName}!`,
          text: `Hi ${name}, welcome to ${appName}! Your account has been successfully created.`,
          html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Welcome to ${appName}, ${name}! \u{1F389}</h2>
          <p style="color: #666;">
            Your account has been successfully created and verified. You can now access all features of ${appName}.
          </p>
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
            <h3 style="margin: 0;">Get Started</h3>
            <p style="margin: 10px 0 0 0;">Explore our platform and connect with the community!</p>
          </div>
          <p style="color: #999; font-size: 12px;">
            If you have any questions, feel free to reach out to our support team.
          </p>
        </div>
      `
        });
      }
      // Convenience method for sending password reset emails
      async sendPasswordResetEmail(email, name, resetUrl, expiryMinutes = 15, appName = "Uniso") {
        await this.email.send({
          to: email,
          subject: `Reset Your ${appName} Password`,
          text: `Hi ${name}, you requested a password reset for your ${appName} account. Click this link to reset your password: ${resetUrl}. This link will expire in ${expiryMinutes} minutes. If you didn't request this, please ignore this email.`,
          html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Reset Your ${appName} Password \u{1F510}</h2>
          <p style="color: #666;">Hi ${name},</p>
          <p style="color: #666;">
            You requested a password reset for your ${appName} account. Click the button below to create a new password:
          </p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" style="background: #dc3545; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              Reset Password
            </a>
          </div>
          <p style="color: #666; font-size: 14px;">
            Or copy and paste this link in your browser:<br>
            <a href="${resetUrl}" style="color: #007bff; word-break: break-all;">${resetUrl}</a>
          </p>
          <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 6px; padding: 15px; margin: 20px 0;">
            <p style="color: #856404; margin: 0; font-size: 14px;">
              \u26A0\uFE0F <strong>Security Notice:</strong> This link will expire in ${expiryMinutes} minutes. 
              If you didn't request this password reset, please ignore this email and your password will remain unchanged.
            </p>
          </div>
          <p style="color: #999; font-size: 12px;">
            If you continue to have problems, please contact our support team.
          </p>
        </div>
      `
        });
      }
      // Convenience method for sending password reset confirmation emails
      async sendPasswordResetConfirmationEmail(email, name, appName = "Uniso") {
        await this.email.send({
          to: email,
          subject: `Your ${appName} Password Has Been Reset`,
          text: `Hi ${name}, your ${appName} password has been successfully reset. If you didn't make this change, please contact our support team immediately.`,
          html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Password Reset Successful \u2705</h2>
          <p style="color: #666;">Hi ${name},</p>
          <p style="color: #666;">
            Your ${appName} password has been successfully reset. You can now log in with your new password.
          </p>
          <div style="background: #d4edda; border: 1px solid #c3e6cb; border-radius: 6px; padding: 15px; margin: 20px 0;">
            <p style="color: #155724; margin: 0; font-size: 14px;">
              \u2705 <strong>Password Updated:</strong> ${(/* @__PURE__ */ new Date()).toLocaleString()}
            </p>
          </div>
          <div style="background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 6px; padding: 15px; margin: 20px 0;">
            <p style="color: #721c24; margin: 0; font-size: 14px;">
              \u{1F6A8} <strong>Security Alert:</strong> If you didn't make this change, please contact our support team immediately. 
              Someone may have unauthorized access to your account.
            </p>
          </div>
          <p style="color: #666;">
            For your security, we recommend:
          </p>
          <ul style="color: #666;">
            <li>Using a strong, unique password</li>
            <li>Enabling two-factor authentication if available</li>
            <li>Not sharing your login credentials</li>
          </ul>
          <p style="color: #999; font-size: 12px;">
            If you have any questions or concerns, please contact our support team.
          </p>
        </div>
      `
        });
      }
      // Convenience method for sending suspicious activity alerts
      async sendSuspiciousActivityAlert(email, name, attemptCount, timeWindow, appName = "Uniso") {
        if (!this.clientUrl) throw new Error("CLIENT_URL is required for suspicious activity alerts");
        await this.email.send({
          to: email,
          subject: `\u{1F6A8} Security Alert - Suspicious Login Activity on ${appName}`,
          text: `Hi ${name}, we detected ${attemptCount} failed login attempts on your ${appName} account in the past ${timeWindow}. If this wasn't you, please reset your password immediately and enable two-factor authentication.`,
          html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #dc3545; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 24px;">\u{1F6A8} Security Alert</h1>
            <p style="margin: 10px 0 0 0; font-size: 16px;">Suspicious Activity Detected</p>
          </div>
          
          <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px;">
            <p style="color: #333; font-size: 18px; margin-bottom: 20px;">Hi ${name},</p>
            
            <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 6px; padding: 20px; margin: 20px 0;">
              <h3 style="color: #856404; margin: 0 0 10px 0;">\u26A0\uFE0F Multiple Failed Login Attempts</h3>
              <p style="color: #856404; margin: 0; font-size: 16px;">
                We detected <strong>${attemptCount} failed login attempts</strong> on your ${appName} account 
                in the past <strong>${timeWindow}</strong>.
              </p>
            </div>

            <div style="background: #d1ecf1; border: 1px solid #bee5eb; border-radius: 6px; padding: 20px; margin: 20px 0;">
              <h3 style="color: #0c5460; margin: 0 0 15px 0;">\u{1F6E1}\uFE0F Immediate Action Required</h3>
              <p style="color: #0c5460; margin: 0 0 15px 0;">If this wasn't you, someone may be trying to access your account:</p>
              <ol style="color: #0c5460; margin: 0; padding-left: 20px;">
                <li style="margin-bottom: 8px;"><strong>Reset your password immediately</strong></li>
                <li style="margin-bottom: 8px;"><strong>Enable two-factor authentication</strong></li>
                <li style="margin-bottom: 8px;"><strong>Review your account activity</strong></li>
                <li style="margin-bottom: 8px;"><strong>Contact support if you notice anything suspicious</strong></li>
              </ol>
            </div>

            <div style="text-align: center; margin: 30px 0;">
              <a href="${this.clientUrl}/forgot-password"
                 style="background: #dc3545; color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                Reset Password Now
              </a>
            </div>

            <div style="background: #e2e3e5; border-radius: 6px; padding: 15px; margin: 20px 0;">
              <h4 style="color: #495057; margin: 0 0 10px 0;">Security Details:</h4>
              <ul style="color: #6c757d; margin: 0; padding-left: 20px; font-size: 14px;">
                <li>Failed attempts: ${attemptCount}</li>
                <li>Time window: ${timeWindow}</li>
                <li>Detection time: ${(/* @__PURE__ */ new Date()).toLocaleString()}</li>
              </ul>
            </div>

            <p style="color: #666; font-size: 14px; margin-top: 30px;">
              <strong>Was this you?</strong> If you were trying to log in and forgot your password, 
              you can safely ignore this alert after resetting your password.
            </p>

            <p style="color: #999; font-size: 12px; margin-top: 20px; border-top: 1px solid #dee2e6; padding-top: 15px;">
              This is an automated security alert from ${appName}. If you have any questions, 
              please contact our support team. We take your account security seriously.
            </p>
          </div>
        </div>
      `
        });
      }
      // Convenience method for sending account lockout notifications
      async sendAccountLockoutAlert(email, name, lockDuration, appName = "Uniso") {
        await this.email.send({
          to: email,
          subject: `\u{1F512} Account Temporarily Locked - ${appName}`,
          text: `Hi ${name}, your ${appName} account has been temporarily locked for ${lockDuration} due to multiple failed login attempts. This is a security measure to protect your account.`,
          html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #ffc107; color: #212529; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 24px;">\u{1F512} Account Locked</h1>
            <p style="margin: 10px 0 0 0; font-size: 16px;">Security Protection Activated</p>
          </div>
          
          <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px;">
            <p style="color: #333; font-size: 18px; margin-bottom: 20px;">Hi ${name},</p>
            
            <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 6px; padding: 20px; margin: 20px 0;">
              <h3 style="color: #856404; margin: 0 0 15px 0;">\u{1F512} Account Temporarily Locked</h3>
              <p style="color: #856404; margin: 0; font-size: 16px;">
                Your ${appName} account has been temporarily locked for <strong>${lockDuration}</strong> 
                due to multiple failed login attempts.
              </p>
            </div>

            <div style="background: #d4edda; border: 1px solid #c3e6cb; border-radius: 6px; padding: 20px; margin: 20px 0;">
              <h3 style="color: #155724; margin: 0 0 15px 0;">\u2705 Your Account is Safe</h3>
              <p style="color: #155724; margin: 0;">
                This is an automatic security measure to protect your account from unauthorized access attempts. 
                No data has been compromised.
              </p>
            </div>

            <div style="background: #d1ecf1; border: 1px solid #bee5eb; border-radius: 6px; padding: 20px; margin: 20px 0;">
              <h3 style="color: #0c5460; margin: 0 0 15px 0;">\u23F0 What Happens Next</h3>
              <ul style="color: #0c5460; margin: 0; padding-left: 20px;">
                <li style="margin-bottom: 8px;">Your account will automatically unlock after ${lockDuration}</li>
                <li style="margin-bottom: 8px;">You can then try logging in again</li>
                <li style="margin-bottom: 8px;">Consider resetting your password if you forgot it</li>
                <li style="margin-bottom: 8px;">Enable 2FA for additional security</li>
              </ul>
            </div>

            <p style="color: #666; font-size: 14px; margin-top: 30px;">
              <strong>Need immediate access?</strong> If you're locked out and need urgent access, 
              please contact our support team with your account details.
            </p>

            <p style="color: #999; font-size: 12px; margin-top: 20px; border-top: 1px solid #dee2e6; padding-top: 15px;">
              Lockout time: ${(/* @__PURE__ */ new Date()).toLocaleString()} | 
              Duration: ${lockDuration} | 
              Reason: Multiple failed login attempts
            </p>
          </div>
        </div>
      `
        });
      }
    };
    notifier = new Notifier();
  }
});

// server/src/security/otpSecurity.ts
import crypto from "crypto";
var OtpSecurity;
var init_otpSecurity = __esm({
  "server/src/security/otpSecurity.ts"() {
    "use strict";
    OtpSecurity = class {
      static HASH_ALGORITHM = "sha256";
      static SALT_LENGTH = 32;
      // 256 bits
      static HASH_ITERATIONS = 1e4;
      // PBKDF2 iterations
      /**
       * Generate a cryptographically secure random salt
       */
      static generateSalt() {
        return crypto.randomBytes(this.SALT_LENGTH).toString("hex");
      }
      /**
       * Hash an OTP with salt using PBKDF2
       */
      static hashOtp(otp, salt) {
        const finalSalt = salt || this.generateSalt();
        const hash = crypto.pbkdf2Sync(
          otp,
          finalSalt,
          this.HASH_ITERATIONS,
          64,
          // 512 bits output
          this.HASH_ALGORITHM
        ).toString("hex");
        return {
          hash,
          salt: finalSalt
        };
      }
      /**
       * Verify OTP using constant-time comparison
       */
      static verifyOtp(enteredOtp, storedHash, salt) {
        try {
          const computedHash = crypto.pbkdf2Sync(
            enteredOtp,
            salt,
            this.HASH_ITERATIONS,
            64,
            this.HASH_ALGORITHM
          ).toString("hex");
          return this.constantTimeEquals(computedHash, storedHash);
        } catch (error) {
          console.error("OTP verification error:", error);
          return false;
        }
      }
      /**
       * Constant-time string comparison to prevent timing attacks
       */
      static constantTimeEquals(a, b) {
        if (a.length !== b.length) {
          return false;
        }
        let result = 0;
        for (let i = 0; i < a.length; i++) {
          result |= a.charCodeAt(i) ^ b.charCodeAt(i);
        }
        return result === 0;
      }
      /**
       * Generate a secure 6-digit OTP
       */
      static generateOtp() {
        const min = 1e5;
        const max = 999999;
        return crypto.randomInt(min, max + 1).toString();
      }
      /**
       * Calculate if account should be locked based on attempts
       */
      static shouldLockAccount(attempts, maxAttempts) {
        return attempts >= maxAttempts;
      }
      /**
       * Calculate lock duration based on attempt count (exponential backoff)
       */
      static calculateLockDuration(attempts) {
        const baseLockMinutes = 15;
        const multiplier = Math.pow(2, Math.max(0, attempts - 5));
        return baseLockMinutes * multiplier * 60 * 1e3;
      }
      /**
       * Check if resend cooldown period has passed
       */
      static canResend(lastSentAt, cooldownMinutes = 1) {
        const now = /* @__PURE__ */ new Date();
        const cooldownMs = cooldownMinutes * 60 * 1e3;
        return now.getTime() - lastSentAt.getTime() >= cooldownMs;
      }
      /**
       * Check daily limit for OTP sends
       */
      static checkDailyLimit(sentToday, dailyLimit = 10) {
        return sentToday < dailyLimit;
      }
      /**
       * Generate a secure session token for additional verification
       */
      static generateSessionToken() {
        return crypto.randomBytes(32).toString("hex");
      }
      /**
       * Create HMAC signature for request validation
       */
      static createHmacSignature(data, secret) {
        return crypto.createHmac(this.HASH_ALGORITHM, secret).update(data).digest("hex");
      }
      /**
       * Verify HMAC signature
       */
      static verifyHmacSignature(data, signature, secret) {
        const expectedSignature = this.createHmacSignature(data, secret);
        return this.constantTimeEquals(signature, expectedSignature);
      }
      /**
       * Hash IP address for privacy (one-way hash for rate limiting)
       */
      static hashIpAddress(ip, salt) {
        return crypto.createHmac(this.HASH_ALGORITHM, salt).update(ip).digest("hex");
      }
      /**
       * Generate rate limiting key
       */
      static generateRateLimitKey(ip, route, userId) {
        const baseKey = `${ip}:${route}`;
        return userId ? `${baseKey}:${userId}` : baseKey;
      }
    };
  }
});

// server/src/models/AuditLog.ts
var AuditLogger;
var init_AuditLog = __esm({
  "server/src/models/AuditLog.ts"() {
    "use strict";
    init_schema();
    AuditLogger = class {
      constructor(storage2) {
        this.storage = storage2;
      }
      /**
       * Log a security event
       */
      async log(action, status, context = {}, channel, purpose) {
        try {
          const auditData = {
            user_id: context.userId,
            action,
            channel,
            purpose,
            status,
            ip_address: context.ipAddress,
            user_agent: context.userAgent,
            details: context.details ? JSON.stringify(context.details) : void 0
          };
          await this.storage.createAuditLog(auditLogSchema.parse(auditData));
          this.logToConsole(action, status, context, channel, purpose);
        } catch (error) {
          console.error("Failed to create audit log:", error);
        }
      }
      /**
       * Log OTP send event
       */
      async logOtpSend(contactInfo, channel, purpose, status, context = {}) {
        await this.log(
          "otp_send" /* OTP_SEND */,
          status,
          {
            ...context,
            details: {
              ...context.details,
              contactInfo: this.maskContactInfo(contactInfo),
              timestamp: (/* @__PURE__ */ new Date()).toISOString()
            }
          },
          channel,
          purpose
        );
      }
      /**
       * Log OTP verification attempt
       */
      async logOtpVerify(contactInfo, channel, purpose, status, context = {}, attempts) {
        const action = status === "success" /* SUCCESS */ ? "otp_verify" /* OTP_VERIFY */ : "otp_verify_fail" /* OTP_VERIFY_FAIL */;
        await this.log(
          action,
          status,
          {
            ...context,
            details: {
              ...context.details,
              contactInfo: this.maskContactInfo(contactInfo),
              attempts,
              timestamp: (/* @__PURE__ */ new Date()).toISOString()
            }
          },
          channel,
          purpose
        );
      }
      /**
       * Log account lockout
       */
      async logAccountLock(contactInfo, channel, purpose, context = {}, lockDurationMinutes) {
        await this.log(
          "otp_locked" /* OTP_LOCKED */,
          "blocked" /* BLOCKED */,
          {
            ...context,
            details: {
              ...context.details,
              contactInfo: this.maskContactInfo(contactInfo),
              lockDurationMinutes,
              timestamp: (/* @__PURE__ */ new Date()).toISOString()
            }
          },
          channel,
          purpose
        );
      }
      /**
       * Log rate limiting event
       */
      async logRateLimit(rateLimitKey, context = {}) {
        await this.log(
          "rate_limit_exceeded" /* RATE_LIMIT_EXCEEDED */,
          "blocked" /* BLOCKED */,
          {
            ...context,
            details: {
              ...context.details,
              rateLimitKey,
              timestamp: (/* @__PURE__ */ new Date()).toISOString()
            }
          }
        );
      }
      /**
       * Log user registration
       */
      async logUserRegistration(userId, email, channel, status, context = {}) {
        await this.log(
          "user_register" /* USER_REGISTER */,
          status,
          {
            ...context,
            userId,
            details: {
              ...context.details,
              email: this.maskEmail(email),
              timestamp: (/* @__PURE__ */ new Date()).toISOString()
            }
          },
          channel,
          "signup" /* SIGNUP */
        );
      }
      /**
       * Get audit logs for a user (with pagination)
       */
      async getUserAuditLogs(userId, limit2 = 50, offset = 0, actions) {
        return this.storage.getUserAuditLogs(userId, limit2, offset, actions);
      }
      /**
       * Get security alerts (failed attempts, locked accounts, etc.)
       */
      async getSecurityAlerts(hours = 24, limit2 = 100) {
        return this.storage.getAuditLogsByActions([
          "otp_verify_fail" /* OTP_VERIFY_FAIL */,
          "otp_locked" /* OTP_LOCKED */,
          "rate_limit_exceeded" /* RATE_LIMIT_EXCEEDED */,
          "suspicious_activity" /* SUSPICIOUS_ACTIVITY */
        ], hours, limit2);
      }
      /**
       * Mask contact information for privacy
       */
      maskContactInfo(contactInfo) {
        if (contactInfo.includes("@")) {
          const [local, domain] = contactInfo.split("@");
          const maskedLocal = local.length > 2 ? local.substring(0, 2) + "*".repeat(local.length - 2) : local;
          return `${maskedLocal}@${domain}`;
        } else {
          const cleaned = contactInfo.replace(/\D/g, "");
          if (cleaned.length >= 10) {
            return `${cleaned.substring(0, 3)}-***-${cleaned.substring(cleaned.length - 4)}`;
          }
          return "***-***-" + cleaned.substring(cleaned.length - 4);
        }
      }
      /**
       * Mask email for logging
       */
      maskEmail(email) {
        return this.maskContactInfo(email);
      }
      /**
       * Console logging for development
       */
      logToConsole(action, status, context, channel, purpose) {
        const timestamp2 = (/* @__PURE__ */ new Date()).toISOString();
        const statusEmoji = status === "success" /* SUCCESS */ ? "\u2705" : status === "failure" /* FAILURE */ ? "\u274C" : "\u{1F6AB}";
        console.log(`${statusEmoji} [AUDIT] ${timestamp2} - ${action}`, {
          status,
          channel,
          purpose,
          userId: context.userId,
          ip: context.ipAddress?.substring(0, 8) + "***",
          // Partial IP for privacy
          details: context.details
        });
      }
    };
  }
});

// server/src/middleware/rateLimit.ts
var RateLimit, RateLimiters;
var init_rateLimit = __esm({
  "server/src/middleware/rateLimit.ts"() {
    "use strict";
    init_otpSecurity();
    init_http();
    RateLimit = class {
      constructor(config, storage2, auditLogger5) {
        this.storage = storage2;
        this.auditLogger = auditLogger5;
        this.config = {
          keyGenerator: (req) => this.defaultKeyGenerator(req),
          skipSuccessfulRequests: false,
          skipFailedRequests: false,
          message: "Too many requests, please try again later",
          statusCode: 429,
          headers: true,
          ...config
        };
      }
      config;
      /**
       * Default key generator: IP + route
       */
      defaultKeyGenerator(req) {
        const ip = this.getClientIp(req);
        const route = req.route?.path || req.path;
        return OtpSecurity.generateRateLimitKey(ip, route);
      }
      /**
       * Get client IP address from request
       */
      getClientIp(req) {
        return getClientIp(req);
      }
      /**
       * Get user agent from request
       */
      getUserAgent(req) {
        return req.headers["user-agent"] || "unknown";
      }
      /**
       * Create rate limit middleware
       */
      middleware() {
        return async (req, res, next) => {
          try {
            const key = this.config.keyGenerator(req);
            const now = /* @__PURE__ */ new Date();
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
                error: "Rate limit exceeded",
                message: this.config.message,
                retryAfter: Math.ceil((rateLimitInfo.resetTime.getTime() - now.getTime()) / 1e3)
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
            console.error("Rate limit middleware error:", error);
          }
          next();
        };
      }
      /**
       * Get current rate limit information
       */
      async getRateLimitInfo(key, now) {
        try {
          const existing = await this.storage.getRateLimit(key);
          const active = existing && now <= new Date(existing.expires_at) && now.getTime() - new Date(existing.window_start).getTime() < this.config.windowMs;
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
          console.error("Error getting rate limit info:", error);
          return null;
        }
      }
      /**
       * Add rate limit headers to response
       */
      addRateLimitHeaders(res, info) {
        res.set({
          "X-RateLimit-Limit": this.config.maxRequests.toString(),
          "X-RateLimit-Remaining": info.remaining.toString(),
          "X-RateLimit-Reset": Math.ceil(info.resetTime.getTime() / 1e3).toString(),
          "X-RateLimit-Window": Math.ceil(this.config.windowMs / 1e3).toString()
        });
      }
      /**
       * Reset rate limit for a specific key (admin function)
       */
      async resetRateLimit(key) {
        try {
          await this.storage.deleteRateLimit(key);
        } catch (error) {
          console.error("Error resetting rate limit:", error);
          throw error;
        }
      }
      /**
       * Get rate limit status for a key
       */
      async getRateLimitStatus(key) {
        return this.getRateLimitInfo(key, /* @__PURE__ */ new Date());
      }
    };
    RateLimiters = class {
      static createOtpRequestLimiter(storage2, auditLogger5) {
        return new RateLimit({
          windowMs: 15 * 60 * 1e3,
          // 15 minutes
          maxRequests: 5,
          // 5 OTP requests per 15 minutes per IP
          message: "Too many OTP requests. Please try again later."
        }, storage2, auditLogger5);
      }
      static createOtpVerifyLimiter(storage2, auditLogger5) {
        return new RateLimit({
          windowMs: 15 * 60 * 1e3,
          // 15 minutes
          maxRequests: 20,
          // 20 verification attempts per 15 minutes per IP
          message: "Too many verification attempts. Please try again later."
        }, storage2, auditLogger5);
      }
      static createApiLimiter(storage2, auditLogger5) {
        return new RateLimit({
          windowMs: 15 * 60 * 1e3,
          // 15 minutes
          maxRequests: 100,
          // 100 API requests per 15 minutes per IP
          message: "Too many API requests. Please try again later."
        }, storage2, auditLogger5);
      }
      static createAuthLimiter(storage2, auditLogger5) {
        return new RateLimit({
          windowMs: 15 * 60 * 1e3,
          // 15 minutes
          maxRequests: 10,
          // 10 auth attempts per 15 minutes per IP
          message: "Too many authentication attempts. Please try again later.",
          keyGenerator: (req) => {
            const ip = getClientIp(req);
            const identifier = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
            return `auth:${ip}:${identifier}`;
          }
        }, storage2, auditLogger5);
      }
    };
  }
});

// server/src/utils/token.ts
import crypto2 from "crypto";
var TokenUtils;
var init_token = __esm({
  "server/src/utils/token.ts"() {
    "use strict";
    TokenUtils = class {
      static TOKEN_LENGTH = 32;
      // 256 bits
      static HASH_ALGORITHM = "sha256";
      /**
       * Generate a secure password reset token
       * @returns Object containing the plain token and its hash
       */
      static generateResetToken() {
        const token = crypto2.randomBytes(this.TOKEN_LENGTH).toString("hex");
        const hash = crypto2.createHash(this.HASH_ALGORITHM).update(token).digest("hex");
        return {
          token,
          // Send this to user via email
          hash
          // Store this in database
        };
      }
      /**
       * Hash a token for database lookup
       * @param token - The plain token to hash
       * @returns SHA-256 hash of the token
       */
      static hashToken(token) {
        return crypto2.createHash(this.HASH_ALGORITHM).update(token).digest("hex");
      }
      /**
       * Generate a secure session token
       * @param length - Token length in bytes (default: 32)
       * @returns Hex-encoded random token
       */
      static generateSessionToken(length = 32) {
        return crypto2.randomBytes(length).toString("hex");
      }
      /**
       * Generate a secure verification code (alternative to OTP)
       * @param length - Code length (default: 6 digits)
       * @returns Numeric verification code
       */
      static generateVerificationCode(length = 6) {
        const min = Math.pow(10, length - 1);
        const max = Math.pow(10, length) - 1;
        return crypto2.randomInt(min, max + 1).toString();
      }
      /**
       * Create a time-based token that includes expiration
       * @param expiresInMinutes - Token validity in minutes
       * @returns Object with token, hash, and expiration timestamp
       */
      static generateTimedToken(expiresInMinutes = 15) {
        const { token, hash } = this.generateResetToken();
        const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1e3);
        return {
          token,
          hash,
          expiresAt
        };
      }
      /**
       * Validate token format (hex string of expected length)
       * @param token - Token to validate
       * @param expectedLength - Expected token length in characters (default: 64 for 32-byte hex)
       * @returns True if token format is valid
       */
      static isValidTokenFormat(token, expectedLength = 64) {
        if (!token || typeof token !== "string") {
          return false;
        }
        if (token.length !== expectedLength) {
          return false;
        }
        return /^[a-f0-9]+$/i.test(token);
      }
      /**
       * Generate a secure API key
       * @param prefix - Optional prefix for the API key
       * @returns API key with optional prefix
       */
      static generateApiKey(prefix) {
        const key = crypto2.randomBytes(32).toString("hex");
        return prefix ? `${prefix}_${key}` : key;
      }
    };
  }
});

// server/src/controllers/authController.ts
import bcrypt from "bcryptjs";
import { ZodError } from "zod";
function getClientInfo(req) {
  return {
    ipAddress: getClientIp(req),
    userAgent: req.headers["user-agent"] || "unknown"
  };
}
async function forgotPassword(req, res) {
  const clientInfo = getClientInfo(req);
  try {
    const validatedData = forgotPasswordSchema.parse(req.body);
    const { email } = validatedData;
    const user = await storage.getUserByEmail(email);
    if (!user) {
      await auditLogger.log(
        "password_reset" /* PASSWORD_RESET */,
        "failure" /* FAILURE */,
        {
          ...clientInfo,
          details: {
            email: auditLogger["maskEmail"](email),
            error: "User not found"
          }
        },
        "email" /* EMAIL */
      );
      res.json({
        success: true,
        message: "If an account with that email exists, we've sent a password reset link."
      });
      return;
    }
    const resetCount = await storage.getPasswordResetCount(email, 24);
    if (resetCount >= MAX_RESET_REQUESTS_PER_DAY) {
      await auditLogger.log(
        "rate_limit_exceeded" /* RATE_LIMIT_EXCEEDED */,
        "blocked" /* BLOCKED */,
        {
          ...clientInfo,
          details: {
            email: auditLogger["maskEmail"](email),
            resetCount,
            limit: MAX_RESET_REQUESTS_PER_DAY
          }
        },
        "email" /* EMAIL */
      );
      res.status(429).json({
        error: "Too many reset requests",
        message: "You have exceeded the daily limit for password reset requests. Please try again tomorrow.",
        retryAfter: 24 * 60 * 60
        // 24 hours in seconds
      });
      return;
    }
    const { token, hash } = TokenUtils.generateResetToken();
    const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MINUTES * 60 * 1e3);
    const updatedUser = await storage.setPasswordResetToken(email, hash, expiresAt);
    if (!updatedUser) {
      throw new Error("Failed to set reset token");
    }
    const resetUrl = `${CLIENT_URL}/reset-password/${token}`;
    try {
      await notifier.sendPasswordResetEmail(email, user.name, resetUrl, RESET_TOKEN_EXPIRY_MINUTES);
      await auditLogger.log(
        "password_reset_request",
        "success" /* SUCCESS */,
        {
          ...clientInfo,
          userId: user.id,
          details: {
            email: auditLogger["maskEmail"](email),
            expiresAt: expiresAt.toISOString()
          }
        },
        "email" /* EMAIL */
      );
      res.json({
        success: true,
        message: "If an account with that email exists, we've sent a password reset link.",
        expiresIn: RESET_TOKEN_EXPIRY_MINUTES * 60
        // seconds
      });
    } catch {
      console.error("Failed to send reset email");
      await storage.clearPasswordResetToken(email);
      await auditLogger.log(
        "password_reset_request",
        "failure" /* FAILURE */,
        {
          ...clientInfo,
          userId: user.id,
          details: {
            email: auditLogger["maskEmail"](email),
            error: "Email send failed"
          }
        },
        "email" /* EMAIL */
      );
      res.status(500).json({
        error: "Email delivery failed",
        message: "Unable to send reset email. Please try again later."
      });
    }
  } catch (error) {
    console.error("Forgot password error");
    await auditLogger.log(
      "password_reset_request",
      "failure" /* FAILURE */,
      {
        ...clientInfo,
        details: { error: error instanceof ZodError ? "Validation error" : "Request failed" }
      },
      "email" /* EMAIL */
    );
    if (error instanceof ZodError) {
      res.status(400).json({
        error: "Validation error",
        message: "Please provide a valid email address."
      });
    } else {
      res.status(500).json({
        error: "Internal server error",
        message: "An error occurred while processing your request. Please try again."
      });
    }
  }
}
async function resetPassword(req, res) {
  const clientInfo = getClientInfo(req);
  const { token } = req.params;
  try {
    if (!TokenUtils.isValidTokenFormat(token)) {
      await auditLogger.log(
        "password_reset_attempt",
        "failure" /* FAILURE */,
        {
          ...clientInfo,
          details: { error: "Invalid token format" }
        }
      );
      res.status(400).json({
        error: "Invalid token",
        message: "The reset link is invalid or malformed."
      });
      return;
    }
    const validatedData = resetPasswordSchema.parse({
      token,
      password: req.body.password,
      confirmPassword: req.body.confirmPassword
    });
    const tokenHash = TokenUtils.hashToken(token);
    const user = await storage.getUserByResetToken(tokenHash);
    if (!user) {
      await auditLogger.log(
        "password_reset_attempt",
        "failure" /* FAILURE */,
        {
          ...clientInfo,
          details: { error: "Token not found or expired" }
        }
      );
      res.status(400).json({
        error: "Invalid or expired token",
        message: "The reset link is invalid or has expired. Please request a new one."
      });
      return;
    }
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(validatedData.password, saltRounds);
    const updatedUser = await storage.updatePasswordByResetToken(tokenHash, hashedPassword);
    if (!updatedUser) {
      throw new Error("Failed to update password");
    }
    await auditLogger.log(
      "password_reset_complete",
      "success" /* SUCCESS */,
      {
        ...clientInfo,
        userId: user.id,
        details: {
          email: auditLogger["maskEmail"](user.email),
          resetTime: (/* @__PURE__ */ new Date()).toISOString()
        }
      }
    );
    setImmediate(async () => {
      try {
        await notifier.sendPasswordResetConfirmationEmail(user.email, user.name);
      } catch (confirmationError) {
        console.error("Failed to send password reset confirmation:", confirmationError);
      }
    });
    res.json({
      success: true,
      message: "Password has been reset successfully. You can now log in with your new password.",
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      }
    });
  } catch (error) {
    console.error("Reset password error");
    await auditLogger.log(
      "password_reset_attempt",
      "failure" /* FAILURE */,
      {
        ...clientInfo,
        details: { error: error instanceof ZodError ? "Validation error" : "Reset failed" }
      }
    );
    if (error instanceof ZodError) {
      res.status(400).json({
        error: "Validation error",
        message: "Please ensure your password meets the requirements and both passwords match."
      });
    } else {
      res.status(500).json({
        error: "Internal server error",
        message: "An error occurred while resetting your password. Please try again."
      });
    }
  }
}
async function validateResetToken(req, res) {
  const clientInfo = getClientInfo(req);
  const { token } = req.params;
  try {
    if (!TokenUtils.isValidTokenFormat(token)) {
      res.status(400).json({
        valid: false,
        error: "Invalid token format"
      });
      return;
    }
    const tokenHash = TokenUtils.hashToken(token);
    const user = await storage.getUserByResetToken(tokenHash);
    if (!user) {
      await auditLogger.log(
        "password_reset_token_validation",
        "failure" /* FAILURE */,
        {
          ...clientInfo,
          details: { error: "Token not found or expired" }
        }
      );
      res.status(400).json({
        valid: false,
        error: "Token is invalid or has expired"
      });
      return;
    }
    const expiresAt = new Date(user.reset_password_expires);
    const timeRemaining = Math.max(0, expiresAt.getTime() - Date.now());
    res.json({
      valid: true,
      expiresIn: Math.floor(timeRemaining / 1e3),
      // seconds
      user: {
        email: auditLogger["maskEmail"](user.email),
        name: user.name
      }
    });
  } catch (error) {
    console.error("Validate reset token error:", error);
    res.status(500).json({
      valid: false,
      error: "An error occurred while validating the token"
    });
  }
}
var auditLogger, CLIENT_URL, RESET_TOKEN_EXPIRY_MINUTES, MAX_RESET_REQUESTS_PER_DAY, authController_default;
var init_authController = __esm({
  "server/src/controllers/authController.ts"() {
    "use strict";
    init_storage();
    init_token();
    init_notifier();
    init_AuditLog();
    init_schema();
    init_http();
    auditLogger = new AuditLogger(storage);
    CLIENT_URL = (process.env.PUBLIC_SITE_URL?.trim() || process.env.CLIENT_URL?.trim() || `http://localhost:${process.env.PORT || 5e3}`).replace(/\/+$/, "");
    RESET_TOKEN_EXPIRY_MINUTES = 15;
    MAX_RESET_REQUESTS_PER_DAY = 5;
    authController_default = {
      forgotPassword,
      resetPassword,
      validateResetToken
    };
  }
});

// server/src/routes/authRoutes.ts
import { Router } from "express";
var auditLogger2, forgotPasswordLimiter, resetPasswordLimiter, router, authRoutes_default;
var init_authRoutes = __esm({
  "server/src/routes/authRoutes.ts"() {
    "use strict";
    init_storage();
    init_AuditLog();
    init_rateLimit();
    init_authController();
    auditLogger2 = new AuditLogger(storage);
    forgotPasswordLimiter = RateLimiters.createAuthLimiter(storage, auditLogger2);
    resetPasswordLimiter = RateLimiters.createAuthLimiter(storage, auditLogger2);
    router = Router();
    router.post(
      "/forgot-password",
      forgotPasswordLimiter.middleware(),
      authController_default.forgotPassword
    );
    router.post(
      "/reset-password/:token",
      resetPasswordLimiter.middleware(),
      authController_default.resetPassword
    );
    router.get(
      "/validate-reset-token/:token",
      authController_default.validateResetToken
    );
    authRoutes_default = router;
  }
});

// server/src/routes/adminStats.ts
import { Router as Router2 } from "express";
import { z as z2 } from "zod";
async function getOtpStats(hours) {
  return otpStatsSchema.parse(await storage.getOtpStats(hours));
}
async function getTwoFactorStats() {
  return twoFactorStatsSchema.parse(await storage.get2FAStats());
}
var router2, auditLogger3, count, otpStatsSchema, twoFactorStatsSchema, adminMiddleware, adminStats_default;
var init_adminStats = __esm({
  "server/src/routes/adminStats.ts"() {
    "use strict";
    init_storage();
    init_schema();
    init_AuditLog();
    init_http();
    router2 = Router2();
    auditLogger3 = new AuditLogger(storage);
    count = z2.union([z2.number(), z2.string().regex(/^\d+$/).transform(Number)]).pipe(z2.number().int().nonnegative().safe());
    otpStatsSchema = z2.object({
      total_requests: count,
      failed_attempts: count,
      lockouts_triggered: count,
      email_sends: count,
      sms_sends: count
    });
    twoFactorStatsSchema = z2.object({
      total_users: count,
      users_with_2fa: count,
      email_2fa_users: count,
      sms_2fa_users: count
    });
    adminMiddleware = async (req, res, next) => {
      try {
        const { user } = req;
        if (!user || !user.id) {
          return res.status(401).json({
            error: "Authentication required",
            message: "Please log in to access admin features."
          });
        }
        const adminEmails = (process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
        const isAdmin = adminEmails.length > 0 && adminEmails.includes(user.email.trim().toLowerCase());
        if (!isAdmin) {
          await auditLogger3.log(
            "admin_access_denied",
            "failure" /* FAILURE */,
            {
              userId: user.id,
              ipAddress: getClientIp(req),
              userAgent: req.headers["user-agent"] || "unknown",
              details: {
                email: auditLogger3.maskEmail(user.email),
                attemptedRoute: req.path
              }
            }
          );
          return res.status(403).json({
            error: "Access denied",
            message: "Administrative privileges required."
          });
        }
        await auditLogger3.log(
          "admin_access_granted",
          "success" /* SUCCESS */,
          {
            userId: user.id,
            ipAddress: getClientIp(req),
            userAgent: req.headers["user-agent"] || "unknown",
            details: {
              email: auditLogger3.maskEmail(user.email),
              route: req.path
            }
          }
        );
        next();
      } catch {
        console.error("Admin middleware error");
        res.status(500).json({
          error: "Internal server error",
          message: "Error checking admin privileges."
        });
      }
    };
    router2.get("/otp", adminMiddleware, async (req, res) => {
      try {
        const validation = adminStatsFilterSchema.safeParse(req.query);
        if (!validation.success) {
          return res.status(400).json({
            error: "Invalid parameters",
            message: "Please provide valid query parameters.",
            details: validation.error.errors.map((e) => e.message)
          });
        }
        const { hours } = validation.data;
        const stats = await getOtpStats(hours);
        const lockoutRate = stats.total_requests > 0 ? (stats.lockouts_triggered / stats.total_requests * 100).toFixed(2) : 0;
        res.json({
          timeWindow: {
            hours,
            start: new Date(Date.now() - hours * 60 * 60 * 1e3).toISOString(),
            end: (/* @__PURE__ */ new Date()).toISOString()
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
            generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
            requestedBy: req.user?.email
          }
        });
      } catch (error) {
        console.error("Error getting OTP stats:", error);
        res.status(500).json({
          error: "Internal server error",
          message: "Failed to retrieve OTP statistics."
        });
      }
    });
    router2.get("/2fa", adminMiddleware, async (req, res) => {
      try {
        const {
          total_users: totalUsers,
          users_with_2fa: usersWith2FA,
          email_2fa_users: emailUsers,
          sms_2fa_users: smsUsers
        } = await getTwoFactorStats();
        const adoptionRate = totalUsers > 0 ? (usersWith2FA / totalUsers * 100).toFixed(2) : 0;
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
              percentage: usersWith2FA > 0 ? `${(emailUsers / usersWith2FA * 100).toFixed(1)}%` : "0%"
            },
            sms: {
              count: smsUsers,
              percentage: usersWith2FA > 0 ? `${(smsUsers / usersWith2FA * 100).toFixed(1)}%` : "0%"
            }
          },
          metadata: {
            generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
            requestedBy: req.user?.email
          }
        });
      } catch (error) {
        console.error("Error getting 2FA stats:", error);
        res.status(500).json({
          error: "Internal server error",
          message: "Failed to retrieve 2FA statistics."
        });
      }
    });
    router2.get("/security", adminMiddleware, async (req, res) => {
      try {
        const validation = adminStatsFilterSchema.safeParse(req.query);
        if (!validation.success) {
          return res.status(400).json({
            error: "Invalid parameters",
            message: "Please provide valid query parameters."
          });
        }
        const { hours } = validation.data;
        const [otpStats, securityEvents] = await Promise.all([
          getOtpStats(hours),
          auditLogger3.getSecurityAlerts(hours)
        ]);
        const suspiciousIPs = new Set(securityEvents.filter((event2) => event2.action === "suspicious_activity" /* SUSPICIOUS_ACTIVITY */ && event2.ip_address && event2.ip_address !== "unknown").map((event2) => event2.ip_address));
        res.json({
          timeWindow: {
            hours,
            start: new Date(Date.now() - hours * 60 * 60 * 1e3).toISOString(),
            end: (/* @__PURE__ */ new Date()).toISOString()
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
            generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
            requestedBy: req.user?.email
          }
        });
      } catch (error) {
        console.error("Error getting security stats:", error);
        res.status(500).json({
          error: "Internal server error",
          message: "Failed to retrieve security statistics."
        });
      }
    });
    router2.get("/overview", adminMiddleware, async (req, res) => {
      try {
        const validation = adminStatsFilterSchema.safeParse(req.query);
        if (!validation.success) {
          return res.status(400).json({
            error: "Invalid parameters",
            message: "Please provide valid query parameters."
          });
        }
        const { hours } = validation.data;
        const [otpStats, twoFAStats, securityEvents] = await Promise.all([
          getOtpStats(hours),
          getTwoFactorStats(),
          auditLogger3.getSecurityAlerts(hours)
        ]);
        res.json({
          timeWindow: {
            hours,
            start: new Date(Date.now() - hours * 60 * 60 * 1e3).toISOString(),
            end: (/* @__PURE__ */ new Date()).toISOString()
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
              adoptionRate: twoFAStats.total_users > 0 ? `${(twoFAStats.users_with_2fa / twoFAStats.total_users * 100).toFixed(1)}%` : "0.0%"
            }
          },
          security: {
            alertsCount: securityEvents.length
          },
          system: {
            uptime: process.uptime(),
            timestamp: (/* @__PURE__ */ new Date()).toISOString(),
            version: process.env.npm_package_version
          }
        });
      } catch (error) {
        console.error("Error getting overview stats:", error);
        res.status(500).json({
          error: "Internal server error",
          message: "Failed to retrieve overview statistics."
        });
      }
    });
    adminStats_default = router2;
  }
});

// server/src/middleware/captcha.ts
var CAPTCHA_SECRET, CAPTCHA_PROVIDER, CaptchaMiddleware, verifyCaptcha, optionalCaptcha, conditionalCaptcha, captcha_default;
var init_captcha = __esm({
  "server/src/middleware/captcha.ts"() {
    "use strict";
    init_schema();
    init_http();
    CAPTCHA_SECRET = process.env.CAPTCHA_SECRET;
    CAPTCHA_PROVIDER = process.env.CAPTCHA_PROVIDER || "hcaptcha";
    CaptchaMiddleware = class {
      static captchaSecret = CAPTCHA_SECRET;
      static provider = CAPTCHA_PROVIDER;
      /**
       * Verify CAPTCHA token with the configured provider
       */
      static async verifyCaptchaToken(token, userIP) {
        if (!this.captchaSecret) {
          console.warn("CAPTCHA_SECRET not configured - skipping verification in development");
          return process.env.NODE_ENV === "development";
        }
        try {
          let verifyUrl;
          let formData;
          if (this.provider === "turnstile") {
            verifyUrl = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
            formData = new URLSearchParams({
              secret: this.captchaSecret,
              response: token,
              remoteip: userIP
            });
          } else {
            verifyUrl = "https://hcaptcha.com/siteverify";
            formData = new URLSearchParams({
              secret: this.captchaSecret,
              response: token,
              remoteip: userIP
            });
          }
          const response = await fetch(verifyUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded"
            },
            body: formData
          });
          if (!response.ok) return false;
          const result = await response.json();
          return typeof result === "object" && result !== null && "success" in result && result.success === true;
        } catch (error) {
          console.error("CAPTCHA verification error:", error);
          return false;
        }
      }
      /**
       * Extract client IP address from request
       */
      static getClientIP(req) {
        return getClientIp(req);
      }
      /**
       * Middleware function to verify CAPTCHA
       */
      static middleware() {
        return async (req, res, next) => {
          try {
            if (process.env.NODE_ENV === "test") {
              return next();
            }
            if (process.env.CAPTCHA_DISABLED === "true") {
              console.warn("CAPTCHA verification disabled via CAPTCHA_DISABLED environment variable");
              return next();
            }
            const validation = captchaSchema.safeParse(req.body);
            if (!validation.success) {
              return res.status(400).json({
                error: "CAPTCHA verification required",
                message: "Please complete the CAPTCHA challenge.",
                details: validation.error.errors.map((e) => e.message)
              });
            }
            const { captchaToken } = validation.data;
            const clientIP = this.getClientIP(req);
            const isValid = await this.verifyCaptchaToken(captchaToken, clientIP);
            if (!isValid) {
              console.warn(`CAPTCHA verification failed for IP: ${clientIP}`);
              return res.status(400).json({
                error: "CAPTCHA verification failed",
                message: "Invalid CAPTCHA. Please try again.",
                code: "CAPTCHA_INVALID"
              });
            }
            console.log(`CAPTCHA verified successfully for IP: ${clientIP}`);
            next();
          } catch (error) {
            console.error("CAPTCHA middleware error:", error);
            res.status(500).json({
              error: "CAPTCHA verification error",
              message: "An error occurred while verifying CAPTCHA. Please try again."
            });
          }
        };
      }
      /**
       * Middleware for optional CAPTCHA (when rate limiting is exceeded)
       */
      static optionalMiddleware() {
        return async (req, res, next) => {
          if (!req.body.captchaToken) {
            return next();
          }
          return this.middleware()(req, res, next);
        };
      }
      /**
       * Create a conditional CAPTCHA middleware based on user attempts
       */
      static conditionalMiddleware(getAttemptCount, threshold = 3) {
        return async (req, res, next) => {
          try {
            const attempts = await getAttemptCount(req);
            if (attempts >= threshold) {
              return this.middleware()(req, res, next);
            }
            next();
          } catch (error) {
            console.error("Conditional CAPTCHA middleware error:", error);
            return this.middleware()(req, res, next);
          }
        };
      }
      /**
       * Get CAPTCHA configuration for frontend
       */
      static getConfig() {
        return {
          provider: this.provider,
          enabled: !!this.captchaSecret && process.env.CAPTCHA_DISABLED !== "true",
          siteKey: process.env.CAPTCHA_SITE_KEY || ""
        };
      }
    };
    verifyCaptcha = CaptchaMiddleware.middleware;
    optionalCaptcha = CaptchaMiddleware.optionalMiddleware;
    conditionalCaptcha = CaptchaMiddleware.conditionalMiddleware;
    captcha_default = CaptchaMiddleware;
  }
});

// server/src/routes/campus.ts
var campus_exports = {};
__export(campus_exports, {
  registerCampusRoutes: () => registerCampusRoutes
});
import { z as z3 } from "zod";
function handle(schema, run) {
  return async (req, res) => {
    const actor = id.safeParse(req.user?.id);
    if (!actor.success) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }
    const input = schema.safeParse({ params: req.params, query: req.query, body: req.body });
    if (!input.success) {
      res.status(400).json({ message: "Invalid campus request" });
      return;
    }
    try {
      const result = await run(input.data, actor.data);
      if (result == null) {
        res.status(404).json({ message: "Not found" });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ message: "Campus request failed" });
    }
  };
}
function registerCampusRoutes(app, authMiddleware, storage2) {
  const groups2 = list.extend({ privacy: z3.enum(["public", "private"]).optional() });
  app.get("/api/groups", authMiddleware, handle(
    request.extend({ query: groups2 }),
    ({ query }, userId) => storage2.getGroups(query, userId)
  ));
  app.get("/api/groups/my", authMiddleware, handle(
    request.extend({ query: groups2 }),
    ({ query }, userId) => storage2.getGroupsForUser(userId, query)
  ));
  app.post("/api/groups", authMiddleware, handle(
    request.extend({ body: group }),
    ({ body }, userId) => storage2.createGroup({ ...body, created_by: userId })
  ));
  app.post("/api/groups/:id/join", authMiddleware, handle(byId, async ({ params }, userId) => {
    const joined = await storage2.joinGroup(userId, params.id);
    return joined ? { success: true } : null;
  }));
  app.delete("/api/groups/:id/leave", authMiddleware, handle(byId, async ({ params }, userId) => {
    const left = await storage2.leaveGroup(userId, params.id);
    return left ? { success: true } : null;
  }));
  app.delete("/api/groups/:id", authMiddleware, handle(byId, async ({ params }, userId) => {
    const deleted = await storage2.deleteGroup(userId, params.id);
    return deleted ? { success: true } : null;
  }));
  app.get("/api/forums", authMiddleware, handle(
    request.extend({ query: list }),
    ({ query }) => storage2.getForumThreads(query)
  ));
  app.post("/api/forums", authMiddleware, handle(
    request.extend({ body: thread }),
    ({ body }, userId) => storage2.createForumThread({ ...body, created_by: userId })
  ));
  app.get("/api/forums/:id/posts", authMiddleware, handle(
    byId.extend({ query: page }),
    ({ params, query }) => storage2.getForumReplies(params.id, query.limit, query.offset)
  ));
  app.post("/api/forums/:id/posts", authMiddleware, handle(
    byId.extend({ body: reply }),
    ({ params, body }, userId) => storage2.createForumReply({ ...body, thread_id: params.id, created_by: userId })
  ));
  const resources2 = list.extend({ resource_type: category.optional() });
  app.get("/api/resources", authMiddleware, handle(
    request.extend({ query: resources2 }),
    ({ query }) => storage2.getResources(query)
  ));
  app.post("/api/resources", authMiddleware, handle(
    request.extend({ body: resource }),
    ({ body }, userId) => storage2.createResource({ ...body, posted_by: userId })
  ));
  const events2 = list.extend({ event_type: category.optional() }).refine((filters) => !filters.category || !filters.event_type || filters.category === filters.event_type);
  app.get("/api/events", authMiddleware, handle(
    request.extend({ query: events2 }),
    ({ query }) => storage2.getEvents(query)
  ));
  app.post("/api/events", authMiddleware, handle(
    request.extend({ body: event }),
    ({ body }, userId) => storage2.createEvent({ ...body, created_by: userId })
  ));
  const internships2 = list.extend({ type: category.optional(), domain: category.optional(), location: text2(100).optional() }).refine((filters) => !filters.category || !filters.domain || filters.category === filters.domain);
  app.get("/api/internships", authMiddleware, handle(
    request.extend({ query: internships2 }),
    ({ query }) => storage2.getInternships(query)
  ));
  app.post("/api/internships", authMiddleware, handle(
    request.extend({ body: internship }),
    ({ body }, userId) => storage2.createInternship({ ...body, created_by: userId })
  ));
  const companies2 = page.extend({ q: queryText.optional() });
  app.get("/api/companies", authMiddleware, handle(
    request.extend({ query: companies2 }),
    ({ query }) => storage2.getCompanies(query)
  ));
  app.post("/api/companies", authMiddleware, handle(
    request.extend({ body: company }),
    ({ body }) => storage2.createCompany(body)
  ));
  const search = page.extend({
    q: queryText,
    type: z3.enum(["internships", "events", "resources"]).optional(),
    limit: limit.default("20")
  });
  app.get("/api/search", authMiddleware, handle(
    request.extend({ query: search }),
    ({ query }) => storage2.searchContent(query.q, query.type, query.limit, query.offset)
  ));
}
var text2, id, decimal, limit, page, category, queryText, list, empty, request, byId, title, description, content, url, date, group, thread, reply, resource, event, internship, company;
var init_campus = __esm({
  "server/src/routes/campus.ts"() {
    "use strict";
    text2 = (max) => z3.string().trim().min(1).max(max).regex(/^[^\0]+$/);
    id = z3.number().int().positive().max(2147483647);
    decimal = z3.string().max(10).regex(/^(0|[1-9]\d*)$/).transform(Number);
    limit = decimal.pipe(z3.number().int().min(1).max(100));
    page = z3.object({
      limit: limit.default("25"),
      offset: decimal.pipe(z3.number().int().min(0).max(1e6)).default("0")
    }).strict();
    category = text2(50);
    queryText = text2(200);
    list = page.extend({ q: queryText.optional(), category: category.optional() });
    empty = z3.object({}).strict();
    request = z3.object({ params: empty, query: empty, body: empty.default({}) });
    byId = request.extend({ params: z3.object({ id: decimal.pipe(id) }).strict() });
    title = text2(200);
    description = text2(1e4);
    content = text2(2e4);
    url = text2(2048).url().regex(/^https?:\/\/[^\s\\]+$/i);
    date = z3.union([z3.string().date(), z3.string().datetime({ offset: true, local: true })]).transform((value) => new Date(value)).pipe(z3.date());
    group = z3.object({
      name: text2(100),
      description,
      category,
      privacy: z3.literal("public")
    }).strict();
    thread = z3.object({ title, content, category }).strict();
    reply = z3.object({ content }).strict();
    resource = z3.object({
      title,
      resource_url: url,
      description,
      resource_type: z3.literal("link"),
      category
    }).strict();
    event = z3.object({
      title,
      description,
      event_date: date,
      location: text2(100),
      event_type: category,
      organizer: text2(100),
      registration_link: url.optional(),
      max_participants: id.optional()
    }).strict();
    internship = z3.object({
      role: text2(100),
      company_id: id,
      location: text2(100),
      type: category,
      domain: category,
      description,
      requirements: text2(1e4).optional(),
      salary_range: text2(100).optional(),
      apply_link: url,
      deadline: date.optional(),
      logo: text2(2048).optional(),
      company_color: text2(50).optional()
    }).strict();
    company = z3.object({
      name: text2(100),
      logo_url: url.optional(),
      website: url.optional(),
      description: description.optional()
    }).strict();
  }
});

// server/routes.ts
var routes_exports = {};
__export(routes_exports, {
  registerRoutes: () => registerRoutes
});
import { createHash as createHash2, randomBytes, randomUUID as randomUUID2 } from "node:crypto";
import { createServer } from "http";
import bcrypt2 from "bcryptjs";
import { ZodError as ZodError2 } from "zod";
function accountId(request2) {
  if (!request2.user) throw new Error("Missing account context");
  return request2.user.id;
}
function getClientInfo2(req) {
  return {
    ipAddress: getClientIp(req),
    userAgent: req.headers["user-agent"] || "unknown"
  };
}
function publicDeviceId(deviceId) {
  return createHash2("sha256").update(deviceId).digest("hex");
}
async function registerRoutes(app) {
  const sessions = createSessions(process.env.JWT_SECRET, process.env.NODE_ENV === "production");
  const authMiddleware = sessions.authenticate;
  app.use("/api", parseCookies);
  app.post("/api/users/logout", sessions.logout);
  async function pendingUser(req, userId) {
    const channel = sessions.pendingChannel(req, userId);
    if (!channel) return null;
    const user = await storage.get2FASettings(userId);
    if (!user?.two_factor_enabled || user.id !== userId || user.two_factor_channel !== channel) return null;
    return user;
  }
  app.use("/api/auth", authRoutes_default);
  app.use("/api/admin/stats", authMiddleware, adminStats_default);
  app.get("/api/config/channels", (_req, res) => {
    const email = notifier.isEmailConfigured();
    res.json({ email, sms: notifier.isSmsConfigured(), directSignup: !email });
  });
  app.post("/api/auth/register", authLimiter.middleware(), async (req, res) => {
    const clientInfo = getClientInfo2(req);
    if (notifier.isEmailConfigured()) {
      return res.status(403).json({ message: "Email verification is required to sign up." });
    }
    try {
      const parsed = directRegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid signup details" });
      }
      const { name, email, password } = parsed.data;
      const normalizedEmail = email.toLowerCase();
      const existing = await storage.getUserByEmail(normalizedEmail);
      if (existing) {
        return res.status(409).json({ message: "An account with this email already exists" });
      }
      const hashed = await bcrypt2.hash(password, 12);
      const user = await storage.createUser({
        name,
        email: normalizedEmail,
        phone: null,
        password_hash: hashed,
        is_verified: false,
        avatar_url: null
      });
      await auditLogger4.logUserRegistration(user.id, user.email, "email" /* EMAIL */, "success" /* SUCCESS */, clientInfo);
      return sessions.complete(res, user);
    } catch {
      res.status(500).json({ message: "Could not create your account. Please try again." });
    }
  });
  app.post("/api/auth/send-otp", otpRequestLimiter.middleware(), async (req, res) => {
    const clientInfo = getClientInfo2(req);
    try {
      const validatedData = sendOtpSchema.parse(req.body);
      const { email, phone, channel, purpose } = validatedData;
      if (purpose === "login") {
        return res.status(400).json({ message: "Request a login code through two-factor authentication." });
      }
      const contactInfo = channel === "email" ? email : phone;
      if (!contactInfo) {
        await auditLogger4.log(
          "otp_send" /* OTP_SEND */,
          "failure" /* FAILURE */,
          { ...clientInfo, details: { error: "Missing contact info", channel, purpose } }
        );
        return res.status(400).json({ message: "Contact information is required" });
      }
      const dailyCount = await storage.getDailyOtpCount(contactInfo, channel);
      const dailyLimit = 10;
      if (!OtpSecurity.checkDailyLimit(dailyCount, dailyLimit)) {
        await auditLogger4.logRateLimit(`daily:${channel}`, {
          ...clientInfo,
          details: { dailyCount, dailyLimit, contactInfo: auditLogger4["maskContactInfo"](contactInfo) }
        });
        return res.status(429).json({
          message: "Daily OTP limit exceeded. Please try again tomorrow or contact support.",
          code: "DAILY_LIMIT_EXCEEDED"
        });
      }
      const existingOtp = await storage.getOtpRecord(contactInfo, channel, purpose);
      if (existingOtp) {
        const canResend = OtpSecurity.canResend(new Date(existingOtp.last_sent_at), 1);
        if (!canResend) {
          await auditLogger4.log(
            "otp_resend" /* OTP_RESEND */,
            "blocked" /* BLOCKED */,
            {
              ...clientInfo,
              details: {
                contactInfo: auditLogger4["maskContactInfo"](contactInfo),
                cooldownRemaining: Math.ceil((6e4 - (Date.now() - new Date(existingOtp.last_sent_at).getTime())) / 1e3)
              }
            },
            channel,
            purpose
          );
          return res.status(429).json({
            message: "Please wait before requesting another OTP",
            retryAfter: Math.ceil((6e4 - (Date.now() - new Date(existingOtp.last_sent_at).getTime())) / 1e3)
          });
        }
      }
      const otp = OtpSecurity.generateOtp();
      const { hash, salt } = OtpSecurity.hashOtp(otp);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1e3);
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
      let sendSuccess;
      try {
        await notifier.sendOtp(channel, contactInfo, otp);
        sendSuccess = true;
      } catch {
        sendSuccess = false;
      }
      if (sendSuccess) {
        await auditLogger4.logOtpSend(
          contactInfo,
          channel,
          purpose,
          "success" /* SUCCESS */,
          clientInfo
        );
        res.json({
          success: true,
          message: "Verification code sent successfully",
          expiresIn: 300
          // 5 minutes in seconds
        });
      } else {
        await auditLogger4.logOtpSend(
          contactInfo,
          channel,
          purpose,
          "failure" /* FAILURE */,
          { ...clientInfo, details: { error: "Send failed" } }
        );
        res.status(500).json({
          message: "Failed to send verification code. Please try again."
        });
      }
    } catch (err) {
      await auditLogger4.log(
        "otp_send" /* OTP_SEND */,
        "failure" /* FAILURE */,
        { ...clientInfo, details: { error: "OTP request failed" } }
      );
      res.status(err instanceof ZodError2 ? 400 : 500).json({ message: "Unable to request a code." });
    }
  });
  app.post("/api/auth/verify-otp-register", otpVerifyLimiter.middleware(), async (req, res) => {
    const clientInfo = getClientInfo2(req);
    try {
      const parsed = verifyOtpRegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        await auditLogger4.log(
          "otp_verify_fail" /* OTP_VERIFY_FAIL */,
          "failure" /* FAILURE */,
          { ...clientInfo, details: { error: "Invalid registration payload" } }
        );
        return res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid registration details" });
      }
      const { name, email, phone, password_hash, otp_code, otp_type, purpose } = parsed.data;
      const contactInfo = otp_type === "email" ? email : phone;
      const channel = otp_type;
      const otpRecord = await storage.getOtpRecord(contactInfo, channel, purpose);
      if (!otpRecord) {
        await auditLogger4.logOtpVerify(
          contactInfo,
          channel,
          purpose,
          "failure" /* FAILURE */,
          { ...clientInfo, details: { error: "OTP not found or expired" } }
        );
        return res.status(400).json({ message: "Invalid or expired verification code" });
      }
      const isLocked = await storage.isOtpLocked(otpRecord.id);
      if (isLocked) {
        await auditLogger4.logAccountLock(
          contactInfo,
          channel,
          purpose,
          clientInfo,
          15
        );
        return res.status(423).json({
          message: "Too many failed attempts. Please try again later.",
          code: "ACCOUNT_LOCKED"
        });
      }
      const isValidOtp = OtpSecurity.verifyOtp(otp_code, otpRecord.otp_hash, otpRecord.salt);
      if (!isValidOtp) {
        const { attempts, shouldLock } = await storage.incrementOtpAttempts(otpRecord.id);
        await auditLogger4.logOtpVerify(
          contactInfo,
          channel,
          purpose,
          "failure" /* FAILURE */,
          { ...clientInfo, details: { attempts, shouldLock } },
          attempts
        );
        if (shouldLock) {
          await auditLogger4.logAccountLock(
            contactInfo,
            channel,
            purpose,
            clientInfo,
            15
          );
          return res.status(423).json({
            message: "Too many failed attempts. Account locked for 15 minutes.",
            code: "ACCOUNT_LOCKED"
          });
        }
        const remainingAttempts = otpRecord.max_attempts - attempts;
        return res.status(400).json({
          message: `Invalid verification code. ${remainingAttempts} attempts remaining.`,
          attemptsRemaining: remainingAttempts
        });
      }
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        await auditLogger4.log(
          "user_register" /* USER_REGISTER */,
          "failure" /* FAILURE */,
          { ...clientInfo, details: { error: "Email already exists" } }
        );
        return res.status(409).json({ message: "An account with this email already exists" });
      }
      const hashed = await bcrypt2.hash(password_hash, 12);
      const user = await storage.createUser({
        name,
        email,
        phone: phone || null,
        password_hash: hashed,
        is_verified: true,
        // Mark as verified since OTP was successful
        avatar_url: null
      });
      await storage.clearOtpRecord(contactInfo, channel, purpose);
      await auditLogger4.logOtpVerify(
        contactInfo,
        channel,
        purpose,
        "success" /* SUCCESS */,
        { ...clientInfo, userId: user.id }
      );
      await auditLogger4.logUserRegistration(
        user.id,
        user.email,
        "email" /* EMAIL */,
        "success" /* SUCCESS */,
        clientInfo
      );
      setImmediate(async () => {
        try {
          await notifier.sendWelcomeEmail(user.email, user.name);
        } catch {
          console.error("Failed to send welcome email");
        }
      });
      return sessions.complete(res, user);
    } catch {
      await auditLogger4.log(
        "otp_verify_fail" /* OTP_VERIFY_FAIL */,
        "failure" /* FAILURE */,
        { ...clientInfo, details: { error: "Registration failed" } }
      );
      res.status(500).json({
        message: "An error occurred during verification. Please try again."
      });
    }
  });
  app.post("/api/users/login", authLimiter.middleware(), async (req, res) => {
    const clientInfo = getClientInfo2(req);
    try {
      const validatedData = loginSchema.parse(req.body);
      const { email, password } = validatedData;
      const user = await storage.getUserWith2FA(email);
      if (!user) {
        await auditLogger4.log(
          "user_login_fail" /* USER_LOGIN_FAIL */,
          "failure" /* FAILURE */,
          {
            ...clientInfo,
            details: { email: auditLogger4.maskEmail(email), error: "User not found" }
          }
        );
        return res.status(401).json({ message: "Invalid credentials" });
      }
      const valid = await bcrypt2.compare(password, user.password_hash);
      if (!valid) {
        await auditLogger4.log(
          "user_login_fail" /* USER_LOGIN_FAIL */,
          "failure" /* FAILURE */,
          {
            ...clientInfo,
            userId: user.id,
            details: { email: auditLogger4.maskEmail(email), error: "Invalid password" }
          }
        );
        return res.status(401).json({ message: "Invalid credentials" });
      }
      if (user.two_factor_enabled) {
        const trustedDeviceId = req.cookies?.trusted_device;
        if (trustedDeviceId) {
          const trustedDevice = await storage.getTrustedDevice(trustedDeviceId);
          if (trustedDevice && trustedDevice.user_id === user.id) {
            await storage.updateTrustedDeviceLastUsed(trustedDeviceId);
            await auditLogger4.log(
              "login_trusted_device",
              "success" /* SUCCESS */,
              {
                ...clientInfo,
                userId: user.id,
                details: {
                  email: auditLogger4.maskEmail(email),
                  skipped2FA: true
                }
              }
            );
            await auditLogger4.log(
              "user_login" /* USER_LOGIN */,
              "success" /* SUCCESS */,
              {
                ...clientInfo,
                userId: user.id,
                details: {
                  email: auditLogger4.maskEmail(email),
                  viaTrustedDevice: true
                }
              }
            );
            return sessions.complete(res, user);
          }
        }
        if (user.two_factor_channel !== "email" && user.two_factor_channel !== "sms") {
          return res.status(400).json({ message: "No valid two-factor channel configured." });
        }
        await auditLogger4.log(
          "login_2fa_required",
          "success" /* SUCCESS */,
          {
            ...clientInfo,
            userId: user.id,
            details: {
              email: auditLogger4.maskEmail(email),
              twoFactorChannel: user.two_factor_channel
            }
          }
        );
        return sessions.beginChallenge(res, user.id, user.two_factor_channel);
      }
      await auditLogger4.log(
        "user_login" /* USER_LOGIN */,
        "success" /* SUCCESS */,
        {
          ...clientInfo,
          userId: user.id,
          details: { email: auditLogger4.maskEmail(email) }
        }
      );
      return sessions.complete(res, user);
    } catch (error) {
      await auditLogger4.log(
        "user_login_fail" /* USER_LOGIN_FAIL */,
        "failure" /* FAILURE */,
        { ...clientInfo, details: { error: "Login failed" } }
      );
      if (error instanceof ZodError2) {
        res.status(400).json({
          error: "Validation error",
          message: "Please provide valid email and password."
        });
      } else {
        res.status(500).json({ message: "Login failed" });
      }
    }
  });
  app.post("/api/auth/2fa/request", authLimiter.middleware(), captcha_default.optionalMiddleware(), async (req, res) => {
    const clientInfo = getClientInfo2(req);
    try {
      const validatedData = twoFactorRequestSchema.parse(req.body);
      const { userId } = validatedData;
      const user = await pendingUser(req, userId);
      if (!user) {
        await auditLogger4.log(
          "otp_send" /* OTP_SEND */,
          "failure" /* FAILURE */,
          {
            ...clientInfo,
            details: { error: "Pending login required" },
            purpose: "login" /* LOGIN */
          }
        );
        return res.status(401).json({ message: "Please sign in again." });
      }
      const otpChannel = user.two_factor_channel;
      const dailyCount = await storage.get2FACount(userId, 24);
      if (dailyCount >= 10) {
        await auditLogger4.log(
          "rate_limit_exceeded" /* RATE_LIMIT_EXCEEDED */,
          "blocked" /* BLOCKED */,
          {
            ...clientInfo,
            userId,
            details: { dailyCount, limit: 10 },
            purpose: "login" /* LOGIN */,
            channel: otpChannel
          }
        );
        return res.status(429).json({
          error: "Daily 2FA limit exceeded",
          message: "You have exceeded the daily limit for 2FA requests. Please try again tomorrow."
        });
      }
      const contactInfo = otpChannel === "email" ? user.email : user.phone;
      if (!contactInfo) {
        return res.status(400).json({
          error: "Contact information missing",
          message: `${otpChannel === "email" ? "Email" : "Phone number"} is required for ${otpChannel.toUpperCase()} 2FA.`
        });
      }
      const existingOtp = await storage.getOtpRecord(contactInfo, otpChannel, "login");
      if (existingOtp && !OtpSecurity.canResend(existingOtp.last_sent_at, 1)) {
        return res.status(429).json({
          error: "Resend cooldown active",
          message: "Please wait before requesting another code.",
          retryAfter: 60
        });
      }
      const otp = OtpSecurity.generateOtp();
      const salt = OtpSecurity.generateSalt();
      const { hash } = OtpSecurity.hashOtp(otp, salt);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1e3);
      await storage.storeSecureOtp({
        userId,
        contactInfo,
        channel: otpChannel,
        purpose: "login" /* LOGIN */,
        otpHash: hash,
        salt,
        expiresAt,
        ipAddress: clientInfo.ipAddress,
        userAgent: clientInfo.userAgent
      });
      try {
        await notifier.sendOtp(otpChannel, contactInfo, otp);
        await auditLogger4.log(
          "otp_send" /* OTP_SEND */,
          "success" /* SUCCESS */,
          {
            ...clientInfo,
            userId,
            details: {
              contactInfo: auditLogger4.maskContactInfo(contactInfo),
              expiresAt: expiresAt.toISOString()
            },
            purpose: "login" /* LOGIN */,
            channel: otpChannel
          }
        );
        res.json({
          success: true,
          message: `2FA code sent to your ${otpChannel}`,
          channel: otpChannel,
          expiresIn: 300
          // 5 minutes
        });
      } catch {
        await auditLogger4.log(
          "otp_send" /* OTP_SEND */,
          "failure" /* FAILURE */,
          {
            ...clientInfo,
            userId,
            details: { error: "Send failed" },
            purpose: "login" /* LOGIN */,
            channel: otpChannel
          }
        );
        res.status(500).json({
          error: "Failed to send 2FA code",
          message: "Unable to send verification code. Please try again."
        });
      }
    } catch (error) {
      await auditLogger4.log(
        "otp_send" /* OTP_SEND */,
        "failure" /* FAILURE */,
        {
          ...clientInfo,
          details: { error: "2FA request failed" },
          purpose: "login" /* LOGIN */
        }
      );
      if (error instanceof ZodError2) {
        res.status(400).json({
          error: "Validation error",
          message: "Invalid request data."
        });
      } else {
        res.status(500).json({
          error: "Internal server error",
          message: "An error occurred while processing your request."
        });
      }
    }
  });
  app.post("/api/auth/2fa/verify", authLimiter.middleware(), async (req, res) => {
    const clientInfo = getClientInfo2(req);
    try {
      const validatedData = loginWith2FASchema.parse(req.body);
      const { userId, otp, trustDevice } = validatedData;
      const user = await pendingUser(req, userId);
      if (!user) {
        await auditLogger4.log(
          "otp_verify_fail" /* OTP_VERIFY_FAIL */,
          "failure" /* FAILURE */,
          {
            ...clientInfo,
            details: { error: "Pending login required" },
            purpose: "login" /* LOGIN */
          }
        );
        return res.status(401).json({ message: "Please sign in again." });
      }
      const contactInfo = user.two_factor_channel === "email" ? user.email : user.phone;
      if (!contactInfo) {
        return res.status(400).json({
          error: "Contact information missing",
          message: "Required contact information is not configured."
        });
      }
      const otpRecord = await storage.getOtpRecord(contactInfo, user.two_factor_channel, "login");
      if (!otpRecord || otpRecord.user_id !== userId) {
        await auditLogger4.log(
          "otp_verify_fail" /* OTP_VERIFY_FAIL */,
          "failure" /* FAILURE */,
          {
            ...clientInfo,
            userId,
            details: { error: "No OTP found" },
            purpose: "login" /* LOGIN */,
            channel: user.two_factor_channel
          }
        );
        return res.status(400).json({
          error: "No verification code found",
          message: "Please request a new verification code."
        });
      }
      const isLocked = await storage.isOtpLocked(otpRecord.id);
      if (isLocked) {
        await auditLogger4.log(
          "otp_locked" /* OTP_LOCKED */,
          "blocked" /* BLOCKED */,
          {
            ...clientInfo,
            userId,
            details: { otpId: otpRecord.id },
            purpose: "login" /* LOGIN */,
            channel: user.two_factor_channel
          }
        );
        return res.status(423).json({
          error: "Account temporarily locked",
          message: "Too many failed attempts. Please wait 15 minutes before trying again."
        });
      }
      const isValid = OtpSecurity.verifyOtp(otp, otpRecord.otp_hash, otpRecord.salt);
      if (!isValid) {
        const { attempts, shouldLock } = await storage.incrementOtpAttempts(otpRecord.id);
        const suspiciousActivityCount = await storage.getSuspiciousActivity(userId, 10);
        if (suspiciousActivityCount >= 3) {
          setTimeout(async () => {
            try {
              await notifier.sendSuspiciousActivityAlert(
                user.email,
                user.name,
                suspiciousActivityCount,
                "10 minutes"
              );
              await auditLogger4.log(
                "suspicious_activity_alert_sent",
                "success" /* SUCCESS */,
                {
                  ...clientInfo,
                  userId,
                  details: {
                    email: auditLogger4.maskEmail(user.email),
                    attemptCount: suspiciousActivityCount
                  }
                }
              );
            } catch {
              console.error("Failed to send suspicious activity alert");
            }
          }, 1e3);
        }
        await auditLogger4.log(
          "otp_verify_fail" /* OTP_VERIFY_FAIL */,
          "failure" /* FAILURE */,
          {
            ...clientInfo,
            userId,
            details: {
              attempts,
              shouldLock,
              suspiciousActivityCount,
              contactInfo: auditLogger4.maskContactInfo(contactInfo)
            },
            purpose: "login" /* LOGIN */,
            channel: user.two_factor_channel
          }
        );
        if (shouldLock) {
          setTimeout(async () => {
            try {
              await notifier.sendAccountLockoutAlert(
                user.email,
                user.name,
                "15 minutes"
              );
            } catch {
              console.error("Failed to send lockout notification");
            }
          }, 1e3);
          return res.status(423).json({
            error: "Account temporarily locked",
            message: "Too many failed attempts. Your account has been temporarily locked for 15 minutes."
          });
        }
        return res.status(400).json({
          error: "Invalid verification code",
          message: "The code you entered is incorrect. Please try again.",
          attemptsRemaining: 5 - attempts
        });
      }
      await storage.clearOtpRecord(contactInfo, user.two_factor_channel, "login");
      await storage.update2FASuccess(userId);
      let trustedDeviceId = null;
      if (trustDevice) {
        try {
          trustedDeviceId = randomUUID2();
          await storage.createTrustedDevice(
            userId,
            trustedDeviceId,
            req.headers["user-agent"] || "Unknown Device",
            clientInfo.ipAddress,
            clientInfo.userAgent
          );
          res.cookie("trusted_device", trustedDeviceId, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/",
            maxAge: 30 * 24 * 60 * 60 * 1e3
            // 30 days
          });
          await auditLogger4.log(
            "trusted_device_created",
            "success" /* SUCCESS */,
            {
              ...clientInfo,
              userId
            }
          );
        } catch {
          trustedDeviceId = null;
          console.error("Error creating trusted device");
        }
      }
      await auditLogger4.log(
        "otp_verify" /* OTP_VERIFY */,
        "success" /* SUCCESS */,
        {
          ...clientInfo,
          userId,
          details: {
            contactInfo: auditLogger4.maskContactInfo(contactInfo),
            trustedDevice: !!trustedDeviceId
          },
          purpose: "login" /* LOGIN */,
          channel: user.two_factor_channel
        }
      );
      await auditLogger4.log(
        "user_login" /* USER_LOGIN */,
        "success" /* SUCCESS */,
        {
          ...clientInfo,
          userId,
          details: {
            email: auditLogger4.maskEmail(user.email),
            via2FA: true,
            trustedDevice: !!trustedDeviceId
          }
        }
      );
      return sessions.complete(res, user);
    } catch (error) {
      await auditLogger4.log(
        "otp_verify_fail" /* OTP_VERIFY_FAIL */,
        "failure" /* FAILURE */,
        {
          ...clientInfo,
          details: { error: "2FA verification failed" },
          purpose: "login" /* LOGIN */
        }
      );
      if (error instanceof ZodError2) {
        res.status(400).json({
          error: "Validation error",
          message: "Invalid request data."
        });
      } else {
        res.status(500).json({
          error: "Internal server error",
          message: "An error occurred while verifying your code."
        });
      }
    }
  });
  app.get("/api/session", async (req, res, next) => {
    const identity = sessions.currentIdentity(req);
    try {
      const user = identity ? await storage.getUser(identity.id) : null;
      res.json({ user: user ? publicUser(user) : null });
    } catch (error) {
      next(error);
    }
  });
  app.get("/api/users/me", authMiddleware, async (req, res) => {
    try {
      const user = await storage.getUserProfile(accountId(req));
      if (!user) return res.status(404).json({ message: "User not found" });
      res.json({
        ...publicUser(user),
        phone: user.phone ?? null,
        is_verified: Boolean(user.is_verified),
        two_factor_enabled: Boolean(user.two_factor_enabled),
        updated_at: user.updated_at ?? null
      });
    } catch {
      res.status(500).json({ message: "Error fetching current user" });
    }
  });
  app.patch("/api/users/me", authMiddleware, async (req, res) => {
    const clientInfo = getClientInfo2(req);
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid profile details" });
    }
    try {
      const updated = await storage.updateUserProfile(accountId(req), {
        name: parsed.data.name,
        phone: parsed.data.phone ? parsed.data.phone : null
      });
      if (!updated) return res.status(404).json({ message: "User not found" });
      await auditLogger4.log("profile_updated", "success" /* SUCCESS */, { ...clientInfo, userId: accountId(req) });
      res.json({
        ...publicUser(updated),
        phone: updated.phone ?? null,
        updated_at: updated.updated_at ?? null
      });
    } catch {
      res.status(500).json({ message: "Could not update profile" });
    }
  });
  app.post("/api/users/me/password", authMiddleware, authLimiter.middleware(), async (req, res) => {
    const clientInfo = getClientInfo2(req);
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid password details" });
    }
    try {
      const userId = accountId(req);
      const currentHash = await storage.getUserPasswordHash(userId);
      if (!currentHash) return res.status(404).json({ message: "User not found" });
      const valid = await bcrypt2.compare(parsed.data.currentPassword, currentHash);
      if (!valid) {
        await auditLogger4.log("password_change" /* PASSWORD_CHANGE */, "failure" /* FAILURE */, { ...clientInfo, userId });
        return res.status(401).json({ message: "Current password is incorrect" });
      }
      const nextHash = await bcrypt2.hash(parsed.data.newPassword, 12);
      await storage.updateUserPassword(userId, nextHash);
      await auditLogger4.log("password_change" /* PASSWORD_CHANGE */, "success" /* SUCCESS */, { ...clientInfo, userId });
      res.json({ success: true, message: "Password updated." });
    } catch {
      res.status(500).json({ message: "Could not update password" });
    }
  });
  app.delete("/api/users/me", authMiddleware, authLimiter.middleware(), async (req, res) => {
    const clientInfo = getClientInfo2(req);
    const parsed = deleteAccountSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid confirmation" });
    }
    try {
      const userId = accountId(req);
      const currentHash = await storage.getUserPasswordHash(userId);
      if (!currentHash) return res.status(404).json({ message: "User not found" });
      const valid = await bcrypt2.compare(parsed.data.password, currentHash);
      if (!valid) {
        await auditLogger4.log("account_delete_failed", "failure" /* FAILURE */, { ...clientInfo, userId });
        return res.status(401).json({ message: "Password is incorrect" });
      }
      await storage.deleteUserAccount(userId);
      res.clearCookie("trusted_device", { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/" });
      return sessions.logout(req, res, () => {
      });
    } catch {
      res.status(500).json({ message: "Could not delete account" });
    }
  });
  app.get("/api/users/me/activity", authMiddleware, async (req, res) => {
    const rawLimit = typeof req.query.limit === "string" ? Number(req.query.limit) : 25;
    const rawOffset = typeof req.query.offset === "string" ? Number(req.query.offset) : 0;
    const limit2 = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 25;
    const offset = Number.isInteger(rawOffset) && rawOffset >= 0 && rawOffset <= 1e4 ? rawOffset : 0;
    try {
      const events2 = await storage.getUserActivity(accountId(req), limit2, offset);
      res.json(events2);
    } catch {
      res.status(500).json({ message: "Could not load activity history" });
    }
  });
  app.post("/api/support", otpRequestLimiter.middleware(), async (req, res) => {
    const parsed = supportMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid message" });
    }
    try {
      const identity = sessions.currentIdentity(req);
      const created = await storage.createSupportMessage({
        user_id: identity?.id ?? null,
        ...parsed.data
      });
      res.status(201).json({ success: true, reference: created.id, createdAt: created.created_at });
    } catch {
      res.status(500).json({ message: "Could not submit message" });
    }
  });
  app.get("/api/users/me/2fa", authMiddleware, async (req, res) => {
    try {
      const settings = await storage.get2FASettings(accountId(req));
      if (!settings) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json({
        two_factor_enabled: settings.two_factor_enabled,
        two_factor_channel: settings.two_factor_channel,
        two_factor_backup_enabled: settings.two_factor_backup_enabled,
        last_2fa_at: settings.last_2fa_at,
        phone: settings.phone ? `***-***-${settings.phone.slice(-4)}` : null
        // Masked phone
      });
    } catch {
      res.status(500).json({ message: "Error fetching 2FA settings" });
    }
  });
  app.post("/api/auth/2fa/backup-verify", authLimiter.middleware(), async (req, res) => {
    const clientInfo = getClientInfo2(req);
    try {
      const validatedData = backupCodeVerifySchema.parse(req.body);
      const { userId, backupCode } = validatedData;
      const user = await pendingUser(req, userId);
      if (!user) {
        await auditLogger4.log(
          "backup_code_verify_fail",
          "failure" /* FAILURE */,
          {
            ...clientInfo,
            details: { error: "Pending login required" },
            purpose: "login" /* LOGIN */
          }
        );
        return res.status(401).json({ message: "Please sign in again." });
      }
      const { valid, codeId } = await storage.verifyBackupCode(userId, backupCode);
      if (!valid) {
        await auditLogger4.log(
          "backup_code_verify_fail",
          "failure" /* FAILURE */,
          {
            ...clientInfo,
            userId,
            details: {
              email: auditLogger4.maskEmail(user.email),
              error: "Invalid backup code"
            },
            purpose: "login" /* LOGIN */
          }
        );
        return res.status(400).json({
          error: "Invalid backup code",
          message: "The backup code you entered is invalid or has already been used."
        });
      }
      await storage.update2FASuccess(userId);
      await auditLogger4.log(
        "backup_code_verify_success",
        "success" /* SUCCESS */,
        {
          ...clientInfo,
          userId,
          details: {
            email: auditLogger4.maskEmail(user.email),
            codeId
          },
          purpose: "login" /* LOGIN */
        }
      );
      await auditLogger4.log(
        "user_login" /* USER_LOGIN */,
        "success" /* SUCCESS */,
        {
          ...clientInfo,
          userId,
          details: {
            email: auditLogger4.maskEmail(user.email),
            viaBackupCode: true
          }
        }
      );
      return sessions.complete(res, user);
    } catch (error) {
      await auditLogger4.log(
        "backup_code_verify_fail",
        "failure" /* FAILURE */,
        {
          ...clientInfo,
          details: { error: "Backup code verification failed" },
          purpose: "login" /* LOGIN */
        }
      );
      if (error instanceof ZodError2) {
        res.status(400).json({
          error: "Validation error",
          message: "Invalid request data."
        });
      } else {
        res.status(500).json({
          error: "Internal server error",
          message: "An error occurred while verifying your backup code."
        });
      }
    }
  });
  app.get("/api/users/me/2fa/backup-codes", authMiddleware, async (req, res) => {
    try {
      const unusedCount = await storage.getUnusedBackupCodeCount(accountId(req));
      res.json({
        unusedCount,
        message: unusedCount > 0 ? `You have ${unusedCount} unused backup codes remaining.` : "No backup codes available. Generate new ones to ensure account recovery."
      });
    } catch {
      res.status(500).json({ message: "Error fetching backup codes information" });
    }
  });
  app.post("/api/users/me/2fa/backup-codes", authMiddleware, async (req, res) => {
    const clientInfo = getClientInfo2(req);
    try {
      const user = await storage.get2FASettings(accountId(req));
      if (!user || !user.two_factor_enabled) {
        return res.status(400).json({
          error: "2FA not enabled",
          message: "Please enable two-factor authentication before generating backup codes."
        });
      }
      const backupCodes = Array.from({ length: 8 }, () => {
        return randomBytes(4).toString("hex").toUpperCase();
      });
      const success = await storage.generateBackupCodes(accountId(req), backupCodes);
      if (!success) {
        throw new Error("Failed to generate backup codes");
      }
      await auditLogger4.log(
        "backup_codes_generated",
        "success" /* SUCCESS */,
        {
          ...clientInfo,
          userId: accountId(req),
          details: {
            email: auditLogger4.maskEmail(user.email),
            codeCount: backupCodes.length
          }
        }
      );
      res.json({
        success: true,
        backupCodes,
        message: "New backup codes generated. Store these securely - they will not be shown again.",
        warning: "These codes can be used to access your account if you lose access to your 2FA device."
      });
    } catch {
      await auditLogger4.log(
        "backup_codes_generation_failed",
        "failure" /* FAILURE */,
        {
          ...clientInfo,
          userId: accountId(req),
          details: { error: "Backup code generation failed" }
        }
      );
      res.status(500).json({ message: "Error generating backup codes" });
    }
  });
  app.get("/api/users/me/trusted-devices", authMiddleware, async (req, res) => {
    try {
      const devices = await storage.getUserTrustedDevices(accountId(req));
      res.json({
        devices: devices.map((device) => ({
          deviceId: publicDeviceId(device.device_id),
          deviceName: device.device_name,
          ipAddress: device.ip_address,
          createdAt: device.created_at,
          lastUsedAt: device.last_used_at,
          expiresAt: device.expires_at
        }))
      });
    } catch {
      res.status(500).json({ message: "Error fetching trusted devices" });
    }
  });
  app.delete("/api/users/me/trusted-devices/:deviceId", authMiddleware, async (req, res) => {
    const clientInfo = getClientInfo2(req);
    try {
      const { deviceId } = req.params;
      if (!/^[a-f0-9]{64}$/i.test(deviceId)) {
        return res.status(400).json({ error: "Invalid device ID", message: "Invalid trusted device identifier." });
      }
      const devices = await storage.getUserTrustedDevices(accountId(req));
      const device = devices.find((entry) => publicDeviceId(entry.device_id) === deviceId);
      const success = device && await storage.revokeTrustedDevice(accountId(req), device.device_id);
      if (!success) {
        return res.status(404).json({
          error: "Device not found",
          message: "Trusted device not found or already revoked."
        });
      }
      await auditLogger4.log(
        "trusted_device_revoked",
        "success" /* SUCCESS */,
        {
          ...clientInfo,
          userId: accountId(req)
        }
      );
      res.json({
        success: true,
        message: "Trusted device revoked successfully."
      });
    } catch {
      res.status(500).json({ message: "Error revoking trusted device" });
    }
  });
  app.post("/api/users/me/2fa", authMiddleware, async (req, res) => {
    const clientInfo = getClientInfo2(req);
    try {
      const validatedData = twoFactorSetupSchema.parse(req.body);
      const { enabled, channel, phone } = validatedData;
      if (enabled) {
        if (!channel) {
          return res.status(400).json({
            error: "Channel required",
            message: "Please specify email or SMS for 2FA."
          });
        }
        if (channel === "email" && !notifier.isEmailConfigured()) {
          return res.status(503).json({
            error: "Email provider not configured",
            message: "Email verification is not configured yet. Please try again later."
          });
        }
        if (channel === "sms" && (!phone || !notifier.isSmsConfigured())) {
          return res.status(channel === "sms" && !phone ? 400 : 503).json({
            error: !phone ? "Phone number required" : "SMS provider not configured",
            message: !phone ? "Phone number is required for SMS 2FA." : "SMS verification is not configured yet."
          });
        }
        const updatedUser = await storage.enable2FA(accountId(req), channel, phone);
        if (!updatedUser) {
          throw new Error("Failed to enable 2FA");
        }
        await auditLogger4.log(
          "user_2fa_enabled",
          "success" /* SUCCESS */,
          {
            ...clientInfo,
            userId: accountId(req),
            details: {
              channel,
              phone: phone ? auditLogger4.maskContactInfo(phone) : void 0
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
        const updatedUser = await storage.disable2FA(accountId(req));
        if (!updatedUser) {
          throw new Error("Failed to disable 2FA");
        }
        await auditLogger4.log(
          "user_2fa_disabled",
          "success" /* SUCCESS */,
          {
            ...clientInfo,
            userId: accountId(req)
          }
        );
        res.json({
          success: true,
          message: "Two-factor authentication disabled",
          two_factor_enabled: false
        });
      }
    } catch (error) {
      await auditLogger4.log(
        "user_2fa_change_failed",
        "failure" /* FAILURE */,
        {
          ...clientInfo,
          userId: accountId(req),
          details: { error: "2FA settings update failed" }
        }
      );
      if (error instanceof ZodError2) {
        res.status(400).json({
          error: "Validation error",
          message: "Invalid 2FA configuration data."
        });
      } else {
        res.status(500).json({
          error: "Internal server error",
          message: "Failed to update 2FA settings."
        });
      }
    }
  });
  app.get("/api/users/:id", authMiddleware, async (req, res) => {
    const rawId = req.params.id;
    if (!/^[1-9]\d{0,9}$/.test(rawId) || Number(rawId) > 2147483647) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    try {
      const user = await storage.getUser(Number(rawId));
      if (!user) return res.status(404).json({ message: "User not found" });
      const { id: id2, name, avatar_url, created_at } = user;
      res.json({ id: id2, name, avatar_url, created_at });
    } catch {
      res.status(500).json({ message: "Error fetching user" });
    }
  });
  const { registerCampusRoutes: registerCampusRoutes2 } = await Promise.resolve().then(() => (init_campus(), campus_exports));
  registerCampusRoutes2(app, authMiddleware, storage);
  const httpServer = createServer(app);
  return httpServer;
}
var auditLogger4, otpRequestLimiter, otpVerifyLimiter, authLimiter;
var init_routes = __esm({
  "server/routes.ts"() {
    "use strict";
    init_storage();
    init_session();
    init_notifier();
    init_otpSecurity();
    init_AuditLog();
    init_rateLimit();
    init_schema();
    init_http();
    init_authRoutes();
    init_adminStats();
    init_captcha();
    auditLogger4 = new AuditLogger(storage);
    otpRequestLimiter = RateLimiters.createOtpRequestLimiter(storage, auditLogger4);
    otpVerifyLimiter = RateLimiters.createOtpVerifyLimiter(storage, auditLogger4);
    authLimiter = RateLimiters.createAuthLimiter(storage, auditLogger4);
  }
});

// server/app.ts
init_http();
import express from "express";
async function createApp(options = {}) {
  const production = process.env.NODE_ENV === "production";
  const origin = production ? productionOrigin(process.env.PUBLIC_SITE_URL) : void 0;
  if (production && (!(process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim() || process.env.POSTGRES_PRISMA_URL?.trim()) || !process.env.JWT_SECRET?.trim())) {
    throw new Error("Missing production configuration");
  }
  const database = await Promise.resolve().then(() => (init_db(), db_exports));
  const app = express();
  app.disable("x-powered-by");
  if (production || process.env.VERCEL) app.set("trust proxy", 1);
  app.use(requestHeaders, securityHeaders(production));
  app.use(
    "/api",
    apiPolicy(origin),
    express.json({ limit: "64kb" }),
    express.urlencoded({ extended: false, limit: "64kb" })
  );
  const checkReady = async () => !options.isStopping?.() && await database.testConnection();
  app.get("/api/health", readiness(checkReady));
  app.get("/api/health/live", (_req, res) => {
    res.json({ status: "live" });
  });
  app.get("/api/health/ready", readiness(checkReady));
  const { registerRoutes: registerRoutes2 } = await Promise.resolve().then(() => (init_routes(), routes_exports));
  const server = await registerRoutes2(app);
  app.use("/api", notFound);
  if (options.attachFallback !== false) {
    app.use(notFound);
    app.use(handleError);
  }
  return { app, server, testConnection: database.testConnection, pool: database.pool };
}

// server/vercel.ts
var appPromise;
function getApp() {
  appPromise ??= createApp({ attachFallback: true });
  return appPromise;
}
async function handler(req, res) {
  const path = (req.url ?? "").split("?")[0];
  if (path === "/api/health/live") {
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).json({ status: "live" });
    return;
  }
  try {
    const { app } = await getApp();
    return app(req, res);
  } catch {
    appPromise = void 0;
    res.setHeader("Cache-Control", "private, no-store");
    res.status(503).json({ status: "unavailable", message: "Service configuration incomplete" });
  }
}
export {
  handler as default
};
