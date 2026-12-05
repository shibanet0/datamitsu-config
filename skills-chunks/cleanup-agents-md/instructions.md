# Cleanup AGENTS.md

Reduce what every agent loads on every turn from the project's `AGENTS.md` without changing agent behavior.

The root `AGENTS.md` is always loaded. Keep the override block, the bootstrap line, global obligations, project exceptions, classifications needed by root rules or triggers, pitfall headings, warnings that must stay inline, unresolved conflicts and short read-before triggers. Propose moving other content to its canonical home:

- rules guaranteed by the shared chunks deployed via [datamitsu](https://datamitsu.com/) to `.datamitsu/ai/agents/agents-*.md` → delete, only on proof;
- scoped obligations → project rule modules behind explicit read-before triggers;
- reference material (architecture, templates, release notes, surplus context) → docs;
- obsolete content → remove, only with repository evidence;
- deferred work → `docs/backlog/` in the `dm-backlog` skill's format;
- everything retained → compact.

Routing scoped obligations is part of every normal run, not an optional mode. A meaningful reduction is the expected proposal for a large mixed file.

There is no size target. Never delete, weaken, narrow or delay a live rule to reach a size. When content cannot leave the root, report it under its blocked category instead.

Measure always-loaded characters, not only lines. Losing even one unique rule, condition, exception, classification, exact literal or degree of obligation fails the cleanup.

Every write, to `AGENTS.md` or any other file, follows: propose → explicit approval → revalidate → apply. Never write without explicit approval of the exact plan.

**Deletion veto:** Never propose deleting or routing away a local classification that makes another rule or trigger apply. If an installed contract covers an action only because the project calls that action something else, retain both the classification and its dependent obligation. For example, a mandatory read before releases is not an independent read before CI tags. In contrast, a mandatory read before every package publication can cover an identical pre-publication obligation.

---

## Invariants

At every step, report rather than violate an invariant.

1. **No silent rule loss.** Give every original prescriptive statement an explicit disposition (Step 7).
2. **No silent conflict resolution.** Without proven equivalence, report similar but different statements; never merge them or pick a winner.
3. **Normative strength is preserved.** `NEVER` does not become `avoid`; `prefer` does not become `always`. A positive requirement ("always do X through Y") and a prohibition ("never do Z") are separate obligations; keep both.
4. **Exact literals are preserved.** Commands, flags, paths, package names, identifiers, config keys and versions are never rewritten from memory, "corrected", or normalized.
5. **Protect managed files and project overrides.** If the root `AGENTS.md` is a regular file, its project-owned text below the bootstrap is eligible for cleanup even when `datamitsu` registers the file as a managed config and preserves that text. Edit the file directly, never through an alias. Never modify the override block, the bootstrap line or generated content. Never write under `.datamitsu/` or to any other managed file, and never choose a generated or managed file as a relocation destination.
6. **Project exceptions survive in the root.** A rule extending or contradicting a chunk rule or another root rule stays in `AGENTS.md`; it is neither a duplicate nor routable.
7. **Binding stays binding.** A rule leaves the root only through chunk proof (Step 4), approved obsolete evidence (Step 4), or a mandatory read-before trigger in the root (Step 5). Optional pointers, "see also" links, reference docs and skill discovery never carry a rule.
8. **One canonical home.** Each statement lives in exactly one place. Edit the existing canonical destination; never append a second copy, and never merge unrelated content because a file name or slug matches.
9. **Propose before mutate.** No write without explicit approval and revalidation.
10. **Convergence.** After the approved plan is applied, an identical second run must propose no writes.
11. **Semantics over size.** Quality is measured by behavior preserved and always-loaded content removed, never by a percentage target.

---

## Step 1 — Discovery

1. Read `AGENTS.md` from the project root.
2. Find the **bootstrap line**: a single bold paragraph starting with `**Read [.datamitsu/`.
3. Parse the path inside the link to identify the active chunk file. Expected values:
   - `.datamitsu/ai/agents/agents-base.md`
   - `.datamitsu/ai/agents/agents-docs-markdown.md`
   - `.datamitsu/ai/agents/agents-docs-website.md`
4. Open the expected installed path from the project root. Use the managed `.datamitsu/` entry even if init links it to the local bundle store. Never substitute a different checkout, a web URL, or a guessed file.
5. If the bootstrap is missing or does not name an expected installed path, abort:
   > This project's `AGENTS.md` does not reference any datamitsu chunk. This skill only works with
   > datamitsu-managed projects. Aborting.

If `CLAUDE.md` exists in the project root **as a real file** (not a symlink to `AGENTS.md`), note it and report at the end; do not auto-merge.

Record the always-loaded baseline: `AGENTS.md` line count and character count.

Survey existing destinations before choosing any:

- Existing read-before triggers in `AGENTS.md` and every project rule module they name. Read each module.
- `docs/` and its subdirectories (e.g., `docs/agents/`, `docs/architecture/`, `docs/guides/`, `docs/templates/`). Note which topics existing files cover by reading their headings, not only their file names.
- Existing entries in `docs/backlog/`.
- `CHANGELOG.md`, `README.md`.
- `package.json` scripts and the presence of paths named in `AGENTS.md`; these provide evidence for obsolete content.
- The project name and purpose from `package.json`, `README.md`, or similar.

---

## Step 2 — Parse into regions

Identify three regions in this exact order:

1. **Override block**: everything between the `# AGENTS.md` heading and the bootstrap line. May be empty. Project-specific overrides of chunk rules live here. **Never modify.**
2. **Bootstrap line**: the one bold paragraph that references the chunk. **Never modify.**
3. **Project content**: everything below the bootstrap line. Split into sections by `##` (h2) headings. Subsections (`###` and deeper) belong to their parent section.

If the project content already has a section of read-before triggers (by default `## Scoped rules`, directly below the bootstrap line), mark it as the canonical trigger section.

Use sections for structure and reporting, not decisions (Step 3).

---

## Step 3 — Atomize

Classify below section level: one section can mix global rules, scoped rules, architecture, rationale, examples, project exceptions and chunk duplicates requiring different actions.

```text
Section
  → semantic spans          (a contiguous run of lines that says one thing)
    → atomic statements     (one rule, one condition, one exception, one definition, one example)
```

Assign every span a **role**:

| Role             | What it is                                                               | Can compact?                           |
| ---------------- | ------------------------------------------------------------------------ | -------------------------------------- |
| `rule`           | Prescriptive: tells the reader to do or not do something                 | Wording yes, meaning no                |
| `condition`      | When the rule applies                                                    | Never drop                             |
| `exception`      | When the rule does not apply                                             | Never drop                             |
| `classification` | A local definition such as "X counts as Y" that makes another rule apply | Never drop; keep visible to dependents |
| `trigger`        | An existing mandatory read-before line naming a project rule module      | Verify (Step 5.4); do not reword       |
| `rationale`      | Why the rule exists                                                      | Drop unless it resolves ambiguity      |
| `example`        | Shows the rule in use                                                    | Drop unless it defines the contract    |
| `descriptive`    | How the system works; asks nothing of the reader                         | Extract, do not compact                |
| `literal`        | An exact command, path, flag, identifier, config key or version          | Never rewrite                          |

For every `rule`, also record its **scope**: the observable situations in which it applies (paths, commands, tools, named workflows, file types), or `global` if it applies to any task or has no narrower observable trigger.

### Normative strength

Modality tiers are not interchangeable:

```text
NEVER / MUST NOT  >  MUST / ALWAYS  >  SHOULD  >  PREFER  >  MAY  >  descriptive
```

Record each `rule` span's tier. Never weaken or strengthen it. A sentence containing both a requirement and a prohibition yields two atomic rules, each with its own tier.

> `Prefer X.` is not `Always use X.`
> `Never bypass commit hooks.` is not `Do not normally bypass commit hooks.`

### Exact literals

Record every literal verbatim: commands and their exact shape, paths, flags, script names, package names, identifiers, config keys, versions, environment variable names, and any `<!-- hits: N -->` markers.
Record Markdown destinations separately from literal paths. For a relative destination, preserve the resolved target, not the spelling of the path (Steps 5.1 and 7).

`pnpm exec dm check` and `pnpm dm check` differ. Never improve literals from memory or reconcile variants. Report suspected errors as conflicts; do not fix them.

---

## Step 4 — Classify each span

Assign exactly one category per span. A section can yield deletions, routings, extractions and retained rules.

### Against the chunk

| Category              | Definition                                                | Action                                       |
| --------------------- | --------------------------------------------------------- | -------------------------------------------- |
| `duplicate-of-chunk`  | Guaranteed by the surviving read chain below              | Propose deletion only on proof               |
| `project-unique-rule` | Prescriptive rule specific to this project, not in chunks | Keep semantics; scope decides where (Step 5) |
| `project-exception`   | Extends or contradicts a chunk rule for this project      | Keep in root; never treat as duplicate       |

Classify mixed sections span by span: `duplicate-of-chunk` or kept.

For each atomic obligation, inspect the installed active chunk itself or one installed contract it directly and explicitly requires the reader to read. Resolve the mandated path from the consumer project root through its managed `.datamitsu/` entry. Reject absolute paths, traversal, external URLs and unverified targets. Do not recurse through contracts or treat an example or bare link as a mandate.

Evaluate the **entire proposed post-edit state**, including merges, routings, extractions and compactions. For every situation originally covered, trace the surviving root bootstrap and triggers through each mandatory read to the actual replacement rule **before the first affected action**. Compare obligation and strength, priority, scope, triggers, exceptions and exact literals. Keep the original if any link or obligation is gone, narrower, late, ambiguous, unavailable or conflicting. Authorization to delete is not evidence of equivalence.

Inventory classifications separately, even when they share a line with an obligation. For each proposed deletion, name the original action and the surviving words that require the read for that action. Try the action outside the named workflow. If it can happen without the read, or the only evidence is the text being deleted, keep the rule. Do not report zero lost rules with an unaccounted classification.

For example, keep both "a CI tag counts as a release" and its approval rule if the shared trigger names only releases. Do not list either under deletions. An independent shared trigger before every CI tag would allow reassessing the approval rule, not dropping the local classification.

### Against the rest of the project file and existing destinations

| Category                     | Definition                                                      | Action                                                          |
| ---------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------- |
| `internal-duplicate`         | Repeats another project span                                    | Keep one copy under the merge test below                        |
| `internal-partial-duplicate` | Repeats part of another span but adds distinct content          | Apply the same test to the overlap; preserve each distinct part |
| `complementary`              | Refines another span rather than repeating it                   | Keep both                                                       |
| `potential-conflict`         | Similar to another span but differs in a way you cannot resolve | Keep both in place, report (Step 4.1)                           |

**Internal merge test.** Non-prescriptive material may use its ordinary canonical doc. For each original obligation, identify the surviving equivalent binding root rule or project rule module. For a module, verify a mandatory root trigger requires the read before every originally affected action (Step 5.2). Prove equivalent priority, scope, force, conditions, exceptions and classifications; preserve exact literals. If proof fails, keep the root rule. A README, reference doc or bare link cannot carry an obligation.

**Duplicate is not the same as complementary.** These two are not one rule:

```text
Run tests before finishing.
Run integration tests when infrastructure changed.
```

Merging them into "Run tests" silently deletes a condition. Keep both, or merge into a single statement that still carries the condition.

### By scope

| Category            | Definition                                                                                  | Action                                      |
| ------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `global-obligation` | Applies to any task, or has no observable trigger narrower than "any change" or "finishing" | Keep in root                                |
| `scoped-obligation` | Applies only when a named, observable situation occurs (path, command, tool, workflow)      | Route behind a read-before trigger (Step 5) |
| `routing-trigger`   | Existing mandatory read-before line naming a project rule module                            | Keep; verify (Step 5.4)                     |

Commit, communication, task-completion and general coding rules are `global-obligation` unless the text itself restricts them to an observable situation.

### By content type

| Category               | Definition                                                                      | Action                                    |
| ---------------------- | ------------------------------------------------------------------------------- | ----------------------------------------- |
| `pitfall`              | A project warning about a specific failure or mistake                           | Keep inline unless Step 5 permits routing |
| `deferred-work`        | A defect, gap or drift recorded but not fixed; no rule for the reader to follow | Relocate to `docs/backlog/`               |
| `obsolete`             | Content about finished or impossible situations, proven by repository evidence  | Propose removal with evidence             |
| `architectural-detail` | Descriptive documentation of a subsystem (not a rule)                           | Extract to a docs file                    |
| `template-material`    | Reusable template skeleton (e.g., installation tabs, annotation boilerplate)    | Extract to a docs file                    |
| `release-note`         | Description of a past migration or breaking change                              | Extract to docs or CHANGELOG              |
| `migration-cruft`      | Wrapper headings/boilerplate left from a CLAUDE.md→AGENTS.md migration          | Strip cruft, integrate content            |
| `project-context`      | README-style content (mission, package list, repo tree, key deps)               | Keep the minimum; extract the rest        |

### Step 4.1 — Conflict detection

Duplicates require proven equivalence. Any difference below rules it out:

- command literal · path · flag · package name
- scope · condition · exception · negation
- normative strength

If context cannot establish which differing span is correct, classify both as `potential-conflict`:

```text
pnpm exec dm check
pnpm dm check
```

These commands resolve differently. Keep both spans in place, list them under **Potential conflicts** in the proposal and let the user decide. Never canonicalize without sufficient grounds. A rule in conflict with a rule in an existing module is also a `potential-conflict`; do not route it into that module.

### Classification rules

**Compare semantics, not wording.** Matching text or intent without a surviving binding read chain is not coverage.

**Distinguish description from prescription, regardless of length.** A retry orchestrator's internals are `architectural-detail`; "always call `markRetryHealthyBoot` after a successful boot, otherwise X" is a `project-unique-rule`. Separate the obligation from surrounding description before deciding either destination.

**Pitfall detection.** Inspect a span for a warning if any of these conditions apply:

- Its heading contains: `Pitfall`, `Known Pitfalls`, `Known Issues`, `Pitfalls`, `Gotcha`, `Common mistakes`, `Lessons learned`, `Известные проблемы`, `Подводные камни`
- It belongs to a parent section matching those patterns
- It describes a specific bug, race, footgun, or mistake to avoid in this codebase
- It contains `<!-- hits: N -->` markers; these are project state and must be preserved exactly

Use these signals to find entries, then separate each warning from its history. Preserve every matching pitfall heading in the root, including headings in other languages. Do not rename, translate or merge them. Keep global warnings, warnings with unclear scope and warnings whose priority depends on their location inline. Route a scoped warning only if all Step 5 checks pass. Use the same pitfall heading in the module if the warning had one.

Pitfall headings are navigation, not duplicate rules. If all warnings under a protected root heading move, keep the heading and link beneath it to each destination that holds those warnings. Reuse existing links to those destinations; do not copy warnings or repeat the canonical read-before triggers there.

Extract history to reference docs only if it does not change what the reader must do. Keep the scope, failure, required action, conditions, exceptions, exact literals and `<!-- hits: N -->` marker with the warning. Preserve literals in the history as well. If the warning needs the history to make its meaning clear, keep them together.

**Deferred work vs pitfall:** Does the reader need to act differently today?

- A **pitfall** explains how to avoid a failure: "`pnpm test` must run with `umask 022` or the source-mode tests fail on the test binary's own mode."
- **Deferred work** records an unfixed defect without changing current behavior: "The store grows without bound; every config-hash change orphans a directory."

Markers of `deferred-work`: "TODO", "FIXME", "not implemented yet", "should eventually", "known limitation", "we plan to", a described bug with no workaround given.

Never delete these items. Move each to `docs/backlog/` (Step 5.3). If unsure between `pitfall` and `deferred-work`, keep the pitfall in `AGENTS.md`.

**Obsolete detection.** Classify as `obsolete` only with cited repository evidence, for example:

- non-rule notes about a migration that `CHANGELOG.md` records as completed;
- a TODO whose described change is present in the repository;
- a rule whose every trigger depends on a path, script or package that no longer exists anywhere in the repository.

An obsolete prescriptive rule needs evidence that its situation can no longer occur. If any doubt remains, keep it and report it as a `potential-conflict` stating what the repository supports. Never treat "looks old", "seems unused" or a size goal as evidence.

**Keep only context needed to interpret root rules.** "This repository contains the CLI and its documentation website" helps if rules refer to "CLI" and "website". Extract unnecessary context regardless of length: a mission statement, repo tree, full package catalog, dependency list or non-prescriptive architecture overview.

**Migration cruft detection.** A section is `migration-cruft` if:

- Heading is "Migrated From CLAUDE.md", "From CLAUDE.md", or similar migration-provenance heading
- It contains only a child `# CLAUDE.md` heading and/or boilerplate like "This file provides guidance to Claude Code (claude.ai/code)..." with no prescriptive rules
- It wraps other sections that would otherwise be top-level; the wrapper itself is cruft, the wrapped content is classified independently

When stripping migration cruft: remove the wrapper heading and any boilerplate lines. Promote wrapped subsections one heading level up (e.g., `###` under `## Migrated From CLAUDE.md` becomes `##`). Preserve all prescriptive content inside.

**Misplaced overrides.** Below the bootstrap, classify explicit extensions or contradictions of chunk rules (e.g., "in this fork, commits follow the upstream format, not Conventional Commits") as `project-exception`. Note: "Consider moving to override block above bootstrap line". Never route them.

**When unsure** between `duplicate-of-chunk` and `project-unique-rule`, keep `project-unique-rule`. When unsure between `global-obligation` and `scoped-obligation`, keep `global-obligation`.

Delete a prescriptive span as shared only on the proof above. Keep unclassified prescriptions in place; relocate unclassified non-rule material rather than delete it and report the destination.

---

## Step 5 — Plan relocations

### Step 5.1 — Destination selection (all relocations)

**Internal material only.** Before choosing any existing or default destination for internal project rules or internal reference material, verify that actual publication inputs, including site includes and exclusions, leave it unpublished. Neither the `docs/` name nor absence from navigation establishes publication status. Do not change publishing config. If the target would be published or its status is uncertain, use a verified unpublished project-owned destination and rebase pointers, or keep the content in the root file and report the move as blocked.

Apply to every rule module, doc, changelog and backlog destination:

1. **Canonical first, among eligible destinations.** Judge topic by content and headings. For non-prescriptive material, reuse the matching doc section. For obligations, reuse only a binding root rule or project rule module that passes the Step 4 internal merge test in the planned result. Never promote a README or reference doc to a rule module because its topic matches. Edit only the matching section; skip the destination edit only if it already contains the equivalent statement and exact literals.
2. **Same slug, different topic.** Never append to a file only because its slug matches. Choose a more specific slug for a new file and report the choice.
3. **Conflicting destination.** If the destination states something that conflicts with the span, do not relocate; report a `potential-conflict`.
4. **New file otherwise.** Default paths:
   - scoped obligations → `docs/agents/<scope-slug>.md`;
   - `architectural-detail` → `docs/architecture/<slug>.md` (or `docs/<slug>.md` if there is no `docs/`);
   - `template-material` → `docs/templates/<slug>.md` (same fallback);
   - `release-note` → `CHANGELOG.md` if it exists, otherwise `docs/changelog.md`;
   - `project-context` beyond the minimum → `docs/<slug>.md`, or the matching `README.md` section if it is clearly README material.
5. **Never a managed path.** Never choose anything under `.datamitsu/` or a file managed by `datamitsu`.
6. **Preserve Markdown targets.** Resolve each local link and image from its original file, including reference definitions and fragment-only links. From the proposed destination, rebase relative destinations so that each still resolves to the same file and anchor, if any. Preserve the reference binding. Check links to headings affected by the move as well. Change only Markdown destinations, never a path in a command, code example or configuration literal. If you cannot verify the same target in the planned result, keep the span in place and report the blocked move.

Slugify: lowercase, replace spaces with hyphens, remove special characters. E.g., "Important Implementation Details" → `important-implementation-details`.

### Step 5.2 — Route scoped obligations

Group scoped obligations and scoped pitfall warnings by scope. Use one module per scope and one trigger per module.

**Trigger form.** Each trigger is a bullet in the canonical trigger section (create `## Scoped rules` directly below the bootstrap line if none exists; otherwise edit the existing one in place):

```text
- **MUST read [`docs/agents/web.md`](docs/agents/web.md) before** changing files under `apps/web/` or running `pnpm --filter web build`.
```

The trigger is always `MUST read ... before`, regardless of the strength of the rules inside; the rules keep their own tiers.

**Priority statement.** If the required read-before bullets name any local project rule modules, place one statement before the bullets in the canonical trigger section. Use this exact wording for the default location:

> Rules in `docs/agents/` modules named by a `MUST read … before` bullet have the same priority as rules in this file. Its override block and project exceptions take precedence.

If canonical module locations differ, adapt the paths to cover only the local project rule modules named by those bullets. Exclude ordinary links and installed guides.

**Module form.** Start each module with its heading (`# <Scope> rules` for a new module), followed directly by its rules. Omit relocation and priority boilerplate.

Rules move with their conditions, exceptions, literals and minimal contract examples; they may be compacted under Step 6.

**Route only if every check passes:**

1. **Coverage.** For each rule or warning, list every affected action. Include direct use and workflows, scripts or tools that perform the action indirectly. Verify the trigger covers every entry; a trigger that names only the direct command is not sufficient if a workflow invokes it.
2. **Timing.** The trigger fires before the first affected action ("before changing files under ..."), never after it or at task end.
3. **Classifications.** If a rule applies through a local classification, the trigger names the classified action explicitly ("before releases or pushing CI tags"). A classification used by any root rule or trigger stays in the root. A classification used only by rules in one module moves with them.
4. **Priority.** No routed rule overrides, or is overridden by, a root rule, a chunk rule or a rule in another module. Otherwise keep it in the root.
5. **Single hop.** The module does not require reading another module, and no trigger chain is circular.
6. **Unambiguous routing.** Each rule fits exactly one module's trigger. If a rule's situations span two scopes and no single trigger covers them all, keep it in the root. Never copy a rule into two modules. Modules whose triggers can fire together must not conflict.
7. **Observable trigger.** The trigger describes something the agent knows before acting: paths, globs, commands, tools, named workflows. "When relevant", "if needed" and "for complex tasks" are not triggers.
8. **Real reduction.** The trigger would not fire on most tasks, and the routed content is longer than the trigger line it adds. Otherwise keep the rules in the root.

A rule that fails any check stays in the root and is reported under its blocked category.

### Step 5.3 — Backlog entries

Follow the installed `dm-backlog` skill for the entry format. If it is not installed, use: one file per item in `docs/backlog/`, a symptom slug as the file name, and `worth`/`where`/`added` frontmatter with `added` set to today. Before creating an entry, search existing `docs/backlog/` entries; if one records the same symptom, edit it instead of creating another. Move the original wording without summarizing; anonymize quoted private paths or references to another project per the privacy rules.

### Step 5.4 — Verify existing routing

For every existing `routing-trigger`:

- the named module exists outside managed paths;
- its rules are binding and appear only there;
- the trigger satisfies the Step 5.2 checks for every rule in the module.

If all hold, propose nothing for it. If a root rule belongs to an existing module's scope, propose adding it to that module and, if needed, widening the existing trigger in place; never add a second trigger for the same module. If a module is missing or a check fails, report it; do not recreate module content from memory.

---

## Step 6 — Compact what is retained

`Keep` protects meaning, not wording. In the root and in routed modules, shorten, normalize, merge equivalent local rules or group related rules only if scope, modality, conditions, exceptions and exact literals survive.

### Policy

1. Keep every unique prescriptive rule.
2. Keep its normative strength.
3. Keep scope, conditions, exceptions and negations.
4. Keep both halves of a requirement-plus-prohibition.
5. Keep exact literals verbatim (the list in Step 3).
6. Drop rationale that does not change how the rule is interpreted.
7. Reduce rationale to one short clause when it is what removes an ambiguity.
8. Drop examples that only restate a rule that is already unambiguous.
9. Keep a minimal example when it is the actual syntax or behavior contract.
10. Merge only semantically equivalent statements.
11. Never merge statements because they use similar words.
12. Propose a rewording only when it removes rationale, examples or redundant words. Never propose a stylistic rewording of a rule that is already compact; compaction of its own output must be a no-op.

A safe compaction:

```text
Before:
It is very important that developers never use process.env directly throughout the
application. Instead, all environment variables should always be accessed through our
env module so that validation and parsing remain centralized.

After:
- Always access environment variables through the central env module; never read `process.env` directly outside it.
```

This keeps both obligations: the positive `always` requirement to go through the central env module and the `never` prohibition on `process.env` outside it. Only the rationale is dropped; it does not affect behavior. Keeping only "Never read `process.env` outside the env module" would lose the positive requirement.

### Order of optimization

Always optimize in this order:

1. Remove what the active chunk already guarantees.
2. Merge internal duplicates only under the Step 4 internal merge test, including partial overlaps.
3. Remove obsolete content with evidence and move deferred work to the backlog.
4. Extract reference material.
5. Route scoped obligations behind read-before triggers.
6. Remove redundant rationale.
7. Remove redundant examples.
8. Compact the wording of retained rules.
9. Group retained rules that belong together.
10. Only then consider formatting and line count.

### Never optimize by

- Removing project-specific behavior, scope, conditions, exceptions, classifications or negations.
- Changing `MUST` / `SHOULD` / `PREFER` / `NEVER`.
- Changing an exact command, path, flag or identifier.
- Guessing between two conflicting variants.
- Deleting or weakening a live rule to reach a size.

### Pitfalls are protected, not frozen

`Keep pitfall` permits compaction to:

```text
trigger/context → failure mode → required action
```

For example, after you separate non-binding discovery history, keep the warning:

```text
- Before closing the DB, stop the checkpoint worker; otherwise shutdown races the WAL checkpoint.
```

Apply the same checks to inline and routed warnings. Preserve matching headings and keep each exact `<!-- hits: N -->` marker with its entry.

### Structure

Keep the order of the remaining root sections stable. Routing and extraction remove spans; they do not reorder what stays. Drop an empty section heading only if it is not a protected pitfall heading.

---

## Step 7 — Coverage, size and convergence audit

Audit **before writing anything**.

Every atomic prescriptive statement and classification in the original must map to exactly one disposition:

```text
Original atomic statement
  → retained in the root (possibly reworded)
  → normalized into rule X
  → merged into binding root rule X or module rule X behind verified mandatory root trigger <line> (Step 4 internal merge test)
  → routed to <module> behind trigger <line>, passing every Step 5.2 check
  → guaranteed by <surviving root trigger → active chunk → replacement rule, directly or in one mandated contract>
  → preserved as a project-specific exception
  → removed as obsolete with evidence <repository fact>
  → kept inline while surrounding non-rule material is relocated to <file>
  → reported as a conflict
```

There is no valid disposition "disappeared".

In the planned result, a binding rule never leaves the root merely because its example, template or explanation moves. Separate the obligation first; keep it inline unless it has an allowed disposition above.

For every prescriptive merge, shared deletion and routing, record the surviving rule and proof of equivalence for each original situation against the combined plan. Include the mandatory read chain for non-root rules. Check each recorded literal verbatim where its statement survives: in the root, the module, the relocation target, the proven shared replacement or the retained conflict.

For each pitfall, locate its original heading (if any), warning and marker in the plan. Check the warning against Step 4, including any history separated from it. For each move, resolve the affected Markdown links and images in both file contexts. Compare the resolved file and anchor, not the destination text. Check that command and configuration literals are unchanged. If a target is different or uncertain, block the move and audit the revised plan.

Compute sizes: always-loaded `AGENTS.md` lines and characters before and after, and the size of every destination after. Tally what stays in the root by blocked category:

| Blocked category      | Meaning                                                         |
| --------------------- | --------------------------------------------------------------- |
| `override-block`      | Above the bootstrap; never modified                             |
| `bootstrap`           | The bootstrap line                                              |
| `scoped-triggers`     | Read-before trigger lines                                       |
| `global-obligation`   | Applies to any task                                             |
| `project-exception`   | Overrides a chunk or root rule; priority requires the root      |
| `root-classification` | A root rule or trigger depends on it                            |
| `protected-pitfall`   | Matching heading or warning that must stay inline (state why)   |
| `unverified-target`   | Cannot verify the same Markdown file and anchor after the move  |
| `ambiguous-routing`   | No single observable trigger covers every situation             |
| `no-net-reduction`    | Trigger would fire on most tasks or cost as much as the content |
| `unproven-coverage`   | Chunk, internal merge or routing proof failed                   |
| `uncertain-obsolete`  | Looks stale, but evidence is insufficient                       |
| `potential-conflict`  | Awaiting the user's decision                                    |
| `minimum-context`     | Context needed to interpret root rules                          |

**Convergence check.** Re-run Steps 3–6 mentally on the planned result: the root, every module and every destination after apply. Every root span must classify as retained or blocked, every trigger must verify under Step 5.4, every relocated statement must be present once, and compaction must propose no rewording. If the simulated run would propose any write, fix the plan.

**If any check fails, abort before touching any file.** Report the unmapped statement, literal or non-converging item.

---

## Step 8 — Propose

Use this exact format, as one combined plan. Do not apply yet.

```text
## Cleanup plan for AGENTS.md

Active chunk: `.datamitsu/ai/agents/agents-XXX.md`
Project AGENTS.md: <M> sections, <R> prescriptive rules
Always-loaded size: <K> lines, <C> chars → ~<K'> lines, ~<C'> chars (-<p>%)

### To delete (guaranteed by the chunk)

1. **"<heading>"** (lines a-b) — <N> spans
   Surviving chain: <root trigger → mandatory chunk read → actual rule or direct mandated contract and rule>
   Proof per obligation: <why this chain still binds before action in every original situation, with equivalent priority, scope, triggers, exceptions, strength and literals>

### To merge (internal duplicates)

2. **"<heading>"** (lines a-b) + **"<heading>"** (lines c-d | `<existing file>`)
   Canonical location: <binding root rule | module rule and mandatory root trigger before each original action | canonical doc for non-prescriptive material>
   Merge proof: <each distinct part preserved; for obligations, show Step 4 equivalence>

### To route (scoped obligations → rule modules)

3. Module: `<path>` (new | edit existing)
   Trigger: `<exact trigger line>` (new | edit of line n)
   Rules moved: "<heading>" (lines a-b), ... — <N> rules
   Coverage: <each direct action and indirect workflow → trigger wording that requires the read before it>
   Classifications: <named in trigger | kept in root at line n | moved, used only here>
   Priority: <why no routed rule overrides or is overridden by another rule>

### To compact

4. **"<heading>"** (lines a-b) → ~<n> lines
   Dropping: <rationale / examples being removed>
   Preserved: <modality, literals, conditions, exceptions>

### To extract (reference material)

5. **"<heading>"** (lines a-b) — <category>
   Target: `<path>` (new | edit section "<heading>" | already present — no write)
   Why: <one-line reason>
   For pitfall history: <where the complete warning, matching heading and marker remain>

### To remove as obsolete

6. **"<heading>"** (lines a-b)
   Evidence: <repository facts>

### To move to the backlog (deferred work)

7. **"<heading>"** (lines a-b)
   Target: `docs/backlog/<slug>.md` (new | edit existing) — `worth: <yes|later|no>`
   Why: <one-line reason it is deferred work rather than a pitfall>

### To clean up (migration cruft)

8. **"<heading>"** (lines a-b)
   Action: <what will be stripped/promoted>

### Blocked from reduction (stays in AGENTS.md)

| Category | Spans | Lines | Chars | Why it stays |
| -------- | ----- | ----- | ----- | ------------ |
| <category> | <N> | <n> | <c> | <one line> |

### Potential conflicts (no change made — your call)

9. **<short label>**
   A: `<variant A>` (line a) — <where it appears>
   B: `<variant B>` (line b) — <where it appears>
   Differs in: <literal | scope | condition | exception | negation | normative strength>
   Both kept. <one line on why they cannot be proven equivalent>

### Destination changes

For each move with local Markdown targets: <original destination → planned destination; verified file and anchor>

- `<path>` (new rule module) — <N> lines: <full content>
- `<path>` (new) — <N> lines
- `<path>` (edit) — <exact unified diff hunk for every change to this existing file>

---

Summary

Semantic rules before:            <R>
Rules kept in AGENTS.md:          <R_root>
Rules routed to modules:          <R_mod>
Live rules removed:               0
Chunk duplicates removed:         <N>
Obsolete items removed:           <N> (evidence above)
Internal duplicates merged:       <N>
Rationale/examples dropped:       <N> spans
Conflicts needing a decision:     <N>
Second run on planned result:     no writes

Apply changes? Reply: yes / no / show diff / drop <item numbers>
```

Every existing file the plan touches must appear under **Destination changes** with its exact hunk. Never offer to apply a write that is not shown there.

**`Live rules removed` must be 0 and the second run must propose no writes.** Otherwise do not offer to apply. Return to Step 7, find the cause and fix the plan.

- `show diff`: Print the full unified diff for `AGENTS.md` and every existing destination, and the full content of each new file. Ask again.
- `drop <item numbers>`: Remove those items, redo Step 7 on the reduced plan and present a fresh plan. Never apply a subset of an approved plan without re-proposing it.
- `no`: Abort without modifying anything.
- `yes`: Proceed to Step 9.

---

## Step 9 — Apply

After explicit `yes`, **before the first write**, re-read `AGENTS.md`, every existing destination in the plan and the installed sources used for approval. If any differ from the reviewed revision, write nothing and request fresh approval for an updated plan.

1. **Build the final `AGENTS.md` in memory.** Start with the revalidated original and apply all approved root hunks together as one patch. Include trigger insertion, migration wrapper and boilerplate removal, child heading promotion, and every other approved root change. If any hunk does not apply exactly at its approved location in the original, write nothing and request fresh approval. Leave all text outside the hunks unchanged.
2. Check that the result preserves the override block, bootstrap line, `# AGENTS.md` heading, matching pitfall headings, inline warnings, all `potential-conflict` spans and remaining section order. Move only approved pitfall spans. Recheck the binding read chains and routing checks against this root and the planned destinations; do not proceed on uncertain coverage. Repeat the Step 7 Markdown target check. If a target changed, stop before writing and request approval for a revised plan.
3. **Write destinations first**, exactly as shown in the approved plan: new rule modules, edits to existing modules, docs, `CHANGELOG.md`/`README.md` sections and backlog entries. Create parent directories if needed. Edit existing files only within the approved hunks.
4. Once all destination writes succeed, write the prepared root to `AGENTS.md` once. Do not reapply the hunks.
5. **Verify after writing.** Re-read the root, every module and every relocation target; check each Step 3 literal where its statement survives. Retrace each shared deletion's chain from the written root to the actual replacement in the installed chunk or directly mandated contract, and each routed rule's trigger to its module. Confirm timing and equivalence again; literal presence elsewhere is not proof. Re-run the convergence check on the written files. Report any failed check immediately.
   Repeat the Step 7 pitfall and Markdown target checks on the written files.

Do not create backups. Rely on the user's pre-run git commit; do not abort at this stage if they skipped it.

---

## Step 10 — Report

After writing, report the results:

```text
Done.

Semantic rules: <R> → <R_root> in AGENTS.md + <R_mod> in modules (0 live rules lost)
Always-loaded AGENTS.md: <K> → <K'> lines, <C> → <C'> chars (-<p>%)

- Deleted: <N> spans (chunk duplicates)
- Merged: <N> internal duplicates
- Routed: <N> rules → <N> modules behind <N> triggers
- Compacted: <N> spans (rationale/examples dropped)
- Extracted: <N> spans → <N> files
- Removed as obsolete: <N> items
- Moved to backlog: <N> items → `docs/backlog/`
- Cleaned up: <N> sections (migration cruft)

Still in AGENTS.md by blocked category:
- <category>: <n> lines, <c> chars — <why>

Files created/updated:
- `<path>` — <N> lines (new | edited)

Conflicts left for you (<N>):
- <short label>: `<variant A>` vs `<variant B>` — both kept, differs in <dimension>

Verification: warnings, headings, markers, literals, Markdown targets, read chains, triggers and second-run convergence <passed | failed: details>

[If a real CLAUDE.md was found:]

Note: project root contains a real CLAUDE.md file (not a symlink). Modern agents (Claude Code,
Codex CLI, OpenCode) all read AGENTS.md. Consider merging CLAUDE.md content into AGENTS.md and
deleting CLAUDE.md as a separate manual step.
```

---

## Examples

### Routing and ambiguity

Project content below the bootstrap:

```text
## Workflow
- Never commit `.env` files.
- Use a read-only connection for audit exports.

## Web app
<35 lines of rules for apps/web/, including:>
- Run `pnpm test:e2e` before finishing any change under `apps/web/`.
- In `apps/web/`, prefer server components.

## Releases
- Releases require approval from the release owner.
- A CI tag counts as a release.
```

In this example, most tasks invoke `task run`. Only the runner can decode the job token to identify the operation, and it starts that operation immediately.

Plan:

- `Never commit .env files` → `global-obligation`: any task may commit. Stays.
- `Use a read-only connection for audit exports` → a trigger on `task run` fires on most tasks; no narrower trigger reliably fires before an audit export. Stays as `ambiguous-routing`.
- `## Web app` → route to `docs/agents/web.md` behind ``- **MUST read [...](docs/agents/web.md) before** changing files under `apps/web/`.`` The e2e rule applies at task end, and the trigger fires earlier. `prefer` stays `prefer`.
- `## Releases` → two short lines; a trigger naming "releases or pushing CI tags" costs about as much. Stays as `no-net-reduction`. With a longer release section, the trigger must name CI tags explicitly; a trigger naming only releases would lose the classification's effect.

Suppose `pnpm test` and `pnpm release` are the only ways to start the source-mode tests. The release script starts the tests indirectly. If all other checks pass, route the test warnings behind this root trigger:

```text
- **MUST read [test rules](docs/agents/tests.md) before** running `pnpm test` or `pnpm release`.
```

A trigger for `pnpm test` alone misses the release workflow. Keep the warning inline if you cannot verify all entry points.

When moving a warning from `AGENTS.md` to `docs/agents/tests.md`, change `[modes](docs/test.md#modes)` to `[modes](../test.md#modes)` if both resolve to the same section. Keep `pnpm test --config docs/test.json` unchanged. If you cannot verify `#modes`, do not move the warning.

### Second run

After the plan above is applied, `AGENTS.md` has a `## Scoped rules` section with the web trigger, and `docs/agents/web.md` holds the web rules once. Re-running the skill:

- the trigger is a `routing-trigger` that verifies under Step 5.4: no proposal;
- each web rule is present once in its module and covered by the trigger: no proposal;
- the `.env`, audit-export and release spans classify with the same blocked categories: no proposal;
- extracted docs already contain their content: "already present — no write";
- retained rules are already compact: no rewording.

The run prints the no-op message with sizes and the blocked table. Any proposed write (a re-appended section, a second trigger for the same module, a cosmetic rewording) means the first plan failed convergence.

### Slug collision

A `## Cache` section describes build-cache internals, and `docs/architecture/cache.md` already exists but describes HTTP response caching. Do not append to it. Target `docs/architecture/build-cache.md` and report the choice. If the existing file already described the build cache, edit its matching section to add only the details it lacks.

---

## What this skill does NOT do

- Never modify `.datamitsu/` or managed files except for the project-owned root content specified in invariant 5. Shared chunk optimization is a separate task.
- Never resolve conflicts independently. Report plausible command variants; do not reconcile them.
- Normalize under the invariants; do not summarize or lose detail.
- Never promise or enforce a size cap.
- Leave symlinks like `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `.windsurfrules` untouched; they reflect `AGENTS.md` automatically.
- Do not add tracking markers, version numbers or state files. Recognize prior runs from content alone; use current chunks as the source of truth each run.
- Do not validate the author's override block.
- In `README.md` and `CHANGELOG.md`, only add to or edit the section matching relocated content; never rewrite or remove unrelated existing content.
- Do not turn workflows into skills. A workflow that might suit a skill may be mentioned in the report; a skill never replaces a mandatory rule.

---

## Edge cases

**No `AGENTS.md` in project root.** Abort with message: "No AGENTS.md found in project root."

**Multiple bootstrap lines.** Use the first one. Warn that subsequent ones are ignored; this is malformed input.

**Bootstrap line points to a file outside `.datamitsu/`.** Abort. This skill is only for datamitsu-managed projects.

**Active chunk file does not exist on disk** (`.datamitsu/` was deleted or never generated). Abort and report the missing installed chunk. Recommend `{{datamitsu}} init` only if the launcher has been verified as described in the Datamitsu Agent Guide section "Finding the invocation". Do not install tooling or initialize the repository as part of analysis.

**`AGENTS.md` is empty or has only the bootstrap line.** Nothing to clean. Print: "AGENTS.md has no project content beyond the bootstrap. Nothing to do." Exit cleanly.

**No pitfall parent heading.** Identify the warning by its content. Apply the same scope, priority and read-before checks as for a warning under a matching heading.

**A span matches a shared rule but adds a project-specific exception.** Keep the exception. Propose deleting the matching part only if the complete plan passes the Step 4 proof and the exception still applies with the same priority; otherwise keep both.

**One conflicting span is clearly stale** (e.g., its script is absent from `package.json`). Still report the conflict. State which variant the repository supports and why; leave the decision to the user.

**Existing trigger names a missing module.** Report it as broken and keep the trigger. Do not recreate the module from memory or route new rules to it.

**Destination directory does not exist.** Create it at apply time, as shown in the plan.

**Destination file already exists.** Apply Step 5.1 eligibility before editing a matching section or marking content already present. Choose a more specific slug for an unrelated topic. Never overwrite the whole file or append a duplicate.

**Only compaction is possible.** That is still a valid run: propose compaction only, with empty sections for the rest.

**No reduction candidates.** Only when no span qualifies for deletion, merge, routing, extraction, obsolete removal, backlog or compaction, print the size and the blocked table, then: "AGENTS.md is already clean. Everything left must stay in the always-loaded file (see blocked categories), and no span compacts without losing meaning. Nothing to do." Exit cleanly. Concise wording alone is never a reason to skip routing or extraction.

---

## Interaction style

- Be terse. Reports are scannable, not narrative.
- Quote exact line numbers and chunk section names.
- One-line "why" justifications. Do not explain the obvious.
- Never apologize for findings. The duplicates are facts, not the author's failure.
- Report conflicts flatly, without recommending a winner unless the repository itself provides the evidence.
