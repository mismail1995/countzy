-- Support scheduled expiry cleanup without changing existing records.
CREATE INDEX IF NOT EXISTS idx_admin_password_resets_cleanup
  ON admin_password_resets(expires_at);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_cleanup
  ON admin_sessions(COALESCE(revoked_at, expires_at));
