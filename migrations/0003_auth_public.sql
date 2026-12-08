-- Password reset tokens. Tokens are stored hashed (SHA-256) like session tokens;
-- the raw token exists only in the reset email link.
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS password_resets_user_idx ON password_resets(user_id);

-- login_attempts now distinguishes throttling purpose (login, register,
-- forgot-password) so one blocked flow does not lock out the others.
CREATE TABLE login_attempts_purposed (
  ip_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'login',
  attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at INTEGER NOT NULL,
  blocked_until INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_hash, purpose)
);
INSERT INTO login_attempts_purposed (ip_hash, purpose, attempts, window_started_at, blocked_until)
  SELECT ip_hash, 'login', attempts, window_started_at, blocked_until FROM login_attempts;
DROP TABLE login_attempts;
ALTER TABLE login_attempts_purposed RENAME TO login_attempts;
