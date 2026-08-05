const express = require('express');
const taskService = require('../services/taskService');
const sprintService = require('../services/sprintService');
const entryService = require('../services/entryService');
const { renderValidationError } = require('../utils/validation');

const router = express.Router();

/** GET /tasks/:id — task summary with its day-by-day log. */
router.get('/:id', (req, res) => {
  const task = taskService.getTaskWithStats(req.params.id);
  if (!task) return res.status(404).render('errors/404');
  const sprint = sprintService.getSprintById(task.sprint_id, req.lang);
  const tasks = taskService.getTasksWithStatsForSprint(task.sprint_id);
  const dayGroups = entryService.getEntriesGroupedByDate(req.params.id);
  res.render('tasks/detail', { title: task.title, task, sprint, tasks, dayGroups, errors: [], values: {} });
});

/** GET /tasks/:id/edit — task form filled with current values. */
router.get('/:id/edit', (req, res) => {
  const task = taskService.getTaskById(req.params.id);
  if (!task) return res.status(404).render('errors/404');
  const sprint = sprintService.getSprintById(task.sprint_id, req.lang);
  res.render('tasks/form', { title: res.locals.t('tasks.edit_title'), sprint, task, errors: [], values: task });
});

/** POST /tasks/:id — update a task. */
router.post('/:id', (req, res) => {
  const task = taskService.getTaskById(req.params.id);
  if (!task) return res.status(404).render('errors/404');
  try {
    taskService.updateTask(req.params.id, req.body);
    res.redirect(`/tasks/${req.params.id}`);
  } catch (err) {
    renderValidationError(err, res, 'tasks/form', {
      title: res.locals.t('tasks.edit_title'),
      sprint: sprintService.getSprintById(task.sprint_id, req.lang),
      task,
      values: req.body,
    });
  }
});

/** GET /tasks/:id/delete — confirmation page listing what the delete removes. */
router.get('/:id/delete', (req, res) => {
  const task = taskService.getTaskById(req.params.id);
  if (!task) return res.status(404).render('errors/404');
  const { count, minutes } = taskService.countTaskEntries(req.params.id);
  const message =
    count === 0
      ? res.locals.t('tasks.delete_empty')
      : res.locals.t('tasks.delete_confirm', { count, duration: res.locals.minutesToLabel(minutes) });
  res.render('shared/confirmDelete', {
    title: res.locals.t('tasks.delete_title'),
    message,
    postUrl: `/tasks/${req.params.id}/delete`,
    cancelUrl: `/tasks/${req.params.id}`,
  });
});

/** POST /tasks/:id/delete — delete a task with its entries. */
router.post('/:id/delete', (req, res) => {
  const task = taskService.getTaskById(req.params.id);
  if (!task) return res.status(404).render('errors/404');
  taskService.deleteTask(req.params.id);
  res.redirect(`/sprints/${task.sprint_id}`);
});

module.exports = router;
