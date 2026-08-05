const { minutesToDecimalHours } = require('../shared/time-utils');
const { t } = require('../i18n');

/** Byte order mark, without which Excel reads the UTF-8 export as Latin-1. */
const BOM = String.fromCharCode(0xfeff);

/**
 * Quotes a CSV field when it contains a separator, quote or line break.
 * @param {*} value Field value.
 * @returns {string} CSV-safe field.
 */
function escapeCsvField(value) {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Builds the per-task effort export in decimal hours.
 * @param {Array<Object>} tasks Tasks with stats.
 * @param {string} lang Language code for the header row.
 * @returns {string} CSV document.
 */
function buildSprintCsv(tasks, lang) {
  const header = [t(lang, 'csv.header_task'), t(lang, 'csv.header_spent'), t(lang, 'csv.header_ai_gain')];
  const lines = [header.join(',')];
  for (const task of tasks) {
    const row = [
      task.title,
      minutesToDecimalHours(task.spent_minutes),
      minutesToDecimalHours(task.ai_gain_minutes),
    ].map(escapeCsvField);
    lines.push(row.join(','));
  }
  return BOM + lines.join('\r\n') + '\r\n';
}

module.exports = { buildSprintCsv };
