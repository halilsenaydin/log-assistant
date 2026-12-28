/**
 * Duration and date helpers shared by the Express app and the browser scripts.
 * Loaded with `require` on the server and as `window.timeUtils` in the browser,
 * so both sides format effort exactly the same way.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.timeUtils = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HOURS_PER_WEEKDAY = 6;
  var HOURS_PER_FULL_DAY = 8;

  var MONTHS = {
    tr: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  };

  /**
   * Formats a duration as a short human label, e.g. `1s 30dk` (tr) or `1h 30m` (en).
   * @param {number} totalMinutes Duration in minutes; may be negative.
   * @param {string} [lang='tr'] Language code, `tr` or `en`.
   * @returns {string} Localized duration label.
   */
  function minutesToLabel(totalMinutes, lang) {
    var sign = totalMinutes < 0 ? '-' : '';
    var abs = Math.round(Math.abs(totalMinutes));
    var hours = Math.floor(abs / 60);
    var minutes = abs % 60;
    var hourSuffix = lang === 'en' ? 'h' : 's';
    var minuteSuffix = lang === 'en' ? 'm' : 'dk';
    if (hours === 0 && minutes === 0) return '0' + minuteSuffix;
    if (hours === 0) return sign + minutes + minuteSuffix;
    if (minutes === 0) return sign + hours + hourSuffix;
    return sign + hours + hourSuffix + ' ' + minutes + minuteSuffix;
  }

  /**
   * Formats a duration the way Jira worklogs expect it (`30m`, `1h 30m`, `7h`),
   * regardless of the interface language.
   * @param {number} totalMinutes Duration in minutes.
   * @returns {string} Jira-style duration.
   */
  function formatWorklogDuration(totalMinutes) {
    return minutesToLabel(totalMinutes, 'en');
  }

  /**
   * Converts separate hour and minute form fields into total minutes.
   * @param {string|number} hoursValue Hours field value.
   * @param {string|number} minutesValue Minutes field value.
   * @returns {number} Total minutes, never negative.
   */
  function parseHoursMinutesToMinutes(hoursValue, minutesValue) {
    var hours = Math.max(0, parseInt(hoursValue, 10) || 0);
    var minutes = Math.max(0, parseInt(minutesValue, 10) || 0);
    return hours * 60 + minutes;
  }

  /**
   * Splits a duration into hour and minute parts for form fields.
   * @param {number} totalMinutes Duration in minutes.
   * @returns {{hours: number, minutes: number}} Hour and minute parts.
   */
  function splitMinutes(totalMinutes) {
    var abs = Math.max(0, Math.round(totalMinutes || 0));
    return { hours: Math.floor(abs / 60), minutes: abs % 60 };
  }

  /**
   * Converts minutes to decimal hours, the unit used in the CSV export.
   * @param {number} totalMinutes Duration in minutes.
   * @param {number} [decimals=2] Decimal places to keep.
   * @returns {number} Duration in hours.
   */
  function minutesToDecimalHours(totalMinutes, decimals) {
    var factor = Math.pow(10, decimals === undefined ? 2 : decimals);
    return Math.round((totalMinutes / 60) * factor) / factor;
  }

  /**
   * Counts weekdays in an inclusive date range.
   * @param {string} startISO Start date as `YYYY-MM-DD`.
   * @param {string} endISO End date as `YYYY-MM-DD`.
   * @returns {number} Number of Mon–Fri days, 0 for an invalid or reversed range.
   */
  function weekdayCountBetween(startISO, endISO) {
    var current = new Date(startISO + 'T00:00:00Z');
    var end = new Date(endISO + 'T00:00:00Z');
    if (isNaN(current.getTime()) || isNaN(end.getTime()) || current > end) return 0;
    var count = 0;
    while (current <= end) {
      var day = current.getUTCDay();
      if (day !== 0 && day !== 6) count++;
      current.setUTCDate(current.getUTCDate() + 1);
    }
    return count;
  }

  /**
   * Counts the weekdays actually worked in an inclusive date range.
   * @param {string} startISO Start date as `YYYY-MM-DD`.
   * @param {string} endISO End date as `YYYY-MM-DD`.
   * @param {number} leaveDays Days of leave or holiday; may be fractional.
   * @returns {number} Working days, never negative.
   */
  function workingDaysBetween(startISO, endISO, leaveDays) {
    return Math.max(0, weekdayCountBetween(startISO, endISO) - leaveDays);
  }

  /**
   * Suggests a sprint capacity from the weekdays it spans.
   * @param {string} startISO Start date as `YYYY-MM-DD`.
   * @param {string} endISO End date as `YYYY-MM-DD`.
   * @param {number} [hoursPerWeekday=6] Effort hours available per weekday.
   * @returns {number} Suggested capacity in minutes.
   */
  function suggestedCapacityMinutes(startISO, endISO, hoursPerWeekday) {
    var hours = hoursPerWeekday === undefined ? HOURS_PER_WEEKDAY : hoursPerWeekday;
    return weekdayCountBetween(startISO, endISO) * hours * 60;
  }

  /**
   * Formats a date as `3 Ağu 2026` (tr) or `3 Aug 2026` (en).
   * @param {string} iso Date as `YYYY-MM-DD`.
   * @param {string} [lang='tr'] Language code, `tr` or `en`.
   * @returns {string} Formatted date.
   */
  function formatDate(iso, lang) {
    var months = MONTHS[lang] || MONTHS.tr;
    var parts = iso.split('-').map(Number);
    return parts[2] + ' ' + months[parts[1] - 1] + ' ' + parts[0];
  }

  /**
   * Formats a date range, collapsing the year when both dates share it.
   * @param {string} startISO Start date as `YYYY-MM-DD`.
   * @param {string} endISO End date as `YYYY-MM-DD`.
   * @param {string} [lang='tr'] Language code, `tr` or `en`.
   * @returns {string} Formatted range, e.g. `27 Tem – 7 Ağu 2026`.
   */
  function formatDateRange(startISO, endISO, lang) {
    var months = MONTHS[lang] || MONTHS.tr;
    var start = startISO.split('-').map(Number);
    var end = endISO.split('-').map(Number);
    if (start[0] !== end[0]) {
      return formatDate(startISO, lang) + ' – ' + formatDate(endISO, lang);
    }
    return start[2] + ' ' + months[start[1] - 1] + ' – ' + end[2] + ' ' + months[end[1] - 1] + ' ' + end[0];
  }

  return {
    HOURS_PER_WEEKDAY: HOURS_PER_WEEKDAY,
    HOURS_PER_FULL_DAY: HOURS_PER_FULL_DAY,
    minutesToLabel: minutesToLabel,
    formatWorklogDuration: formatWorklogDuration,
    parseHoursMinutesToMinutes: parseHoursMinutesToMinutes,
    splitMinutes: splitMinutes,
    minutesToDecimalHours: minutesToDecimalHours,
    weekdayCountBetween: weekdayCountBetween,
    workingDaysBetween: workingDaysBetween,
    suggestedCapacityMinutes: suggestedCapacityMinutes,
    formatDate: formatDate,
    formatDateRange: formatDateRange,
  };
});
