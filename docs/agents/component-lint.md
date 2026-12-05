# Component linting rules

## Stylelint

Three things that are not obvious from the config:

- **A bare name in `extends` cannot work here.** stylelint resolves those against the _config file_,
  which is the consuming project's `stylelint.config.mjs`, so `extends: ["stylelint-config-standard"]`
  sends it looking in the project's `node_modules` — where the preset is not installed and is not
  meant to be. `src/apps/stylelint/index.ts` resolves each preset to an absolute path in the managed
  app's own install instead. It is the mirror of the `svelte/compiler` problem in the Svelte section
  below: the tool's dependencies live with the tool.
- **`import.meta.resolve`, not `createRequire(...).resolve`.** `stylelint-config-standard-scss`
  publishes `exports: { ".": { "import": "./index.js" } }` — an ESM condition and nothing else — so
  CJS resolution fails on that one preset with `ERR_PACKAGE_PATH_NOT_EXPORTED` while the rest
  resolve fine.
- **`no-empty-source` is off for the `<style>`-carrying shapes**, and not as a style preference:
  `postcss-html` hands stylelint an empty document for every component with no `<style>` block, so
  left on, the rule reports one finding per styleless component — a fact about the extraction, not
  about the file. The vue preset already does this; html and svelte have no preset that does.

**All four disable reports are on**, which ESLint's equivalent is not. `reportUnscopedDisables`,
`reportDescriptionlessDisables`, `reportNeedlessDisables` and `reportInvalidScopeDisables` turn a
blanket `/* stylelint-disable */`, a disable with no `-- reason`, a disable that no longer suppresses
anything, and one naming a rule this config never enables into errors. `reportUnusedDisableDirectives`
is off for ESLint because moving a rule into `temporary.ts` turns an existing `eslint-disable` for it
into an error, and the check is most destructive while the rule set is settling — stylelint arrives
with no backlog and no disables written against it anywhere, so the strict reading costs nothing now
and would cost a migration later. Measured: a scoped, described, still-needed disable reports nothing.

`.less` is deliberately outside `stylelintGlobs`. stylelint 17 bundles no syntax but its own CSS
parser, so Less needs `postcss-less` and a preset of its own; pointing stylelint at a `.less` file
without them fails to parse rather than reporting nothing. oxfmt still formats it — the gap is
linting, and it is stated in `globs.ts` rather than hidden behind a glob that cannot work.

## Svelte

Two runtime facts that are easy to get wrong, both measured rather than assumed:

- **`svelte` has to be installed next to the tool, not next to the code.** `eslint-plugin-svelte` and `svelte-eslint-parser` both load `svelte/compiler` when the config is evaluated, and oxfmt's bundled `prettier-plugin-svelte` does the same; all three resolve from their managed app's install in the datamitsu store, where the consuming project's own copy is not on the path. Hence `svelte` in both `eslintDeps` and the oxfmt app's `dependencies` — and hence a pinned `lockFile` regeneration (`dm config lockfile <app>`) whenever either list changes.
- **The plugin's `recommended` rules block carries no `files`, and that is deliberate upstream.** Scoping it to `**/*.svelte` was tried and reverted: the premise — every rule matches Svelte-only AST nodes, so scoping loses nothing — is false. `svelte/no-store-async` reports on a plain `.ts` store module (`readable(0, async () => {})`, measured), and `svelte/no-svelte-internal` is the same shape. Only the TypeScript-parser block is scoped to components.
- **`svelte/no-unused-props` needs a TypeScript program**, asks typescript-eslint for type tools and returns an empty visitor without one — so at `error` with no `projectService` it reported nothing, measured on a component with an unused typed prop. It is parked in `temporary.ts` rather than left configured and inert; it comes back if the svelte block ever gets type-aware linting.

The census sees svelte only because `scripts/generate-rule-inventory.ts` adds `svelte` to the synthetic manifest and `probe.svelte` / `probe.svelte.ts` to the probe list — the same reason storybook and vanilla-extract needed their own shapes. 86 svelte rules, 37 at error.
