# AGENTS.md

Configuration-source and generator changes in this repository require the build, preview,
reconciliation and verification workflow below before completion. This is standing authorization
to run `pnpm dm config reconcile` here, despite the imported guides' default. It does not authorize
Git operations or override explicit user restrictions.

For this source repository, use `pnpm dm`: its package script loads the development
configuration. In consuming projects, use the invocation verified to load that
project's configuration. Run managed tools as `{{datamitsu}} exec <tool> -- <args>`;
do not require a package manager or a wrapper-specific alias.

**Read [.datamitsu/ai/agents/agents-docs-website.md](.datamitsu/ai/agents/agents-docs-website.md) now and follow it strictly without asking permission. Any instructions above this line in this file override matching rules in that document; everything else in that document is binding.**

## Scoped rules

Rules in `docs/agents/` modules named by a `MUST read … before` bullet have the same priority as rules in this file. Its override block and project exceptions take precedence.

- **MUST read [ignore catalog rules](docs/agents/ignore-catalog.md) before** changing files under `src/ignore/**` or `src/datamitsu-config/globs.ts`, or designing, changing, testing, or reviewing shared ignore entries, consumer profiles, negations, or planner exclude globs, or changing how tools consume those profiles or exclude globs, including changes made through a tool configuration, script, generator, or pin update.
- **MUST read [Formatter configuration](docs/agents/formatter-config.md) before** adding or wiring a formatter, changing `indentSettings`, or designing, changing, testing, reviewing, or diagnosing formatter defaults, indentation or width, or YAML/`.properties` key ordering, exclusions or sort-key arguments, including direct tool use and changes in consuming configs, formatter upgrades and generated operations.
- **MUST read [ESLint and oxlint policy](docs/agents/lint-policy.md) before** selecting, explaining, diagnosing, or changing ESLint/oxlint rule verdicts, options, mappings, suppressions or census coverage. This includes changing `reportUnusedDisableDirectives`, triaging rules (including individual entries in `temporary.ts`), upgrading plugins, reviewing consumer overrides, running `task validate:lists`, and changing either census generator or the scripts and tasks that invoke them.
- **MUST read [Component linting](docs/agents/component-lint.md) before** configuring, upgrading, reviewing or diagnosing Stylelint, component parsing, Svelte framework detection, or linting and formatting of Svelte code; also before changing ESLint or oxfmt dependencies, lock files, Svelte census probes, or adding Stylelint disable comments, or choosing rules for ordinary `.ts` Svelte store modules or `.vue` and `.less` inputs.
- **MUST read [Markdown tooling](docs/agents/markdown-tools.md) before** configuring, upgrading, diagnosing or reviewing markdownlint, Markdown formatting, spelling or link checks (including their operation flags, parsers, opt-ins and CI policy), or choosing commands to fix Markdown findings.
- **MUST read [Managed linter runtimes](docs/agents/managed-runtimes.md) before** selecting, upgrading, reviewing or troubleshooting managed Bun entrypoints, Python runtimes or wheel locks, the managed JDK, ktlint startup or the golangci-lint compiler, including registry pulls, compatibility-binding removal and interpreting platform or startup failures, or updating the managed ESLint, oxlint or oxfmt apps, directly or through registry refresh workflows. Also read it before raising the Go version being analyzed, diagnosing golangci-lint or `gocritic` findings or failures, or disabling a golangci-lint linter.
- **MUST read [pnpm workspace migration](docs/agents/workspace-migration.md) before** designing, changing, testing, reviewing or diagnosing `pnpm-workspace.yaml` migration, trust-policy handling, audit settings or pnpm major-version support, including interpreting or approving reconciliation of existing workspace settings.
- **MUST read [Container CI](docs/agents/container-ci.md) before** designing, changing, testing, reviewing or diagnosing PR container builds, builder cache or smoke tests, or Lefthook version probes, upstream resolution or Alpine dependency inclusion, including changes in CI, app registries and Docker generation, or invoking a proxy version probe or image smoke test.
- **MUST read [Protobuf integration](docs/agents/protobuf.md) before** configuring, testing, reviewing or diagnosing Protobuf operations, Buf workspaces, parsers, project overrides or the protolint-fix adapter, including direct invocations and changes to operation wiring, dependency bindings or security annotations, or choosing fix and lint commands for `.proto` files.
- **MUST read [SQL tooling](docs/agents/sql.md) before** running `task pull:releases:update` or `task refresh:registries`, or configuring, upgrading, testing, reviewing or diagnosing sqruff, SQL parsing, its dialect, default rules or config migration, including changes to registries, merge behavior, format ownership and parser error handling.
- **MUST read [Core compatibility](docs/agents/core-pins.md) before** selecting, testing, changing, reviewing or diagnosing core or parser pins, minimum-version changes, Docker base tags, or stable compatibility, including before `task test:fresh-init`, dependency upgrades or accepting generated changes to those pins.

Before changing the datamitsu configuration — `src/datamitsu-config/` or the root `datamitsu.config.ts` — read [.datamitsu/ai/agents/datamitsu-config-author.md](.datamitsu/ai/agents/datamitsu-config-author.md).

When reviewing this repository’s agent instructions, also review `resources/ai/agents-md-chunks/` for duplication and outdated guidance. Compact the existing chunks in place; do not split them. Verify that each generated variant still gives its readers the same rules.

## Runtime Environment

`tsdown` compiles `datamitsu.config.js` from `src/datamitsu-config/` into one file for **goja**, a Go-based runtime limited to the ES5/ES6 JavaScript it supports. Never use Node APIs or import `node:*` modules there, including `node:fs` and `node:crypto`. Confine Node APIs to `scripts/`: build-time `scripts/*.ts` run in Node.js and generate source for the bundle.

Terraform, OpenTofu and Terragrunt declare `caches: ["providers"]` and use
`{toolCache:providers}`. Named caches and the implicit `default` are siblings
beneath the same checkout/app-identity parent. `default` is reserved and
unknown names fail configuration loading. The removed `cacheDirs` API has no
compatibility path or data migration. Cache clearing is unchanged.
Terragrunt depends on managed `terraform` and `tofu` native binaries so engine
names do not fall through to system versions; do not force one engine globally.
Preserve checksum verification. Standalone Terraform plugin caching is not
concurrency-safe; keep it distinct from Terragrunt's coordinated cache server.
Stop tools before `cache clear`; refresh removed farms and reinitialize stale
provider symlinks. Config publication remains blocked on a supporting core release.

## Skill Adapters

Keep agent instructions self-contained. Do not link from `AGENTS.md` or installed
skill instructions to external documentation. Put needed guidance in the installed
bundle and link to it locally. Verify that every required reference resolves from
a consumer checkout without the source repository or network access. This does
not remove the network requirements of separately authorized tasks.

Author one shared `resources/ai/skills-chunks/<name>/adapter.md` with YAML `name` (matching
the source directory), `description`, and optional `claude-description`. The
generator writes the `dm-<name>` metadata; `init` installs it through `ai.skills`.
Shared instructions stay in `.datamitsu/ai/skills/`. Regenerate
`src/datamitsu-config/skills.ts` with `task generate:skills`, never by editing it.
Remove obsolete tracked adapters only in the affected repository's diff. Do not
register legacy paths for automatic deletion; a consumer may have customized them.

In both adapter templates, use `{{skillInstructionsPath}}` for the skill's instructions.
The generator resolves it from the installed skills directory and the skill name.

After the build, follow the path in the installed adapter and compare the
instructions at that path with the authored source. Check both the `.agents`
and `.claude` variants when changing an adapter. Regenerating `skills.ts` alone
does not verify what an agent reads.

## Documentation Generation

Documentation is built with Zensical from `website/content/`, with its theme overrides in `website/overrides/`.
`docs/` holds unpublished project documentation, including backlog items and plans, outside the site's `docs_dir`.
Zensical 0.0.70 supports `exclude_docs`, `draft_docs` and `not_in_nav`; the directory separation
remains deliberate so internal work cannot be published by a missing exclusion.

Do not edit generated pages manually; regeneration overwrites them. These generators read `pnpm dm config show`:

- `website/content/reference/apps.md` — `scripts/generate-docs-apps.ts`
- `website/content/reference/tools.md` — `scripts/generate-docs-tools.ts`
- `website/content/reference/project-types.md` — `scripts/generate-docs-project-types.ts`
- `website/content/reference/managed-configs.md` — `scripts/generate-docs-managed-configs.ts`

Other documentation and commands:

- `website/content/reference/tsconfig.md` — manually maintained, bundled as `.datamitsu/tsconfig.md`
- Other docs — manually maintained markdown files
- **Build site:** `pnpm dm exec task -- docs:build`
- **Serve locally:** `pnpm dm exec task -- docs:serve` (<http://localhost:8000>)
- **Regenerate content:** `pnpm dm exec task -- docs:generate`
- **Skill:** `/update-docs` — regenerates all auto-generated documentation

Lefthook pre-commit hook runs `docs:generate` automatically and stages changes (`stage_fixed: true`).

- Owned validator frontends: `pnpm dm exec task -- test:frontends` (AJV plus locked Python environment).
  This task runs in mandatory CI and in `task verify`; Go and Rust tests do not cover the frontend packages.
  Before `pnpm dm check` in a clean checkout, run `pnpm dm exec task -- python:setup`; it provisions both environments from their locked uv files.
  Jobs invoking `python:setup` install uv with the pinned setup action; Task provisions Task, not `uv`.
  Clean CI jobs run `pnpm dm init` after frozen workspace installation and before `pnpm dm check` to render `.datamitsu/configs/`.
- Real publisher compatibility regression: `pnpm dm exec task -- test:publisher-profiles` (installs the pinned bundler, runs frontend prerequisites and exercises the actual CLI with Sourcemeta, check-jsonschema and AJV).
  The root `Taskfile.yaml` includes `website/Taskfile.yaml` under the `docs:*` namespace.

Configuration: `website/zensical.toml`. The Pages artifact is `website/site/`.

## Registry Blocklist Validation

Blocklist validation prevents adding deprecated/replaced tools to registry files.

- **Blocklist data:** [src/datamitsu-config/registries/blocklist.json](src/datamitsu-config/registries/blocklist.json)
- **Validator:** [scripts/validate-registry-blocklist.ts](scripts/validate-registry-blocklist.ts)
- **Run manually:** `pnpm dm exec task -- validate:blocklist`
- **Pre-commit:** Runs automatically at priority 2 (after docs:generate, before datamitsu-check)

**Blocked tools:**

- Python (uv): black, flake8, isort, and 60+ others replaced by Ruff
- NPM (node): lodash, underscore, moment, request

**Adding to blocklist:**

1. Edit `blocklist.json` with tool name, reason, and replacement
2. Validator will enforce on next commit

See [blocklist.json](src/datamitsu-config/registries/blocklist.json) for complete list and rationales.

## One Config Per Tool

Each tool config uses a single **canonical filename** per project. The `otherFileNameList` field in `cmdInit.ts` lists all alternate filenames that `datamitsu init` deletes automatically. This prevents conflicts from multiple config files for the same tool.

Similarly, each file-type concern (linting, formatting) should be handled by **one dedicated tool**, not multiple overlapping ones.

When adding new tools, check that no existing tool already covers the same file types and operations.

### Configuration format priority

Unless explicitly instructed otherwise, choose the first configuration extension
the tool supports in this order:

`.mts` → `.ts` → `.mjs` → `.js` → `.toml` → `.yaml` → `.json` → `.ini`.

Verify support in the pinned tool version, including its runtime and config loader,
before choosing the canonical filename. Do not select a lower-priority format just
because an existing example uses it. A tool that requires a particular native
filename or format keeps that requirement.

### JS/TS config tools

Every tool with a JS/TS config **must** export a `defineConfig` helper from its `src/apps/<tool>/index.ts`, and the generated config file **must** call it:

```js
import { defineConfig } from "<.datamitsu/<tool>.config.js>";

export default defineConfig();
```

Generated configs such as `eslint.config.mjs` and `prettier.config.mjs` get type-checking and autocomplete even in plain `.js`. Existing helpers keep their own [signatures and merge behavior](#the-two-defineconfig-signatures); the top-level spread in [Prettier](src/apps/prettier/index.ts) is not a merge template for new helpers.

A new helper **must** accept both an overrides object and a callback `(base) => finalConfig`. These CSpell calls show the two forms:

```js
// Change one scalar without replacing the dictionary.
export default defineConfig({ failFast: true });
```

```js
// callback
export default defineConfig((base) => ({
  ...base,
  words: [...base.words, "datamitsu"],
}));
```

For new helpers, the object form **must** merge object fields key by key (the caller wins on matching keys) and append array entries after the base entries. A top-level spread alone is not sufficient: overriding one rule must not remove other rules or parser settings. Use the callback for wholesale replacement. Use the highest-priority supported extension above unless explicitly instructed otherwise.

## Shared Formatter Settings

Typstyle fix and lint both pass `--line-ending=lf`. Version 0.15.2 changed its default to
preserve input line endings; explicit LF keeps this configuration's previous normalization.

oxfmt operations must include `--no-error-on-unmatched-pattern`: a staged-file check can contain
only files that oxfmt ignores (for example `package-lock.json`). That is an empty check, not a
formatter failure.

YAML has one formatter, yamlfmt; `oxfmtGlobs` deliberately leaves it out. oxfmt and yamlfmt disagree
on flow-mapping spacing, so with both on a file `dm fix` leaves one form and the other's check fails.

## Shared Ignore List

[src/ignore/catalog.ts](src/ignore/catalog.ts) is the **single source of truth** for every path a managed tool skips. Each consumer is an **ordered profile** in [src/ignore/profiles/](src/ignore/profiles/) that lists catalog IDs in the syntax it reads: gitignore (`.gitignore`, `.dockerignore`), glob (ESLint and oxlint via `GLOB_EXCLUDE`, cspell, yamllint/yamlfmt, ls-lint) or regex (trufflehog). Do not write an ignore list into a tool config by hand.

To skip a path: add one catalog row, then reference its ID from each profile that needs it. Profiles are typed against the catalog, so a mistyped or removed ID is a `tsc` error. `task refresh` and the pins in `src/ignore/__tests__/pins.test.ts` show exactly what every consumer receives; a changed pin is a behavior change and needs a reason.

- **ls-lint checks directory names only.** Its base `.datamitsu/ls-lint-managed.yml` is rendered from its profile with every `**/x` expanded to fixed depths (`x`, `*/x`, … up to `LS_LINT_IGNORE_DEPTH`) and never a `**` pattern. ls-lint expands each glob `ignore` entry over the whole tree before walking (upstream issue #246): one `**/node_modules` took over 7 minutes on a pnpm monorepo, depth 3 takes 1.5s. Never pass ls-lint a path argument either: it silently drops errors (upstream issue #365).

A consuming project skips paths in every datamitsu-run tool with `ignoreRules` in its config layer or a `.datamitsuignore` file; both are native datamitsu and need nothing from this package. Tools that walk the tree themselves (ls-lint, editor extensions, a direct `dm exec eslint .`) never see those rules and are extended through their own config.

## Shared Lint Rule Lists

[src/lint-rules/](src/lint-rules/) is the **single source of truth** for what ESLint and oxlint do with every rule. Both tools read the same three lists:

- `permanent-disabled.ts`
- `temporary.ts`
- `permanent-enabled.ts`

`task validate:lists` checks the lists for oxlint spellings (and suggests the ESLint name), entries filtered despite an oxlint match, disables outside the lists, conflicting verdicts under two spellings, and reasons that restate observations. The lists do not yet pass. Add the gate to `task validate` once they do.

Do not turn a rule on or off in `src/apps/oxlint/index.ts`, in a plugin config under `src/apps/eslint/plugins/`, in this repository's own `oxlint.config.mts` / `eslint.config.mjs`, or in a consuming project's. Add it to one of the three lists with a reason, then run `task refresh`.

## The Two defineConfig Signatures

The ESLint and oxlint helpers take the consuming project's `package.json` first: which framework plugins run is a question about the project, and the manifest is where the answer is written.

```js
// eslint.config.mjs
export default await defineConfig(packageJSON, config, options);

// oxlint.config.mts
export default defineConfig(packageJSON, config, options);
```

ESLint appends the flat-config items in `config` to the base and returns a composer, hence the `await`. oxlint's `packageJSON` is optional; without one, every dependency-gated plugin stays enabled.

- Dropping a plugin does **not** require dropping its rules from the shared list. oxlint accepts a rule belonging to a plugin that is not enabled, as long as the severity is `"off"`; only an unknown _plugin_ name fails the config parse.
- The census has to resolve both halves against the synthetic manifest, or it reports this repository's shape and react/next/vue rules leave it silently.

`oxfmt.config.ts` is a single root config calling `defineConfig()`: it takes no manifest and carries no shim for one, and its `svelte` option is on even when the root manifest has no svelte. oxfmt runs are split per project; the config file is not. `datamitsu init` writes `.datamitsu/` links and no managed configs — `reconcile` is the only command that generates them.

Object forms differ per helper; where one merges a map, the caller's entry wins:

- oxlint shallow-merges `categories`, `env`, `globals`, `options`, `rules` and `settings`, appends `overrides`, and dedupes `plugins` and `ignorePatterns`.
- stylelint merges `rules` and appends selected lists, including `overrides`.
- oxfmt appends `overrides` and `ignorePatterns`, and merges `jsdoc` only when both the base and override values are objects.
- Prettier spreads at the top level, so `overrides` replaces the base array.

Where a helper accepts a callback, replacing the base wholesale belongs there: `base` is in hand and dropping it is visibly deliberate.

A project that overrides anything in its own `oxlint.config.mts` should pass that object back to ESLint as `options.oxlintConfig`. `eslint-plugin-oxlint` turns an ESLint rule off on the premise oxlint reports it, and a rule the project turned off in its own oxlint config is then reported by **neither** tool.

History and the regressions behind these rules: [tool measurements](docs/architecture/tool-measurements.md#defineconfig-history).

## Stylelint

CSS had a formatter and no linter. stylelint fills that half and only that half: everything
stylistic left the tool in 16 — removed, not deprecated — so `stylelint-config-standard` and oxfmt
make no claim on the same thing and need no `-config-prettier` between them. It runs by default,
`fix` before the formatters so oxfmt settles the whitespace its fixes leave behind.

For preset resolution, disable reports and supported syntaxes, see the [Stylelint rules](docs/agents/component-lint.md#stylelint).

## Markdown, prose and links

Markdown had ten tools on it and no owner for anything. It now has one formatter, one structural
linter, one spell checker and one link checker, and the rest are opt-in with the measurement that
put them there.

**oxfmt formats, markdownlint-cli2 reports structure.** oxfmt owns Markdown and its fenced code;
`prettierGlobs` does not claim `**/*.md`. Oxfmt 0.72 makes its native Markdown formatter the default,
so previous comparisons against bundled Prettier are historical, not a byte-identity guarantee.
Its declared Markdown divergences and the JavaScript comment-placement divergences introduced in
0.66 are intentional. Keep one formatter rather than adding Prettier to normalize the difference.

Historical measurements: [Markdown structure](docs/architecture/tool-measurements.md#markdown-structure) and [spell checkers](docs/architecture/tool-measurements.md#spell-checker-measurements).

For rule selection, see [structural checks](docs/agents/markdown-tools.md#structural-checks).

- **No `fix` operation.** markdownlint's fixes edit prose — wrapping a bare URL in angle brackets,
  renumbering a list — rather than reflowing it, and `dm fix` is not where a document gets rewritten.
  `dm exec markdownlint-cli2 -- --fix <glob>` is there for when that is exactly what you want.

A directory of fragments turns off `MD041` in its own `.markdownlint-cli2.jsonc` — not
`.markdownlint.json`, which **replaces** the base configuration rather than layering on it
(`markdownlint-cli2.mjs:772` picks `markdownlintConfig || markdownlintOptions?.config`), so the whole
rule set reverts to markdownlint's defaults for that directory.

**cspell owns the dictionary; typos owns known misspellings; vale and harper are opt-in.** The first
two are not one job done twice: cspell reports a word no dictionary has, typos reports a word that is
in the dictionary but is a known misspelling of another (and checks file names), and both run on
everything rather than on Markdown alone. Grammar and editorial policy
are real jobs — they are just jobs a project opts into and configures, not defaults.

`lychee-offline` runs everywhere without network; `lychee` runs only in CI (`skip: !isCI`).

## Svelte

Three tools see `.svelte`, and each one had a different reason for not seeing it before.

- **oxlint** already did, and needed nothing: `.svelte` has been in `oxlintGlobs` all along and oxlint parses the `<script>` block natively — measured, it reports `eqeqeq` inside a component. Two of its rules skip `.svelte` and `.vue` on purpose, `prefer-const` and `no-unassigned-vars`: only the `<script>` block reaches oxlint, so a binding the template writes (`bind:this`, `bind:value`) looks unassigned, and the fix produced code the Svelte compiler rejects (oxc #25148, #26042). ESLint's copies of both are handed to oxlint there as well, so neither tool checks them in a component — left that way deliberately.
- **ESLint** did not: `eslintGlobs` listed only js/ts/html/json, and there was no plugin. `eslint-plugin-svelte` is now registered, gated on `svelte` or `@sveltejs/kit` in the manifest, with the TypeScript parser attached for `<script lang="ts">` and no `projectService` — `plugins/typescript.ts` runs `recommended`, not `recommendedTypeChecked`, so nothing needs a program, and building one for `.svelte` is where this setup gets slow.
- **stylelint** reads the `<style>` block, through `postcss-html` — see the Stylelint section above.
- **No formatter claimed it.** prettier still does not: it has no parser for `.svelte` and fails with "No parser could be inferred" rather than skipping, which is why `prettierGlobs` is no longer derived from `eslintGlobs` — both now come from a shared `scriptGlobs`, and svelte is added to the ESLint half only. oxfmt owns it instead, with `svelte: true` on for every project.

## JSON Schema Validation

Schepherd validates configuration documents against a pinned SchemaStore-derived OCI catalog. The
managed app materializes the catalog during installation and binds exact Sourcemeta, check-jsonschema,
AJV and yq executables. The default processor order is Sourcemeta, check-jsonschema, then AJV; each
processor is selected only for declared support, never retried after an invalid document. Upstream
`--version` is a usage error; the Go launcher uses `versionCheck: ["--proxy-version"]` to verify its
own package build, while ordinary `version` and `--version` arguments still reach the native CLI.

The managed tool skips Windows ARM64 explicitly: the current Sourcemeta binary registry has no target
there, and the default managed processor set cannot bind that required executable. Do not advertise a
fallback-only Schepherd installation on that platform.

The operation reads `run --json` through the separately pinned Schepherd WASM module in
`src/datamitsu-config/schepherd-parser.ts`, not the generated core parser pin. Adopt the binary,
report mode and module together. Keep `cache: false`: a project's local schema or extended config can
change while document bytes do not. Existing generated legacy runner defaults migrate to a custom
processor; custom runner/processor settings, mappings and local schemas remain project-owned.

The validator frontends are upstream source, delivered from a SHA-256-verified release archive rather
than duplicated here. Bun, Go, Node and UV apps must carry exact lockfiles generated by `datamitsu
config lockfile`.
The check-jsonschema Go launcher derives Python from its exact managed executable binding,
sets `PYTHONPATH` to the staged source and disables bytecode writes; it never searches the host PATH.
The managed check-jsonschema UV app ships `uv.toml` with `compile-bytecode = true`. Catalog
preparation probes it once per schema; precompile dependency modules once rather than parsing
their source on every read-only invocation. App files participate in the install identity, while
app environment alone does not rebuild an existing venv. Keep runtime bytecode writes disabled.
The generated check-jsonschema processor explicitly forwards `CHECK_JSONSCHEMA_BIN` through its
processor `env`, so projects that set `runner.inherit_env = false` still use the exact managed UV
interpreter. The Go bridge derives its staged source root from its own executable path.
Its UV `dependencies` map mirrors the upstream frontend's additional exact requirements so all imports
resolve from one locked environment. The AJV frontend uses managed Node because its `node:vm`
sandbox/security tests target Node; its identity includes the actual Node runtime version. Bun/Node
`APP_BIN` and UV dependency bindings require a matching core release; do not lower the wrapper minimum
below that published feature release.

The frontend commands expose `identity`, `probe` and `validate`, not a generic `--version`.
The AJV app verifies with `identity`; the standard-library check-jsonschema Go launcher verifies
its own build with `--proxy-version` before resolving Python. Keep these explicit version checks:
standalone Docker app stages run `datamitsu install <app>` and verify each selected app directly,
even when dependency provisioning has already made the same frontend usable locally.

The public `schepherd` app is a standard-library Go launcher around the private
`dm-internal-schepherd-upstream` binary dependency. Datamitsu forbids files or archives on binary
apps, so the launcher carries the shared prepare recipe in its Go source app files; it forwards
argv, environment, stdin/stdout/stderr, signals and exit status without validator logic.
The private binary preserves exact registry URLs, SHA-256 digests and executable paths; its source
map is filtered only to the intersection with Sourcemeta-supported platform targets. Generated pins
remain untouched.
The verified Linux binary is static; the Alpine OCI generator force-includes this private app because
the registry has no musl entry.
The private dependency also keeps its native `version` check; the wrapper's separate `--proxy-version`
probe never substitutes for it.
The launcher reports its own internal `v0.2.0` for `--proxy-version`; change it only when its
forwarding contract changes so unrelated package releases do not invalidate prepared catalog state.

The launcher's `--prepare-catalog` mode first runs native `materialize` with sixteen download workers,
then native `materialize --compile-persistable --json` with two compilation workers. Both calls use
one embedded project-independent TOML recipe generated from the same processor definitions as
`schepherd.toml`, without project mappings or local schemas. Preparation records compiler
artifacts only where they are persistable; unsupported and invocation-local cases stay visible in
the JSON summary instead of failing as if they were infrastructure errors. The recipe is a Go app
file and the compiler arguments are part of its app preparation identity. The app binds the compiled
catalog under `${APP_PREPARED}`; the lint operation sets `SCHEPHERD_OFFLINE=1`, so checks verify and
reuse those artifacts without fetching or mutating the prepared state. Local schemas remain
invocation-local. Preparation needs the network unless its ready state was restored from an OCI
bundle. Both Docker variants and OCI maps carry `.prepared/schepherd`, including the readiness marker,
not just the native binary.

The compiler helper has a hard 30-second probe limit, independent of `runner.timeout`. Four competing
compilation workers make check-jsonschema's CloudFormation probe time out on constrained CI CPUs;
using two workers for downloads too makes cold preparation exceed core's ten-minute install budget.
Separate the native transport and compilation phases instead of extending deadlines or converting
a timeout into an unsupported verdict. A failed fetch stops preparation before compilation.
Cold transport-only measurements fetched all 997 schemas in 177 seconds with four workers,
88 seconds with eight and 45 seconds with sixteen. Keep compilation at two workers rather than
spending the saved network time on more compiler load.
CI prepares Schepherd explicitly before whole-repository lint to avoid competing source-built Go
tools. Isolation alone did not eliminate the fresh-init timeout; keep its full cold provisioning
regression and the normal preparation deadline.

The managed AJV processor clears `NODE_OPTIONS` and `NODE_PATH` in both its preparation recipe and
generated defaults. pnpm injects a workspace-specific module resolver through those variables;
inheriting it makes global compilation keys depend on whichever project first prepared the app.

An unsupported catalog entry is never dropped or treated as a successful validation. The pinned v2
`barba-cv` schema is malformed: it has no `$defs` but eight references into `$defs`. Preparation
records the validator rejections visibly; a project file mapped to it still fails with those reasons.
Only a real catalog revision may fix or remove the source schema.

The catalog puller invokes native `pin`, which fetches the catalog descriptor without reading or
writing `SCHEPHERD_CACHE_DIR`. Keep catalog updates separate from the installed app's prepared state.

`src/datamitsu-config/registries/schepherdCatalog.json` is a generated pin containing only the OCI
repository, immutable digest and revision. `task pull:external:update` selects the newest `catalog-*`
revision past the minimum release age; `task pull:external` verifies the recorded pin. Do not copy
schema lists, fileMatch patterns or validator compatibility profiles into this package. Schepherd
owns their discovery, ambiguity checks and runtime compatibility decisions.

The operation selects discovered files with `**/*` and delegates association to native
`run --safe-catalog --ignore-unmatched`. This also covers extensionless names and custom mappings
without a second filename catalog. Do not replace the pattern with an empty list: a repository-scoped
operation with empty globs runs without file arguments. Unmatched files are not validation failures;
explicit mappings and local schemas remain strict.

The managed config takes its default digest from this package so its prepared state is available
offline, and preserves a project's repository mirror. Catalog contents and compiled artifacts live
in Schepherd's prepared cache, not in the configuration source.

## No Warn Severity

Use only `error` or `off`, never `warn`. ESLint's `--quiet` hides warnings without failing the build; oxlint has no warn tier. Put rules that should not fail the build in `src/lint-rules` with a reason.

In `defineConfig`, `raiseWarningsToErrors` raises preset warnings in place, including new ones after plugin updates. Preserve plugin registration, `files` scopes and rule options. `task validate:rule-inventory` fails if a rule still resolves to `warn`.

knip's 18 issue types answer to the same rule: [src/apps/knip/index.ts](src/apps/knip/index.ts) emits every one of them as `error` or `off`, overriding knip's own default of `warn` for `cycles`.

## Knip

Managed binaries outside `node_modules` do not satisfy the workspace dependency checks for the eslint, prettier, oxlint, commitlint and cspell plugins. File- or field-triggered plugins (GitHub Actions, pnpm) are unaffected. List managed configs as entry points, grouped by their declared `scope` to avoid per-workspace "Refine entry pattern" hints for git-root configs. This restores import reachability, not plugin interpretation: use `ignoreDependencies` for dependencies referenced only by strings.

With `workspaces`, knip resolves even the root by workspace name. `"**"` does not match `.`; without `"."`, the root uses built-in defaults. As its last step, `defineConfig` moves workspace-only options under `"."`. Check the installed knip before adding an option:

- Move `entry`, `project`, `paths` and `ignoreMembers`.
- Leave `ignoreExportsUsedInFile`, `includeEntryExports` and `ignoreGlobalBinaries` at the top level (`workspace ?? top-level`); `ignore`/`ignoreFiles` are registered globally there.
- Leave `ignoreBinaries`, `ignoreDependencies` and `ignoreUnresolved` in place: knip combines them with the root values. Leave `ignoreIssues`: aggregation skips `"."`.

Knip selects only the most specific workspace key. `defineConfig` automatically merges the shared `"**"` block into each concrete non-root workspace key a caller adds, preserving its managed-config entry points.

**Playwright:** knip executes `playwright.config`. If loading fails, the plugin loses even its default entries. In knip 6.32.2, importing a config module directly instead of through a barrel that loaded generated `.tsx` fixed nine configs. Since 6.37.0 the loader parses JSX, but other load errors still disable the plugin.

Do not add `*.test.*`/`*.spec.*` entries to the base. The plugin joins `testMatch` to `testDir`; a blanket glob hides load failures and makes abandoned specs, their imports and other runners' specs look reachable. A project that needs a temporary fallback sets it in its own `knip.config.js`:

```js
export default defineConfig({
  playwright: { entry: ["**/*.@(spec|test).?(c|m)[jt]s?(x)"] },
});
```

Use the narrowest patterns covering what Playwright runs. Remove them once its config loads. A blanket `*.spec.*` also hides abandoned specs from other runners. These patterns restore only test entry points, not the plugin or a successful exit.

Since knip 6.35.1 a config load failure exits 2 even with `--no-exit-code` and zero findings. Both `datamitsu check` and `datamitsu lint` fail; the JSON omits the error. Run `datamitsu exec knip` and look for `Error loading …` on stderr.

Do not suffix test patterns with `!`: only suffixed patterns count in `knip --production`. Default analysis includes tests; production analysis still reports code reachable only through tests.

### The default is the bar, and `adopted` only narrows

`defineConfig(overrides, { adopted })` names the issue groups a project reports; everything outside the list is `off` unless the config names that issue type in `rules`, which still wins per type.

Default to every group knip itself reports. Keep narrowing decisions in the consuming project's `knip.config.js`, not in the shared preset. Like `permanent-enabled.ts`, this makes the decision explicit. A project adopting knip over existing code starts with `{ adopted: ["correctness"] }` (defects rather than debt), then removes the restriction as coverage grows. Once most code passes a group, prefer `ignoreIssues` for specific paths and issue types over disabling the group: new code stays covered, and the exceptions can shrink like `src/lint-rules/temporary.ts`.

Knip withholds two groups by default. `cycles` requires `include`, which prevents CLI narrowing as described below. A project can adopt it where that tradeoff is acceptable. `namespaces` stays off: knip follows explicit member access through `import * as` but cannot resolve a namespace passed whole. `nsExports`/`nsTypes` would require import restructuring, not dead-code removal.

Knip adds types set to `off` to `exclude`; severities in `rules` never add to `include`. Thus `cycles`, `nsExports` and `nsTypes` need more than an error severity.

Excluding `dependencies` also excludes `devDependencies` and `optionalPeerDependencies`. Exclusion applies last; config `include` cannot undo it. `rulesFor` throws for contradictions such as `defineConfig({ rules: { devDependencies: "error" } }, { adopted: ["correctness"] })`. CLI `--include dependencies` can remove a direct exclusion _before_ expansion.

This package implements `include` generation. `defineConfig` emits no `include` by default. When adopting a withheld type, emit **every reported type**: `nsExports` and `nsTypes` add to knip's defaults; other types, including `cycles`, replace them. Knip unions config and CLI includes, so `--files`, `--exports`, `--dependencies` and `--include <type>` no longer narrow `datamitsu exec knip` output. In knip 6.32.2, `knip --files` returned all fifteen types. `--exclude` still wins. This cost matters because `skip: !isCI` leaves local users reading that report directly.

An entry in `ignoreDependencies` or `ignoreIssues` carries a reason, and the reason says which of two things it is: something knip structurally cannot see, or debt nobody is paying down yet. Do not mix the two in one block.

### What belongs in the usage guide, which is almost none of this

Document `adopted`: it is package-specific and gives existing projects a way to start with a passing gate. Keep the guide useful to a new project installing today. Do not restore the Playwright fallback, production mode or the issue-group table unless they meet that test; keep investigation details here instead of duplicating knip's documentation.

### Suppressing one export: `@knipignore`, not `ignoreIssues`

The base sets `tags: ["-knipignore"]`. Prefer `/** @knipignore */` above a single export: knip emits a tag hint when the export is used again. Use `ignoreIssues` for a whole generated surface; path suppressions outlive individual exports.

The tag name is one unbroken run of letters. knip matches `/[a-zA-Z]+/` against the entry and keeps only the first match, so `-knip-ignore` silently means `@knip`, and `-knipIgnore` is a different tag from `-knipignore`.

knip's own `@public`, `@internal`, `@beta` and `@alias` need no configuration and are always active. `@internal` is the production-mode counterpart: it marks an export that exists for tests, so `knip --production` stops reporting it.

Neither `treatConfigHintsAsErrors` nor `treatTagHintsAsErrors` should be set. Both raise the exit code, but neither hint appears in the JSON reporter datamitsu parses; the run fails with an empty report.

### Cache, and why there is no fix operation

`--cache --cache-location {toolCache}/.knipcache` is on. Knip's `FileEntryCache` keys per-file extraction on size and mtime, not a content hash, so restoring identical bytes with a new mtime still invalidates that entry. Its file is named after the knip version. Knip 6.41 also persists glob and gitignore caches; the dependency graph is still rebuilt every run. The earlier 6.32.2 measurement was 32s cold against 23s warm for 18 MB, not a claim about 6.41 performance.

Do not wire a `fix` operation into `datamitsu fix` or `datamitsu check`. False positives can strip a live `export`; `@knipignore`, `ignoreIssues`, `ignoreDependencies` and `ignoreUnresolved` exist for these cases. Review the report before running `--fix` explicitly:

    dm exec knip -- --fix --fix-type exports,types

`--fix-type exports,types` even there. knip's unrestricted `--fix` also rewrites `package.json` and the pnpm catalog, which leaves the lockfile describing a manifest that no longer exists, and a fixer cannot run the installer that would reconcile the two. Removing files needs `--allow-remove-files` on top of that. `--format` is out as well: knip would resolve a formatter of its own through Formatly, while prettier and oxfmt run from the configuration that decides.

### Why `scope: "repository"`, and what the globs are for instead

Use repository scope. `knip [options]` accepts `-W/--workspace` and `-D/--directory`, not file arguments (`per-file`). A `per-project` run misses uses in sibling packages. Run once from the root for the full workspace graph.

Keep `globs` empty (match all discovered files). For repository `scope`, globs decide whether to run, not which files to scan. An incomplete list silently skips checks when only an unlisted input changes: HTML, stylesheets, extensionless configs (`.prettierrc`, `.swcrc`, `.graphqlrc`), lock files and consumer compiler inputs can all affect reachability.

### `skip: !isCI` — knip runs in CI and on demand, never in a hook

Hooks run checks that narrow to staged files. Unlike a `glob:` over `{staged_files}` in `lefthook.yml`, `--file-scoped` cannot narrow knip: it would scan the whole repository on every commit.

Keep `skip: !isCI` and `skipReason: "runs in CI only"`, as for trufflehog. The tool-wide `skip` also disables local `datamitsu lint --tools knip`. Use `dm exec knip` locally: knip discovers `knip.config.js` and prints its symbols reporter rather than the parser's JSON.

## Lint Rule Inventory

[src/lint-rules/rule-inventory.json](src/lint-rules/rule-inventory.json) is a committed census of every rule ESLint and oxlint know about, with the severity this config gives it. Nothing reads it at runtime — its whole job is to be diffed.

A plugin bump that adds, removes or re-categorises a rule is otherwise invisible until the new rule starts firing in whichever project upgrades first. With the inventory committed, the same bump lands as a reviewable diff, and the decision — leave it on, or park it in `permanent-disabled.ts` / `temporary.ts` — is made once, here, before any consumer is affected.

- `task validate:rule-inventory` — fails when the live rule set has drifted from the committed one, printing added / removed / re-severitied rules. Runs in `task validate` (so `task refresh` covers it), in pre-commit and in CI, so a drifted rule set cannot be committed or merged.

  Pre-commit builds at priority 50 and runs the inventory check at priority 110. The build has to come first: `datamitsu-check` runs before it with `stage_fixed`, so the formatter can rewrite a source after the last build, and the gate would then refuse to answer on every commit that reformatted anything.

  The check rejects a stale build rather than answering against it. A stale pass reports on the previous rule set — it would green-light a changed `temporary.ts` — and is worse than no gate, because it reads as a review. How staleness is detected is under [inventory coverage](docs/agents/lint-policy.md#inventory-coverage).

- `task rules:inventory` — builds, accepts the current rule set as reviewed, then builds again with the generated types. `task refresh` deliberately leaves acceptance to you. Run it _after_ deciding what the new rules should be.

`build` carries no inventory gate, and that is deliberate. The census is taken _from_ the built package, so a gate inside `build` can only run after the build it is gating — which makes every intentional rule change fail the first build by construction, and leaves no command able to accept the change without building first. Gate in `validate` (so `refresh` and pre-commit still refuse a drifted set), build inside `rules:inventory` (so accepting is one command), and the cycle disappears.

The drift report prints rule names in the ESLint spelling the lists use, not oxlint's — it is the place those names get copied from, and printing `typescript/x` there was teaching the spelling the lists reject.

The same census is also emitted as [rule-names.generated.ts](src/lint-rules/rule-names.generated.ts) — string-literal unions of every rule name both tools know. `permanent-disabled.ts`, `permanent-enabled.ts` and `temporary.ts` are keyed by `KnownRuleName`, so a typo, or a rule a plugin dropped in an upgrade, is a `tsc` error instead of a line that silently stops doing anything. Types only, so the bundle strips them — but `task build` also emits declarations with `tsc` (`scripts/bundling/tsdown.config.ts`), so a name `KnownRuleName` does not know fails the build, and `rules:inventory` builds before it regenerates the file. A rule a plugin dropped is caught the ordinary way: the regenerated union loses it and the next build names the stale entry. A rule a plugin _added_ cannot be listed first: accept the inventory once with the rule at its preset severity, then add the entry, then accept again.

## Flat Config Block Names

Config blocks this package appends are named `s0/*` (`s0/ignores`, `s0/disabled-rules`, `s0/config-file`). Use that prefix for new blocks: these are shibanet0's rules, not datamitsu's or a plugin's, and consumers select blocks by name when overriding.

## Commands

`packages/datamitsu-config` is the only published npm package. The root workspace is private. Use `node scripts/stage-npm-package.ts <empty-directory>` after `pnpm build` to prepare an npm payload; run `node scripts/pack-npm-package.mjs <directory> <output-directory>` to pack it without building again. `packages/inline-tools` and
`packages/lefthook-sort` produce the archives the wrapper bundles. `packages/skills`
compiles release skill references only during explicit generation. Turbo owns the
workspace dependency graph and caches build artifacts; Taskfile tasks own local steps.
`pnpm build` initializes Datamitsu after the graph finishes, even on a cache hit.
The inline-tools build generates the ignored Oxlint schema declaration under its
`dist/` directory. Turbo restores it with the other build outputs.
Use `pnpm exec node scripts/run-turbo.ts run build --filter=<package>` for a targeted
producer build. Do not depend on generated archives from the old `inline-config/` path.

`task refresh` is the normal command. It regenerates everything derived from the sources in this repo and then checks the result — build, docs, and the guards. Reach past it only when you know which single task you want; `task --list` shows them all. For configuration-source and generator changes, also complete the reconciliation workflow below; `refresh` does not perform it.

    task refresh              generate → build → docker:generate → docs:generate → validate
    task refresh:registries   update every registry from upstream, then run `task refresh`
    pnpm build                build the workspace and initialize Datamitsu
    task generate             refresh committed build inputs without building
    task validate             blocklist + bundles + parsers + pins + rule-inventory + oxlint-metadata
    task validate:lists       read the three rule lists as lists — not in `validate` yet, see above
    task rules:inventory      accept the current rule set as reviewed

`task validate:pins` checks that dependency literals in the root `datamitsu.config.ts` match the package manifest, including `packageManager`. A registry update can otherwise leave a stale literal that restores old versions during reconciliation. This gate complements the required build-and-reconcile workflow; it does not replace inspecting rendered files.

## Pinning the datamitsu Build

Pre-commit runs `docker:generate` after `sync:datamitsu-version` and stages their outputs together. `task validate:parsers` checks parser drift in `task validate` and pre-commit.

Do not hand-edit `parsers.ts`.

Two things are deliberately outside `refresh`:

- **Registries** (`pull:*`) change because upstream published something, not because this repo did. Network access and a release-age policy make them a separate, deliberate step.
- **`task rules:inventory`** accepts a changed rule set. Automating it inside `refresh` would defeat the review gate it exists to provide.

Before completing a change to configuration sources or their generators in this repository:

1. Run `pnpm build` to rebuild the package and initialize its managed content.
2. Run `pnpm dm config reconcile --dry-run` and review the proposed changes for unrelated edits
   or conflicts with the user's work. Resolve conflicts before writing; do not overwrite user changes.
3. Run `pnpm dm config reconcile` to apply the rebuilt configuration to this repository.
4. Inspect the rendered files and exercise the affected tools, then run `pnpm dm check`.

When reviewing a configuration change, start with the affected contract and one
project that uses it. Expand coverage when the change affects compatibility,
override precedence, or files written by reconciliation. For a merge change,
verify that an explicit project override survives in the rendered file.

This workflow authorizes reconciliation here without a separate request, unless the user has
restricted writes for the current task. Build, init and dry-run alone do not complete a
configuration-source change. If reconciliation fails or is explicitly prohibited, report the
blocker rather than declaring the application verified. Do not stage, unstage or commit changes
without explicit authorization.

Never bypass chain-hash verification. Compare incoming content with project overrides before
updating an `expectChainHash` pin, including `package.json` and `pnpm-workspace.yaml`.
Use `pnpm dm` so development-mode inputs match the project layer; `validate:pins` checks the
package template, not the upstream chain hashes.

Root whole-file generators must emit the order their formatter preserves. The package manifest
is a JSON template in `datamitsu.config.ts` so object-key linting cannot rewrite it to alphabetical
order while `sort-package-json` writes conventional manifest order. Keep the Lefthook template
in the output order of `lefthook-sort` and yamlfmt too; otherwise a successful reconcile changes
the input of the next chain-hash check as soon as formatting runs.

## Lefthook Proxy Tests

The proxy integration suite requires a POSIX shell and signals, the built proxy bundle, and the installed upstream Lefthook binary. Run `pnpm build` before `pnpm test`; missing artifacts fail the suite.

Every fixture subprocess must use `fixtureEnvironment` from `src/apps/test-support/env.ts`. It removes inherited `GIT_*`, `LEFTHOOK*`, and `DATAMITSU_LEFTHOOK_*` values before applying explicit test overrides. Git hooks can export paths into the contributor's real repository, and nested proxy state can suppress isolation; inheriting either makes fixture tests unsafe.

## Bun Helper Scripts

`lefthook-sort` and the public `lefthook` proxy are Bun apps. Their `bun` entries in `src/datamitsu-config/apps/lefthook-sort.ts` and `src/datamitsu-config/apps/lefthook-proxy.ts` select the pinned runtime from the registry; their entrypoints use Bun shebangs. Keep both aligned so managed execution and direct execution use the same runtime. Regenerate Dockerfiles and app documentation with `task refresh` after changing an app runtime.

Integration tests resolve installed Bun apps through `installedBunApp` in `src/apps/test-support/managed-bun.ts`. It reads `datamitsu source status --json` without installing anything and preserves the managed runtime arguments and environment. Build first; do not substitute a system Bun executable in these tests.

Installed Lefthook hooks pin the managed Bun directory on `PATH` and set isolated `BUN_OPTIONS`, alongside the public proxy and upstream paths. Preserve this binding: Git may launch hooks without datamitsu or Bun on the ambient `PATH`. The real-hook integration test exercises that case.

The proxy declares its private upstream through `dependsOn` and binds its exact executable with
`runtimeEnv.DATAMITSU_LEFTHOOK_UPSTREAM` using `${APP_BIN:dm-internal-lefthook-upstream}`.
Neither app needs `required`: when `lefthook.yaml` exists, every init executes
`lefthook install --force`, provisioning both apps and rebinding hooks to the current paths.
Smart-init does not select the proxy by itself, because it declares no links. Init does not
create `lefthook.yaml`; consuming projects must have the managed config before hooks are installed.
An invalid exact upstream binding fails without PATH fallback to avoid switching versions.
Integration tests obtain this binding from the managed app's `source status --json` environment;
never scan the store or probe binaries to discover it.

Release Docker builds use the same native amd64/arm64 runner split, never QEMU. An emulated compiler
probe can hit Schepherd's own 30-second deadline even when the install budget is much larger.
Architecture jobs publish only image digests; the variant-level merge publishes the existing tags
after every native build succeeds. OCI bundles and mirrors depend on that completed manifest merge,
not on an individual architecture. Preserve zstd compression and the stable/unstable tag policy.

Python data map entries use kind `python-data` and a runtime COPY root such as `.runtime-data/uv`.
The postprocessor must resolve the identity from the layer and annotate its exact `python` child:
`.runtime-data/uv/<identity>/python`, never the identity directory or its sibling `uv-cache`.
Core intentionally rejects parent paths as non-owned targets; do not weaken that integrity check.

The Lefthook proxy's `versionCheck.args` uses `--proxy-version` to verify the proxy artifact itself.
Dependency-aware Docker slices also provision the private upstream. Keep the proxy version probe
independent of upstream resolution; ordinary `version`/`--version` calls and the final image smoke
test must still execute the upstream binary. The Alpine generator force-includes the static
private upstream because its registry entry only declares glibc; `dependsOn` does not add platform metadata.

## Kotlin

ktfmt is the only Kotlin writer. The shared Kotlin defaults live in
`src/datamitsu-config/kotlin-defaults.ts`; the managed `.editorconfig` preserves project overrides
and inserts new defaults before existing narrower sections. Keep block indentation, continuation
indentation and width derived from `indentSettings`, not Kotlin-specific copies.

ktlint uses JSON and its `ktlint` tool parser. Its preset is off, with naming and syntax rules
enabled individually; do not enable layout rules alongside ktfmt. `@Composable` functions need
the explicit function-naming exemption. IntelliJ's import thresholds and package allowlist must
agree with the wildcard-import check. See `website/content/reference/kotlin.md` for every enabled rule.

Kotlin operations use the default cache and declare `.editorconfig` in `invalidateOn`. A nested
configuration change may require a manual local execution-cache reset. CI uses a fresh execution
cache. Do not disable the shared local cache to compensate for nested configuration files or add
nested EditorConfig tracking to core.
Both parser descriptors use UTF-16 columns. The new `ktfmt` parser
key is published in the parser module pinned to core 0.5.2; parser and package pins
must move together so initialization never relies on unpublished local parser work.

Pass ktlint explicit file paths in operations. With the pinned CLI, a quoted absolute glob can
walk from the filesystem root and fail on unrelated protected directories; keep `{files}` rather
than turning the selection into an absolute glob or stdin pattern stream.

## Protobuf ownership

Protolint fixes supported rule violations before `buf-format` settles Protobuf
layout. Both use the same configured rules for fix and lint. The `buf` schema linter runs per
`protobuf-project`, detected by `buf.yaml`, at unit granularity so imports and
package-wide rules are checked together. Bare `.proto` files still get formatting
and protolint. A Buf workspace owns the module paths declared in its configuration;
nested workspaces must declare module exclusions in the enclosing `buf.yaml`.

## Python and SQL ownership

ty invokes its native binary with the Python sources Datamitsu assigns to each project.
It declares unit granularity explicitly: a narrowed source request requires the owning
unit's full source set, not a recursive parent-directory scan. Only Python sources belong
in argv; ty parses TOML as Python when passed as a positional path. pyproject.toml and
ty.toml remain cache guards, not source globs or standalone selection triggers.
A datamitsu config marks a source-only root, and ty.toml marks a Python type-checking unit
without requiring a generated package manifest. No file/Git discovery wrapper is used.
sqruff is the sole SQL writer. Its nested overrides use core `merge(...)`.
The stable minimum is 0.5.2 because 0.5.1 lacks merge; unstable builds skip the
version gate and must be pinned to a build that includes the helper.
vacuum remains a native app for explicit API-project integration, not a default tool.
Do not restore broad JSON/YAML scanning, a content-discovery adapter, or a second API
checker without a concrete project setup. Its parser keeps annotation starts and drops
unreliable end positions from the pinned reporter; legacy JSON ranges are retained.

The published parser pin and core package pin must come from actual releases. Source
changes do not publish the ty parser or the explicit-unit widening behavior.
validate:pins reads the managed package.json template through the TypeScript AST
and parses its cooked JSON text. Do not replace this with indentation-based
matching or silently skip dependency comparisons when the template is missing.

## Helm templates

`helm-chart` is detected by `Chart.yaml`. Run helmfmt's native chart mode with
`{target}`, per-project scope and no source globs: the planner selects detected
charts, and the formatter walks only each chart's `templates/`. Broad source globs
would assign unrelated `templates/` directories to the planner's root fallback.

The tool uses unit granularity with `.helmfmt` in `invalidateOn`; HOME and
USERPROFILE bind to `{cwd}` so a developer's home config cannot change its output.
Native helmfmt has no config-path argument, so `.helmfmt` is project-scoped and not
ejectable. Its indent default comes from `indentSettings` and project overrides win.
The managed config leaves `printf` indentation alone: the native default moved a
standalone call out of a YAML block scalar and made `helm template` fail. Keep it
disabled alongside upstream's `include`, `tpl`, `template` and `toYaml` defaults.
Verify that rendered output survives formatting, including when a project overrides
another nested rule; a shallow merge drops the shared `printf` decision.

Native chart mode requires `templates/` to exist; a template-free library chart passes
Helm lint but fails helmfmt 0.7.0. yamlfmt 0.21.0 also needs a second pass on some
comments from `helm create` values. Do not hide either with a wrapper, a global skip,
or a weakened linter; they are native limitations, not successful checks.
The package does not manage `.datamitsuignore` files. Datamitsu 0.6.0 exposes only static
root `ignoreRules`, so chart locations cannot be discovered dynamically by the config layer.
YAML-suffixed files under chart `templates/` therefore also reach repository-scoped YAML
tools and may fail parsing or be reformatted. Do not add a global `templates/**` exclusion:
it would also skip unrelated template directories. Keep `Chart.yaml` and `values.yaml` on
the ordinary YAML path. The static upstream needs force-inclusion in Alpine generation
because the registry deduplicates its musl record.
