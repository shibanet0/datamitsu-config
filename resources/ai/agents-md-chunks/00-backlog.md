## Backlog

If `docs/backlog/` exists, it holds deliberately deferred work, one Markdown file per item, written by whoever finished investigating when the problem was understood.

**Search entry bodies, not just filenames**, before any investigation (including debugging defects or investigating performance or correctness), writing a plan, proposing a design change, or explaining why something is the way it is:

```bash
rg -i "<symptom or subsystem>" docs/backlog/
```

A hit **re-opens triage**; it does not settle it. Read the current reasoning, check whether its premises still hold, and say so. For `worth: later` and `worth: no`, `added:` dates the entry, not necessarily the decision.

Treat entries as evidence, not truth. Verify every `where:` anchor before relying on it; code may have moved.

### Where a finding goes

A finding worth recording goes to exactly one of these places:

- **`AGENTS.md`** — obligations a contributor must follow to work correctly **now**.
- **`docs/backlog/`** — concrete findings about this project that were deliberately deferred, with the reasons for their triage.
- **Agent-private memory** — how **this user** works: preferences, corrections, and session context.

Never commit agent-private facts. Do not leave project findings in private memory, where contributors, agents, and CI cannot see them.

**The backlog is not a notebook.** A backlog entry is about something wrong or missing in this codebase that someone can fix, assess the value of fixing, or understand the reason not to fix. Do not park session notes, passing observations, unexamined ideas, or reminders there. The backlog is not a fallback: do not add a note just because it has nowhere else to go.

The `dm-backlog` skill holds the format and the workflow.
