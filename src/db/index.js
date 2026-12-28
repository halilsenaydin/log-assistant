const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { needsMigration } = require('./migrate');

const dataDir = path.join(__dirname, '..', '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

// node:sqlite instead of better-sqlite3: no native build step on Windows.
const db = new DatabaseSync(path.join(dataDir, 'sprintlog.db'));

const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

// CREATE TABLE IF NOT EXISTS leaves an older entries table as it was.
if (needsMigration(db)) {
  throw new Error('data/sprintlog.db is from an older version. Run "npm run migrate" once, then start again.');
}

module.exports = db;
