# Backlog

Track deferred work in git alongside the code, one Markdown file per item in `docs/backlog/`.
Record a concrete finding you decide not to fix now: evidence of a symptom or gap, such as a defect or design drift.
The cause may still be unknown; mark it unverified and say what would verify it. A speculative problem, a matter of taste, or an idea alone is not an entry.
An entry spares the next reader another investigation or debate. A plan (`docs/plans/`) lists tasks for work someone is taking up, when that work needs one.

---

## Search it before you start

Search the backlog for context captured when a problem was understood, regardless of who wrote it.
Search before investigating a defect, performance, or correctness; before writing a plan or proposing
a design change; and whenever the user asks why something is the way it is:

```bash
rg -i "<symptom>" docs/backlog/           # matching lines — read these, they are the point
rg -i "<subsystem or file>" docs/backlog/
rg -il "<term>" docs/backlog/             # just the filenames, when a term hits everywhere
ls docs/backlog/                          # the slugs alone are a table of contents
```

Use `rg`, not `grep`: flags differ, `grep` is often aliased, and ripgrep recurses by default (no `-r`).
Only if `rg` is unavailable, use `grep -ri`. Say which tool you used: a wrong flag can hide matches.

Read matching lines first. A slug names one symptom; the body may mention the subsystem for another reason.
Use `-l` only as a fallback for a term that matches everywhere.

### What a hit gives you

- **Prior investigation:** reproduction, measurement, abandoned approach, or constraint ruling out the obvious fix.
- **Triage to revisit:** `later` and `no` reflect conditions when the current verdict was given, not necessarily on the `added:` date. A cost at 1,000 files may matter at 50,000; a blocking dependency may have shipped. Check whether the reason for deferral still holds.
- **Known dead end:** a justified `no` need not be argued again while its reason holds.

### What to do with a hit

If the user asked only to explain, search, or read, report the evidence and propose any updates or re-triage. Do not change files or issue tracker entries.

1. Verify the `where:` anchor. Report moved code: a stale reference weakens the evidence.
2. Tell the user about the entry, its original `added:` date and current `worth:`. Do not present `added:` as the date of the current verdict. Do not assume they know it exists or judge accuracy by human or agent authorship.
3. Say whether triage still holds. If the premise for `later` or `no` has expired, say why and propose re-triage.
4. Use the findings. In a plan, put measurements and dead ends in the context section and cite the entry.
5. Report missing details your work uncovered, even if you are not fixing the item. Add them to the entry only when the user has authorized changes; otherwise propose the update.

---

## The format

Use `docs/backlog/<slug>.md`. Name the symptom, not the fix, so readers recognize it in a listing.

```markdown
---
worth: yes | later | no
where: path/to/file.go:120
added: 2026-08-27
---

# One sentence naming the symptom

What happens, and where. Enough for a reader to find it without repeating the investigation.
If the cause is unknown, say it is unverified and what would verify it.

Why it is not being fixed now. For `later`, name the unresolved question about value and what
would decide it. For `no`, preserve the reason it was rejected.

Any direction worth preserving: a proposed approach, a measurement, a constraint that rules an
obvious fix out.

How it was found, if that context helps the next reader trust or re-check it.
```

### Frontmatter

| Field   | Meaning                                                     |
| ------- | ----------------------------------------------------------- |
| `worth` | `yes`, `later`, or `no`; see below.                         |
| `where` | Optional `path:line` anchor. Omit unless tied to one place. |
| `added` | Creation date, `YYYY-MM-DD`. Never change it: age matters.  |

- `yes`: the value of fixing it is agreed, but the work is not scheduled.
- `later`: the value of fixing it is unresolved. State in the body what would decide it. `later` does not express doubt about whether the problem exists.
- `no`: fixing it was rejected. Preserve the reason in the body so it need not be argued again. It is not permanent: re-triage when the reason no longer holds.

Report the entry's creation date (`added`) and current verdict (`worth`). Do not infer when the verdict was decided.

`worth` measures value, not urgency or effort. A worthwhile week-long fix is still `yes`.

### Body

Write prose, not checklists, readable in under a minute. Include a measurement if available and link any existing PR or issue.
Do not write an implementation plan here. Agreed but unscheduled work stays `yes`. A plan (`docs/plans/`) is for work someone is taking up, and only if that work needs one; not every fix needs a plan.

---

## Lifecycle

Create entries during the work that uncovers them, when the user has authorized changes; otherwise report the finding and propose the entry.
For a resolved or obsolete entry, use `git rm` only if the user explicitly authorizes both removing that entry and staging its deletion. Otherwise leave the file and index unchanged and propose removal.
Deletion records completion; git keeps the history. Do not retain the file with `status: done`.
If a commit is separately authorized, include a resolved entry's deletion in the same commit as the fix. For an obsolete entry, explain its removal in the commit message.

---

## When not to write an entry

Only record concrete findings: something wrong or missing that someone can fix, assess the value of fixing, or understand the reason not to fix.
An unread backlog gives a false impression of coverage.

Do not create an entry for:

- **Something you are fixing now.** Fix it. The commit is the record.
- **A preference.** "I would have structured this differently" is not a defect.
- **A speculative problem, unexamined hypothesis, or idea alone.** An entry needs evidence of a concrete symptom or gap. If its cause is unknown, check it, or state in the body that it is unverified and what would verify it.
- **Something already tracked** in an issue tracker or another entry. Link or sharpen instead of duplicating it.
- **A note to yourself.** Keep session context, user preferences and reminders in agent-private memory. The shared backlog describes the codebase.
- **An implementation plan.** Agreed but unscheduled work stays a `yes` entry. If someone takes the work up and it needs a plan, write it in `docs/plans/`, not in the entry.

If an excluded item still matters, tell the user instead of committing it.

---

## Creating an entry

Create or update entries only when the user has authorized changes. Otherwise report what you found and propose the entry; do not withhold the details.

0. If creation is authorized, create `docs/backlog/` if absent. No README or index: the listing is the table of contents.
1. Find candidate duplicates by slug and, if supplied, by `where` path. Decide by problem, not location: separate problems can share a file or line, and two entries without `where` do not match for that reason. If it is the same finding, do not create another entry. Update the existing one, when authorized, to sharpen its description (even with the same facts and `worth`), to add new evidence, or to revise `worth` when the decision changes. Otherwise leave it unchanged. If an issue tracker already tracks it, report the issue instead of duplicating it. Propose a clarification unless the user authorized updating the issue.
2. If supplying `where: path:line`, open it and confirm the line supports the claim.
3. Choose `worth` honestly. If value is unresolved, use `later` and state what would decide it in the body. Do not use `later` for doubt that the problem exists; verify the symptom or gap before filing. Its cause may remain unknown.
4. Apply the Privacy and Attribution section of the shared agent rules. Entries are published: preserve the shape of private-repository measurements, not their identity. Name another project only with explicit permission.
5. Write the file and report it. Do not commit unless the user has asked.

---

## What should we tackle next?

Answer in chat: recommend one actionable entry, or explain why none is ready. Explain why now using facts you verified in the current repository: who or what is affected, what waiting costs, and what evidence points to the effort or blast radius. A worth label alone is not evidence. An unresolved blocker makes the dependent entry less ready; the work it would unlock can make the prerequisite a higher priority. Skip per-entry questionnaires and save a full walkthrough for when it is requested. This is advice only: do not change files or start work without a separate explicit request.

## Working an entry

When asked to work on a backlog item, before touching anything:

1. Read the entry and verify its anchor. Report moved code and re-derive stale findings.
2. Briefly report the item, rough effort, affected areas, and whether it still matters.
3. Ask the user to choose: fix now, re-triage (`worth` changed), sharpen the entry, or drop it.

Only then start. When the work lands, follow [Lifecycle](#lifecycle).

For multiple items, verify every anchor first, report each item, and identify ordering constraints. Get the user's choice for each item, then work one at a time with visible progress.
Re-verify immediately before each change: earlier work may move later anchors. Run project tests and linters as usual. Never commit automatically.

---

## Branch safety

Before writing or removing an entry, compare the current branch with the repository's default branch.
If they differ, confirm with the user before proceeding.
