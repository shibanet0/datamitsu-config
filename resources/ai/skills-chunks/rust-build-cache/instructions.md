# Rust Build Cache

Use Kache as an opt-in compiler cache. Leave plain Cargo, shell startup files, editor settings, and CI unchanged unless the user asks for those changes.

## Run a cached build

1. Follow **Finding the invocation** in the Datamitsu Agent Guide. Locate the Rust workspace with `cargo locate-project --workspace`. Check that Cargo and rustc are available and that the project's Datamitsu configuration lists `kache`. If a prerequisite is missing, report it instead of installing an unmanaged tool.
2. From the workspace, run the usual build with the same profile, target, features, and package selection. For a workspace with a committed lockfile:

   ```bash
   {{datamitsu}} exec kache -- cargo -- build --locked
   {{datamitsu}} exec kache -- stats --last-build
   ```

3. Run the built binary or the project's usual smoke check. A successful build alone does not show that Kache served a hit. For normal uncached work, run plain `cargo build` without the Kache wrapper.

Do not run `kache init`, install a login service, or add `RUSTC_WRAPPER` to Cargo configuration or shell profiles. Datamitsu starts a separate local-only Kache daemon on demand. To stop a trial daemon, run `{{datamitsu}} exec kache -- daemon stop` with the same Datamitsu cache base as the trial. Do not stop a daemon already used by the developer or run cache cleanup without permission.

## Verify worktree reuse

- Keep a separate `target/` in each worktree. Use the same revision, toolchain, and build flags in both, with one Kache store on the same filesystem as both targets.
- Build the first worktree to seed the cache, then build the second with a fresh target and inspect `stats --last-build`. Cargo can mark seeded work Fresh without invoking rustc; that is not a Kache hit.
- For an isolated trial, set `DATAMITSU_CACHE_DIR` to the same temporary directory for both worktrees, stats, and daemon shutdown. This isolates the entire Datamitsu store, so provision the managed app before timing. Stop the trial daemon before removing that directory.

## Measure before recommending wider use

Compare with plain Cargo using separate targets and the same workload. Fetch dependencies before timing. Measure the first build and the second worktree separately; if edit latency matters, apply several distinct edits in sequence without cleaning the target between them. Check the actual result after each edit so a stale cache hit cannot pass as a speedup. Repeat and report the spread when it affects the conclusion.

For space, include the store and both targets. Measure the change in allocated space on an otherwise idle volume. On a copy-on-write filesystem, files can share blocks, so adding `du` totals is not proof of physical savings. Report the filesystem, tool versions, and whether the figures include the warmed cache.
