# Multi-repository changes

Use Multi Gitter to run one reviewed transformation in independent clones and, after approval, open one PR or MR per changed repository. It is an on-demand app, not a check or hook. The `dm-multi-repo-changes` skill gives agents the same workflow.

## Choose a transformation tool

Use ast-grep for syntax-aware changes across languages and jq or yq for JSON or YAML. Use the managed jscodeshift app for programmable JavaScript or TypeScript changes beyond ast-grep: `{{datamitsu}} exec jscodeshift -- --fail-on-error --parser=ts --transform /absolute/campaign/transform.cjs src/users.ts`. Propagate the nonzero exit status from the campaign script so Multi Gitter does not publish partial edits. Multi Gitter distributes the script; it does not define the transformation.

## Prepare and test locally

Agree on the exact repositories, base branches, files, old and new values, and validations. Make the already-updated state a successful no-op. Fail on missing or unexpected input instead of silently reporting success. Keep commits, pushes and publication out of the script.

Multi Gitter runs the script from each clone's root. Pass an absolute script path and use clone-relative paths for target files. Do not assume the initiating checkout's `node_modules`, configuration, or `PATH` is available. For managed tools, verify the launcher from a disposable clone and pin the trusted orchestration config by absolute path, disabling target config discovery. For example, with a verified absolute Datamitsu executable and a self-contained trusted config, use this Bash function in the script:

```bash
dm() {
  "${DM_BIN:?Set an absolute Datamitsu executable}" \
    --no-auto-config --config "${DM_CONFIG:?Set an absolute trusted config}" "$@"
}
```

Export both variables before the local trial and the preview. From the trial directory, run the function with `exec` to confirm the expected apps and probe the required versions. In agent instructions, `{{datamitsu}}` denotes the verified launcher, not shell syntax.

### Update a Docker base image

For Dockerfiles expected to start with exactly `FROM node:22.14.0`, use this script. It preserves later build stages and rejects unexpected first lines. Make it executable before use.

```sh
#!/bin/sh
set -eu
file=Dockerfile
first=
if ! IFS= read -r first < "$file"; then
  echo "Cannot read the first line of $file" >&2
  exit 1
fi
case "$first" in
  'FROM node:22.15.0') exit 0 ;;
  'FROM node:22.14.0') ;;
  *) echo "Unexpected base image in $file: $first" >&2; exit 1 ;;
esac
sed -i.bak '1s/^FROM node:22\.14\.0$/FROM node:22.15.0/' "$file"
rm "$file.bak"
```

Run the script in a disposable checkout. Expect only the first line to change. Run it again and expect the diff to remain identical. Change the fixture to an unexpected base image and check that the script exits nonzero without editing it.

From the `datamitsu-config` checkout, run `pnpm dm exec task -- test:multi-repo-changes` to verify these cases locally without contacting a forge.

### Update a Datamitsu config dependency

For an exact dependency pin stored under `devDependencies` in `package.json`, validate the previous value before replacing it. This command prints the candidate manifest. Compare it with the original before writing; jq may change formatting. In the reusable script, skip writing if the pin is already current and refresh the lockfile with the project's pinned package manager when the pin changes.

```text
{{datamitsu}} exec jq -- -e '(.devDependencies["@shibanet0/datamitsu-config"]) |= (if . == "0.0.3-alpha-27" or . == "0.0.3-alpha-28" then "0.0.3-alpha-28" else error("unexpected config pin") end)' package.json
```

### Refactor a TypeScript call

For a file where `client` is known to refer to the intended API, replace `client.fetchUser(id)` with `client.getUser(id)`. First omit `--update-all` to review the structural matches. Verify that `other.fetchUser(id)` and string literals remain unchanged. Ast-grep matches syntax, not the identity of the receiver's binding. Treat a no-match result as a no-op only after checking the expected postcondition; do not swallow tool failures.

```text
{{datamitsu}} exec ast-grep -- run --lang ts --pattern 'client.fetchUser($ID)' --rewrite 'client.getUser($ID)' --update-all src/users.ts
```

## Preview and apply

Run the same tested Docker script through Multi Gitter. Substitute only approved repositories and an absolute script path. [Multi Gitter can load its home configuration](https://github.com/lindell/multi-gitter/blob/v0.64.0/cmd/config.go) even when you pass `--config`, filling unset flags from home defaults. An explicit YAML file containing `{}` does not prevent home defaults from adding repositories, suppressing PR creation, or enabling automatic merge.

For **each** preview and apply, start with an empty process environment and add only the values the run needs. Use a fresh private home and XDG config directory, disable system Git configuration, and point Git's global config at a private empty file. Do not inherit `GIT_*`, XDG variables, or startup hooks from the parent shell. Use a trusted `PATH` that contains only the required executable directories. On Windows, use an equivalent process with a clean environment and set `USERPROFILE` to the private home. This isolates process-level configuration; it is not a sandbox for the script or clones.

This POSIX example starts a clean shell from a trusted directory. Set `trusted_path` to the required executable directories, and use the verified absolute `DM_BIN` and `DM_CONFIG` paths. Inside the clean shell, load only the required provider credential (for example `GITHUB_TOKEN` for GitHub) using your approved credential mechanism. Keep tokens out of command arguments and logs, and disable shell tracing.

```bash
campaign_home=$(mktemp -d) || exit 1
trap 'rm -rf -- "$campaign_home"' EXIT
mkdir "$campaign_home/xdg" || exit 1
: > "$campaign_home/gitconfig" || exit 1
printf '{}\n' > "$campaign_home/empty.yaml" || exit 1
env -i HOME="$campaign_home" XDG_CONFIG_HOME="$campaign_home/xdg" \
  GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL="$campaign_home/gitconfig" \
  PATH="${trusted_path:?Set a trusted PATH}" \
  DM_BIN="$DM_BIN" DM_CONFIG="$DM_CONFIG" /bin/sh
```

Verify the launcher and required app versions in that clean shell, including from the disposable clone. If verification fails, fix the explicit inputs rather than restoring the normal environment. Run the command in that same shell. For GitLab, select the appropriate provider and confirm the credential variable and explicit repository syntax with the pinned CLI's `run --help`.

Verify that `git` on the clean shell's `PATH` is the trusted Git executable. Use `--git-type cmd` so the Git subprocess honors `GIT_CONFIG_NOSYSTEM` and `GIT_CONFIG_GLOBAL`. Set `campaign_author_name` and `campaign_author_email` to the approved commit identity in the clean shell. Multi Gitter can create local commits even in dry-run mode, so pass both values explicitly and use the same identity for preview and apply.

```text
{{datamitsu}} exec multi-gitter -- run /absolute/campaign/update-docker.sh \
  --config "$HOME/empty.yaml" \
  --git-type cmd \
  --author-name "${campaign_author_name:?Set the approved author name}" \
  --author-email "${campaign_author_email:?Set the approved author email}" \
  --repo example/service-a --repo example/service-b \
  --base-branch main --branch update-node-base \
  --commit-message 'Update Node base image' \
  --pr-auto-merge=false \
  --dry-run --log-level debug
```

Replace `main` with the approved base branch. Always pass `--base-branch` explicitly in preview and apply, even if it matches the default branch. If approved base branches differ, run a separate preview and apply for each branch, listing only the repositories approved for that branch.

`--dry-run` still runs the script in each clone, but does not push changes or open PRs or MRs. Review every diff and reconcile successes, no-ops, skips and failures against the original list. Missing output is not evidence that a repository passed.

Stop after presenting the preview. The normal apply pushes feature branches **and** opens PRs or MRs. Remove `--dry-run` only with explicit approval for both actions on the reviewed targets. For feature-branch pushes only, preview with `--push-only` and keep that flag on the approved apply. Never use `--skip-pr` for this: it pushes directly to the base branch. Keep auto-merge disabled in both modes.

Use the same isolation procedure with a fresh private home for apply. Keep the approved `--base-branch` from the preview. If the mode, target branches, script or approved repository list change, preview again. Verify that each created PR or MR targets the approved base branch. Report each repository's outcome, confirmed PR or MR URL where applicable, and any skip or error.
