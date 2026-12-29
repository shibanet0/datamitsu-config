# Multi-Repo Changes

Use this workflow only when the user explicitly authorizes maintenance across multiple repositories. Read the bundled [transformation examples](references/examples.md) when preparing an unfamiliar transformation.

## Define the scope

Confirm the host, exact `owner/repo` list, base branches, target files, expected change and exclusions. Ask about missing or ambiguous targets before proceeding. Never expand the list through organization discovery or wildcards. Permission to prepare and preview changes does not authorize remote writes.

## Prepare the transformation

Choose the narrowest tool for the change. Use the managed app names from the trusted configuration:

- Use `{{datamitsu}} exec ast-grep` for structural code matches and rewrites.
- Use `{{datamitsu}} exec jq` for JSON and `{{datamitsu}} exec yq` for YAML data changes.
- Use the bundled managed app `{{datamitsu}} exec jscodeshift` for programmable JavaScript or TypeScript transformations when `ast-grep` is insufficient. Always pass `--fail-on-error` and have the script propagate any nonzero exit status to Multi Gitter so it cannot publish partial edits.
- Use `{{datamitsu}} exec multi-gitter` to orchestrate the same reviewed transformation across the approved repositories.

Prepare an idempotent script outside the target clones. Limit writes to in-scope files, validate inputs before writing and preserve unrelated content. Return success without edits for an already-correct target. Report malformed or ambiguous inputs as errors with a nonzero exit status. Keep commits and remote operations out of the script.

Multi-gitter runs the script with each clone as its working directory. Supply an absolute path to the script and resolve any supporting files relative to the script, not the clone. Do not rely on the originating project's working directory or trust a clone's configuration by default.

## Isolate every preview and apply

Multi Gitter loads home configuration even with an explicit `--config`. Before each preview and each authorized apply:

1. Build a clean, allowlisted process environment from scratch for the Datamitsu launcher and its child processes. Inherit no `GIT_*` or unrelated `XDG_*` variables. Set `HOME` on POSIX or `USERPROFILE` on Windows to the absolute path of a fresh, empty, private temporary directory. Never copy or link Multi Gitter configuration into it. Set `XDG_CONFIG_HOME` to a new private subdirectory, `GIT_CONFIG_NOSYSTEM=1` and `GIT_CONFIG_GLOBAL` to the absolute path of an empty private file in the temporary directory. Use a trusted `PATH` and add only explicitly needed credentials and variables.
2. In that environment, verify that `{{datamitsu}} exec multi-gitter` resolves to the trusted Datamitsu executable, configuration and expected managed Multi Gitter version. Verify the script's managed tools from a clone-like working directory under the same environment. Select the trusted Datamitsu configuration by absolute path if needed. Stop if verification fails; do not fall back to the normal home.
3. Verify that `git` on the isolated `PATH` resolves to a trusted executable. Require `--git-type cmd` for both preview and apply so Git honors `GIT_CONFIG_NOSYSTEM=1`. Stop if the executable cannot be verified.
4. Use separate preview and authorized apply runs for each distinct approved base branch. Check each planned `{{datamitsu}} exec multi-gitter -- run` invocation against the approved host, base branch and exact repository list for that branch. Require an explicit `--base-branch <branch>` in both preview and apply, one explicit `--repo owner/repo` per repository approved for that branch and no other target selectors. Require explicit `--author-name` and `--author-email` values for both preview and apply. Use the same approved identity in both because even a preview can create local commits. Stop on any mismatch. Use the verified launcher in that same isolated environment for the run.

## Verify locally and preview

1. Run the script on a disposable local fixture containing a matching file and an unrelated file. Compare the entire result with the expected change, including the untouched file.
2. Run it again on that same fixture. Require success and no additional diff.
3. Test a separate failure fixture with malformed or ambiguous input. Require a clear diagnostic, nonzero status and no partial edits. Fix any discrepancy and repeat all checks.
4. Preview each approved base branch with `{{datamitsu}} exec multi-gitter -- run`, the absolute script path, `--base-branch <branch>`, one explicit `--repo owner/repo` per repository approved for that branch, `--dry-run` and `--log-level debug` to expose diffs. A dry run still executes the script.
5. Reconcile the results against the exact list. Inspect every diff, no-op and error. Verify that each no-op is expected and that no files outside scope changed. Treat missing results or unavailable diffs as unverified, not successful. Resolve discrepancies and repeat the preview before proceeding.

## Obtain authorization and report

Present the per-repository preview and stop. An ordinary apply requires explicit user authorization for both pushing the feature branch and creating a pull request (PR) or merge request (MR) for the reviewed targets. If the user authorizes only a feature-branch push, use `--push-only` for both preview and apply. If the preview omitted `--push-only`, repeat it with that flag and obtain approval before applying. Never use `--skip-pr`: it pushes directly to the base branch. Never enable auto-merge. If the script, inputs or scope change, repeat verification and request fresh authorization.

For each authorized apply, repeat the isolation and verification steps with a fresh private home. Use the same explicit `--base-branch <branch>`, reviewed script and explicit repository list as in the corresponding preview. Confirm that each created PR or MR targets the approved base branch for that run. Report any mismatch or unverified target as an error. Report each repository's outcome, including confirmed PR or MR URLs and target branches where created, no-ops with reasons, and errors or skipped actions. Distinguish preview results from completed remote changes.
