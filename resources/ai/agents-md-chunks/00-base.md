**These rules bind every repository referencing this file. Instructions above the reference in the including `AGENTS.md` override matching rules; all others below remain in full effect.**

## Language Policy

Write documentation, code comments, and commit messages in English unless explicitly instructed otherwise. This does not set the user conversation's language.

Use clear, concise technical English guided by ASD-STE100: prefer short sentences, familiar words, active voice, and direct instructions where appropriate. Accuracy and completeness take priority over simplicity. Preserve precise technical terms, conditions, and normative requirements. Formal ASD-STE100 compliance is not required.

Keep new function, variable, and type names in English. Preserve existing identifiers, API names, commands, quoted text, and explicit localization assets or tests. Explicit requests for another language or style take precedence.

## Code Commenting Guidelines

**Default to no comment.** First clarify code that needs prose with better names, smaller functions, or extracted constants. Comment only as a fallback for what genuinely cannot live in code; never describe code you just wrote.

Write comments ONLY for:

- **Non-obvious business logic** — domain rules or algorithms whose _why_ code cannot show.
- **Architectural decisions** — why this approach instead of a specific alternative.
- **Workarounds** — the bug, version, or constraint requiring the unusual shape.
- **Required doc comments** — Go exported identifiers and packages (the shipped `revive` config enables `exported` and `package-comments`). Such comments MUST add information beyond the signature. `// Foo does Foo` may satisfy the linter, but is forbidden restatement.

**All other comments are forbidden.** Never:

- restate what code does;
- state the obvious, label a standard pattern (`defer`/`finally` cleanup, a loop, a getter), or caption a function-body section;
- narrate edits, former behavior, or writing decisions. Put that in the commit message and git history;
- repeat the signature's parameter names, types, or return value.

**Test:** State what the comment adds beyond the line below. If you cannot, delete it. Apply this test to new comments and existing ones in code you change.

## Testing

- All tests MUST be isolated — never modify workspace root or shared state
- Each package/module must be independently testable
- Clean test artifacts in teardown hooks (`afterEach` / `afterAll` / `t.Cleanup`)
- Mock external dependencies to prevent network calls or file system mutations outside test scope
- Never commit `.only`, `.skip`, or equivalent markers in test files

## Git Workflow

Follow GitHub Flow with feature branches from main.

**Never bypass commit hooks or verification.** Do not pass `--no-verify` or an equivalent skip flag to `git commit`/`git push`, or disable, uninstall, or work around pre-commit, commit-msg, or pre-push hooks.

- If a hook fails, fix the root cause — code, commit contents, or local environment (e.g. broken toolchain/store) — then commit again.
- **Commits must stay signed.** If configured signing fails (e.g. a passphrase-locked SSH key is not loaded in the agent), STOP. Do not commit unsigned or disable signing. Tell the user signing needs attention and ask them to restore it.
- If you cannot commit cleanly, stop and report why. Never trade clean history or green CI for a shortcut that only looks green.

### Worktrees

Worktrees are managed with `wt`, installed by datamitsu. Never run `git worktree add`/`remove` manually or install `wt` separately (no `brew`, `cargo`, or `curl | sh`).

| Task                            | Command                                             |
| ------------------------------- | --------------------------------------------------- |
| Create a worktree and a branch  | `{{datamitsu}} exec wt -- switch --create <branch>` |
| List worktrees with their state | `{{datamitsu}} exec wt -- list`                     |
| Land the branch and clean up    | `{{datamitsu}} exec wt -- merge`                    |
| Drop a worktree and its branch  | `{{datamitsu}} exec wt -- remove <branch>`          |

Follow **Finding the invocation** in the Datamitsu Agent Guide. `wt switch` changes directories through shell integration, which child processes cannot do. Ask for the path, then move there:

```text
{{datamitsu}} exec wt -- switch --create <branch> --no-cd --format=json
```

Activity markers in `wt list` and routing harness-created worktrees through `wt` require an optional plugin that datamitsu does not install. Suggest `wt config plugins <claude|codex|opencode|pi|omp> install`; do not run it because it writes to the user's machine-wide harness config, not this repository.

#### Parallel workers (opt-in)

On POSIX systems, the coordinator can use one Worktrunk checkout per task and give each writing
worker an isolated Jujutsu working copy. From the project, create a task checkout and its first
worker with `{{datamitsu}} exec agent-workspace -- start <task-branch> <worker-name>`. A worker
setup failure does not roll back the task checkout. For an existing task, run these from the
coordinator checkout root:

```text
{{datamitsu}} exec agent-workspace -- open <worker-name>
{{datamitsu}} exec agent-workspace -- patch <worker-name> <output-file>
{{datamitsu}} exec agent-workspace -- close <worker-name>
```

Start each worker at the path printed by `start` or `open` with its allowed paths and scope.
New workers start at the coordinator's committed `HEAD`, without local edits or dependencies.
Keep the coordinator attached to a task branch when opening a new worker.
Worker copies share Git storage, not working files. They are not security sandboxes. Workers
must not change refs, publish, rewrite history, or use the coordinator's working directory.

Workers run focused tests only and report missing prerequisites. They do not run Datamitsu
`check`, `lint`, `fix`, reconciliation, or full builds. This overrides the full task verification
rules for workers only. The coordinator runs the applicable task checks on the integrated
result, not for each worker or intermediate edit. Preserve pre-commit and CI gates. Reconcile
only when required by the project's configuration workflow, not because a check is due.

Stop the worker before exporting its patch. `patch` creates a file outside the worker directory
without overwriting an existing one. It includes binary changes but not new Git-ignored files.
Export requires a full working copy and refuses Git encoding, clean filter, or ident attributes
that change how files are stored. Use trusted Git configuration and a trusted worktree parent.
Review it before closing. Close workers before moving or removing the task checkout.
`close` retains worker files, including ignored files, and forgets the workspace. Do not
reuse a closed name in the same task.

Retry an interrupted `open` with `{{datamitsu}} exec agent-workspace -- open <worker-name> --resume`;
do not start a second worker in an active copy. Retry `close` with the same name. If a dead process
left a lock, stop all task commands and their children before running
`{{datamitsu}} exec agent-workspace -- recover-lock <pid>` with the reported PID, then retry.
Run only one recovery at a time.
Remove retained files separately after integration or explicit approval. Do not collect garbage
in shared Git storage as part of this workflow.

**Commit message format** (Conventional Commits):

- `feat:` new feature
- `fix:` bug fix
- `docs:` documentation only
- `refactor:` code restructuring (no behavior change)
- `test:` adding or updating tests
- `chore:` maintenance, dependency updates

Use `<type>[optional scope][optional !]: <description>`, with a space after the colon. Keep the description concise; put details and rationale in the body. No hard header-length limit applies. Natural capitalization, acronyms, and exact identifier spelling are allowed; keep the type lowercase.

## Dependency Management

- **Internal packages**: Always use workspace protocol references (`workspace:*`)
- **Peer dependencies**: Use caret ranges (`^`) for compatibility
- **Regular dependencies**: Pin exact versions for reproducibility
- After adding dependencies, run `{{datamitsu}} check` to sync and validate.

## Linting & Formatting

Run all linting and formatting through `{{datamitsu}} check`. Do not configure or run individual linters or formatters directly.

## AGENTS.md Maintenance

**Update AGENTS.md whenever code changes:**

1. Add to "Known Pitfalls" any issue contributors must know to work correctly today. A real defect nobody is fixing now belongs in `docs/backlog/` (see Backlog).
2. Update commands when scripts change.
3. Add examples for new patterns.
4. Update architecture notes for significant refactoring.

**Golden Rule:** Document what you had to figure out so others (including future AI agents) need not repeat it. Route it per Backlog; never leave it only in agent-private memory.

## Verification Checklist

Before completing any task:

1. Run the test suite if tests exist.
2. Run `{{datamitsu}} check`.
3. Verify the build succeeds.
4. Update AGENTS.md if you discovered a new pattern or pitfall.

## TypeScript Configuration

When creating or modifying `tsconfig.json` files, consult the [TypeScript Configuration Guide](.datamitsu/tsconfig.md).
