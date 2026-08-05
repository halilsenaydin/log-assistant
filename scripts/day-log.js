#!/usr/bin/env node
/**
 * Prints one day's effort as the fields of a single Jira worklog.
 *
 * Usage: node scripts/day-log.js 2026-08-03
 * Output: {"started":"2026-08-03","timeSpent":"8h","comment":"30m - Daily\n..."}
 */
const db = require('../src/db');
const { formatDayLog } = require('../src/services/entryService');
const { formatWorklogDuration } = require('../src/shared/time-utils');

/**
 * Reads every entry of a date, whichever sprint or task it belongs to.
 * @param {string} date Date in `YYYY-MM-DD`.
 * @returns {Array<Object>} Entry rows with their task title.
 */
function readDay(date) {
  return db
    .prepare(
      `SELECT e.*, t.title AS task_title
       FROM entries e
       LEFT JOIN tasks t ON t.id = e.task_id
       WHERE e.entry_date = ?
       ORDER BY e.id ASC`
    )
    .all(date);
}

const date = process.argv[2];
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
  process.stderr.write('usage: node scripts/day-log.js <YYYY-MM-DD>\n');
  process.exit(1);
}

const entries = readDay(date);
if (entries.length === 0) {
  process.stderr.write(`no entries on ${date}\n`);
  process.exit(1);
}

const total = entries.reduce((sum, entry) => sum + entry.duration_minutes, 0);
process.stdout.write(
  `${JSON.stringify({ started: date, timeSpent: formatWorklogDuration(total), comment: formatDayLog(entries) }, null, 2)}\n`
);
