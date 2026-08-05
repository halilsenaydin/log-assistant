# Sprint Effort Log

A local dashboard for tracking how a sprint's time is actually spent, and for pushing that
record into Jira as worklogs without retyping it.

Effort is entered per day: a duration, whether it was work or a meeting, and which task it
belongs to. The sprint dashboard then shows planned vs. spent effort against the sprint's
capacity, and each day can be copied out — or logged to Jira through an MCP server — in
the exact format Jira expects.

Single user, single machine. No accounts, no build step, no external services.

## Features

- **Sprints** with a date range and a capacity, either typed or suggested from the
  weekdays in the range (6 h per weekday).
- **Tasks** with a project number and an estimate; entries roll up into spent effort per
  task, and effort that belongs to no task is tracked separately.
- **Entries** per day, `work` or `meeting`, with a free-text description.
- **AI gain**: mark an entry as AI-assisted and record how long it *would* have taken.
  The difference is shown per task and per sprint as a counterfactual, including a hatched
  "without AI" band on the capacity ribbon.
- **Day-by-day log** with a copy button per day, producing Jira-style lines
  (`30m - Daily`) and a toast on success.
- **Jira worklogs** through an MCP server — one worklog per day, built from the same text.
- **CSV export** per sprint (task, spent hours, AI gain in decimal hours, UTF-8 BOM so
  Excel reads it correctly).
- **Turkish and English UI** (cookie, falling back to `Accept-Language`), light and dark
  theme (`localStorage`, falling back to the OS setting).

## Requirements

- Node.js **≥ 22.5** — the app uses the built-in `node:sqlite` module, so there is no
  native build step. `.nvmrc` pins 26.4.0.
- Nothing else. SQLite ships with Node, fonts and `choices.js` are vendored in the repo.

## Setup

```bash
npm install
npm start          # http://localhost:3000
npm run dev        # same, with --watch
```

The database is created on first start at `data/sprintlog.db` and the schema in
[src/db/schema.sql](src/db/schema.sql) is applied on every boot (`CREATE TABLE IF NOT
EXISTS`), so there are no migrations to run. That directory is git-ignored — the data is
yours only.

## Environment

The app itself needs no configuration. `PORT` is read from the process environment and
defaults to `3000`.

`.env` exists only for the **Jira MCP credentials**, and only Claude Code's header helper
reads it — the Express app never loads it. Copy [.env.example](.env.example) to `.env` and
fill in:

| Key | Meaning |
|---|---|
| `JIRA_AUTHORIZATION` | The gateway's `Authorization` header value, e.g. `Basic …` |
| `JIRA_PERSONAL_ACCESS_TOKEN` | Jira personal access token (Profile → Personal Access Tokens) |
| `JIRA_URL` | Jira base URL including the trailing slash |

`.env` is git-ignored and must never be opened by an agent; the token reaches Jira through
[scripts/jira-headers.js](scripts/jira-headers.js), which prints only the request headers.
VS Code does not use `.env` at all — it prompts for the two credentials and stores them in
its own secret storage.

## Using it

1. **New sprint** — name (optional), start and end date, capacity. The capacity field
   suggests `weekdays × 6 h` as you pick the dates.
2. **Add tasks** to the sprint with their project number and estimate.
3. **Log effort** from the sprint dashboard: date, work/meeting, task (or "unrelated"),
   duration, description. Quick buttons fill 30 m / 1 h / 2 h / 4 h. Ticking *AI used*
   reveals the "how long without AI" field and previews the gain.
4. **Read the dashboard** — the ribbon puts planned, spent, the without-AI counterfactual
   and the capacity marker on one scale; the ledger below breaks it down per task.
5. **Copy or log a day** — each day header in *Day by day* has a copy button; the same day
   can be sent to Jira as a single worklog (below).

## Jira MCP

The MCP server is reachable **only from inside the company network — connect the VPN
first.** Outside it every call fails with a 401 regardless of the configuration.

Both clients are configured in the repo, secret-free:

| Client | Config | Credentials |
|---|---|---|
| Claude Code | [.mcp.json](.mcp.json) | `headersHelper` reads `.env` at connect time |
| VS Code / Copilot | [.vscode/mcp.json](.vscode/mcp.json) | `${input:…}` prompts, stored by VS Code |

The rules and the day-to-worklog mapping live in
[docs/jira-worklog.md](docs/jira-worklog.md); each agent's own file
([Claude](.claude/skills/jira-worklog/SKILL.md),
[Copilot](.github/instructions/jira-worklog.instructions.md)) covers only how it connects.

A date becomes exactly one worklog. The fields come from a single command:

```bash
$ node scripts/day-log.js 2026-08-03
{
  "started": "2026-08-03",
  "timeSpent": "8h",
  "comment": "30m - Daily\n7h - ...\n30m - ..."
}
```

### Example prompts

Both languages work; the agent reads the skill file either way.

- `Log August 3rd to GEFA-8`
- `3 Ağustos'u GEFA-8'e logla`
- `Log this sprint's unlogged days to GEFA-8` — it checks the issue's existing worklogs
  first, since the gateway does not deduplicate.
- `Which days of sprint 48 already have worklogs on GEFA-8?`
- `Show me the log text for August 4th` — read-only, no Jira call.

If a day is missing from Jira but you would rather not use the MCP, the same worklog can
be posted directly: `POST {JIRA_URL}/rest/api/2/issue/<key>/worklog` with
`Authorization: Bearer <PAT>`, VPN up.
