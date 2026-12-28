#!/usr/bin/env node
/**
 * Upgrades an existing database: entries accept the `ritual` kind and sprints
 * carry their days of leave. Steps already applied are skipped.
 *
 * Usage: npm run migrate                        (data/sprintlog.db)
 *        node src/db/migrate.js <file.db>
 */
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DEFAULT_FILE = path.join(__dirname, '..', '..', 'data', 'sprintlog.db');
const SCHEMA_FILE = path.join(__dirname, 'schema.sql');

/**
 * Tells whether the entries table predates the `ritual` kind.
 * @param {DatabaseSync} db Open database.
 * @returns {boolean} True when the table has to be rebuilt.
 */
function lacksRitual(db) {
  const table = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'entries'").get();
  return Boolean(table) && !table.sql.includes("'ritual'");
}

/**
 * Tells whether the sprints table predates the days of leave.
 * @param {DatabaseSync} db Open database.
 * @returns {boolean} True when the column has to be added.
 */
function lacksLeaveDays(db) {
  const columns = db.prepare('PRAGMA table_info(sprints)').all();
  return columns.length > 0 && !columns.some((column) => column.name === 'leave_days');
}

/**
 * Tells whether the database was created by an older version.
 * @param {DatabaseSync} db Open database.
 * @returns {boolean} True when `migrate` has work to do.
 */
function needsMigration(db) {
  return lacksRitual(db) || lacksLeaveDays(db);
}

/**
 * Rebuilds the entries table, since SQLite cannot alter a CHECK constraint.
 * @param {DatabaseSync} db Open database, inside a transaction.
 * @returns {void}
 */
function rebuildEntries(db) {
  const schema = fs.readFileSync(SCHEMA_FILE, 'utf8');
  const columns =
    'id, sprint_id, task_id, entry_date, kind, description, duration_minutes, ai_used, ai_without_minutes, created_at';
  db.exec('ALTER TABLE entries RENAME TO entries_old');
  db.exec(schema);
  db.exec(`INSERT INTO entries (${columns}) SELECT ${columns} FROM entries_old`);
  db.exec('DROP TABLE entries_old');
  // The index names were still taken by the old table on the first pass.
  db.exec(schema);
}

/**
 * Backs the database up next to itself, then applies the missing steps.
 * Any failure rolls back and leaves the original as it was.
 * @param {string} file Database path.
 * @returns {{migrated: boolean, backup?: string, count?: number}} What was done.
 * @throws {Error} When the file is missing or a step fails.
 */
function migrate(file) {
  if (!fs.existsSync(file)) throw new Error(`database not found: ${file}`);
  const db = new DatabaseSync(file);
  try {
    if (!needsMigration(db)) return { migrated: false };

    const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
    // Ends in .db so the data/*.db ignore rule covers it.
    const backup = path.join(path.dirname(file), `${path.basename(file, '.db')}.backup-${stamp}.db`);
    db.prepare('VACUUM INTO ?').run(backup);

    db.exec('BEGIN IMMEDIATE');
    try {
      if (lacksRitual(db)) rebuildEntries(db);
      if (lacksLeaveDays(db)) {
        db.exec('ALTER TABLE sprints ADD COLUMN leave_days REAL NOT NULL DEFAULT 0 CHECK (leave_days >= 0)');
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return { migrated: true, backup, count: db.prepare('SELECT COUNT(*) AS n FROM entries').get().n };
  } finally {
    db.close();
  }
}

if (require.main === module) {
  try {
    const result = migrate(path.resolve(process.argv[2] || DEFAULT_FILE));
    console.log(
      result.migrated
        ? `Migrated, ${result.count} entries kept. Backup: ${result.backup}`
        : 'Already up to date, nothing changed.'
    );
  } catch (err) {
    console.error(`Migration failed, the database was not changed: ${err.message}`);
    process.exit(1);
  }
}

module.exports = { migrate, needsMigration };
