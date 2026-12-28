const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

// Stand in for the real database so the tests never touch data/sprintlog.db.
const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync(path.join(__dirname, '../src/db/schema.sql'), 'utf8'));
require.cache[require.resolve('../src/db')] = { exports: db };

const sprintService = require('../src/services/sprintService');
const taskService = require('../src/services/taskService');
const entryService = require('../src/services/entryService');

const sprintId = sprintService.createSprint({ start_date: '2026-07-27', end_date: '2026-08-07', capacity_hours: '60' });
const first = taskService.createTask(sprintId, { project_no: '1', title: 'A', estimate_hours: '40' });
const second = taskService.createTask(sprintId, { project_no: '2', title: 'B', estimate_hours: '32' });

/** Logs an entry through the same path as the form. */
function log(fields) {
  return entryService.createEntry(sprintId, { entry_date: '2026-07-28', kind: 'work', ...fields });
}

test('a ritual never belongs to a task', () => {
  const result = log({ kind: 'ritual', task_id: String(first), duration_hours: '2' });
  assert.equal(result.taskId, null);
  assert.equal(taskService.getTaskWithStats(first).spent_minutes, 0);
});

test('list and dashboard agree on planned, spent and gained minutes', () => {
  log({ task_id: String(first), duration_hours: '50', ai_used: 'on', ai_without_hours: '60' });
  log({ task_id: String(second), duration_hours: '10' });
  log({ kind: 'meeting', duration_hours: '3' });

  const [listed] = sprintService.getAllSprints('tr');
  const summary = sprintService.getSprintSummary(sprintId, 'tr');
  assert.equal(listed.sum_estimate_minutes, 72 * 60);
  assert.equal(listed.sum_spent_minutes, 60 * 60);
  assert.equal(listed.sum_ai_gain_minutes, 10 * 60);
  assert.equal(summary.sumEstimateMinutes, listed.sum_estimate_minutes);
  assert.equal(summary.sumSpentMinutes, listed.sum_spent_minutes);
  assert.equal(summary.sumAiGainMinutes, listed.sum_ai_gain_minutes);
  assert.equal(summary.sumUnrelatedMinutes, 3 * 60);
  assert.equal(summary.sumRitualMinutes, 2 * 60);
  assert.deepEqual([summary.ritualEntries.length, summary.unrelatedEntries.length], [1, 1]);
});

test('takes hours past the capacity from the gap before calling them overtime', () => {
  const base = { capacity: 60, fullTime: 80, spent: 65 };
  assert.deepEqual(sprintService.balanceSprint({ ...base, offTask: 15 }), { total: 80, gap: 20, fromGap: 5, overtime: 0 });
  assert.deepEqual(sprintService.balanceSprint({ ...base, offTask: 20 }), { total: 80, gap: 20, fromGap: 0, overtime: 5 });
  assert.deepEqual(sprintService.balanceSprint({ capacity: 90, fullTime: 80, spent: 0, offTask: 0 }), { total: 90, gap: 0, fromGap: 0, overtime: 0 });
});

test('an AI entry needs a gain', () => {
  const ai = { task_id: String(first), duration_hours: '8', ai_used: 'on' };
  assert.throws(() => log({ ...ai, ai_without_hours: '8' }), /ai_no_gain/);
  assert.throws(() => log({ ...ai, ai_without_hours: '0' }), /ai_without_required/);
});

test('leave shortens the sprint, and the gap follows the dates for any capacity', () => {
  const form = { start_date: '2026-08-10', end_date: '2026-08-21' };
  const gapHours = (fields) => {
    const id = sprintService.createSprint({ ...form, ...fields });
    return sprintService.getSprintSummary(id, 'tr').balance.gap / 60;
  };
  assert.equal(gapHours({ capacity_hours: '60' }), 20);
  assert.equal(gapHours({ capacity_hours: '40' }), 40);
  assert.equal(gapHours({ capacity_hours: '54', leave_days: '1' }), 18);
  assert.equal(gapHours({ capacity_hours: '30', end_date: '2026-08-14' }), 10);
  assert.equal(gapHours({ capacity_hours: '57', leave_days: '0.5' }), 19);
  assert.throws(() => gapHours({ capacity_hours: '60', leave_days: '11' }), /leave_too_long/);
  assert.throws(() => gapHours({ capacity_hours: '60', leave_days: '-1' }), /leave_invalid/);
});
