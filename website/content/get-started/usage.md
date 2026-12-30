# Usage Guide

How to install, configure, and use `@shibanet0/datamitsu-config` in your projects.

## Installation

Choose one of three installation methods based on your use case:

### Method 1: npm/pnpm Package (Recommended)

Install the package as a dev dependency:

```bash
pnpm add -D @shibanet0/datamitsu-config
```

The package ships a built configuration. It no longer bundles the `tsx` runner.
For TypeScript scripts that only use erasable syntax, use `node script.ts` on a
Node.js version with type stripping enabled by default.

After installation, initialize Datamitsu:

```bash
pnpm dm init
```

Use the package-local wrapper to run the exact core this configuration was tested
with. The package pins Datamitsu 0.6.2 and its matching parser module; a separately
installed global binary does not inherit that pin. An older core cannot provide the
verified Python provisioning and named-runtime execution this configuration uses.

If `dm` or `datamitsu` runs a separately installed core instead of this
wrapper, invoke the wrapper directly to load its base configuration:

```bash
node node_modules/@shibanet0/datamitsu-config/bin/datamitsu.js init
node node_modules/@shibanet0/datamitsu-config/bin/datamitsu.js config reconcile
```

`init` installs managed tool binaries. When `pnpm dm` selects the wrapper, create managed configuration files with:

```bash
pnpm dm config reconcile
```

This creates all necessary configuration files for the managed tools in your project.

Managed root `package.json` files initialize tools from `prepare` with
`datamitsu init --quiet`. The package manager adds local binaries to the lifecycle's
`PATH`. An unchanged repeat suppresses routine output; managed-state changes,
warnings, and errors remain visible. Workspace members keep their own lifecycle scripts.
Lefthook initialization remains non-quiet so hook runs retain their normal diagnostics.

The managed JVM is JDK 27, available on macOS arm64, Linux amd64/arm64 and
Windows amd64. Intel Macs no longer have a managed JVM for ktfmt, ktlint or
openapi-generator.

The default Python is 3.15.2. Apps whose locked native dependencies lack Python
3.15 wheels explicitly select the separate `uv-python314` runtime (Python 3.14.8).
Both runtimes use uv 0.13.7 and explicit SHA-256-pinned Python catalogs; managed
installs continue to prohibit source builds.

Managed Semgrep 1.185.0 is unavailable on Intel macOS because upstream no longer
publishes x86_64 macOS wheels. Apple Silicon and the other supported targets retain
the updated app; this does not remove any other tool from Intel Macs.

`datamitsu init` installs managed skills as `dm-<name>` in `.agents/skills/` for
Codex and `.claude/skills/` for Claude Code. For example, in Codex use `$dm-backlog`,
`$dm-cleanup-agents-md`, `$dm-scaffold-stack`, `$dm-setup-tsconfig`,
`$dm-conventional-commit-message`, `$dm-conventional-changelog` or `$dm-release-pipelines`.
The commit-message skill follows Conventional Commit conventions; the changelog
skill uses the consumer's configured release tooling and project conventions.
The release-pipelines skill audits or standardizes GitHub Actions release workflows
with a default no-publication Verify mode and explicit Prerelease publication.
It lets incomplete build or signing stages resume with verified inputs while keeping
completed release artifacts immutable during publication recovery. It validates signed
deliverables after finalization, separates publisher trust from product source, and
guards mutable release channels against older runs replacing newer releases.
Invoking it does not authorize creating tags, running remote workflows or publishing.
Init and reconciliation leave legacy skill adapters and `.codex/prompts/` files
untouched. To avoid duplicates, review and remove only obsolete copies in your
project's own diff. Keep customized adapters.

The shared script policy and scaffold skill use `test` for the complete main
unit/integration suite. E2E (`test:e2e`) and visual checks (`test:snapshots`) run
separately by default; a project may explicitly include them in `test`.
Ordinary text and inline snapshots remain in their unit/integration suites.
`test:fast` budgets the whole selected command, not individual test durations.

Turbo owns dependencies between workspace packages; Taskfile orchestrates steps
inside a package without building sibling packages again. Standard script names
remain the default for everyday work; documented extensions and tool-required
names are allowed for distinct operations, with prerequisites and side effects
made explicit.

Shared agent instructions default to English for documentation, code comments, and
commit messages, without setting the language of conversation with the user.
ASD-STE100 principles guide the writing style: prefer short sentences, familiar
words, active voice, and direct instructions where appropriate. Accuracy and
completeness take priority over simplicity; preserve precise technical terms,
conditions, normative requirements, exact identifiers, and syntax. An explicit
request for another language or style overrides this default. Formal ASD-STE100
compliance is not required.

For existing `pnpm-workspace.yaml` files, reconciliation removes the deprecated
`dedupePeerDependents` setting and replaces `enableGlobalVirtualStore: true` with
`virtualStoreType: global`, or `enableGlobalVirtualStore: false` with
`virtualStoreType: project`. An explicit `virtualStoreType` takes precedence.

Reconciliation also migrates the legacy `trustPolicy.allowDowngrade` list to
`trustPolicyExclude`:

```yaml
# Before
trustPolicy:
  allowDowngrade:
    - semver@6.3.1
```

```yaml
# After
trustPolicy: no-downgrade
trustPolicyExclude:
  - semver@6.3.1
```

Existing `trustPolicyExclude` entries are retained and duplicates are removed when
merging the lists. Package selectors keep their versions and ranges. Repeating
reconciliation preserves the result; modern scalar `trustPolicy` values are left intact.
Malformed exclusion lists stop reconciliation with an error.

The managed workspace config also adds `allowBuilds.esbuild: false` when no value exists,
including when `allowBuilds` is absent. An explicit esbuild value is preserved, as are all other
package selectors in `allowBuilds`.

Reconciliation also brings the file up to pnpm 12, which fails every command on a workspace
setting it does not recognize. The settings pnpm 12 removed — `confirmModulesPurge`,
`ignoreDepScripts`, `ignorePatchFailures`, `managePackageManagerVersions`,
`packageManagerStrict`, `packageManagerStrictVersion` and `useNodeVersion` — are dropped,
`allowNonAppliedPatches` becomes `allowUnusedPatches` with its value, and `auditLevel` gives way to
`audit.level`. Everything else under `audit`, such as the `audit.ignore` list, is kept.

pnpm 12 records the `packageManager` version in `pnpm-lock.yaml`. Reconciliation can change
that pin and leave the lockfile out of date. Run `pnpm install --no-frozen-lockfile` after
reconciling, then commit `pnpm-lock.yaml` together with `package.json`.

The managed `.config/wt.toml` cache-copy hook uses the launcher recorded by `datamitsu init`
(`facts().binaryCommand`). It keeps the new worktree as the destination and adds the base
worktree's `node_modules/.bin` to the hook's `PATH`. Package-manager commands can therefore
find the base installation before the new worktree has installed dependencies, without a
global `datamitsu` command. WorkTrunk escapes the source path, including spaces and apostrophes.
This does not install dependencies for other project hooks or bootstrap custom scripts that
themselves require files under the new worktree's `node_modules`.

If the recorded command resolves to another installation, rerun `init` with
`--binary-command` set to the command that loads your configuration.

Existing string, table, and pipeline `post-start` hooks are preserved. A string hook becomes a
named command in a table and runs alongside cache copy. In a pipeline, an existing cache-copy
step is updated in place; otherwise cache copy joins the last step. It can run concurrently
with dependency installation without waiting for a long-running server. An empty pipeline
receives a cache-only step.

**When to use:**

- Standard development workflow
- Projects using npm/pnpm for dependency management
- When you need the npm package ecosystem integration

### Method 2: Docker Images

Pre-built Docker images with all tools pre-installed for fast, consistent CI/CD.

**Stable releases (Debian default):**

```bash
# Pull latest stable
docker pull ghcr.io/shibanet0/datamitsu-config:latest

# Pull specific version (recommended for CI)
docker pull ghcr.io/shibanet0/datamitsu-config:0.0.4
```

**Stable releases (Alpine, smaller image):**

```bash
# Latest stable Alpine
docker pull ghcr.io/shibanet0/datamitsu-config:latest-alpine

# Specific version Alpine
docker pull ghcr.io/shibanet0/datamitsu-config:0.0.4-alpine
```

**Unstable builds (bleeding edge):**

```bash
# Latest unstable (Debian)
docker pull ghcr.io/shibanet0/datamitsu-config-unstable:unstable

# Latest unstable (Alpine)
docker pull ghcr.io/shibanet0/datamitsu-config-unstable:unstable-alpine
```

The PR workflow builds and runs an offline smoke test for both image variants on
native amd64 and arm64 runners, so source-built Go tools do not compile under QEMU.

**Docker image features:**

- All tools pre-installed (via `datamitsu init --all`) — faster startup
- Multi-platform support: linux/amd64, linux/arm64
- Base configuration via `--before-config` flag (allows project config to override)
- **Stable registry** (`ghcr.io/shibanet0/datamitsu-config`):
  - `latest` / `latest-alpine` — latest stable release
  - `stable` / `stable-alpine` — same as latest
  - Semver versions: `0.0.4`, `0.0.4-alpine`
- **Unstable registry** (`ghcr.io/shibanet0/datamitsu-config-unstable`):
  - `unstable` / `unstable-alpine` — latest unstable build
  - Date-tagged: `unstable-YYYYMMDD-SHA`, `unstable-YYYYMMDD-SHA-alpine`

**Usage examples:**

```bash
# Run all checks in current directory
docker run --rm -v "$(pwd):/workspace" \
  ghcr.io/shibanet0/datamitsu-config:latest check

# Run with Alpine (smaller image)
docker run --rm -v "$(pwd):/workspace" \
  ghcr.io/shibanet0/datamitsu-config:latest-alpine check

# Run specific tool
docker run --rm -v "$(pwd):/workspace" \
  ghcr.io/shibanet0/datamitsu-config:latest exec eslint -- src/

# Use in CI with version pinning (CI=true: see "CI/CD integration" below)
docker run --rm -e CI=true -v "$(pwd):/workspace" \
  ghcr.io/shibanet0/datamitsu-config:0.0.4 check

# Override with local project config (config merging)
docker run --rm -v "$(pwd):/workspace" \
  ghcr.io/shibanet0/datamitsu-config:latest \
  --config /workspace/datamitsu.config.js check
```

**When to use:**

- CI/CD environments without Node.js dependency management
- Consistent tooling across different environments and platforms
- Fast CI runs (tools are pre-installed, no download time)
- Multi-platform builds (amd64, arm64)

**Container configuration merging:**

The Docker images use the `--before-config` flag in the ENTRYPOINT, which loads the container's config as a base layer. This allows your project's `datamitsu.config.js` to override or extend the base configuration when you pass `--config /workspace/datamitsu.config.js`.

**Container registries:**

- Stable: [ghcr.io/shibanet0/datamitsu-config](https://github.com/shibanet0/datamitsu-config/pkgs/container/datamitsu-config)
- Unstable: [ghcr.io/shibanet0/datamitsu-config-unstable](https://github.com/shibanet0/datamitsu-config/pkgs/container/datamitsu-config-unstable)

### Method 3: Remote Config

Reference this config as a remote base configuration in your project. datamitsu supports [remote configs](https://datamitsu.com/docs/how-to/use-remote-configs/) for centralized configuration management.

Remote configs do not replace the executable running them. Use the core version
pinned by the corresponding configuration package. A configuration using an
unstable core can require features that are not yet available in stable releases.

**Create `datamitsu.config.js` in your project:**

```javascript
function getRemoteConfigs() {
  return [
    {
      url: "https://github.com/shibanet0/datamitsu-config/releases/download/v0.0.4/datamitsu.config.js",
      hash: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2", // SHA-256 hash
    },
  ];
}

function getConfig(config) {
  // config contains merged configuration from remote
  return {
    ...config,
    // Add project-specific overrides here
  };
}

globalThis.getRemoteConfigs = getRemoteConfigs;
globalThis.getConfig = getConfig;
globalThis.getMinVersion = () => "1.0.0";
```

**Get the SHA-256 hash for verification:**

Every remote config requires a SHA-256 hash for security. Get it from the releases page or compute it:

```bash
VERSION=v0.0.4
curl -sL "https://github.com/shibanet0/datamitsu-config/releases/download/${VERSION}/datamitsu.config.js" | sha256sum
```

**Then use datamitsu normally:**

```bash
datamitsu init
datamitsu check
```

**When to use:**

- Projects that don't use npm/pnpm
- Centralized configuration across multiple repositories
- Teams wanting to inherit a base configuration and customize per-project
- CI/CD environments with datamitsu already available

**How it works:**

- Remote config is fetched and verified against SHA-256 hash
- Configuration is cached locally in `{store}/.remote-configs/`
- Your local `getConfig()` receives the merged config from remote
- You can override or extend the remote configuration locally

**Security features:**

- SHA-256 hash verification is mandatory
- HTTPS-to-HTTP redirects are rejected
- 30-second timeout and 10 MiB size limit

**Important:**

- Pin to a specific version (not `latest`) since the hash changes with each release
- Update the hash in your config when upgrading to a new version
- See [remote configs guide](https://datamitsu.com/docs/how-to/use-remote-configs/) for advanced usage (inheritance chains, wrapper packages)

Browse all releases with SHA-256 hashes at [GitHub Releases](https://github.com/shibanet0/datamitsu-config/releases).

## Basic Usage

### Running checks

Run all configured linters and formatters in one pass:

```bash
pnpm dm check
```

This executes fixers (formatters, auto-fixes) followed by linters (type checking, ESLint, etc.). It should complete with no errors on a clean codebase.

### Named runtimes

List the configured runtimes without installing or starting an interpreter:

```bash
pnpm dm runtime list
pnpm dm runtime list --json
```

The human table includes `RUNNABLE` and `REASON`, distinguishing interpreter support
from installation status and explaining why pnpm cannot run directly.

Run an interpreter by its exact configured name. The `--` separator is required;
everything after it belongs to the interpreter:

```bash
pnpm dm runtime run node -- script.js "with space"
pnpm dm runtime run bun -- script.ts "with space"
pnpm dm runtime run uv-python314 -- -c 'import sys; print(sys.version)'
pnpm dm runtime run go -- run ./cmd/tool
pnpm dm runtime run jvm -- -jar tool.jar
```

`uv` and `uv-python314` run their pinned CPython directly, not `uv run`. They do not
sync a project, run pip, or install script dependencies. Bun runs directly with
implicit package installation disabled, while preserving project bunfig and `.env`
loading. pnpm appears in the inventory but is not a direct `runtime run` target.
Add `--dry-run` before the runtime name to inspect a JSON execution plan without
provisioning or execution.

A normal run installs missing managed components automatically and preserves the
calling directory, arguments, streams and exit status. Runtime-owned caches are
separate for each runtime name and identity; `HOME` is unchanged. With
`DATAMITSU_OFFLINE=1`, an installed interpreter still runs, while a missing one fails
instead of falling back to a host interpreter.

Upgrading from the earlier shared-cache layout rebuilds managed app environments.
Old store entries remain until an explicit `store clear`; `cache clear` does not
remove runtime data. Clearing the store is not required for this upgrade and can
disrupt tools already running from it.

Managed Terraform, OpenTofu and Terragrunt declare `caches: ["providers"]`.
The core creates each named app cache as a sibling beneath the same checkout-
and app-identity-scoped parent as the implicit `default` cache. The `default`
name is reserved; unknown names fail configuration loading. The former
`cacheDirs` API has no compatibility path or data migration. No init command or
separate user-directory path is needed.

Terraform and OpenTofu use `TF_PLUGIN_CACHE_DIR={toolCache:providers}`.
Terragrunt enables its provider cache server with `TG_PROVIDER_CACHE=1` and
`TG_PROVIDER_CACHE_DIR={toolCache:providers}`. Its `terraform` and `tofu`
dependencies put the managed native binaries before system commands on PATH;
the engine choice is unchanged, and explicit absolute engine paths remain
caller overrides. Standalone Terraform's plugin cache is not concurrency-safe;
OpenTofu uses best-effort file locking. Terragrunt's provider cache server
coordinates parallel initialization. Dependency lock-file verification stays on.

For `terragrunt run --all`, select a non-default engine at stack level, for
example `--tf-path terraform`, before `--`. Terragrunt 1.1.6 starts registry
discovery for its cache server before per-unit `terraform_binary` overrides;
those overrides alone can leave Terraform providers uncached when the stack
defaults to OpenTofu. In a composed Terragrunt-to-OpenTofu source-shim run, the
server owns provider artifacts; OpenTofu's declared standalone cache directory
can remain empty.

An app upgrade selects a fresh cache. `datamitsu cache clear` removes the
checkout's caches without deleting installed tools. Stop affected tools before
clearing; refresh source mode if its farm was removed, and rerun `init` for
working directories with provider symlinks into a removed cache.

Datamitsu installs the golangci-lint release binary without rebuilding it.
Keep a compatible Go SDK on `PATH`: the linter calls `go` to load your project.
If package loading fails with an export-data version error, check the compiler
in `pnpm dm exec golangci-lint -- version` and update to a linter build that
supports your SDK. Disabling `gocritic` is not the compatibility fix.

### Go linter migration

The shared baseline enables `exhaustruct_v5`, which checks struct field initialization.
Reconciliation replaces legacy `exhaustruct` references in enabled/disabled linter lists
and exclusion rules. Its old `include`, `exclude` and `allow-empty-rx` settings become
`enforce-patterns`, `ignore-patterns` and `allow-empty-patterns`.

A nonempty legacy `include` list enables `explicit-mode` to preserve opt-in checking;
an empty list keeps implicit checking. Explicit v5 settings take precedence, and arrays
replace migrated arrays. Repeating reconciliation preserves the result. The baseline
already uses the supported `gomodguard_v2` and `wsl_v5` names.

### Running a specific tool

Execute any managed tool directly:

```bash
pnpm dm exec <tool-name> -- [tool-args]
```

For example, to run ESLint:

```bash
pnpm dm exec eslint -- src/
```

To list all available tools:

```bash
pnpm dm exec
```

### Local Rust build cache

Run these commands from a Rust workspace with Cargo and rustc already installed:

```bash
pnpm dm exec kache -- cargo -- build --locked
pnpm dm exec kache -- stats --last-build
```

Datamitsu installs Kache on demand and sets the compiler wrapper only for this invocation.
Do not run `kache init`: plain `cargo` stays unchanged, and Datamitsu does not install a login service.
Kache starts a separate local-only daemon on first use. Its cache is shared across worktrees using the same Datamitsu store; it does not use your standalone Kache configuration or daemon.

Keep a separate `target/` in each worktree. Build the same revision in a second worktree
using the same toolchain, profile and features, then check `stats --last-build` for cache hits.
Cargo may also reuse seeded dependencies without invoking the compiler; those units are not cache hits.
To stop the background daemon, run `pnpm dm exec kache -- daemon stop`.

## Configuration

### TypeScript

This package includes reusable tsconfig presets. Extend them in your `tsconfig.json`:

```json
{
  "extends": "@shibanet0/datamitsu-config/tsconfig/base.json"
}
```

Available presets:

| Preset                      | Use Case                              |
| --------------------------- | ------------------------------------- |
| `base.json`                 | Any TypeScript project                |
| `library.json`              | Standalone libraries                  |
| `react-library.json`        | Standalone React libraries            |
| `service.json`              | Backend services (Node.js)            |
| `service-worker.json`       | Backend services (Cloudflare Workers) |
| `shared-library.json`       | Libraries in a monorepo               |
| `shared-react-library.json` | React libraries in a monorepo         |
| `nextjs.json`               | Next.js applications                  |
| `infra-pulumi.json`         | Pulumi / Infrastructure-as-Code       |

### Git Hooks

datamitsu integrates with [lefthook](https://github.com/evilmartians/lefthook) for git hooks. After `pnpm dm init`, hooks are configured automatically:

- **pre-commit** — runs `dm check --file-scoped` on staged files, regenerates docs, and runs tests (sequentially)
- **commit-msg** — validates commit messages with commitlint (Conventional Commits)
- **post-checkout** — reinstalls dependencies and reinitializes datamitsu

Commit messages use `<type>[optional scope][optional !]: <description>`, with a space after
the colon and a lowercase type. Descriptions may start with an uppercase letter and preserve
acronyms or identifier spelling. Commitlint does not impose a header-length limit. Keep one
concise summary in the header and put details and rationale in the body.

### Customizing Tool Behavior

Individual tools (ESLint, Prettier, cspell, etc.) can be customized through their standard config files. datamitsu respects these files when present in your project root:

- `eslint.config.mjs` — ESLint configuration
- `.prettierrc` / `prettier.config.mjs` — Prettier configuration
- `cspell.json` — cspell dictionary and settings
- `knip.config.js` — Knip unused code configuration

Configs that only their tool reads — gitleaks, yamlfmt, yamllint, hadolint and a few more — are not
written into your repository: `dm init` keeps them in `.datamitsu/configs/`. To change one, name its
tool in your `datamitsu.config.*` and reconcile it into the repository:

```javascript
function getConfig(config) {
  return { ...config, ejectConfigs: ["gitleaks"] };
}

globalThis.getConfig = getConfig;
```

```bash
pnpm dm config reconcile --tools gitleaks
```

<!-- cspell:words alint -->

If you enabled `alint` in an older release, remove its tool overrides, its name from
`ejectConfigs` and `.datamitsuignore`, and any `dm exec alint` calls. Datamitsu no longer runs its
file naming and repository structure checks. Remove `.alint.yml` from your project if nothing
else uses it; upgrading does not delete consumer-owned files.

Directory naming checks are opt-in. Set `tools["ls-lint"].skip: false`, then run `pnpm dm init`
and `pnpm dm config reconcile` to generate both the managed base and the project config.

- `.ls-lint.yml` layers over `.datamitsu/ls-lint-managed.yml`. `ignore` adds exclusions, and a
  literal path such as `apps/web/src/generated` is free. Redefining `.dir` replaces the base rule,
  so include `regex:\.[a-z0-9_-]+` to keep dot-directories valid.

### Adopting Knip on an existing codebase

Everything here works on a new project with no configuration. The exception is Knip, and only
because it reports debt that predates it: on a codebase that has never run it, unused files and
exports arrive by the hundred, and the gate is red from day one.

`adopted` phases that in. Everything outside the list is switched off, so the gate stays green while
the debt is still there:

```js
export default defineConfig(undefined, { adopted: ["correctness"] });
```

`correctness` reports defects rather than debt — imports that do not resolve, dependencies used but
never declared — and stays small at any age. Widen it one group at a time (`dependencies`, `files`,
`exports`) until the option can go. Once most of a group passes, prefer `ignoreIssues` over dropping
the group again, so new code stays covered:

```js
export default defineConfig({
  ignoreIssues: { "packages/legacy/**": ["exports", "files"] },
});
```

Overrides **extend** the shared configuration rather than replacing it. To replace something
instead, pass a function — it receives the base configuration and returns the final one.

Knip treats the managed `stylelint.config.mjs` as an entry point in each workspace. It does not
report that file as unused, but still checks its imports.

## Common Workflows

### Setting up a new project

```bash
# Install the package
pnpm add -D @shibanet0/datamitsu-config

# Install tool binaries
pnpm dm init

# Initialize configuration files
pnpm dm config reconcile

# Run all checks to verify the configuration
pnpm dm check
```

### Adding to an existing project

```bash
# Install
pnpm add -D @shibanet0/datamitsu-config

# Install tool binaries
pnpm dm init

# Initialize configuration files
pnpm dm config reconcile

# Check for issues — expect some on first run
pnpm dm check

# Fix issues iteratively, or auto-fix what can be auto-fixed
pnpm dm check
```

### CI/CD integration

In CI pipelines, run checks after install:

**Method 1: npm/pnpm (traditional):**

```yaml
# GitHub Actions example
- run: pnpm install
- run: pnpm dm init # needed if postinstall was skipped (e.g. --ignore-scripts)
- run: pnpm dm check
```

datamitsu handles binary installation during `pnpm dm init`, which runs automatically as part of `postinstall`. In CI environments that use `--ignore-scripts`, run `pnpm dm init` explicitly.

**Method 2: Docker (faster, no dependencies):**

```yaml
# GitHub Actions example with Docker
- name: Run datamitsu checks
  run: |
    docker run --rm -e CI=true -v "${{ github.workspace }}:/workspace" \
      ghcr.io/shibanet0/datamitsu-config:0.0.4 check
```

`-e CI=true` is not optional. Some tools run only in CI — their status in the
[tools reference](../reference/tools.md) reads "runs in CI only" — and they recognize CI by the `CI`
variable, which `docker run` does not forward from the runner. Without it they are skipped, in CI
as well as locally.

**Docker advantages in CI:**

- No npm install or binary download time (tools pre-installed in image)
- Consistent environment across all CI runs
- Faster cold starts
- No Node.js version management needed

## Troubleshooting

### Bootstrap problem: missing datamitsu.config.js

If you see an error like "no such file or directory: datamitsu.config.js", the config file needs to be built first. This happens after a fresh clone or if the file was deleted.

Run the bootstrap command:

```bash
pnpm build
```

This builds the config from source, moves it to the project root, and runs `pnpm dm init`.

### pnpm dm command not found

Ensure the package is installed as a dev dependency:

```bash
pnpm add -D @shibanet0/datamitsu-config
```

The `dm` binary is provided by this package. Verify it exists:

```bash
pnpm dm --help
```

### Tool binary not found

If a specific tool fails to run, reinitialize to download its binary:

```bash
pnpm dm init
```

### Checks failing on first run

This is expected when adding datamitsu to an existing project. Run `pnpm dm check` repeatedly — many issues are auto-fixed on each pass. For remaining issues, review the output and fix manually.

## Further Reading

- [Apps](../reference/apps.md) — full list of managed apps with versions and links
- [datamitsu documentation](https://datamitsu.com/) — comprehensive docs for the datamitsu tool manager

## Lefthook configuration formatting

`pnpm dm check` sorts Lefthook configuration files with `lefthook-sort`, which runs on the managed Bun runtime. Datamitsu provisions Bun automatically; a system Bun installation is unnecessary. To sort a configuration explicitly:

```bash
pnpm dm exec lefthook-sort -- lefthook.yaml
```

The sorter preserves comments and orders hooks by lifecycle and commands by priority. Configuration validation runs separately through `lefthook validate`.

## JavaScript and TypeScript tool runtimes

`pnpm dm check` runs ESLint, oxlint, and oxfmt on the pinned Bun runtime. Datamitsu installs Bun and each tool's locked dependencies automatically. The same runtime is used when these managed apps run from Git hooks.

With the pinned Bun 1.4.1, ESLint can report a shifted column for TypeScript syntax errors: `export const broken = ;` is reported at column 16 instead of 22. The error message and failure status are preserved.

## Svelte

`.svelte` needs nothing configured. oxfmt formats components in every project, and oxlint reads the `<script>` block; ESLint adds `eslint-plugin-svelte` as soon as `svelte` (or `@sveltejs/kit`) is in the project's `package.json`, because its rules only mean something where components exist. stylelint lints the `<style>` block too, so a Svelte project gets CSS checks without naming anything either.

The svelte compiler all of them need ships with the managed tools rather than being resolved from the project.

## TOML manifests

Tombi formats and checks TOML files. Version 1.11.2 also enables Cargo and
pyproject metadata checks by default, including missing manifest paths and invalid
Python dependency or entry-point declarations. These checks can fail manifests
that passed the previous version. Project settings in `.tombi.toml` remain in
effect; ordinary warning diagnostics do not fail unless `--error-on-warnings` is set.

Cargo formatting now follows the embedded schema's updated `[features]` ordering.
Tombi configuration inheritance uses arrays: write `extends = ["base.toml"]`,
not a single string.

## Kotlin

`pnpm dm check` formats `.kt` and `.kts` files with ktfmt and checks Kotlin naming and idioms
with ktlint. Both use the managed JVM; no Gradle plugin or application compilation is needed.

The managed `.editorconfig` supplies shared indent and line width settings, preserves project
overrides, and keeps lint rules separate from layout. See the [Kotlin configuration reference](../reference/kotlin.md)
for the exact rule decisions, Compose support, IDE settings and parser requirements.

## Helm charts

`Chart.yaml` identifies each Helm chart, including charts in a monorepo. Reconciliation
creates each chart's `.helmfmt`; it does not create `.datamitsuignore` files.

`pnpm dm check` formats `.yaml`, `.yml`, `.tpl` and `.gotmpl` files under each chart's
`templates/` with helmfmt. YAML-suffixed template files also reach repository-scoped
`yamlfmt`, `yamllint` and the YAML key sorter. Datamitsu 0.6.0 has no dynamic chart-scoped
YAML exclusion in the root configuration API, so these tools may fail on Go template syntax
or rewrite a template. Do not use a global `templates/**` exclusion because it would also
skip unrelated directories. `Chart.yaml`, `values.yaml` and other ordinary YAML remain on
the YAML tool path.

The generated `.helmfmt` takes its indentation from the shared formatter settings
and preserves project overrides. Managed checks read the chart's configuration,
not the developer's home-directory `.helmfmt`. helmfmt aligns template directives;
it does not reformat the surrounding YAML. Helm's existing `helm lint` remains
the chart-level validator.

The managed config leaves `printf` indentation alone: moving an output-producing call
to template depth can move its value out of a YAML block scalar. Native defaults
also leave `include`, `tpl`, `template` and `toYaml` indentation alone. Keep those
defaults unless the chart explicitly needs otherwise; project overrides are retained.

helmfmt recognizes `.gotmpl`, but Helm rejects that extension inside a chart.
Use `.tpl` for chart helpers; formatter support does not make a file a valid Helm template.

Native helmfmt 0.7.0 requires a `templates/` directory, even for a valid chart with
no templates. It also formats directives rather than rendered manifests. Run
`helm template` for the values combinations your chart supports; `helm lint` alone
does not exercise every conditional branch.

There is a separate YAML limitation: yamlfmt 0.21.0 can require a second formatting
pass for comments in an unmodified `helm create` chart's `values.yaml`. The first
`check` then fails its formatting check. This is not suppressed by the Helm integration.

## Parallel agent workspaces

On macOS and Linux, use the optional `agent-workspace` app to give parallel agents separate
working directories without provisioning a full Worktrunk checkout per agent. Datamitsu
provides Bun, Worktrunk, and Jujutsu for this app. On the pre-built tool images,
`agent-workspace` and `jj` install on first use rather than being included in the image.
Substitute your project's Datamitsu launcher if it differs from `datamitsu`.

```sh
datamitsu exec agent-workspace -- start task/example feature
```

The command creates a task checkout through Worktrunk and honors its hook approvals. Approve
project hooks through Worktrunk before running this from a non-interactive session. The command
reports the coordinator checkout on stderr and prints the first worker's directory on stdout.
Open additional workers from the task checkout root:

```sh
datamitsu exec agent-workspace -- open tests
```

Start each agent in its own directory. Each starts from the coordinator's committed `HEAD` at
creation, not its uncommitted changes. The coordinator must be on a task branch to open a new
worker. A worker does not inherit dependencies or a Git checkout.
Workers can edit files and run focused tests with available prerequisites. The coordinator
integrates the results and runs the project's final checks. The directories isolate edits, not
permissions: workers share the task repository's Git storage.

Stop the worker before exporting and closing it. From the task checkout root:

```sh
datamitsu exec agent-workspace -- patch tests ../tests.patch
datamitsu exec agent-workspace -- close tests
```

`patch` creates a new file without overwriting an existing patch. It includes binary changes
but excludes new Git-ignored files. A case-only rename of a tracked file remains tracked.
The temporary export index does not run project Git hooks. Export refuses sparse worker copies,
populated submodules, changes to submodules or nested repositories, and candidate files with
explicit Git `working-tree-encoding`, `filter`, or `ident` attributes, even when explicitly
unset (for example, `-filter`). Git reports an unset attribute and a literal value of `unset`
in the same way. Restore a full worker copy before retrying a sparse export.
For unsupported attributes, transfer the edited files by a workflow that understands the
project's Git checkout rules.

Use this workflow only with trusted tools, project configuration and workers. Configure
Worktrunk to place the task checkout under a trusted directory outside other repositories'
tracked working trees. The launcher stores worker directories next to the task checkout.

On a case-insensitive volume, plain `git apply` rejects a case-only rename because the new
spelling resolves to the existing file. For a patch that contains such a rename, use
`git apply --cached <patch>` in a clean integration checkout and review the staged result.
If the case changed in a directory name, rename the existing directory through an unused
intermediate name first. For example, use `mv docs docs.case-tmp` and `mv docs.case-tmp Docs`
after checking that `docs.case-tmp` does not exist. Then materialize the renamed file with
`git checkout-index -f -- <new-path>`. Git can reuse an existing case-insensitive parent
directory, so checking out a file alone does not change the spelling of its parent.
Separately materialize the other staged changes you intend to work on. Do not run these
commands against unrelated staged or unstaged work.

`close` forgets the workspace and prints a private path holding its files. Review and integrate
the patch before removing those retained files. Close all workers before moving or removing the
task checkout. A closed worker name cannot be reused in that checkout. If you remove and recreate
the checkout at the same path, the new checkout has its own worker registry. Retained files
from the removed checkout stay in their previous directory.

After an interrupted `open`, run `datamitsu exec agent-workspace -- open <worker-name> --resume`.
It completes setup or returns the existing worker path. Do not start a second worker there.
Retry `close` with the same name. If the command reports a stale lock, make sure all commands
for that task and their children have stopped. Then run
`datamitsu exec agent-workspace -- recover-lock <pid>` with the reported PID and retry. Run
only one recovery at a time. If recovery itself was interrupted, remove the empty recovery
directory named in the error only after all recovery processes have stopped. A partial copy is
retained instead of deleted. This workflow does not modify project hooks or use garbage
collection to clean a task.
