---
applyTo: "**"
description: "Logging this app's effort into Jira through the eteration agent gateway MCP."
---

# Jira worklog — VS Code

Rules and the day-to-worklog mapping: [docs/jira-worklog.md](../../docs/jira-worklog.md).
This file only covers how VS Code connects.

The server is `jira-mcp-server` in [.vscode/mcp.json](../../.vscode/mcp.json), committed
and secret-free: the two credential headers come from `${input:…}` entries marked
`"password": true`, so VS Code prompts once and keeps the values in its own secret
storage. Nothing to fill in by hand, and nothing to git-ignore.

`envFile` is stdio-only, so an HTTP server cannot read `.env` here — the `${input:…}`
prompt is the mechanism, not a workaround. `scripts/jira-headers.js` belongs to Claude
Code and is not used by VS Code.

If the prompt does not appear, restart the server from **MCP: List Servers** in the
Command Palette.
