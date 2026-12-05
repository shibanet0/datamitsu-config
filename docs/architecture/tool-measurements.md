# Tool measurements

## Markdown structure

What no formatter reports is the structure: a fence with no language, a bare URL, a skipped
heading level or a table with inconsistent columns. The original measurement found 42 such
findings across 45 Markdown files, none reported by another tool in the toolchain.

## Spell-checker measurements

Vale and Harper arrived as a second spell checker with no
project dictionary, so cspell — which has one — reported nothing while they reported the project's
own vocabulary back at it: vale 1294 findings, every one `Vale.Spelling` (`config` ×216, `knip` ×188,
`oxlint` ×104); harper 1762, of which 800 are spelling and the rest style preferences such as
"config → configuration" (×299) and heading title case (×167). harper also reads its user dictionary
from the developer's home directory, so its verdict differs per machine.

## defineConfig history

Background for [The Two defineConfig Signatures](../../AGENTS.md#the-two-defineconfig-signatures).

- **oxlint signature.** oxlint's `defineConfig` used to take the config first and consult no manifest, so its `nextjs`, `react`, `vue`, `jsx-a11y`, `react-perf` and `vitest` plugins ran in every project regardless of shape — a package with no Next.js in its tree still failed on `next/no-img-element` for an `<img>` in a plain React component. Passing no manifest still yields every plugin, so a config generated before the parameter existed keeps working.
- **oxfmt signature.** oxfmt briefly took the manifest too: `svelte` was gated on it, because enabling it loads `prettier-plugin-svelte`, which requires `svelte/compiler`. The managed oxfmt app ships `svelte` in its own `dependencies` (see `apps.ts`), the plugin loads only when a `.svelte` file is actually formatted — 0.03s either way on a TypeScript-only run, measured — and the gate answered from the git root, so a monorepo whose svelte lived in a workspace had to turn it on by hand. The window existed only inside one pull request — no published version ever generated `defineConfig(packageJSON)` — so a compatibility path that told a manifest from an overrides object by its keys guarded nothing and was removed.
- **Per-project oxfmt config.** A per-project managed config was tried and reverted. It would have let each workspace answer for itself, but oxfmt carries no `projectTypes` — it formats by file type, so it has to reach a Go module's markdown — and the managed config therefore landed in _every_ detected project: measured on a bare fixture, `oxfmt.config.ts` appeared in `.github/workflows/` and `docker/` as well as the root. The same fixture showed that `datamitsu init` writes `.datamitsu/` links and no managed configs at all.

### Spread regressions

The object forms of oxlint, stylelint and oxfmt each spread at first, and the shape anyone would write to adjust one thing then deleted a shared decision:

- oxlint: `defineConfig(pkg, { rules: { … } })` replaced ~330 shared turn-offs with that one entry — measured at 3989 errors on this repository, including two rules that cannot both be satisfied.
- stylelint: `defineConfig({ overrides: [ … ] })` dropped the `postcss-html` wiring, because everything that makes a component parse lives in `overrides` — `.svelte` then failed with `Unknown word <script>`, `.vue` with `Unknown word </style>`, `.scss` with `Invalid double-slash CSS comment`.
- oxfmt: the same key, milder consequence — losing `jsonAlwaysExpandedOverride` reformatted every JSON file in the project.
