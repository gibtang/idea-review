CREATE TABLE IF NOT EXISTS drafts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  draft_key TEXT NOT NULL,
  idea_id TEXT REFERENCES ideas(id) ON DELETE CASCADE,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, draft_key)
);
CREATE INDEX IF NOT EXISTS drafts_user_updated_idx ON drafts(user_id, updated_at DESC);
