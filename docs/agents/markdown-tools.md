# Markdown tooling rules

## Structural checks

Structural rules in `src/apps/markdownlint-cli2/index.ts`:

Keep layout rules off so markdownlint does not reject the layout oxfmt writes. Disable the 23 rules
from `markdownlint/style/prettier` by rule code, plus five layout rules the preset omits (three for tables).
Do not load that preset with `extends`: it resolves from the consuming project's config, but the preset
lives in the managed app's install (see [Stylelint](component-lint.md#stylelint)). Keep editorial rules
that the formatter does not cover, such as `MD026` (no trailing punctuation in headings), enabled.

## Diagnostic output

- **No `outputParser`, though core has a `markdownlint_cli2` one.** It drops the file name: fed a
  real report, `README.md:12 MD040/…` came back as a diagnostic carrying the row, the code and the
  message, with no `file`, which for a repository-scoped run leaves every finding unattributed. The
  raw report names the file on every line, so it is strictly better until the parser is fixed.

## Link checks

**lychee is two tools, split by what they depend on.** `lychee-offline` resolves relative paths with no network at all
(99ms on this repository), checks fragments with `--include-fragments=anchor-only` — without that
flag a link to `README.md#no-such-heading` passed because the file exists, and markdownlint's `MD051`
only sees fragments inside the document it is reading — and runs everywhere; `lychee` keeps
`skip: !isCI`, because a broken relative link should fail the moment it is written and somebody
else's 503 should not fail a commit. Both read a managed `lychee.toml`, which exists because the
defaults are built for a one-off run rather than a gate — 128 requests in flight, no retry policy,
private addresses treated as real targets.
