# SQL tooling rules

## SQL defaults

sqruff is the sole SQL writer; request JSON and parsing errors in both operations.
Its canonical config is sqruff.toml, supported natively by the pinned 0.40.0.
SQL defaults use PostgreSQL, max_line_length = 0, lowercase names/keywords,
shorthand casts, required semicolons and aligned aliases/column definitions.
Use the core merge(...) helper for nested project overrides without dropping the
remaining shared rule settings; do not duplicate the helper in this package.

## Preservation and upgrades

The generator reads TOML only and preserves existing TOML settings. Never add
.sqruff or .sqruff.ini to otherFileNameList: existing configs must not be deleted.

Keep sqruff at 0.40.0 until its PostgreSQL parser regressions are fixed. Version 0.41.0
rejects `select rightarg from demo;` and `select id from demo for update limit 1;`,
both accepted by 0.40.0. Do not suppress parse errors or change dialect to make the bump pass.
When retrying the bump, also account for its new 20 KB file-skip limit and core AL10 rule.
