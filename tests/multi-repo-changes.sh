#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT
awk '/^#!\/bin\/sh$/ { copy = 1 } copy && /^```/ { exit } copy' \
  "$root/website/content/guides/multi-repo-changes.md" > "$fixture/update.sh"
test -s "$fixture/update.sh"
mkdir "$fixture/clone"
cd "$fixture/clone"
printf 'FROM node:22.14.0\nFROM node:22.14.0 AS other\n' > Dockerfile
printf 'FROM node:22.15.0\nFROM node:22.14.0 AS other\n' > "$fixture/expected"
printf 'unchanged\n' > README.md
sh "$fixture/update.sh"
cmp "$fixture/expected" Dockerfile
sh "$fixture/update.sh"
cmp "$fixture/expected" Dockerfile
printf 'FROM node:20\n' > "$fixture/unexpected"
cp "$fixture/unexpected" Dockerfile
if sh "$fixture/update.sh" 2> "$fixture/error"; then
  echo 'Expected unexpected base image to fail' >&2
  exit 1
fi
grep -q 'Unexpected base image' "$fixture/error"
cmp "$fixture/unexpected" Dockerfile
test "$(cat README.md)" = unchanged
test ! -e Dockerfile.bak
