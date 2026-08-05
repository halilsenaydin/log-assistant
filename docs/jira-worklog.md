# Jira worklog

How this app's effort is logged into Jira. Client-independent — how each agent connects
is in its own file: [.claude/skills/jira-worklog/SKILL.md](../.claude/skills/jira-worklog/SKILL.md)
for Claude Code, [.github/instructions/jira-worklog.instructions.md](../.github/instructions/jira-worklog.instructions.md)
for Copilot.

## Rules

1. **VPN first.** The gateway only answers from inside the company network. Outside it
   every call fails with `401 … no Atlassian credentials were provided` or a 404 on OAuth
   discovery. That is the network, not the config — connect the VPN and retry instead of
   debugging headers.
2. **One worklog per day**, never one per entry. A day's entries become the comment body
   of a single worklog.
3. **Never open `.env`.** It holds the token, and anything read into an agent's context
   ends up in a transcript. The credential reaches Jira without ever being displayed.

## Logging a day

```bash
node scripts/day-log.js 2026-08-03
```

Prints exactly the three worklog fields for that date, across every sprint and task:

```json
{
  "started": "2026-08-03",
  "timeSpent": "8h",
  "comment": "30m - Daily\n7h - ..."
}
```

Create **one** worklog on the issue the user names (`GEFA-8`) with those values, then read
the issue's worklogs back and confirm the day shows the expected total.

Check first whether the day already has a worklog — the gateway does not deduplicate. The
app's project numbers (`#16439784`) are not Jira keys.

## Connection

| | |
|---|---|
| Endpoint | `https://agentgateway.eteration.com/jira/mcp` (streamable HTTP, POST only) |
| Headers | `Authorization`, `X-Atlassian-Jira-Personal-Access-Token`, `X-Atlassian-Jira-Url` |

All three headers are required on every request; the gateway rejects a missing or
unreadable credential with a 401 rather than a descriptive error. How they are supplied
differs per client — see the two files linked above.

## Fallback without the gateway

With the VPN up, `POST {JIRA_URL}/rest/api/2/issue/<key>/worklog` with
`Authorization: Bearer <PAT>` writes the same worklog directly.
