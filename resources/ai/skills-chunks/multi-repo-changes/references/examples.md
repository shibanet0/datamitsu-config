# Transformation examples

Use these examples with the [multi-repository workflow](../instructions.md). Run each transformation from the target clone root. Use disposable fixtures before previewing approved repositories.

## Replace an exact Docker base image

For a Dockerfile that must start with `FROM node:22.14.0`, use this script. It accepts the already-updated line, rejects any unexpected first line, and preserves later stages.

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
  'FROM node:22.14.0')
    sed -i.bak '1s/^FROM node:22\.14\.0$/FROM node:22.15.0/' "$file"
    rm "$file.bak"
    ;;
  *) echo "Unexpected base image in $file: $first" >&2; exit 1 ;;
esac
```

Expect only the first line to change. Run the script again and expect no new edits. With an unexpected first line, expect a nonzero exit and no edits.

## Update an exact JSON dependency pin

Use `jq --exit-status` through the verified Datamitsu launcher. Check the existing value before changing it. The example prints the candidate manifest for comparison; do not redirect output to the input file.

```text
{{datamitsu}} exec jq -- -e '(.devDependencies["@shibanet0/datamitsu-config"]) |= (if . == "0.0.3-alpha-27" or . == "0.0.3-alpha-28" then "0.0.3-alpha-28" else error("unexpected config pin") end)' package.json
```

In the reusable script, skip writing if the pin is already current. When it changes, refresh the lockfile with the project's pinned package manager.

## Refactor a TypeScript call

For a file where `client` is known to refer to the intended API, replace `client.fetchUser(id)` with `client.getUser(id)`. First omit `--update-all` to review the matches. Check that `other.fetchUser(id)` and string literals remain unchanged. A structural match proves syntax, not the identity of the receiver's binding.

```text
{{datamitsu}} exec ast-grep -- run --lang ts --pattern 'client.fetchUser($ID)' --rewrite 'client.getUser($ID)' --update-all src/users.ts
```
