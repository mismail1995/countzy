-- Add purpose and destination to OTP records for verified recovery contacts.
ALTER TABLE admin_password_resets ADD COLUMN purpose TEXT NOT NULL DEFAULT 'password_reset'
  CHECK (purpose IN ('password_reset', 'contact_verify'));
ALTER TABLE admin_password_resets ADD COLUMN destination TEXT;
CREATE INDEX IF NOT EXISTS idx_admin_reset_purpose
  ON admin_password_resets(admin_user_id, purpose, channel, expires_at);
