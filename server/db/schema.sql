DO $$
BEGIN
    IF pg_catalog.current_setting('uniso.bootstrap_database', true) IS DISTINCT FROM pg_catalog.current_database()::text
       OR pg_catalog.current_database() !~ '^[a-z][a-z0-9_]{0,57}_dev$' THEN
        RAISE EXCEPTION 'Explicit development setup required; see server/db/README.md';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(1845703221);
    IF EXISTS (
        SELECT 1 FROM pg_catalog.pg_namespace AS ns
        WHERE ns.nspname !~ '^pg_' AND ns.nspname <> 'information_schema'
          AND (ns.nspname <> 'public'
               OR EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE relnamespace = ns.oid)
               OR EXISTS (SELECT 1 FROM pg_catalog.pg_proc WHERE pronamespace = ns.oid)
               OR EXISTS (SELECT 1 FROM pg_catalog.pg_type WHERE typnamespace = ns.oid))
    ) OR EXISTS (SELECT 1 FROM pg_catalog.pg_extension WHERE extname <> 'plpgsql') THEN
        RAISE EXCEPTION 'Development bootstrap requires an empty database';
    END IF;
END;
$$;

SET LOCAL search_path = public, pg_temp;

-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    password_hash TEXT NOT NULL,
    avatar_url TEXT,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    otp_code TEXT,
    otp_expires_at TIMESTAMP,
    otp_type TEXT CHECK (otp_type IN ('email', 'sms')),
    reset_password_token TEXT,
    reset_password_expires TIMESTAMP,
    last_password_reset TIMESTAMP,
    two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    two_factor_channel TEXT CONSTRAINT users_2fa_channel_check CHECK (two_factor_channel IN ('email', 'sms')),
    two_factor_backup_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    last_2fa_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Companies table
CREATE TABLE companies (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    logo_url TEXT,
    website TEXT,
    description TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Internships table
CREATE TABLE internships (
    id SERIAL PRIMARY KEY,
    role TEXT NOT NULL,
    company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
    location TEXT NOT NULL,
    type TEXT NOT NULL,
    domain TEXT NOT NULL,
    description TEXT NOT NULL,
    requirements TEXT,
    salary_range TEXT,
    apply_link TEXT NOT NULL,
    posted_date TIMESTAMP NOT NULL DEFAULT NOW(),
    deadline TIMESTAMP,
    logo TEXT,
    company_color TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Forum threads table (Real Talks)
CREATE TABLE forum_threads (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT NOT NULL,
    tags TEXT[],
    upvotes INTEGER NOT NULL DEFAULT 0,
    reply_count INTEGER NOT NULL DEFAULT 0,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Forum replies table
CREATE TABLE forum_replies (
    id SERIAL PRIMARY KEY,
    thread_id INTEGER REFERENCES forum_threads(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    upvotes INTEGER NOT NULL DEFAULT 0,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Groups table (Community)
CREATE TABLE groups (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    privacy TEXT NOT NULL DEFAULT 'public' CHECK (privacy IN ('public', 'private')),
    max_members INTEGER,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Group members table
CREATE TABLE group_members (
    id SERIAL PRIMARY KEY,
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'moderator', 'member')),
    joined_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Events table
CREATE TABLE events (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    location TEXT NOT NULL,
    event_date TIMESTAMP NOT NULL,
    event_type TEXT NOT NULL,
    organizer TEXT NOT NULL,
    registration_link TEXT,
    max_participants INTEGER,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Resources table
CREATE TABLE resources (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    resource_url TEXT NOT NULL,
    description TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    category TEXT NOT NULL,
    tags TEXT,
    upvotes INTEGER NOT NULL DEFAULT 0,
    posted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE otp_storage (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    contact_info TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
    purpose TEXT NOT NULL CHECK (purpose IN ('signup', 'login', 'reset')),
    otp_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
    locked_until TIMESTAMP,
    last_sent_at TIMESTAMP NOT NULL DEFAULT NOW(),
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    channel TEXT,
    purpose TEXT,
    status TEXT NOT NULL CHECK (status IN ('success', 'failure', 'blocked')),
    ip_address TEXT,
    user_agent TEXT,
    details JSONB,
    timestamp TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE trusted_devices (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    device_id TEXT NOT NULL UNIQUE,
    device_name TEXT,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP NOT NULL,
    last_used_at TIMESTAMP NOT NULL DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE backup_codes (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    code_hash TEXT NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    used_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE rate_limits (
    id SERIAL PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    requests INTEGER NOT NULL DEFAULT 1 CHECK (requests >= 0),
    window_start TIMESTAMP NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP NOT NULL
);

CREATE TABLE support_messages (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    topic TEXT NOT NULL CHECK (topic IN ('bug', 'account', 'feedback', 'security', 'other')),
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'closed')),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_reset_token ON users(reset_password_token) WHERE reset_password_token IS NOT NULL;
CREATE INDEX idx_internships_company_id ON internships(company_id);
CREATE INDEX idx_internships_type ON internships(type);
CREATE INDEX idx_internships_domain ON internships(domain);
CREATE INDEX idx_events_event_date ON events(event_date);
CREATE INDEX idx_forum_threads_category ON forum_threads(category);
CREATE INDEX idx_forum_threads_created_by ON forum_threads(created_by);
CREATE INDEX idx_forum_replies_thread_id ON forum_replies(thread_id);
CREATE INDEX idx_group_members_user_id ON group_members(user_id);
CREATE INDEX idx_resources_category ON resources(category);
CREATE INDEX idx_otp_storage_contact_channel_purpose ON otp_storage(contact_info, channel, purpose, created_at);
CREATE INDEX idx_otp_storage_expires_at ON otp_storage(expires_at);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id, timestamp);
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX idx_trusted_devices_user_id ON trusted_devices(user_id);
CREATE INDEX idx_backup_codes_user_id ON backup_codes(user_id) WHERE NOT used;
CREATE INDEX idx_rate_limits_expires_at ON rate_limits(expires_at);
CREATE INDEX idx_support_messages_created_at ON support_messages(created_at);
CREATE INDEX idx_support_messages_user_id ON support_messages(user_id);
