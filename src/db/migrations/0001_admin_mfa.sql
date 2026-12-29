BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $migration$
BEGIN
  IF to_regclass('public.users') IS NULL THEN
    RAISE EXCEPTION 'Expected existing table public.users; apply the base schema before this migration.';
  END IF;
END
$migration$;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS initial_admin_bootstrap_completed boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS admin_mfa_secret_encrypted text,
  ADD COLUMN IF NOT EXISTS admin_mfa_enabled_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_mfa_setup_secret_encrypted text,
  ADD COLUMN IF NOT EXISTS admin_mfa_setup_token_hash text,
  ADD COLUMN IF NOT EXISTS admin_mfa_setup_qr_issued_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_mfa_setup_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_mfa_recovery_code_hashes text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS admin_mfa_last_counter integer,
  ADD COLUMN IF NOT EXISTS admin_mfa_failed_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS admin_mfa_locked_until timestamptz,
  ADD COLUMN IF NOT EXISTS admin_mfa_session_version integer NOT NULL DEFAULT 0;

ALTER TABLE public.users
  ALTER COLUMN initial_admin_bootstrap_completed SET DEFAULT false;

COMMIT;
