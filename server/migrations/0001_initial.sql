CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  principal_amount INTEGER NOT NULL CHECK (principal_amount >= 0),
  interest_rate REAL NOT NULL DEFAULT 0 CHECK (interest_rate >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'settled', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_debts_status_updated_at
  ON debts(status, updated_at DESC);
