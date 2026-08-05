const path = require('node:path');
const express = require('express');
const timeUtils = require('./shared/time-utils');
const { t, resolveLang } = require('./i18n');

const sprintsRouter = require('./routes/sprints');
const tasksRouter = require('./routes/tasks');
const entriesRouter = require('./routes/entries');
const langRouter = require('./routes/lang');

const app = express();

app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/js/shared', express.static(path.join(__dirname, 'shared')));

Object.assign(app.locals, timeUtils);

app.use((req, res, next) => {
  req.lang = resolveLang(req);
  res.locals.lang = req.lang;
  res.locals.t = (key, vars) => t(req.lang, key, vars);
  res.locals.minutesToLabel = (minutes) => timeUtils.minutesToLabel(minutes, req.lang);
  res.locals.formatDate = (iso) => timeUtils.formatDate(iso, req.lang);
  res.locals.formatDateRange = (start, end) => timeUtils.formatDateRange(start, end, req.lang);
  next();
});

app.get('/', (req, res) => res.redirect('/sprints'));

app.use('/lang', langRouter);
app.use('/sprints', sprintsRouter);
app.use('/tasks', tasksRouter);
app.use('/', entriesRouter);

app.use((req, res) => {
  res.status(404).render('errors/404');
});

app.use((err, req, res, next) => {
  console.error(err);
  const lang = req.lang || 'tr';
  res.status(500).send(t(lang, 'common.server_error', { message: err.message }));
});

module.exports = app;
