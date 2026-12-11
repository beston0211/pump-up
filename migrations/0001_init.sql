-- Registry of tables created from CSV uploads.
-- Each uploaded CSV becomes its own table named csv_<name> with TEXT columns.
CREATE TABLE IF NOT EXISTS datasets (
  name        TEXT PRIMARY KEY,               -- physical table name, e.g. csv_sales
  label       TEXT NOT NULL,                  -- display name (usually the file name)
  columns     TEXT NOT NULL,                  -- JSON array of column names
  row_count   INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Entries captured by the offline-first form.
-- id is generated on the device, so re-syncing the same entry is idempotent.
CREATE TABLE IF NOT EXISTS entries (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT 'general',
  amount      REAL,
  note        TEXT,
  created_at  TEXT NOT NULL,                  -- when it was created on the device (ISO 8601)
  synced_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_entries_category ON entries(category);
CREATE INDEX IF NOT EXISTS idx_entries_created_at ON entries(created_at);
