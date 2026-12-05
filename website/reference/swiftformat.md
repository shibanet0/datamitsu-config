# SwiftFormat

Datamitsu runs SwiftFormat 0.64.7 for both `fix` and `lint` on SwiftPM projects detected by `Package.swift`. It selects only `**/*.swift` and passes those paths explicitly, rather than asking SwiftFormat to walk directories.

Datamitsu does not pass `--config`, so SwiftFormat's native `.swiftformat` discovery remains enabled. Datamitsu also supplies the shared indent width and line width from `indentSettings`, and sets `--trailing-commas never`; these command-line values take precedence over conflicting values in `.swiftformat`. Other native rule settings remain available. A project that needs different shared layout values can override the `swiftformat` operation arguments in its Datamitsu config layer.

Datamitsu disables its execution cache for both operations, and `--cache ignore` disables SwiftFormat's own cache. A `.swiftformat`-only change does not select the tool; run `datamitsu fix --tools swiftformat` or `datamitsu lint --tools swiftformat` to re-evaluate the project.

Lint uses SwiftFormat's `--lint` mode with the Checkstyle XML reporter. Warning-level diagnostics fail (`failOn: warning`), and SwiftFormat's own non-zero exit status is preserved.

The pinned assets support macOS amd64/arm64 and Linux glibc amd64/arm64. Windows and Alpine are not enabled.
