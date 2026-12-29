-- Migration script for hardened OTP system
-- Run this script to upgrade your database to support secure OTP functionality

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'otp_storage' AND column_name = 'otp_code') THEN
        RAISE EXCEPTION 'Legacy OTP storage needs a reviewed transition; see server/db/README.md';
    END IF;
END $$;

-- ============================================
-- CREATE NEW SECURE OTP STORAGE TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS otp_storage (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, -- For tracking per-user limits
    contact_info TEXT NOT NULL, -- email or phone (not unique for multiple purposes)
    channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')), -- 'email' or 'sms'
    purpose TEXT NOT NULL CHECK (purpose IN ('signup', 'login', 'reset')), -- 'signup', 'login', 'reset'
    otp_hash TEXT NOT NULL, -- SHA-256 hash of OTP
    salt TEXT NOT NULL, -- Random salt for hashing
    expires_at TIMESTAMP NOT NULL,
    attempts INTEGER DEFAULT 0 NOT NULL, -- Failed verification attempts
    max_attempts INTEGER DEFAULT 5 NOT NULL, -- Max attempts before lock
    locked_until TIMESTAMP, -- Hard lock timestamp
    last_sent_at TIMESTAMP DEFAULT NOW() NOT NULL, -- For resend cooldown
    ip_address TEXT, -- Request IP for security
    user_agent TEXT, -- User agent for tracking
    created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

-- ============================================
-- CREATE AUDIT LOG TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL, -- 'otp_send', 'otp_verify', 'otp_fail', etc.
    channel TEXT,
    purpose TEXT,
    status TEXT NOT NULL CHECK (status IN ('success', 'failure', 'blocked')), -- 'success', 'failure', 'blocked'
    ip_address TEXT,
    user_agent TEXT,
    details JSONB,
    timestamp TIMESTAMP DEFAULT NOW() NOT NULL
);

-- ============================================
-- CREATE RATE LIMITING TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS rate_limits (
    id SERIAL PRIMARY KEY,
    key TEXT NOT NULL UNIQUE, -- IP + route or user + action
    requests INTEGER DEFAULT 1 NOT NULL,
    window_start TIMESTAMP DEFAULT NOW() NOT NULL,
    expires_at TIMESTAMP NOT NULL
);

-- ============================================
-- CREATE INDEXES FOR PERFORMANCE
-- ============================================

-- OTP storage indexes
CREATE INDEX IF NOT EXISTS idx_otp_storage_contact_channel_purpose 
ON otp_storage(contact_info, channel, purpose);

CREATE INDEX IF NOT EXISTS idx_otp_storage_expires_at 
ON otp_storage(expires_at);

CREATE INDEX IF NOT EXISTS idx_otp_storage_user_id 
ON otp_storage(user_id);

CREATE INDEX IF NOT EXISTS idx_otp_storage_locked_until 
ON otp_storage(locked_until) WHERE locked_until IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_otp_storage_last_sent_at 
ON otp_storage(last_sent_at);

CREATE INDEX IF NOT EXISTS idx_otp_storage_daily_count 
ON otp_storage(contact_info, channel, created_at);

-- Audit log indexes
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id 
ON audit_logs(user_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp 
ON audit_logs(timestamp);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action 
ON audit_logs(action);

CREATE INDEX IF NOT EXISTS idx_audit_logs_status 
ON audit_logs(status);

CREATE INDEX IF NOT EXISTS idx_audit_logs_ip_address 
ON audit_logs(ip_address);

-- Rate limit indexes
CREATE INDEX IF NOT EXISTS idx_rate_limits_key 
ON rate_limits(key);

CREATE INDEX IF NOT EXISTS idx_rate_limits_expires_at 
ON rate_limits(expires_at);

-- ============================================
-- UPDATE EXISTING USERS TABLE (if needed)
-- ============================================

-- Add new columns to users table if they don't exist
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS phone TEXT,
ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE NOT NULL,
ADD COLUMN IF NOT EXISTS otp_code TEXT,
ADD COLUMN IF NOT EXISTS otp_expires_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS otp_type TEXT;

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Run these queries to verify the migration was successful:

-- Check table structures
SELECT table_name, column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name IN ('otp_storage', 'audit_logs', 'rate_limits')
ORDER BY table_name, ordinal_position;

-- Check indexes
SELECT tablename, indexname, indexdef 
FROM pg_indexes 
WHERE tablename IN ('otp_storage', 'audit_logs', 'rate_limits')
ORDER BY tablename, indexname;

-- Check constraints
SELECT table_name, constraint_name, constraint_type 
FROM information_schema.table_constraints 
WHERE table_name IN ('otp_storage', 'audit_logs', 'rate_limits')
ORDER BY table_name, constraint_name;
