const db = require('../db');
const { ValidationError, requireISODate } = require('../utils/validation');
const { parseHoursMinutesToMinutes, splitMinutes, formatWorklogDuration } = require('../shared/time-utils');
const taskService = require('./taskService');

const ENTRY_KINDS = ['work', 'meeting', 'ritual'];

/** Worklog labels for entries without a description, in English like the rest of the worklog. */
const WORKLOG_LABELS = { work: 'Work', meeting: 'Meeting', ritual: 'Ritual' };

/**
 * Interprets a checkbox value coming from a URL-encoded form body.
 * @param {*} value Raw field value.
 * @returns {boolean} True when the box was checked.
 */
function truthy(value) {
  return value === 'on' || value === 'true' || value === '1' || value === true;
}

/**
 * Resolves the optional task an entry belongs to.
 * @param {*} rawTaskId Submitted task id; empty means the entry is unrelated.
 * @param {Array<{key: string, vars?: Object}>} errors Collector to push failures into.
 * @returns {Object|null} The task row, or null when the entry is unrelated.
 */
function resolveTaskId(rawTaskId, errors) {
  if (rawTaskId === undefined || rawTaskId === null || rawTaskId === '' || rawTaskId === 'unrelated') {
    return null;
  }
  const id = parseInt(rawTaskId, 10);
  if (Number.isNaN(id)) {
    errors.push({ key: 'validation.invalid_task' });
    return null;
  }
  const task = taskService.getTaskById(id);
  if (!task) {
    errors.push({ key: 'validation.task_not_found' });
    return null;
  }
  return task;
}

/**
 * Validates a submitted entry form.
 * @param {Object} input Form body.
 * @returns {{entry_date: string, kind: string, task: Object|null, duration_minutes: number,
 *   ai_used: boolean, ai_without_minutes: number|null, description: string|null}} Clean values.
 * @throws {ValidationError} When any field is invalid.
 */
function validateEntryInput(input) {
  const errors = [];
  const entry_date = requireISODate(input.entry_date, 'validation.entry_date_invalid', errors);

  const kind = ENTRY_KINDS.includes(input.kind) ? input.kind : null;
  if (!kind) errors.push({ key: 'validation.kind_required' });

  // Rituals live in the gap beside the capacity, so they never count toward a task.
  const task = kind === 'ritual' ? null : resolveTaskId(input.task_id, errors);

  const duration_minutes = parseHoursMinutesToMinutes(input.duration_hours, input.duration_minutes);
  if (duration_minutes <= 0) errors.push({ key: 'validation.duration_zero' });

  const ai_used = truthy(input.ai_used);
  let ai_without_minutes = null;
  if (ai_used) {
    ai_without_minutes = parseHoursMinutesToMinutes(input.ai_without_hours, input.ai_without_minutes);
    if (ai_without_minutes <= 0) {
      errors.push({ key: 'validation.ai_without_required' });
    } else if (ai_without_minutes <= duration_minutes) {
      errors.push({ key: 'validation.ai_no_gain' });
    }
  }

  const description = input.description ? String(input.description).trim() : null;

  if (errors.length) throw new ValidationError(errors);

  return { entry_date, kind, task, duration_minutes, ai_used, ai_without_minutes, description };
}

/**
 * Stores a new entry.
 * @param {number|string} routeSprintId Sprint from the URL, used when the entry is unrelated.
 * @param {Object} input Form body.
 * @returns {{id: number, sprintId: number|string, taskId: number|null}} Identifiers for redirecting.
 * @throws {ValidationError} When the form is invalid.
 */
function createEntry(routeSprintId, input) {
  const data = validateEntryInput(input);
  const sprintId = data.task ? data.task.sprint_id : routeSprintId;
  const result = db
    .prepare(
      `INSERT INTO entries (sprint_id, task_id, entry_date, kind, description, duration_minutes, ai_used, ai_without_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      sprintId,
      data.task ? data.task.id : null,
      data.entry_date,
      data.kind,
      data.description,
      data.duration_minutes,
      data.ai_used ? 1 : 0,
      data.ai_without_minutes
    );
  return { id: result.lastInsertRowid, sprintId, taskId: data.task ? data.task.id : null };
}

/**
 * Overwrites an existing entry.
 * @param {number|string} entryId Entry to update.
 * @param {Object} input Form body.
 * @returns {{id: number|string, sprintId: number, taskId: number|null}} Identifiers for redirecting.
 * @throws {ValidationError} When the entry is missing or the form is invalid.
 */
function updateEntry(entryId, input) {
  const existing = getEntryById(entryId);
  if (!existing) throw new ValidationError([{ key: 'validation.entry_not_found' }]);
  const data = validateEntryInput(input);
  const sprintId = data.task ? data.task.sprint_id : existing.sprint_id;
  db.prepare(
    `UPDATE entries
     SET sprint_id = ?, task_id = ?, entry_date = ?, kind = ?, description = ?, duration_minutes = ?, ai_used = ?, ai_without_minutes = ?
     WHERE id = ?`
  ).run(
    sprintId,
    data.task ? data.task.id : null,
    data.entry_date,
    data.kind,
    data.description,
    data.duration_minutes,
    data.ai_used ? 1 : 0,
    data.ai_without_minutes,
    entryId
  );
  return { id: entryId, sprintId, taskId: data.task ? data.task.id : null };
}

/**
 * Reads a single entry.
 * @param {number|string} entryId Entry id.
 * @returns {Object|null} The entry row, or null when it does not exist.
 */
function getEntryById(entryId) {
  return db.prepare('SELECT * FROM entries WHERE id = ?').get(entryId) || null;
}

/**
 * Deletes an entry.
 * @param {number|string} entryId Entry id.
 * @returns {Object|null} The deleted row, or null when it did not exist.
 */
function deleteEntry(entryId) {
  const existing = getEntryById(entryId);
  db.prepare('DELETE FROM entries WHERE id = ?').run(entryId);
  return existing;
}

/**
 * Builds the worklog text for one day, one entry per line, ready to paste into Jira.
 * @param {Array<Object>} entries Entries of a single day.
 * @returns {string} Lines like `30m - Daily`, newline separated.
 */
function formatDayLog(entries) {
  return entries
    .map((entry) => {
      const label = entry.description || entry.task_title || WORKLOG_LABELS[entry.kind];
      return `${formatWorklogDuration(entry.duration_minutes)} - ${label}`;
    })
    .join('\n');
}

/**
 * Groups date-ordered entries into days with their totals and worklog text.
 * @param {Array<Object>} rows Entries sorted by date.
 * @returns {Array<{date: string, entries: Array<Object>, dayTotalMinutes: number, logText: string}>} Day groups.
 */
function groupByDate(rows) {
  const groups = [];
  const byDate = new Map();
  for (const row of rows) {
    if (!byDate.has(row.entry_date)) {
      const group = { date: row.entry_date, entries: [], dayTotalMinutes: 0 };
      byDate.set(row.entry_date, group);
      groups.push(group);
    }
    const group = byDate.get(row.entry_date);
    group.entries.push(row);
    group.dayTotalMinutes += row.duration_minutes;
  }
  for (const group of groups) {
    group.logText = formatDayLog(group.entries);
  }
  return groups;
}

/**
 * Reads one task's entries, grouped by day.
 * @param {number|string} taskId Task id.
 * @returns {Array<Object>} Day groups.
 */
function getEntriesGroupedByDate(taskId) {
  const rows = db
    .prepare('SELECT * FROM entries WHERE task_id = ? ORDER BY entry_date ASC, id ASC')
    .all(taskId);
  return groupByDate(rows);
}

/**
 * Reads a whole sprint's entries with their task labels, grouped by day.
 * @param {number|string} sprintId Sprint id.
 * @returns {Array<Object>} Day groups.
 */
function getSprintEntriesGroupedByDate(sprintId) {
  const rows = db
    .prepare(
      `SELECT e.*, t.title AS task_title, t.project_no AS task_project_no
       FROM entries e
       LEFT JOIN tasks t ON t.id = e.task_id
       WHERE e.sprint_id = ?
       ORDER BY e.entry_date ASC, e.id ASC`
    )
    .all(sprintId);
  return groupByDate(rows);
}

/**
 * Maps a stored entry back onto the edit form fields.
 * @param {Object} entry Entry row.
 * @returns {Object} Form values.
 */
function toFormValues(entry) {
  const duration = splitMinutes(entry.duration_minutes);
  const aiDuration = entry.ai_without_minutes != null ? splitMinutes(entry.ai_without_minutes) : { hours: '', minutes: '' };
  return {
    entry_date: entry.entry_date,
    kind: entry.kind,
    task_id: entry.task_id || '',
    description: entry.description || '',
    duration_hours: duration.hours,
    duration_minutes: duration.minutes,
    ai_used: entry.ai_used ? 'on' : '',
    ai_without_hours: aiDuration.hours,
    ai_without_minutes: aiDuration.minutes,
  };
}

module.exports = {
  createEntry,
  updateEntry,
  getEntryById,
  deleteEntry,
  formatDayLog,
  getEntriesGroupedByDate,
  getSprintEntriesGroupedByDate,
  toFormValues,
};
