const db = require('../db');
const { ValidationError, requireISODate } = require('../utils/validation');
const { formatDateRange, weekdayCountBetween, workingDaysBetween, HOURS_PER_FULL_DAY } = require('../shared/time-utils');
const taskService = require('./taskService');

/**
 * Validates a submitted sprint form.
 * @param {Object} input Form body.
 * @returns {{name: string|null, start_date: string, end_date: string, capacity_minutes: number,
 *   leave_days: number}} Clean values.
 * @throws {ValidationError} When any field is invalid.
 */
function validateSprintInput(input) {
  const errors = [];
  const start_date = requireISODate(input.start_date, 'validation.start_date_invalid', errors);
  const end_date = requireISODate(input.end_date, 'validation.end_date_invalid', errors);
  if (start_date && end_date && end_date < start_date) {
    errors.push({ key: 'validation.end_before_start' });
  }
  const capacityHours = parseFloat(input.capacity_hours);
  let capacity_minutes = 0;
  if (Number.isNaN(capacityHours) || capacityHours < 0) {
    errors.push({ key: 'validation.capacity_negative' });
  } else {
    capacity_minutes = Math.round(capacityHours * 60);
  }
  const leave_days = input.leave_days ? Number(input.leave_days) : 0;
  if (Number.isNaN(leave_days) || leave_days < 0) {
    errors.push({ key: 'validation.leave_invalid' });
  } else if (start_date && end_date && leave_days > weekdayCountBetween(start_date, end_date)) {
    errors.push({ key: 'validation.leave_too_long' });
  }
  const name = input.name ? String(input.name).trim() : null;
  if (errors.length) throw new ValidationError(errors);
  return { name, start_date, end_date, capacity_minutes, leave_days };
}

/**
 * Names a sprint, falling back to its date range when it has no name.
 * @param {Object} sprint Sprint row.
 * @param {string} lang Language code.
 * @returns {string} Display name.
 */
function displayName(sprint, lang) {
  return sprint.name && sprint.name.trim() ? sprint.name : formatDateRange(sprint.start_date, sprint.end_date, lang);
}

/**
 * Stores a new sprint.
 * @param {Object} input Form body.
 * @returns {number} New sprint id.
 * @throws {ValidationError} When the form is invalid.
 */
function createSprint(input) {
  const data = validateSprintInput(input);
  const result = db
    .prepare('INSERT INTO sprints (name, start_date, end_date, capacity_minutes, leave_days) VALUES (?, ?, ?, ?, ?)')
    .run(data.name, data.start_date, data.end_date, data.capacity_minutes, data.leave_days);
  return result.lastInsertRowid;
}

/**
 * Overwrites an existing sprint.
 * @param {number|string} sprintId Sprint to update.
 * @param {Object} input Form body.
 * @returns {void}
 * @throws {ValidationError} When the form is invalid.
 */
function updateSprint(sprintId, input) {
  const data = validateSprintInput(input);
  db.prepare(
    'UPDATE sprints SET name = ?, start_date = ?, end_date = ?, capacity_minutes = ?, leave_days = ? WHERE id = ?'
  ).run(
    data.name,
    data.start_date,
    data.end_date,
    data.capacity_minutes,
    data.leave_days,
    sprintId
  );
}

/**
 * Reads a sprint with its display name.
 * @param {number|string} sprintId Sprint id.
 * @param {string} lang Language code.
 * @returns {Object|null} The sprint, or null when it does not exist.
 */
function getSprintById(sprintId, lang) {
  const sprint = db.prepare('SELECT * FROM sprints WHERE id = ?').get(sprintId);
  return sprint ? { ...sprint, display_name: displayName(sprint, lang) } : null;
}

/**
 * Deletes a sprint and, through the schema's cascade, its tasks and entries.
 * @param {number|string} sprintId Sprint id.
 * @returns {void}
 */
function deleteSprint(sprintId) {
  db.prepare('DELETE FROM sprints WHERE id = ?').run(sprintId);
}

/**
 * Reads every sprint with its planned, spent and AI-gained effort, newest first.
 * Entries without a task are left out, as on the dashboard.
 * @param {string} lang Language code.
 * @returns {Array<Object>} Sprints including `sum_estimate_minutes`, `sum_spent_minutes` and `sum_ai_gain_minutes`.
 */
function getAllSprints(lang) {
  const rows = db
    .prepare(
      `SELECT s.*,
         COALESCE(t.estimate, 0) AS sum_estimate_minutes,
         COALESCE(e.spent, 0) AS sum_spent_minutes,
         COALESCE(e.gain, 0) AS sum_ai_gain_minutes
       FROM sprints s
       LEFT JOIN (SELECT sprint_id, SUM(estimate_minutes) AS estimate FROM tasks GROUP BY sprint_id) t
         ON t.sprint_id = s.id
       LEFT JOIN (
         SELECT sprint_id, SUM(duration_minutes) AS spent, SUM(COALESCE(ai_without_minutes - duration_minutes, 0)) AS gain
         FROM entries WHERE task_id IS NOT NULL GROUP BY sprint_id
       ) e ON e.sprint_id = s.id
       ORDER BY s.start_date DESC, s.id DESC`
    )
    .all();
  return rows.map((row) => ({ ...row, display_name: displayName(row, lang) }));
}

/**
 * Reads the entries that belong to no task and therefore count toward no estimate.
 * @param {number|string} sprintId Sprint id.
 * @returns {Array<Object>} Unrelated entries in date order.
 */
function getUnrelatedEntries(sprintId) {
  return db
    .prepare('SELECT * FROM entries WHERE sprint_id = ? AND task_id IS NULL ORDER BY entry_date ASC, id ASC')
    .all(sprintId);
}

/**
 * Counts what deleting a sprint would take with it.
 * @param {number|string} sprintId Sprint id.
 * @returns {{taskCount: number, entryCount: number, entryMinutes: number}} Cascade summary.
 */
function countSprintChildren(sprintId) {
  const taskRow = db.prepare('SELECT COUNT(*) AS count FROM tasks WHERE sprint_id = ?').get(sprintId);
  const entryRow = db
    .prepare('SELECT COUNT(*) AS count, COALESCE(SUM(duration_minutes), 0) AS minutes FROM entries WHERE sprint_id = ?')
    .get(sprintId);
  return { taskCount: taskRow.count, entryCount: entryRow.count, entryMinutes: entryRow.minutes };
}

const sumMinutes = (entries) => entries.reduce((sum, entry) => sum + entry.duration_minutes, 0);

/**
 * Balances a sprint's working hours, all in minutes.
 * @param {{capacity: number, fullTime: number, spent: number, offTask: number}} input
 *   `fullTime` is every working hour of the sprint; what the capacity leaves of
 *   it is the gap for rituals and unrelated work, logged as `offTask`.
 * @returns {{total: number, gap: number, fromGap: number, overtime: number}}
 *   `fromGap` is task time that ate into the gap.
 */
function balanceSprint({ capacity, fullTime, spent, offTask }) {
  const total = Math.max(fullTime, capacity);
  const gap = total - capacity;
  return {
    total,
    gap,
    fromGap: Math.min(Math.max(0, spent - capacity), Math.max(0, gap - offTask)),
    overtime: Math.max(0, spent + offTask - total),
  };
}

/**
 * Collects everything the sprint dashboard renders, with all totals computed live.
 * @param {number|string} sprintId Sprint id.
 * @param {string} lang Language code.
 * @returns {Object|null} Sprint, tasks, ritual and unrelated entries, totals and the hour balance, or null when the sprint is missing.
 */
function getSprintSummary(sprintId, lang) {
  const sprint = getSprintById(sprintId, lang);
  if (!sprint) return null;
  const tasks = taskService.getTasksWithStatsForSprint(sprintId);
  const offTaskEntries = getUnrelatedEntries(sprintId);
  const ritualEntries = offTaskEntries.filter((entry) => entry.kind === 'ritual');
  const unrelatedEntries = offTaskEntries.filter((entry) => entry.kind !== 'ritual');
  const spent = tasks.reduce((sum, task) => sum + task.spent_minutes, 0);
  const ritual = sumMinutes(ritualEntries);
  const unrelated = sumMinutes(unrelatedEntries);
  const workingDays = workingDaysBetween(sprint.start_date, sprint.end_date, sprint.leave_days);
  return {
    sprint,
    tasks,
    ritualEntries,
    unrelatedEntries,
    sumEstimateMinutes: tasks.reduce((sum, task) => sum + task.estimate_minutes, 0),
    sumSpentMinutes: spent,
    sumAiGainMinutes: tasks.reduce((sum, task) => sum + task.ai_gain_minutes, 0),
    sumUnrelatedMinutes: unrelated,
    sumRitualMinutes: ritual,
    balance: balanceSprint({
      capacity: sprint.capacity_minutes,
      fullTime: workingDays * HOURS_PER_FULL_DAY * 60,
      spent,
      offTask: ritual + unrelated,
    }),
  };
}

module.exports = {
  createSprint,
  updateSprint,
  getSprintById,
  deleteSprint,
  getAllSprints,
  getUnrelatedEntries,
  countSprintChildren,
  balanceSprint,
  getSprintSummary,
  displayName,
};
