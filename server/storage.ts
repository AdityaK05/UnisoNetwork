import { createHash } from 'node:crypto';
import pool from './db/index';

type CampusFilters = {
  q?: string;
  category?: string;
  limit?: number;
  offset?: number;
};

function campusPattern(value?: string) {
  return value ? `%${value.replace(/[\\%_]/g, '\\$&')}%` : null;
}

function hashBackupCode(code: string) {
  return createHash('sha256').update(code).digest('hex');
}

export class PostgreSQLStorage {
  // Get groups for a user (member or creator)
  async getGroupsForUser(userId: number, filters: CampusFilters & { privacy?: string } = {}) {
    return this.getGroups(filters, userId, true);
  }

  // Join a group
  async joinGroup(userId: number, groupId: number) {
    const result = await pool.query(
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
  async leaveGroup(userId: number, groupId: number) {
    const result = await pool.query(
      `DELETE FROM group_members WHERE group_id = $2 AND user_id = $1 RETURNING id`,
      [userId, groupId]
    );
    return result.rows.length > 0;
  }

  // Delete a group (creator only)
  async deleteGroup(userId: number, groupId: number) {
    const result = await pool.query(
      `DELETE FROM groups WHERE id = $2 AND created_by = $1 RETURNING id`,
      [userId, groupId]
    );
    return result.rows.length > 0;
  }

  // User operations
  async getUser(id: number) {
    try {
      const res = await pool.query('SELECT id, name, email, avatar_url, created_at FROM users WHERE id = $1', [id]);
      return res.rows[0] || null;
    } catch {
      console.error('Error getting user');
      return null;
    }
  }

  async getUserProfile(id: number) {
    try {
      const res = await pool.query(
        'SELECT id, name, email, phone, avatar_url, is_verified, two_factor_enabled, created_at, updated_at FROM users WHERE id = $1',
        [id]
      );
      return res.rows[0] || null;
    } catch {
      console.error('Error getting user profile');
      return null;
    }
  }

  async updateUserProfile(userId: number, data: { name: string; phone?: string | null }) {
    const res = await pool.query(
      `UPDATE users
       SET name = $2, phone = $3, updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, email, phone, avatar_url, created_at, updated_at`,
      [userId, data.name, data.phone || null]
    );
    return res.rows[0] || null;
  }

  async getUserPasswordHash(userId: number): Promise<string | null> {
    const res = await pool.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    return res.rows[0]?.password_hash ?? null;
  }

  async updateUserPassword(userId: number, passwordHash: string) {
    const res = await pool.query(
      `UPDATE users
       SET password_hash = $2, last_password_reset = NOW(), updated_at = NOW()
       WHERE id = $1
       RETURNING id`,
      [userId, passwordHash]
    );
    return res.rows.length > 0;
  }

  async deleteUserAccount(userId: number): Promise<boolean> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM otp_storage WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM trusted_devices WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM backup_codes WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM group_members WHERE user_id = $1', [userId]);
      const deleted = await client.query('DELETE FROM users WHERE id = $1 RETURNING id', [userId]);
      await client.query('COMMIT');
      return deleted.rows.length > 0;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getUserActivity(userId: number, limit = 25, offset = 0) {
    const res = await pool.query(
      `SELECT id, action, channel, purpose, status, timestamp
       FROM audit_logs
       WHERE user_id = $1
       ORDER BY timestamp DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );
    return res.rows;
  }

  async createSupportMessage(data: {
    user_id?: number | null;
    name: string;
    email: string;
    topic: string;
    message: string;
  }) {
    const res = await pool.query(
      `INSERT INTO support_messages (user_id, name, email, topic, message)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, topic, status, created_at`,
      [data.user_id ?? null, data.name, data.email, data.topic, data.message]
    );
    return res.rows[0];
  }

  async getUserByEmail(email: string) {
    try {
      const res = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
      return res.rows[0] || null;
    } catch {
      console.error('Error getting user by email');
      return null;
    }
  }

  async createUser(userData: { 
    name: string; 
    email: string; 
    phone?: string | null;
    password_hash: string; 
    avatar_url?: string | null;
    is_verified?: boolean;
  }) {
    try {
      const res = await pool.query(
        'INSERT INTO users (name, email, phone, password_hash, avatar_url, is_verified) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name, email, phone, avatar_url, is_verified, created_at',
        [userData.name, userData.email, userData.phone || null, userData.password_hash, userData.avatar_url || null, userData.is_verified || false]
      );
      return res.rows[0];
    } catch (cause: unknown) {
      if (cause && typeof cause === 'object' && 'code' in cause) {
        if (cause.code === '23505') {
          throw new Error('Email already registered', { cause });
        }
        if (cause.code === '23502') {
          const column = 'column' in cause && typeof cause.column === 'string' ? cause.column : undefined;
          const message = 'message' in cause && typeof cause.message === 'string' ? cause.message : '';
          const field = column || message.match(/null value in column "([^"]+)"/)?.[1] || 'unknown';
          throw new Error(`Missing required field: ${field}`, { cause });
        }
      }
      throw new Error('Failed to create user', { cause });
    }
  }

  // Company operations
  async getCompanies({ q, limit = 25, offset = 0 }: CampusFilters = {}) {
    const result = await pool.query(
      `SELECT * FROM companies WHERE ($1::text IS NULL OR name ILIKE $1)
       ORDER BY name, id LIMIT $2 OFFSET $3`,
      [campusPattern(q), limit, offset]
    );
    return result.rows;
  }

  async createCompany(companyData: {
    name: string;
    logo_url?: string;
    website?: string;
    description?: string;
  }) {
    try {
      const res = await pool.query(
        'INSERT INTO companies (name, logo_url, website, description) VALUES ($1, $2, $3, $4) RETURNING *',
        [companyData.name, companyData.logo_url, companyData.website, companyData.description]
      );
      return res.rows[0];
    } catch (cause) {
      throw new Error('Failed to create company', { cause });
    }
  }

  // Internship operations
  async getInternships(filters: CampusFilters & { type?: string; domain?: string; location?: string } = {}) {
    const result = await pool.query(
      `SELECT i.*, c.name AS company_name, c.logo_url AS company_logo, c.website AS company_website
       FROM internships i LEFT JOIN companies c ON i.company_id = c.id
       WHERE i.is_active AND ($1::text IS NULL OR i.domain = $1)
         AND ($2::text IS NULL OR i.type = $2)
         AND ($3::text IS NULL OR i.location ILIKE $3)
         AND ($4::text IS NULL OR concat_ws(' ', i.role, c.name, i.description, i.location, i.domain, i.type) ILIKE $4)
       ORDER BY i.posted_date DESC NULLS LAST, i.id DESC LIMIT $5 OFFSET $6`,
      [filters.category ?? filters.domain, filters.type, campusPattern(filters.location),
        campusPattern(filters.q), filters.limit ?? 25, filters.offset ?? 0]
    );
    return result.rows;
  }

  async createInternship(internshipData: {
    role: string;
    company_id: number;
    location: string;
    type: string;
    domain: string;
    description: string;
    requirements?: string;
    salary_range?: string;
    apply_link: string;
    deadline?: Date;
    logo?: string;
    company_color?: string;
    created_by: number;
  }) {
    try {
      const res = await pool.query(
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
      throw new Error('Failed to create internship', { cause });
    }
  }

  // Event operations
  async getEvents(filters: CampusFilters & { event_type?: string } = {}) {
    const result = await pool.query(
      `SELECT e.*, u.name AS creator_name FROM events e LEFT JOIN users u ON e.created_by = u.id
       WHERE e.is_active AND ($1::text IS NULL OR e.event_type = $1)
         AND ($2::text IS NULL OR concat_ws(' ', e.title, e.description, e.event_type, e.location, e.organizer) ILIKE $2)
       ORDER BY e.event_date, e.id LIMIT $3 OFFSET $4`,
      [filters.category ?? filters.event_type, campusPattern(filters.q), filters.limit ?? 25, filters.offset ?? 0]
    );
    return result.rows;
  }

  async createEvent(eventData: {
    title: string;
    description: string;
    event_date: Date;
    location: string;
    event_type: string;
    organizer: string;
    registration_link?: string;
    max_participants?: number;
    created_by: number;
  }) {
    try {
      const res = await pool.query(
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
      throw new Error('Failed to create event', { cause });
    }
  }

  // Group operations
  async getGroups(filters: CampusFilters & { privacy?: string }, userId: number, mineOnly = false) {
    const result = await pool.query(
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
      [userId, mineOnly, filters.category, filters.privacy, campusPattern(filters.q),
        filters.limit ?? 25, filters.offset ?? 0]
    );
    return result.rows;
  }

  async createGroup(groupData: {
    name: string;
    description: string;
    category: string;
    privacy: string;
    max_members?: number;
    created_by: number;
  }) {
    try {
      const res = await pool.query(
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
      throw new Error('Failed to create group', { cause });
    }
  }

  // Resource operations
  async getResources(filters: CampusFilters & { resource_type?: string } = {}) {
    const result = await pool.query(
      `SELECT r.*, u.name AS poster_name FROM resources r LEFT JOIN users u ON r.posted_by = u.id
       WHERE ($1::text IS NULL OR r.category = $1)
         AND ($2::text IS NULL OR r.resource_type = $2)
         AND ($3::text IS NULL OR concat_ws(' ', r.title, r.description, r.category, r.tags) ILIKE $3)
       ORDER BY r.upvotes DESC, r.created_at DESC, r.id DESC LIMIT $4 OFFSET $5`,
      [filters.category, filters.resource_type, campusPattern(filters.q), filters.limit ?? 25, filters.offset ?? 0]
    );
    return result.rows;
  }

  async createResource(resourceData: {
    title: string;
    resource_url: string;
    description: string;
    resource_type: string;
    category: string;
    tags?: string;
    posted_by: number;
  }) {
    try {
      const res = await pool.query(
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
      throw new Error('Failed to create resource', { cause });
    }
  }

  // Forum operations (using forum_threads table)
  async getForumThreads({ category, q, limit = 25, offset = 0 }: CampusFilters = {}) {
    const result = await pool.query(
      `SELECT ft.id, ft.title, ft.content, ft.category, ft.tags, ft.upvotes, ft.created_by, ft.created_at,
         u.name AS author_name, u.avatar_url AS author_avatar,
         (SELECT count(*)::int FROM forum_replies fr WHERE fr.thread_id = ft.id) AS reply_count
       FROM forum_threads ft LEFT JOIN users u ON ft.created_by = u.id
       WHERE ($1::text IS NULL OR ft.category = $1)
         AND ($2::text IS NULL OR concat_ws(' ', ft.title, ft.content, ft.category, u.name) ILIKE $2)
       ORDER BY ft.created_at DESC, ft.id DESC LIMIT $3 OFFSET $4`,
      [category, campusPattern(q), limit, offset]
    );
    return result.rows;
  }

  async createForumThread(threadData: {
    title: string;
    content: string;
    category: string;
    tags?: string[];
    created_by: number;
  }) {
    try {
      const res = await pool.query(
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
      throw new Error('Failed to create forum thread', { cause });
    }
  }

  async getForumReplies(threadId: number, limit = 25, offset = 0) {
    const result = await pool.query(
      `SELECT fr.*, u.name AS author_name, u.avatar_url AS author_avatar
       FROM forum_replies fr LEFT JOIN users u ON fr.created_by = u.id
       WHERE fr.thread_id = $1 ORDER BY fr.created_at DESC, fr.id DESC LIMIT $2 OFFSET $3`,
      [threadId, limit, offset]
    );
    return result.rows;
  }

  async createForumReply(replyData: {
    thread_id: number;
    content: string;
    created_by: number;
  }) {
    try {
      const res = await pool.query(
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
      throw new Error('Failed to create forum reply', { cause });
    }
  }

  // Search operations
  async searchContent(query: string, type?: string, limit = 20, offset = 0) {
    const result = await pool.query(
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
      [campusPattern(query), type, limit, offset]
    );
    return result.rows;
  }

  // Secure OTP operations
  async storeSecureOtp(data: {
    userId?: number;
    contactInfo: string;
    channel: 'email' | 'sms';
    purpose: 'signup' | 'login' | 'reset';
    otpHash: string;
    salt: string;
    expiresAt: Date;
    ipAddress?: string;
    userAgent?: string;
  }) {
    try {
      // Clear any existing OTP for the same contact/purpose
      await pool.query(
        'DELETE FROM otp_storage WHERE contact_info = $1 AND channel = $2 AND purpose = $3',
        [data.contactInfo, data.channel, data.purpose]
      );

      // Insert new secure OTP
      const res = await pool.query(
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
      throw new Error('Failed to store OTP', { cause });
    }
  }

  async getOtpRecord(contactInfo: string, channel: 'email' | 'sms', purpose: 'signup' | 'login' | 'reset') {
    try {
      const res = await pool.query(
        `SELECT * FROM otp_storage 
         WHERE contact_info = $1 AND channel = $2 AND purpose = $3 
         AND expires_at > NOW()
         ORDER BY created_at DESC 
         LIMIT 1`,
        [contactInfo, channel, purpose]
      );

      return res.rows[0] || null;
    } catch {
      console.error('Error getting OTP record');
      return null;
    }
  }

  async incrementOtpAttempts(otpId: number): Promise<{ attempts: number; shouldLock: boolean }> {
    try {
      const res = await pool.query(
        `UPDATE otp_storage 
         SET attempts = attempts + 1 
         WHERE id = $1 
         RETURNING attempts, max_attempts`,
        [otpId]
      );

      if (res.rows.length === 0) {
        throw new Error('OTP record not found');
      }

      const { attempts, max_attempts } = res.rows[0];
      const shouldLock = attempts >= max_attempts;

      if (shouldLock) {
        // Set lock timestamp
        const lockDuration = 15 * 60 * 1000; // 15 minutes
        const lockedUntil = new Date(Date.now() + lockDuration);
        
        await pool.query(
          'UPDATE otp_storage SET locked_until = $1 WHERE id = $2',
          [lockedUntil, otpId]
        );
      }

      return { attempts, shouldLock };
    } catch (error) {
      console.error('Error incrementing OTP attempts');
      throw error;
    }
  }

  async isOtpLocked(otpId: number): Promise<boolean> {
    try {
      const res = await pool.query(
        'SELECT locked_until FROM otp_storage WHERE id = $1',
        [otpId]
      );

      if (res.rows.length === 0) {
        return false;
      }

      const lockedUntil = res.rows[0].locked_until;
      if (!lockedUntil) {
        return false;
      }

      return new Date() < new Date(lockedUntil);
    } catch {
      console.error('Error checking OTP lock status');
      return false;
    }
  }

  async clearOtpRecord(contactInfo: string, channel: 'email' | 'sms', purpose: 'signup' | 'login' | 'reset') {
    try {
      await pool.query(
        'DELETE FROM otp_storage WHERE contact_info = $1 AND channel = $2 AND purpose = $3',
        [contactInfo, channel, purpose]
      );
    } catch {
      console.error('Error clearing OTP record');
    }
  }

  async getDailyOtpCount(contactInfo: string, channel: 'email' | 'sms'): Promise<number> {
    try {
      const res = await pool.query(
        `SELECT COUNT(*) as count FROM otp_storage 
         WHERE contact_info = $1 AND channel = $2 
         AND created_at > NOW() - INTERVAL '24 hours'`,
        [contactInfo, channel]
      );

      return parseInt(res.rows[0].count) || 0;
    } catch {
      console.error('Error getting daily OTP count');
      return 0;
    }
  }

  // Audit log operations
  async createAuditLog(data: {
    user_id?: number;
    action: string;
    channel?: string;
    purpose?: string;
    status: string;
    ip_address?: string;
    user_agent?: string;
    details?: string;
  }) {
    try {
      const res = await pool.query(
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
      console.error('Error creating audit log');
      throw error;
    }
  }

  async getUserAuditLogs(userId: number, limit: number = 50, offset: number = 0, actions?: string[]) {
    try {
      let query = `
        SELECT * FROM audit_logs 
        WHERE user_id = $1
      `;
      const params: (number | string[])[] = [userId];

      if (actions && actions.length > 0) {
        query += ` AND action = ANY($${params.length + 1})`;
        params.push(actions);
      }

      query += ` ORDER BY timestamp DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
      params.push(limit, offset);

      const res = await pool.query(query, params);
      return res.rows;
    } catch {
      console.error('Error getting user audit logs');
      return [];
    }
  }

  async getAuditLogsByActions(actions: string[], hours: number = 24, limit: number = 100) {
    try {
      const res = await pool.query(
        `SELECT * FROM audit_logs 
         WHERE action = ANY($1) 
         AND timestamp > NOW() - ($2::int * INTERVAL '1 hour')
         ORDER BY timestamp DESC 
         LIMIT $3`,
        [actions, hours, limit]
      );

      return res.rows;
    } catch {
      console.error('Error getting audit logs by actions');
      return [];
    }
  }

  // Rate limiting operations
  async getRateLimit(key: string) {
    try {
      const res = await pool.query(
        'SELECT * FROM rate_limits WHERE key = $1',
        [key]
      );

      return res.rows[0] || null;
    } catch {
      console.error('Error getting rate limit');
      return null;
    }
  }

  async incrementRateLimit(key: string, windowStart: Date, expiresAt: Date) {
    try {
      await pool.query(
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
      console.error('Error incrementing rate limit');
      throw error;
    }
  }

  async deleteRateLimit(key: string) {
    try {
      await pool.query('DELETE FROM rate_limits WHERE key = $1', [key]);
    } catch (error) {
      console.error('Error deleting rate limit');
      throw error;
    }
  }

  // Password reset operations
  async setPasswordResetToken(email: string, tokenHash: string, expiresAt: Date) {
    try {
      const res = await pool.query(
        `UPDATE users 
         SET reset_password_token = $1, reset_password_expires = $2, updated_at = NOW() 
         WHERE email = $3 
         RETURNING id, email, name`,
        [tokenHash, expiresAt, email]
      );

      return res.rows[0] || null;
    } catch (cause) {
      throw new Error('Failed to set password reset token', { cause });
    }
  }

  async getUserByResetToken(tokenHash: string) {
    try {
      const res = await pool.query(
        `SELECT id, email, name, reset_password_expires 
         FROM users 
         WHERE reset_password_token = $1 
         AND reset_password_expires > NOW()`,
        [tokenHash]
      );

      return res.rows[0] || null;
    } catch {
      console.error('Error getting user by reset token');
      return null;
    }
  }

  async updatePasswordByResetToken(tokenHash: string, newPasswordHash: string) {
    try {
      const res = await pool.query(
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
      throw new Error('Failed to update password', { cause });
    }
  }

  async clearExpiredResetTokens() {
    try {
      const res = await pool.query(
        `UPDATE users 
         SET reset_password_token = NULL, reset_password_expires = NULL 
         WHERE reset_password_expires < NOW() 
         AND reset_password_token IS NOT NULL`
      );

      return res.rowCount || 0;
    } catch {
      console.error('Error clearing expired reset tokens');
      return 0;
    }
  }

  async clearPasswordResetToken(email: string) {
    try {
      await pool.query(
        `UPDATE users
         SET reset_password_token = NULL, reset_password_expires = NULL, updated_at = NOW()
         WHERE email = $1`,
        [email]
      );
    } catch {
      console.error('Error clearing password reset token');
    }
  }

  async getPasswordResetCount(email: string, hours: number = 24): Promise<number> {
    try {
      const res = await pool.query(
        `SELECT COUNT(*) as count FROM audit_logs 
         WHERE details->>'email' = $1 
         AND action = 'password_reset_request'
         AND timestamp > NOW() - ($2::int * INTERVAL '1 hour')`,
        [email, hours]
      );

      return parseInt(res.rows[0].count) || 0;
    } catch {
      console.error('Error getting password reset count');
      return 0;
    }
  }

  async getUserPasswordHistory(userId: number, limit?: number): Promise<{ last_password_reset: Date | null } | null>;
  async getUserPasswordHistory(userId: number) {
    try {
      const res = await pool.query<{ last_password_reset: Date | null }>(
        'SELECT last_password_reset FROM users WHERE id = $1',
        [userId]
      );

      return res.rows[0] || null;
    } catch {
      console.error('Error getting password history');
      return null;
    }
  }

  // Two-Factor Authentication operations
  async enable2FA(userId: number, channel: 'email' | 'sms', phone?: string) {
    try {
      const smsPhone = channel === 'sms' ? phone : undefined;
      const res = await pool.query(
        `UPDATE users
         SET two_factor_enabled = true, two_factor_channel = $2, updated_at = NOW()${smsPhone ? ', phone = $3' : ''}
         WHERE id = $1
         RETURNING id, email, name, two_factor_enabled, two_factor_channel`,
        smsPhone ? [userId, channel, smsPhone] : [userId, channel]
      );

      return res.rows[0] || null;
    } catch (cause) {
      throw new Error('Failed to enable 2FA', { cause });
    }
  }

  async disable2FA(userId: number) {
    try {
      const res = await pool.query(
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
      throw new Error('Failed to disable 2FA', { cause });
    }
  }

  async get2FASettings(userId: number) {
    try {
      const res = await pool.query(
        `SELECT id, email, name, phone, two_factor_enabled, two_factor_channel, 
                two_factor_backup_enabled, last_2fa_at
         FROM users 
         WHERE id = $1`,
        [userId]
      );

      return res.rows[0] || null;
    } catch {
      console.error('Error getting 2FA settings');
      return null;
    }
  }

  async update2FASuccess(userId: number) {
    try {
      const res = await pool.query(
        `UPDATE users 
         SET last_2fa_at = NOW(), updated_at = NOW()
         WHERE id = $1 
         RETURNING last_2fa_at`,
        [userId]
      );

      return res.rows[0] || null;
    } catch {
      console.error('Error updating 2FA success timestamp');
      return null;
    }
  }

  async getUserWith2FA(email: string) {
    try {
      const res = await pool.query(
        `SELECT id, email, name, phone, password_hash, is_verified,
                two_factor_enabled, two_factor_channel, two_factor_backup_enabled
         FROM users 
         WHERE email = $1`,
        [email]
      );

      return res.rows[0] || null;
    } catch {
      console.error('Error getting user with 2FA info');
      return null;
    }
  }

  async get2FACount(userId: number, hours: number = 24): Promise<number> {
    try {
      const res = await pool.query(
        `SELECT COUNT(*) as count FROM audit_logs 
         WHERE user_id = $1 
         AND action = 'otp_send'
         AND purpose = 'login'
         AND timestamp > NOW() - ($2::int * INTERVAL '1 hour')`,
        [userId, hours]
      );

      return parseInt(res.rows[0].count) || 0;
    } catch {
      console.error('Error getting 2FA count');
      return 0;
    }
  }

  // Trusted Device operations
  async createTrustedDevice(userId: number, deviceId: string, deviceName: string | null, ipAddress: string, userAgent: string) {
    try {
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
      
      const res = await pool.query(
        `INSERT INTO trusted_devices (user_id, device_id, device_name, ip_address, user_agent, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, device_id, device_name, created_at, expires_at`,
        [userId, deviceId, deviceName, ipAddress, userAgent, expiresAt]
      );

      return res.rows[0] || null;
    } catch {
      console.error('Error creating trusted device');
      return null;
    }
  }

  async getTrustedDevice(deviceId: string) {
    try {
      const res = await pool.query(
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
      console.error('Error getting trusted device');
      return null;
    }
  }

  async updateTrustedDeviceLastUsed(deviceId: string) {
    try {
      const res = await pool.query(
        `UPDATE trusted_devices 
         SET last_used_at = NOW() 
         WHERE device_id = $1 
         RETURNING last_used_at`,
        [deviceId]
      );

      return res.rows[0] || null;
    } catch {
      console.error('Error updating trusted device last used');
      return null;
    }
  }

  async getUserTrustedDevices(userId: number) {
    try {
      const res = await pool.query(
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
      console.error('Error getting user trusted devices');
      return [];
    }
  }

  async revokeTrustedDevice(userId: number, deviceId: string) {
    try {
      const res = await pool.query(
        `UPDATE trusted_devices 
         SET is_active = false 
         WHERE user_id = $1 AND device_id = $2 
         RETURNING device_id`,
        [userId, deviceId]
      );

      return res.rows[0] || null;
    } catch {
      console.error('Error revoking trusted device');
      return null;
    }
  }

  // Backup Codes operations
  async generateBackupCodes(userId: number, codes: string[]) {
    try {
      await pool.query('DELETE FROM backup_codes WHERE user_id = $1', [userId]);

      const hashes = codes.map(hashBackupCode);
      const values = hashes.map((_, index) => `($1, $${index + 2})`).join(', ');
      const query = `INSERT INTO backup_codes (user_id, code_hash) VALUES ${values}`;

      await pool.query(query, [userId, ...hashes]);
      return true;
    } catch {
      console.error('Error generating backup codes');
      return false;
    }
  }

  async verifyBackupCode(userId: number, code: string) {
    try {
      const res = await pool.query(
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
      
      // Mark code as used
      await pool.query(
        `UPDATE backup_codes 
         SET used = true, used_at = NOW() 
         WHERE id = $1`,
        [codeId]
      );

      return { valid: true, codeId };
    } catch {
      console.error('Error verifying backup code');
      return { valid: false, codeId: null };
    }
  }

  async getUnusedBackupCodeCount(userId: number): Promise<number> {
    try {
      const res = await pool.query(
        `SELECT COUNT(*) as count FROM backup_codes 
         WHERE user_id = $1 AND used = false`,
        [userId]
      );

      return parseInt(res.rows[0].count) || 0;
    } catch {
      console.error('Error getting unused backup code count');
      return 0;
    }
  }

  // Admin Statistics
  async getOtpStats(hours: number = 24) {
    try {
      const res = await pool.query(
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
      console.error('Error getting OTP stats');
      return {};
    }
  }

  async get2FAStats() {
    try {
      const res = await pool.query(
        `SELECT 
           COUNT(*) as total_users,
           COUNT(*) FILTER (WHERE two_factor_enabled = true) as users_with_2fa,
           COUNT(*) FILTER (WHERE two_factor_enabled = true AND two_factor_channel = 'email') as email_2fa_users,
           COUNT(*) FILTER (WHERE two_factor_enabled = true AND two_factor_channel = 'sms') as sms_2fa_users
         FROM users`
      );

      return res.rows[0] || {};
    } catch {
      console.error('Error getting 2FA stats');
      return {};
    }
  }

  async getSuspiciousActivity(userId: number, minutes: number = 10): Promise<number> {
    try {
      const res = await pool.query(
        `SELECT COUNT(*) as count FROM audit_logs 
         WHERE user_id = $1 
         AND action IN ('otp_verify_fail', 'user_login_fail')
         AND timestamp > NOW() - ($2::int * INTERVAL '1 minute')`,
        [userId, minutes]
      );

      return parseInt(res.rows[0].count) || 0;
    } catch {
      console.error('Error getting suspicious activity');
      return 0;
    }
  }

  async cleanupExpiredRecords() {
    try {
      const now = new Date();
      
      // Cleanup expired OTP records
      await pool.query('DELETE FROM otp_storage WHERE expires_at < $1', [now]);
      
      // Cleanup expired rate limits
      await pool.query('DELETE FROM rate_limits WHERE expires_at < $1', [now]);
      
      // Cleanup expired password reset tokens
      await this.clearExpiredResetTokens();
      
      // Cleanup old audit logs (keep 90 days)
      const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      await pool.query('DELETE FROM audit_logs WHERE timestamp < $1', [ninetyDaysAgo]);
    } catch {
      console.error('Error during cleanup');
    }
  }
}

export const storage = new PostgreSQLStorage();
