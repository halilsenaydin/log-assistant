const tr = require('./locales/tr.json');
const en = require('./locales/en.json');

const DICTS = { tr, en };
const DEFAULT_LANG = 'tr';
const SUPPORTED_LANGS = ['tr', 'en'];

/**
 * Walks a dotted key such as `sprints.list_title` through a dictionary.
 * @param {Object} dict Language dictionary.
 * @param {string} key Dotted lookup key.
 * @returns {*} The value, or undefined when the key is missing.
 */
function resolvePath(dict, key) {
  return key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), dict);
}

/**
 * Replaces `{{name}}` placeholders in a translated string.
 * @param {string} str Translated string.
 * @param {Object} [vars] Values by placeholder name.
 * @returns {string} Interpolated string.
 */
function interpolate(str, vars) {
  if (!vars) return str;
  return str.replace(/\{\{(\w+)\}\}/g, (match, name) => (vars[name] !== undefined ? String(vars[name]) : match));
}

/**
 * Translates a key, falling back to Turkish and then to the key itself.
 * @param {string} lang Language code.
 * @param {string} key Dotted lookup key.
 * @param {Object} [vars] Placeholder values.
 * @returns {string} Translated text.
 */
function t(lang, key, vars) {
  const dict = DICTS[lang] || DICTS[DEFAULT_LANG];
  let raw = resolvePath(dict, key);
  if (raw === undefined && lang !== DEFAULT_LANG) {
    raw = resolvePath(DICTS[DEFAULT_LANG], key);
  }
  if (raw === undefined) {
    console.warn(`[i18n] missing key "${key}"`);
    return key;
  }
  return interpolate(raw, vars);
}

/**
 * Picks the language from the saved cookie, then the Accept-Language header.
 * @param {import('express').Request} req Incoming request.
 * @returns {string} Language code.
 */
function resolveLang(req) {
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)lang=([^;]+)/);
  const fromCookie = match ? decodeURIComponent(match[1]) : null;
  if (SUPPORTED_LANGS.includes(fromCookie)) return fromCookie;

  const acceptLanguage = (req.headers['accept-language'] || '').toLowerCase();
  if (acceptLanguage.startsWith('en')) return 'en';
  return DEFAULT_LANG;
}

module.exports = { t, resolveLang, SUPPORTED_LANGS, DEFAULT_LANG };
