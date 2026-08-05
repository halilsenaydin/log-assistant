---
name: jira-worklog
description: "Use when logging effort from the Sprint Efor Takip app into Jira, or for any Jira read/write in this project through the eteration agent gateway MCP. Covers the VPN prerequisite, the credential rules and the day-to-worklog mapping."
---

# Jira worklog — Claude Code

Read [docs/jira-worklog.md](../../../docs/jira-worklog.md) first: it holds the rules (VPN
prerequisite, one worklog per day, never open `.env`) and the `scripts/day-log.js` flow
that turns a date into the worklog fields. This file only covers how Claude Code
connects.

## Connection

The `jira` server in [.mcp.json](../../../.mcp.json) is project-scoped and secret-free.
Its `headersHelper`, [scripts/jira-headers.js](../../../scripts/jira-headers.js), is run
by Claude Code at connect time; its stdout JSON becomes the request headers. The script
reads `.env` keys `JIRA_AUTHORIZATION`, `JIRA_PERSONAL_ACCESS_TOKEN`, `JIRA_URL` (real
environment variables win) and prints nothing else — its error messages name a missing
key without its value.

Claude Code has no interactive credential prompt, so the helper is what keeps the token
out of both the config file and the transcript. Never bypass it by putting values in
`.mcp.json`. After editing `.env`, reconnect from `/mcp` — the helper runs once per
connection.

`✘ Failed to connect` with the VPN up usually means a missing `.env` key: run the helper
through a wrapper that prints key names only.

## Tools

The `mcp__jira__*` tool list has not been read yet — the first successful run happened on
another machine. Read it from `/mcp` during the next VPN-connected session and record it
here. Do not guess tool names.
