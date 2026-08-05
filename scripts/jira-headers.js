#!/usr/bin/env node
/**
 * Prints the Jira MCP request headers as JSON on stdout.
 *
 * Claude Code runs this as the `headersHelper` of the `jira` server in
 * .mcp.json and merges the output into the connection headers, so the token
 * lives only in the git-ignored .env file and never in a config file, a
 * transcript or a log. Values are never printed to stderr.
 */
const fs = require('node:fs');
const path = require('node:path');

const REQUIRED = {
  Authorization: 'JIRA_AUTHORIZATION',
  'X-Atlassian-Jira-Personal-Access-Token': 'JIRA_PERSONAL_ACCESS_TOKEN',
  'X-Atlassian-Jira-Url': 'JIRA_URL',
};

/**
 * Reads `KEY=value` pairs from a .env file, ignoring blanks and comments.
 * @param {string} filePath Absolute path to the .env file.
 * @returns {Object<string, string>} Parsed values, empty when the file is missing.
 */
function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const values = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/i);
    if (!match) continue;
    values[match[1]] = match[2].trim().replace(/^["']|["']$/g, '');
  }
  return values;
}

/**
 * Builds the header map, preferring real environment variables over .env.
 * @returns {Object<string, string>} Header name to value.
 * @throws {Error} When a credential is missing; the message names the key only.
 */
function buildHeaders() {
  const projectDir = process.env.CLAUDE_PROJECT_DIR || path.join(__dirname, '..');
  const fromFile = readEnvFile(path.join(projectDir, '.env'));
  const headers = {};
  const missing = [];

  for (const [header, key] of Object.entries(REQUIRED)) {
    const value = process.env[key] || fromFile[key];
    if (!value) missing.push(key);
    else headers[header] = value;
  }

  if (missing.length) {
    throw new Error(`missing ${missing.join(', ')} in .env or environment`);
  }
  return headers;
}

try {
  process.stdout.write(JSON.stringify(buildHeaders()));
} catch (err) {
  process.stderr.write(`jira-headers: ${err.message}\n`);
  process.exit(1);
}
