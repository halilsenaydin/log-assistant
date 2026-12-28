const express = require('express');
const sprintService = require('../services/sprintService');
const taskService = require('../services/taskService');
const entryService = require('../services/entryService');
const csvService = require('../services/csvService');
const { renderValidationError } = require('../utils/validation');

const router = express.Router();

/** GET /sprints — all sprints with their planned and spent effort. */
router.get('/', (req, res) => {
  const sprints = sprintService.getAllSprints(req.lang);
  res.render('sprints/list', { title: res.locals.t('sprints.list_title'), sprints });
});

/** GET /sprints/new — empty sprint form. */
router.get('/new', (req, res) => {
  res.render('sprints/form', { title: res.locals.t('sprints.new_title'), sprint: null, errors: [], values: {} });
});

/** POST /sprints — create a sprint. */
router.post('/', (req, res) => {
  try {
    const id = sprintService.createSprint(req.body);
    res.redirect(`/sprints/${id}`);
  } catch (err) {
    renderValidationError(err, res, 'sprints/form', {
      title: res.locals.t('sprints.new_title'),
      sprint: null,
      values: req.body,
    });
  }
});

/** GET /sprints/:id — sprint dashboard. */
router.get('/:id', (req, res) => {
  const summary = sprintService.getSprintSummary(req.params.id, req.lang);
  if (!summary) return res.status(404).render('errors/404');
  const dayGroups = entryService.getSprintEntriesGroupedByDate(req.params.id);
  res.render('sprints/dashboard', { title: summary.sprint.display_name, ...summary, dayGroups });
});

/** GET /sprints/:id/edit — sprint form filled with current values. */
router.get('/:id/edit', (req, res) => {
  const sprint = sprintService.getSprintById(req.params.id, req.lang);
  if (!sprint) return res.status(404).render('errors/404');
  res.render('sprints/form', { title: res.locals.t('sprints.edit_title'), sprint, errors: [], values: sprint });
});

/** POST /sprints/:id — update a sprint. */
router.post('/:id', (req, res) => {
  try {
    sprintService.updateSprint(req.params.id, req.body);
    res.redirect(`/sprints/${req.params.id}`);
  } catch (err) {
    renderValidationError(err, res, 'sprints/form', {
      title: res.locals.t('sprints.edit_title'),
      sprint: sprintService.getSprintById(req.params.id, req.lang),
      values: req.body,
    });
  }
});

/** GET /sprints/:id/delete — confirmation page listing what the delete removes. */
router.get('/:id/delete', (req, res) => {
  const sprint = sprintService.getSprintById(req.params.id, req.lang);
  if (!sprint) return res.status(404).render('errors/404');
  const { taskCount, entryCount, entryMinutes } = sprintService.countSprintChildren(req.params.id);
  const message =
    taskCount === 0 && entryCount === 0
      ? res.locals.t('sprints.delete_empty')
      : res.locals.t('sprints.delete_confirm', {
          taskCount,
          entryCount,
          duration: res.locals.minutesToLabel(entryMinutes),
        });
  res.render('shared/confirmDelete', {
    title: res.locals.t('sprints.delete_title'),
    message,
    postUrl: `/sprints/${req.params.id}/delete`,
    cancelUrl: `/sprints/${req.params.id}`,
  });
});

/** POST /sprints/:id/delete — delete a sprint with its tasks and entries. */
router.post('/:id/delete', (req, res) => {
  sprintService.deleteSprint(req.params.id);
  res.redirect('/sprints');
});

/** GET /sprints/:id/export.csv — per-task effort export for the spreadsheet. */
router.get('/:id/export.csv', (req, res) => {
  const summary = sprintService.getSprintSummary(req.params.id, req.lang);
  if (!summary) return res.status(404).render('errors/404');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="sprint-${req.params.id}-efor.csv"`);
  res.send(csvService.buildSprintCsv(summary.tasks, req.lang));
});

/** GET /sprints/:sprintId/tasks/new — empty task form. */
router.get('/:sprintId/tasks/new', (req, res) => {
  const sprint = sprintService.getSprintById(req.params.sprintId, req.lang);
  if (!sprint) return res.status(404).render('errors/404');
  res.render('tasks/form', { title: res.locals.t('tasks.new_title'), sprint, task: null, errors: [], values: {} });
});

/** POST /sprints/:sprintId/tasks — create a task in the sprint. */
router.post('/:sprintId/tasks', (req, res) => {
  const sprint = sprintService.getSprintById(req.params.sprintId, req.lang);
  if (!sprint) return res.status(404).render('errors/404');
  try {
    const id = taskService.createTask(req.params.sprintId, req.body);
    res.redirect(`/tasks/${id}`);
  } catch (err) {
    renderValidationError(err, res, 'tasks/form', {
      title: res.locals.t('tasks.new_title'),
      sprint,
      task: null,
      values: req.body,
    });
  }
});

/** POST /sprints/:sprintId/entries — log an entry, related to a task or not. */
router.post('/:sprintId/entries', (req, res) => {
  const sprint = sprintService.getSprintById(req.params.sprintId, req.lang);
  if (!sprint) return res.status(404).render('errors/404');
  try {
    const result = entryService.createEntry(req.params.sprintId, req.body);
    res.redirect(result.taskId ? `/tasks/${result.taskId}` : `/sprints/${result.sprintId}`);
  } catch (err) {
    renderValidationError(err, res, 'entries/edit', {
      title: res.locals.t('entries.add_title'),
      sprint,
      tasks: taskService.getTasksWithStatsForSprint(req.params.sprintId),
      entry: null,
      formAction: `/sprints/${req.params.sprintId}/entries`,
      values: req.body,
    });
  }
});

module.exports = router;
