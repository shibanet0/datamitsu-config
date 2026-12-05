## Preferred Stack

When creating projects or apps, or adding dependencies, read the [preferred stack catalogue]({{preferredStackProjectPath}}) from the project root and choose from it first. Do not invent alternatives or use unmaintained/EOL packages. Keep a reasonable existing choice; the catalogue is not a migration mandate.

### Version Policy

- Preserve the target package's dependency declarations. For additions, reuse its workspace catalogue or the version used by a comparable package in the same workspace. Do not copy pins across independent workspaces or align unrelated versions.
- For a new library, verify the latest stable release compatible with the target runtime, toolchain, peer ranges and install policy. Verify it resolves; do not guess versions or bypass release-age or trust controls.
- Prefer runtimes and tools managed by `datamitsu`; do not hand-install what `dm` already provides.

### Invocation

Do not substitute a system or package-manager copy for a managed tool.

For a new monorepo subproject, the shipped hook runs `config reconcile --create-missing` through the project launcher, creating only missing managed configs and never touching existing files. After adding a subproject, run `config reconcile --create-missing` with the project launcher verified under **Finding the invocation** in the Datamitsu Agent Guide instead of waiting for the next commit.

Never introduce Tailwind CSS or anything built on it. In Node projects, do not use TypeORM or any other ORM.

### Security & Hashing

- Password hashing: argon2id. Never bcrypt, plain SHA, or MD5 for passwords.
- Non-cryptographic hashing (cache keys, fingerprints, non-adversarial): consider `github.com/zeebo/xxh3` — fast. Never use it to verify external content; use a cryptographic hash (SHA-256 or stronger) there.

### Monorepo

- New monorepos must use a pnpm workspace with Turbo for the cross-package graph. Every package, including Go and Rust, exposes commands through `package.json`; the wrapper does not determine the component's runtime. Do not migrate an existing graph as a side effect of adding a component.
- Script names follow the Project Scripts policy, including documented extensions and tool-required names. Turbo owns cross-package dependencies; Taskfile owns package-local steps. Run Taskfile tasks with `{{datamitsu}} exec task -- <task>`. Do not duplicate Turbo's package graph in Taskfile.
