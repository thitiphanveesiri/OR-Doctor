CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text UNIQUE NOT NULL,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('doctor','or','ex','coo','ceo','ad')),
  doctor_id text,
  staff_name text,
  password_hash text NOT NULL,
  must_change boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  failed int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login timestamptz
);
-- Existing databases: widen the role list to include COO / CEO (safe to re-run).
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('doctor','or','ex','coo','ceo','ad'));
CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now()
);
CREATE SEQUENCE IF NOT EXISTS case_seq;
CREATE TABLE IF NOT EXISTS cases (
  id text PRIMARY KEY,
  owner text NOT NULL,
  case_date date NOT NULL,
  hn_hash text NOT NULL,
  is_void boolean NOT NULL DEFAULT false,
  version int NOT NULL DEFAULT 1,
  doc bytea NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);
CREATE UNIQUE INDEX IF NOT EXISTS cases_hn_date ON cases (hn_hash, case_date) WHERE NOT is_void;
CREATE TABLE IF NOT EXISTS media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id text NOT NULL REFERENCES cases(id),
  name text NOT NULL,
  mime text NOT NULL,
  data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS master (key text PRIMARY KEY, value jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  user_id uuid,
  username text,
  action text NOT NULL,
  case_id text,
  ip text,
  detail text
);
CREATE INDEX IF NOT EXISTS audit_at ON audit_log (at);
CREATE INDEX IF NOT EXISTS audit_ip ON audit_log (ip, action, at);

-- Hosted Postgres (e.g. Supabase) exposes public tables through an auto-generated web API with a public key.
-- This app only talks to the database from its own server, so lock that door: RLS on every table and
-- no access for the API roles. (Harmless on plain Postgres: the table owner, i.e. this app, still has full access.)
DO $$
DECLARE t text; r text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', r);
    END IF;
  END LOOP;
END $$;
