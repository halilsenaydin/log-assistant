const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { migrate } = require('../src/db/migrate');

const schema = fs.readFileSync(path.join(__dirname, '../src/db/schema.sql'), 'utf8');
const noLeaveSchema = schema.replace(/^ *leave_days.*\r?\n/m, '');
const oldSchema = noLeaveSchema.replace("('work', 'meeting', 'ritual')", "('work', 'meeting')");

/** Creates a database file as the app wrote it before the ritual kind existed. */
function createOldDb(t, oldTables = oldSchema) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sprintlog-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'sprintlog.db');
  const db = new DatabaseSync(file);
  db.exec(oldTables);
  db.exec(`
    INSERT INTO sprints (id, start_date, end_date, capacity_minutes) VALUES (3, '2026-07-27', '2026-08-07', 3600);
    INSERT INTO tasks (id, sprint_id, project_no, title, estimate_minutes) VALUES (5, 3, '123', 'Rapor', 600);
    INSERT INTO entries (id, sprint_id, task_id, entry_date, kind, description, duration_minutes, ai_used, ai_without_minutes)
      VALUES (7, 3, 5, '2026-07-27', 'work', 'Şablon', 120, 1, 300),
             (9, 3, NULL, '2026-07-28', 'meeting', 'Daily', 30, 0, NULL);
  `);
  const rows = db.prepare('SELECT * FROM entries ORDER BY id').all();
  db.close();
  return { dir, file, rows };
}

test('keeps every row, accepts rituals and leaves an untouched backup', (t) => {
  const { file, rows } = createOldDb(t);
  const result = migrate(file);
  assert.equal(result.migrated, true);

  const db = new DatabaseSync(file);
  assert.deepEqual(db.prepare('SELECT * FROM entries ORDER BY id').all(), rows);
  db.exec("INSERT INTO entries (sprint_id, entry_date, kind, duration_minutes) VALUES (3, '2026-07-29', 'ritual', 15)");
  assert.equal(db.prepare('SELECT leave_days FROM sprints WHERE id = 3').get().leave_days, 0);
  const indexes = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'entries'").all();
  assert.equal(indexes.length, 3);
  db.exec('DELETE FROM sprints WHERE id = 3');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM entries').get().n, 0);
  db.close();

  const backup = new DatabaseSync(result.backup);
  assert.deepEqual(backup.prepare('SELECT * FROM entries ORDER BY id').all(), rows);
  backup.close();
});

test('adds only the leave column when rituals are already there', (t) => {
  const { file, rows } = createOldDb(t, noLeaveSchema);
  assert.equal(migrate(file).migrated, true);
  const db = new DatabaseSync(file);
  assert.equal(db.prepare('SELECT leave_days FROM sprints WHERE id = 3').get().leave_days, 0);
  assert.deepEqual(db.prepare('SELECT * FROM entries ORDER BY id').all(), rows);
  db.close();
});

test('does nothing the second time', (t) => {
  const { dir, file } = createOldDb(t);
  migrate(file);
  const files = fs.readdirSync(dir).length;
  assert.equal(migrate(file).migrated, false);
  assert.equal(fs.readdirSync(dir).length, files);
});

test('rejects a missing file instead of creating an empty database', () => {
  const missing = path.join(os.tmpdir(), 'no-such-sprintlog.db');
  assert.throws(() => migrate(missing), /not found/);
  assert.equal(fs.existsSync(missing), false);
});
