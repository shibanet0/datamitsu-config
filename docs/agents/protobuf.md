# Protobuf integration rules

## Buf and Protolint

The managed Buf generator preserves v1/v2, module paths, dependencies and rule overrides.
Use the core merge(...) helper to combine Buf defaults with existing YAML settings;
project arrays replace default arrays rather than appending to them.
Buf uses the published `github-annotations` parser with `--error-format github-actions`;
the legacy `buf` parser reads stderr, while the current lint reporter writes stdout.
Formatting differences are native diffs and fail by process exit code; syntax errors
are parsed annotations. Buf's native layout has no configurable indent or line width.

Protolint uses native -fix followed by lint through the Go protolint-fix adapter:
the CLI reports pre-fix findings and exits 1 even after fixing them. Only the
verification result is reported; parse/startup failures from fix still fail.
Its two `exec.CommandContext` calls use the exact `{bin:protolint}` dependency binding and
configuration-owned argv, without a shell. Keep the scoped G204/G702 annotations on
those calls rather than disabling gosec for the adapter or accepting arbitrary discovery.
Its explicit managed `.protolint.yaml` disables default
rules and selects repeated-field pluralization and the shared maximum line width,
which Buf STANDARD does not check. Project overrides survive reconciliation.
