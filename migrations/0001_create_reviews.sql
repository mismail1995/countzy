-- Countzy moderated visitor reviews.
-- No email address, raw IP address, or browser fingerprint is stored.
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('general', 'word-counter', 'document-reading', 'other')),
  message TEXT NOT NULL CHECK (length(trim(message)) BETWEEN 10 AND 2000),
  display_name TEXT CHECK (display_name IS NULL OR length(trim(display_name)) BETWEEN 1 AND 40),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  moderated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_reviews_public
  ON reviews(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reviews_moderation
  ON reviews(status, id);
