# Formatter configuration rules

## Shared settings

`indentSettings` in [src/datamitsu-config/constants.ts](../../src/datamitsu-config/constants.ts) is the **single source of truth** for indent width and line width across every formatter (prettier, oxfmt, ruff, typstyle, …). It is one object — `{ indentWidth, lineWidth }` — not a per-language map.

When wiring a formatter, reference `indentSettings.indentWidth` / `indentSettings.lineWidth` instead of hardcoding `2` / `100`, so every formatter stays in lockstep:

- Tools defined in `src/datamitsu-config/` read it directly (e.g. typstyle in `tools.ts`).
- The bundled `defineConfig` sources in `src/apps/*/index.ts` (prettier, oxfmt) import it from `../../datamitsu-config/constants` and feed it into the tool's native config (`printWidth`, `tabWidth`, …). These bundle into the inline config archive, so the value is baked in at build time.

Do not add new keys to `indentSettings` for one-off tools — keep it a single shared setting.

## Key ordering

**Alphabetical key order for YAML and `.properties` comes from `sort-keys`, not from `yq`.** The
sorting itself was deliberate and stays; what changed is the tool under it, because both `yq`
invocations lost data rather than restyling:

- YAML. `sort_keys(..)` orders keys without knowing that an alias may not precede its anchor, so a
  document declaring `z: &a` and referring to it from `b: *a` comes back with `b` first and stops
  parsing — `yamllint` then reports `found undeclared alias "a"` on a file `dm fix` had just written.
- `.properties`. The sorter round-tripped through YAML (`-p props -o props`), which folds `a.b` into
  a nested `a`, so a file holding both `a.b=hello` and `a=world` came out as `a = world` alone.

[src/apps/sort-keys](../../src/apps/sort-keys) is a Bun app in the shape of `lefthook-sort`, and it answers
both: a YAML document carrying an anchor, an alias or a merge key is **left exactly as it was** —
sorting it safely would mean ordering anchors before their aliases, which is a different operation
from "alphabetical" — and the `.properties` mode never parses values at all, ordering whole records
(a key line with its continuations and the comments above it) as text. Sequences keep their order in
both: a list is an order, and reordering `steps:` would change what the file means.

The format is its first argument (`sort-keys yaml …`, `sort-keys properties …`), so the two operations
in `tools.ts` are `sort-keys-yaml` and `sort-keys-properties` — the shape `yq-json` and `yq-yaml`
already had. Its exclusions are the ones the `yq` operation carried, for the same reasons: dclint owns key order
in Compose files, lefthook configs are ordered by the lifecycle they execute in, and
`yamlExcludeGlobs` holds the lock file and the SOPS documents whose MAC covers the values in the
order they appear. `yq-json` is untouched — JSON has no anchors.
