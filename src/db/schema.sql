PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sprints (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  name             TEXT,
  start_date       TEXT NOT NULL,
  end_date         TEXT NOT NULL,
  capacity_minutes INTEGER NOT NULL DEFAULT 0,
  leave_days       REAL NOT NULL DEFAULT 0 CHECK (leave_days >= 0),
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (end_date >= start_date),
  CHECK (capacity_minutes >= 0)
);

CREATE TABLE IF NOT EXISTS tasks (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  sprint_id        INTEGER NOT NULL REFERENCES sprints(id) ON DELETE CASCADE,
  project_no       TEXT NOT NULL,
  title            TEXT NOT NULL,
  estimate_minutes INTEGER NOT NULL CHECK (estimate_minutes >= 0),
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (length(trim(title)) > 0)
);

CREATE TABLE IF NOT EXISTS entries (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  sprint_id          INTEGER NOT NULL REFERENCES sprints(id) ON DELETE CASCADE,
  task_id            INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
  entry_date         TEXT NOT NULL,
  kind               TEXT NOT NULL CHECK (kind IN ('work', 'meeting', 'ritual')),
  description        TEXT,
  duration_minutes   INTEGER NOT NULL CHECK (duration_minutes > 0),
  ai_used            INTEGER NOT NULL DEFAULT 0 CHECK (ai_used IN (0, 1)),
  ai_without_minutes INTEGER,
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK ((ai_used = 0 AND ai_without_minutes IS NULL) OR (ai_used = 1 AND ai_without_minutes IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_tasks_sprint_id    ON tasks(sprint_id);
CREATE INDEX IF NOT EXISTS idx_entries_sprint_id  ON entries(sprint_id);
CREATE INDEX IF NOT EXISTS idx_entries_task_id    ON entries(task_id);
CREATE INDEX IF NOT EXISTS idx_entries_entry_date ON entries(entry_date);
