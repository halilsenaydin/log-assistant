const db = require('../db');
const { ValidationError, requireNonEmptyString } = require('../utils/validation');

const STATS_SELECT = `
  SELECT t.id, t.sprint_id, t.project_no, t.title, t.estimate_minutes, t.created_at,
    COALESCE(SUM(e.duration_minutes), 0) AS spent_minutes,
    COALESCE(SUM(CASE WHEN e.ai_used = 1 THEN e.ai_without_minutes - e.duration_minutes ELSE 0 END), 0) AS ai_gain_minutes
  FROM tasks t
  LEFT JOIN entries e ON e.task_id = t.id
`;

/**
 * Validates a submitted task form.
 * @param {Object} input Form body.
 * @returns {{project_no: string, title: string, estimate_minutes: number}} Clean values.
 * @throws {ValidationError} When any field is invalid.
 */
function validateTaskInput(input) {
  const errors = [];
  const project_no = requireNonEmptyString(input.project_no, 'validation.project_no_required', errors);
  const title = requireNonEmptyString(input.title, 'validation.title_required', errors);
  const estimateHours = parseFloat(input.estimate_hours);
  let estimate_minutes = 0;
  if (Number.isNaN(estimateHours) || estimateHours < 0) {
    errors.push({ key: 'validation.estimate_negative' });
  } else {
    estimate_minutes = Math.round(estimateHours * 60);
  }
  if (errors.length) throw new ValidationError(errors);
  return { project_no, title, estimate_minutes };
}

/**
 * Derives the effort figures the dashboard shows for a task.
 * The no-AI equivalent is what the work would have cost without AI, which is
 * what the original estimate was made against.
 * @param {Object} task Task row including `spent_minutes` and `ai_gain_minutes`.
 * @returns {Object} Task with `without_ai_equivalent_minutes` and `estimate_variance_minutes`.
 */
function withStats(task) {
  const without_ai_equivalent_minutes = task.spent_minutes + task.ai_gain_minutes;
  return {
    ...task,
    without_ai_equivalent_minutes,
    estimate_variance_minutes: task.estimate_minutes - without_ai_equivalent_minutes,
  };
}

/**
 * Stores a new task.
 * @param {number|string} sprintId Owning sprint.
 * @param {Object} input Form body.
 * @returns {number} New task id.
 * @throws {ValidationError} When the form is invalid.
 */
function createTask(sprintId, input) {
  const data = validateTaskInput(input);
  const result = db
    .prepare('INSERT INTO tasks (sprint_id, project_no, title, estimate_minutes) VALUES (?, ?, ?, ?)')
    .run(sprintId, data.project_no, data.title, data.estimate_minutes);
  return result.lastInsertRowid;
}

/**
 * Overwrites an existing task.
 * @param {number|string} taskId Task to update.
 * @param {Object} input Form body.
 * @returns {void}
 * @throws {ValidationError} When the form is invalid.
 */
function updateTask(taskId, input) {
  const data = validateTaskInput(input);
  db.prepare('UPDATE tasks SET project_no = ?, title = ?, estimate_minutes = ? WHERE id = ?').run(
    data.project_no,
    data.title,
    data.estimate_minutes,
    taskId
  );
}

/**
 * Reads a task without its computed effort figures.
 * @param {number|string} taskId Task id.
 * @returns {Object|null} The task row, or null when it does not exist.
 */
function getTaskById(taskId) {
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId) || null;
}

/**
 * Deletes a task and, through the schema's cascade, its entries.
 * @param {number|string} taskId Task id.
 * @returns {void}
 */
function deleteTask(taskId) {
  db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
}

/**
 * Counts what deleting a task would take with it.
 * @param {number|string} taskId Task id.
 * @returns {{count: number, minutes: number}} Entry count and total logged minutes.
 */
function countTaskEntries(taskId) {
  const row = db
    .prepare('SELECT COUNT(*) AS count, COALESCE(SUM(duration_minutes), 0) AS minutes FROM entries WHERE task_id = ?')
    .get(taskId);
  return { count: row.count, minutes: row.minutes };
}

/**
 * Reads a sprint's tasks with live effort figures.
 * @param {number|string} sprintId Sprint id.
 * @returns {Array<Object>} Tasks in creation order.
 */
function getTasksWithStatsForSprint(sprintId) {
  const rows = db
    .prepare(`${STATS_SELECT} WHERE t.sprint_id = ? GROUP BY t.id ORDER BY t.created_at ASC, t.id ASC`)
    .all(sprintId);
  return rows.map(withStats);
}

/**
 * Reads one task with live effort figures.
 * @param {number|string} taskId Task id.
 * @returns {Object|null} The task with stats, or null when it does not exist.
 */
function getTaskWithStats(taskId) {
  const row = db.prepare(`${STATS_SELECT} WHERE t.id = ? GROUP BY t.id`).get(taskId);
  return row ? withStats(row) : null;
}

module.exports = {
  createTask,
  updateTask,
  getTaskById,
  deleteTask,
  countTaskEntries,
  getTasksWithStatsForSprint,
  getTaskWithStats,
};
