# SwiftLint

Datamitsu runs SwiftLint 0.65.1 on explicitly selected `.swift` files. It keeps SwiftLint's native configuration discovery: no `--config` override is passed, so the project `.swiftlint.yml`, parent/child configuration, nested configurations and baselines remain in effect.
Datamitsu auto-detects Swift projects through `Package.swift` (SwiftPM). Xcode-only apps are not detected by this SwiftPM project marker. A marker inside an Xcode project bundle is not treated as a project root because per-project planning cannot assign its sibling Swift sources to it. Root and nested Swift sources were checked together in one Swift package unit.

## File selection

Datamitsu selects only `**/*.swift` and passes those paths after `--`. SwiftLint's `included` setting does not restrict explicitly supplied paths. Its `excluded` setting normally does not remove a path passed on the command line, so Datamitsu uses `--force-exclude` to honor native exclusions. These behaviors were checked with an explicit file outside `included` and an explicitly selected excluded file.

If all selected Swift files can be excluded, set `allow_zero_lintable_files: true` in the native `.swiftlint.yml`. SwiftLint otherwise exits 1 with “No lintable files found”; Datamitsu preserves that operational failure. Datamitsu and SwiftLint both disable result caching, so nested configuration or baseline changes cannot reuse a stale lint pass. A config-only change does not trigger a lint run; run `datamitsu lint --tools swiftlint` to re-evaluate the project.

## Diagnostics and hosts

SwiftLint JSON diagnostics keep their native `Error` or `Warning` severity. The tool fails on warnings (`failOn: warning`), including when SwiftLint exits 0 for warning-only output. SwiftLint's own non-zero exit status also remains a failure.

The pinned assets support macOS amd64/arm64 and Linux glibc amd64/arm64. Linux uses the verified static archive member `swiftlint-static`. Windows and Alpine are not enabled. On Linux, SwiftLint reports that `statement_position` is skipped because SourceKit access is unavailable; this integration does not claim macOS rule parity.

## Opt-in fixes

The separate `swiftlint-fix` fix-only tool is skipped by default, leaving SwiftFormat as the only default Swift writer. When enabled, SwiftLint's native `.swiftlint.yml` rules and exclusions still apply. The fix-only tool does not report remaining violations; run `datamitsu lint --tools swiftlint` to report and gate unfixable findings.

Enable the tool in a consumer config layer after reviewing its correctable rules:

```js
function getConfig(config) {
  return merge(config, {
    tools: {
      "swiftlint-fix": { skip: false },
    },
  });
}

globalThis.getConfig = getConfig;
globalThis.getMinVersion = () => "0.5.2";
```

Then run `datamitsu fix --tools swiftlint-fix`. The tool invokes SwiftLint's `lint --fix` and does not use SwiftLint's `--format` mode.
