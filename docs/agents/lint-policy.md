# ESLint and oxlint policy rules

## Shared lists

- [permanent-disabled.ts](../../src/lint-rules/permanent-disabled.ts): rules that do not fit this stack or whose checks another tool owns. They stay off.
- [temporary.ts](../../src/lint-rules/temporary.ts): rules disabled only until the code is ready. Shrink this list.
- [permanent-enabled.ts](../../src/lint-rules/permanent-enabled.ts): rules and options that must stay on, independent of changes to the `recommended` preset. Keep this list small, not a copy of `rule-inventory.json`. List a rule if losing it silently should fail the build, its defaults are wrong, or a preset is likely to change it.

Declare options once: for example, `eqeqeq` needs `{ null: "ignore" }` for the `no-eq-null` decision. Do not duplicate options in `src/apps/oxlint/index.ts` and `src/apps/eslint/plugins/javascript.ts`. Both tools receive the declared options. Unlike disabling a rule twice, reporting it twice duplicates findings. `validate:lists` checks the committed census: **at least one** tool must report the rule at error; the handoff chooses which.

Rules there are always written in the **ESLint** spelling (`@typescript-eslint/`, `import-x/`, `jsx-a11y-x/`, `@next/next/`). `rule-mapping.ts` translates the names for both runtime configs and generators; `index.ts` filters out what oxlint does not have.

A prefix table cannot express every case: sometimes the plugin swap renamed the rule as well, and then the entry needs a line in `ESLINT_TO_OXLINT_RULE` instead. `@eslint-react/no-clone-element` is oxlint's `react/no-clone-element`; `react-refresh/only-export-components` is its `react/only-export-components`; unicorn renamed `no-array-for-each` to `no-for-each` and oxlint kept the old name. That table is deliberately narrow — it maps one rule to _the same rule_ under another name, never one plugin's rule to another plugin's implementation of the same idea. `sonarjs/no-unused-vars` and core `no-unused-vars` stay two entries, because parking one is not a decision about the other.

eslint-plugin-oxlint 1.87 emits React Compiler suppressions under `react-hooks/` itself.
The exact shared React Hooks names map back to oxlint's `react/` before checking whether
oxlint earns a suppression. Keep this mapping shared with both generators: a project that
turns `react/purity` off must not lose ESLint's `react-hooks/purity` check too.

## Rule handoff

`eslint-plugin-oxlint` suppresses an ESLint rule only while oxlint reports its equivalent. Disabling it only in oxlint hands it back to ESLint. Apply the shared disable lists differently:

- ESLint gets every name verbatim, including oxlint-only `oxc/*`. It accepts unknown rules at `"off"`, even for loaded plugins. Emit core names under `@typescript-eslint/` and `@stylistic/` too, to disable republished rules.
- oxlint rejects the whole config for an unknown rule or plugin, even at `"off"`. Filter against `oxlint-known-rules.generated.ts`: [scripts/generate-oxlint-known-rules.ts](../../scripts/generate-oxlint-known-rules.ts) probes the pinned binary, and `task oxlint:sync:schema` regenerates the allowlist.

A clean project can opt out of the backlog in both tools with `defineConfig(pkg, config, { temporaryRules: false })`; oxlint's `defineConfig` takes the same option in the same position.

Keep `reportUnusedDisableDirectives` off in both tools during the batch park: moving a rule to `temporary.ts` makes an existing `eslint-disable` for it unused. Turn it back on **before** per-rule triage starts so stale directives surface as rules return.

## Inventory coverage

Coverage, and its limits — see [scripts/generate-rule-inventory.ts](../../scripts/generate-rule-inventory.ts):

- Both halves resolve against one synthetic `package.json` that turns on every dependency-conditional plugin, so the census is the union across project shapes rather than this repo's own shape. Plugins datamitsu-config ships disabled by default are excluded — a rule that cannot fire is noise.
- ESLint is resolved for eight shapes — `.tsx`, a test file, an e2e spec, `.cjs`, `package.json`, a story, `.storybook/main.ts` and `.css.ts` — because a block that scopes itself is invisible to a single probe. The last three were missing, which recorded 11 storybook rules as `off` while they ran at `error` and left the vanilla-extract plugin out of the census entirely: it registers itself _inside_ the `**/*.css.ts` block, so none of its rules had a name to be written down under.
- Core ESLint rules are seeded from `builtinRules` in `eslint/use-at-your-own-risk`. The `@` entry in a resolved config — flat config's name for the core set — is a Proxy with zero own keys, so enumerating it returned nothing and all 292 core rules silently missed the census. 108 of them were absent from `KnownRuleName` entirely, which made `"camelcase"` or `"no-restricted-syntax"` in either list a `tsc` error, and an ESLint bump that added a recommended core rule produced no drift diff at all.
- oxlint comes from `oxlint --print-config` against that same synthetic manifest, which reports severity after categories, plugin defaults and our rule list have all been applied. Not the repository root: oxlint's framework plugins are gated on dependencies, so a root run would census this project's shape and drop 191 react/next/vue rules that consumers still run.
- The freshness check compares the wrapper's Turbo task receipt with the current task hash, including its inline-tools dependency. It also verifies that the installed ESLint and oxlint config links match the resolved app identities and that the checkout engines used by the census match the managed versions. Run `pnpm build` to update the wrapper and initialize its apps. `validate:oxlint-metadata` checks the generated rule and plugin lists without rewriting them.
