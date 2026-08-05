/** Aggregated user input errors, carrying i18n keys instead of ready messages. */
class ValidationError extends Error {
  /**
   * @param {Array<{key: string, vars?: Object}>} errors Failed checks in input order.
   */
  constructor(errors) {
    super(errors.map((e) => e.key).join('; '));
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

/**
 * Reads a required text field.
 * @param {*} value Raw field value.
 * @param {string} errorKey i18n key to report when the field is empty.
 * @param {Array<{key: string, vars?: Object}>} errors Collector to push failures into.
 * @returns {string} Trimmed value, or an empty string when invalid.
 */
function requireNonEmptyString(value, errorKey, errors) {
  if (!value || !String(value).trim()) {
    errors.push({ key: errorKey });
    return '';
  }
  return String(value).trim();
}

/**
 * Reads a required `YYYY-MM-DD` date field.
 * @param {*} value Raw field value.
 * @param {string} errorKey i18n key to report when the date is missing or malformed.
 * @param {Array<{key: string, vars?: Object}>} errors Collector to push failures into.
 * @returns {string} The date, or an empty string when invalid.
 */
function requireISODate(value, errorKey, errors) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    errors.push({ key: errorKey });
    return '';
  }
  return value;
}

/**
 * Re-renders a form with translated validation messages.
 * Rethrows anything that is not a ValidationError so real failures still reach
 * the error handler in app.js.
 * @param {Error} err Error thrown by a service.
 * @param {import('express').Response} res Response to render on.
 * @param {string} view Pug view to re-render.
 * @param {Object} locals View locals, including the submitted `values`.
 * @returns {void}
 */
function renderValidationError(err, res, view, locals) {
  if (!(err instanceof ValidationError)) throw err;
  res.status(400).render(view, {
    ...locals,
    errors: err.errors.map((e) => res.locals.t(e.key, e.vars)),
  });
}

module.exports = {
  ValidationError,
  requireNonEmptyString,
  requireISODate,
  renderValidationError,
};
