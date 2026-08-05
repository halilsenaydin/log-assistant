const express = require('express');
const entryService = require('../services/entryService');
const taskService = require('../services/taskService');
const sprintService = require('../services/sprintService');
const { renderValidationError } = require('../utils/validation');

const router = express.Router();

/** GET /entries/:id/edit — entry form filled with current values. */
router.get('/entries/:id/edit', (req, res) => {
  const entry = entryService.getEntryById(req.params.id);
  if (!entry) return res.status(404).render('errors/404');
  res.render('entries/edit', {
    title: res.locals.t('entries.edit_title'),
    sprint: sprintService.getSprintById(entry.sprint_id, req.lang),
    tasks: taskService.getTasksWithStatsForSprint(entry.sprint_id),
    entry,
    formAction: `/entries/${entry.id}`,
    errors: [],
    values: entryService.toFormValues(entry),
  });
});

/** POST /entries/:id — update an entry. */
router.post('/entries/:id', (req, res) => {
  const entry = entryService.getEntryById(req.params.id);
  if (!entry) return res.status(404).render('errors/404');
  try {
    const result = entryService.updateEntry(req.params.id, req.body);
    res.redirect(result.taskId ? `/tasks/${result.taskId}` : `/sprints/${result.sprintId}`);
  } catch (err) {
    renderValidationError(err, res, 'entries/edit', {
      title: res.locals.t('entries.edit_title'),
      sprint: sprintService.getSprintById(entry.sprint_id, req.lang),
      tasks: taskService.getTasksWithStatsForSprint(entry.sprint_id),
      entry,
      formAction: `/entries/${entry.id}`,
      values: req.body,
    });
  }
});

/** POST /entries/:id/delete — delete an entry and return to its task or sprint. */
router.post('/entries/:id/delete', (req, res) => {
  const entry = entryService.deleteEntry(req.params.id);
  if (!entry) return res.status(404).render('errors/404');
  res.redirect(entry.task_id ? `/tasks/${entry.task_id}` : `/sprints/${entry.sprint_id}`);
});

module.exports = router;
