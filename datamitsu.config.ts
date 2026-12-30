/// <reference path="./.datamitsu/datamitsu.config.d.ts" />

const _getConfig = (config: config.Config): config.Config => ({
  ...config,
  // The configuration-author guide is for agents changing this repository's configuration, so it is
  // linked from this root config and never from the config the package publishes to consumers.
  bundles: {
    ...config.bundles,
    "config-author-guide": {
      files: {
        "datamitsu-config-author.md":
          config.sharedStorage?.["datamitsu-config-author-prompt"] ?? "",
      },
      links: {
        "ai/agents/datamitsu-config-author.md": "datamitsu-config-author.md",
      },
    },
  },
  managedConfigs: {
    ...config.managedConfigs,
    ".markdownlint-cli2.mjs": {
      ...config.managedConfigs?.[".markdownlint-cli2.mjs"],
      content:
        () => /* js */ `import { defineConfig } from "./.datamitsu/markdownlint-cli2.config.mjs";

export default defineConfig((base) => ({
  ...base,
  /**
   * \`website/content/reference/\` is written by \`scripts/generate-docs-*.ts\` from \`dm config show\`, so a
   * finding there is a finding about the generator, not about a document anyone can edit — and the
   * fix would be overwritten by the next \`task refresh\`. The generators sanitize tool descriptions
   * rather than author prose, which is where the bare URLs come from.
   */
  ignores: ["website/content/reference/**"],
}));
`,
      expectChainHash: "xxh3:954a3802abda0d1d14c4900bf694a4f3",
    },
    ".syncpackrc.json": {
      ...config.managedConfigs?.[".syncpackrc.json"],
      content: ({ existingContent }) => {
        if (existingContent === undefined) return existingContent;

        const incoming = JSON.parse(existingContent);
        incoming.versionGroups = [
          {
            dependencies: ["typescript"],
            isIgnored: true,
            label: "The public tsc wrapper and the root compiler API use different versions",
            packages: ["@shibanet0/datamitsu-config"],
          },
          ...incoming.versionGroups,
        ];
        return JSON.stringify(incoming, null, 2) + "\n";
      },
    },
    "cspell.config.mjs": {
      ...config.managedConfigs?.["cspell.config.mjs"],
      content: () => /* js */ `import { defineConfig } from "./.datamitsu/cspell.config.mjs";

export default defineConfig((prev) => {
  const words = ${JSON.stringify(cspellWords, null, 2)};

  return ({
  ...prev,
  ignorePaths: [...(prev.ignorePaths ?? []), "**/dependabot_schema.d.ts"],
  words: [
    ...(prev.words || []),
    ...words
  ],
})});
`,
      expectChainHash: "xxh3:84e8fe2861e794390eb299da516f3d4b",
    },
    "droast.toml": {
      ...config.managedConfigs?.["droast.toml"],
      content: ({ existingContent }) => {
        const data = TOML.parse(existingContent ?? "");
        const tool = data.tool as Record<string, unknown> | undefined;
        const nested = tool?.droast;
        const policy =
          typeof nested === "object" && nested !== null && !Array.isArray(nested)
            ? (nested as Record<string, unknown>)
            : data;
        const overrides = (policy.overrides ?? []) as { paths?: string[]; skip?: string[] }[];
        // The published images run CLI tools, not services with health checks or ports.
        const cliImages = {
          paths: ["docker/Dockerfile", "docker/Dockerfile.*"],
          skip: ["DF012", "DF022"],
        };
        const matchingOverride = overrides.some(
          ({ paths, skip }) =>
            JSON.stringify(paths) === JSON.stringify(cliImages.paths) &&
            JSON.stringify(skip) === JSON.stringify(cliImages.skip),
        );
        if (matchingOverride) return existingContent;

        const updated = { ...policy, overrides: [...overrides, cliImages] };
        return TOML.stringify(
          policy === data ? updated : { ...data, tool: { ...tool, droast: updated } },
        );
      },
    },
    "eslint.config.mjs": {
      ...config.managedConfigs?.["eslint.config.mjs"],
      content: (context) => {
        if (!context.isRoot)
          return config.managedConfigs?.["eslint.config.mjs"]?.content?.(context);

        return /* js */ `import { globalIgnores } from "@eslint/config-helpers";

import { defineConfig } from "./.datamitsu/eslint.config.mjs";
import packageJSON from "./package.json" with { type: "json" };

const config = await defineConfig(
  /**
   * @type {import("./packages/datamitsu-config/dist/type-fest").PackageJson}
   */ (packageJSON),
  undefined,
  {
    plugins: {
      e18e: {
        disabled: true,
      },
      react: {
        version: "19.2.3",
      },
    },
    react: true,
  },
);

export default [
  // dist-* are this repo's build outputs (the inline config bundles and the goja bundle), and
  // GLOB_EXCLUDE covers "dist", not the "dist-<name>" convention used here.
  globalIgnores([".datamitsu/", "dist-*/"]),
  ...config,
];
`;
      },
      expectChainHash: "xxh3:343425fda754da76130bf0cfce95cd04",
    },
    "knip.config.js": {
      ...config.managedConfigs?.["knip.config.js"],
      content: () => /* js */ `import { defineConfig } from "./.datamitsu/knip.config.js";

// No \`adopted\`: this repository holds the bar the shared config states, so it
// has nothing to narrow. The function form replaces what it names, so every
// list below extends the base rather than dropping the managed entries.
export default defineConfig((prev) => ({
  ...prev,
  entry: [
    ...(prev.entry ?? []),
    // Bundle entrypoints are passed to tsdown through workspace build configs.
    "src/apps/*/index.ts",
    "src/datamitsu-api/index.ts",
    "src/datamitsu-config/datamitsu-config.ts",
    "src/s0/index.ts",
    "src/type-fest/index.ts",
    "src/type-fest/globals/index.ts",
    // Build-time generators, run from Taskfile.yaml rather than imported.
    "scripts/*.{mjs,ts}",
    "scripts/bundling/tsdown.config*.ts",
    "tests/vitest.config.ts",
    "tests/vitest.setup.ts",
  ],

  ignore: [
    ...(prev.ignore ?? []),
    // Spawned by path from proxy.test.ts, never imported.
    "src/apps/lefthook-proxy/__tests__/fixtures/fake-upstream.mjs",
  ],

  workspaces: {
    ...prev.workspaces,
    "packages/datamitsu-config": {
      entry: ["dist/s0/index.js"],
      // Turbo reads the archive build edges from the manifest.
      ignoreDependencies: ["@datamitsu-build/inline-tools", "@datamitsu-build/lefthook-sort"],
    },
    "**": {
      ...prev.workspaces?.["**"],
      entry: [...(prev.workspaces?.["**"]?.entry ?? []), "tsdown.config.ts"],
    },
  },

  // The OCI bundle workflow installs Go with setup-go, not pnpm.
  ignoreBinaries: [...(prev.ignoreBinaries ?? []), "go"],

  ignoreDependencies: [
    ...(prev.ignoreDependencies ?? []),
    // Required at runtime by code no import reaches. The bundled cspell config
    // resolves its dictionary out of the managed cspell app's node_modules, and
    // eslint-plugin-compat — which apps/eslint/plugins/compat.ts does register —
    // requires caniuse-lite without declaring it. See apps/eslint.deps.ts.
    "@cspell/dict-ru_ru",
    "caniuse-lite",

    // Named by \`src/apps/stylelint/index.ts\` and resolved out of the managed
    // stylelint app's node_modules, never from this repository — the same shape
    // as the cspell dictionary above. They surface here and not in a consuming
    // project because this repository puts \`src/apps/*/index.ts\` in the entry
    // graph, so knip reads the source that names them rather than the bundle.
    // Verified on a fixture consumer: no such finding there.
    "stylelint-config-html",
    "stylelint-config-recommended-vue",
    "stylelint-config-standard",
    "stylelint-config-standard-scss",

    // Installed to mirror a managed app's dependency list, but nothing in this
    // configuration loads them: the bundled prettier config declares no
    // \`plugins\`, and @commitlint/cli belongs to the managed commitlint app.
    // Debt, not blindness — they are here until someone decides whether the
    // managed apps should keep offering them at all.
    "@commitlint/cli",
    "@prettier/plugin-xml",
    "prettier-plugin-embed",
    "prettier-plugin-jsdoc",
    "prettier-plugin-sql",

    // Unused: nothing under apps/eslint/plugins/ registers them, and no rule of
    // theirs appears in src/lint-rules or in the committed rule inventory.
    // Parked rather than removed because dropping one also means editing
    // apps/eslint.deps.ts and regenerating the eslint app's pinned lockFile.
    // Two exceptions to that reasoning: eslint-plugin-es-x is only unused as a
    // *direct* pin — eslint-plugin-n resolves its own copy for
    // n/no-unsupported-features/es-syntax, so its rules do run; and
    // eslint-typegen is absent from apps/eslint.deps.ts, so removing it needs no
    // lockFile regeneration at all. It survives only in a commented-out import
    // in scripts/eslint-typegen.ts.
    "eslint-plugin-baseline-js",
    "eslint-plugin-decorator-position",
    "eslint-plugin-es-x",
    "eslint-plugin-functional",
    "eslint-plugin-json",
    "eslint-typegen",
  ],

  ignoreIssues: {
    ...prev.ignoreIssues,
    // The pnpm catalog duplicates versions that datamitsu.config.ts states as
    // literals, and nothing references \`catalog:\` — a real finding, but fixing
    // it is a decision about how this repository pins dependencies. Nothing
    // gates it today: \`task validate:pins\` compares datamitsu.config.ts against
    // package.json and never looks at the catalog.
    "pnpm-workspace.yaml": ["catalog"],

    // Generated surfaces, here and in the three files below. Their generators
    // emit a complete set — every chunk and skill hash — while datamitsu.config.ts
    // imports only the content exports beside them. Debt in the generators, not
    // something knip is failing to see.
    "src/**/*.generated.ts": ["exports", "types"],

    // A vocabulary of file-type globs, deliberately complete: a plugin added
    // later needs the glob to already exist, and the set is what makes the
    // scoping decisions in apps/eslint/index.ts readable.
    "src/apps/eslint/globs.ts": ["exports"],

    "src/datamitsu-config/agents.md.ts": ["exports"],
    "src/datamitsu-config/skills.ts": ["exports"],
    "src/datamitsu-config/tsconfig.md.ts": ["exports"],
  },

  // knip resolves a script's paths against the file that names it, so
  // \`bin/datamitsu.js\` in a package.json script is looked for under scripts/;
  // the s0 one is written relative to the bundle in dist/, not to its source.
  ignoreUnresolved: [...(prev.ignoreUnresolved ?? []), "packages/datamitsu-config/bin/datamitsu.js", "../../bin/datamitsu.js"],
}));
`,
      expectChainHash: "xxh3:3367bb8a2b161dfca86bb5eaf61bb486",
    },
    "lefthook.yaml": {
      ...config.managedConfigs?.["lefthook.yaml"],
      content: () => /* yaml */ `glob_matcher: doublestar
pre-commit:
  commands:
    datamitsu-init:
      priority: 10
      run: node packages/datamitsu-config/bin/datamitsu.js init
    ensure configs:
      priority: 15
      run: pnpm dm config reconcile --create-missing --no-verify-hash
      stage_fixed: true
    sync-datamitsu-version:
      priority: 20
      run: "node packages/datamitsu-config/bin/datamitsu.js exec task -- sync:datamitsu-version && node packages/datamitsu-config/bin/datamitsu.js exec task -- docker:generate && git add datamitsu.config.ts src/datamitsu-config/datamitsu-config.ts src/datamitsu-config/parsers.ts docker/Dockerfile docker/Dockerfile.alpine docker/oci-map.json docker/oci-map.alpine.json"
      stage_fixed: true
    docs-generate:
      priority: 30
      run: "node packages/datamitsu-config/bin/datamitsu.js exec task -- docs:generate && git add website/content/reference/apps.md website/content/reference/tools.md website/content/reference/project-types.md website/content/reference/managed-configs.md"
      stage_fixed: true
    datamitsu-check:
      priority: 40
      run: node packages/datamitsu-config/bin/datamitsu.js check --file-scoped
      stage_fixed: true
    build:
      priority: 50
      run: "pnpm build"
      stage_fixed: false
    validate-blocklist:
      priority: 100
      run: "node packages/datamitsu-config/bin/datamitsu.js exec task -- validate:blocklist"
      stage_fixed: false
    validate-parsers:
      priority: 105
      run: "node packages/datamitsu-config/bin/datamitsu.js exec task -- validate:parsers"
      stage_fixed: false
    validate-rule-inventory:
      priority: 110
      run: "node packages/datamitsu-config/bin/datamitsu.js exec task -- validate:rule-inventory"
      stage_fixed: false
    test:
      priority: 200
      run: pnpm test
  parallel: false
commit-msg:
  commands:
    lint commit message:
      run: "node packages/datamitsu-config/bin/datamitsu.js exec commitlint -- --edit {1}"
post-checkout:
  commands:
    install deps:
      priority: 1
      run: pnpm i -y
    init datamitsu:
      priority: 2
      run: node packages/datamitsu-config/bin/datamitsu.js init
  parallel: false
`,
      // No expectChainHash here, deliberately: the upstream render embeds
      // facts().binaryCommand, which depends on how reconcile was invoked
      // (pnpm dm vs node packages/datamitsu-config/bin/datamitsu.js), so a pin would fail under any
      // other invocation channel than the one that computed it. The override
      // below fully replaces the content, which is the drift protection.
    },
    "package.json": {
      ...config.managedConfigs?.["package.json"],
      content: () => /* json */ `{
  "name": "datamitsu-config-workspace",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "./node_modules/.bin/datamitsu --no-auto-config exec task -- build",
    "build:local": "pnpm run build && cp ./packages/datamitsu-config/datamitsu.config.base.js ~/ghq/github.com/datamitsu/datamitsu/node_modules/@shibanet0/datamitsu-config/datamitsu.config.js",
    "datamitsu": "DATAMITSU_DEV_MODE=true DATAMITSU_PACKAGE_NAME=\\"./packages/datamitsu-config/dist\\" packages/datamitsu-config/bin/datamitsu.js --binary-command \\"pnpm dm\\"",
    "dm": "pnpm --silent datamitsu",
    "docker:build": "pnpm run docker:build:amd64 && pnpm run docker:build:alpine:amd64 && pnpm run docker:build:arm64 && pnpm run docker:build:alpine:arm64",
    "docker:build:alpine:amd64": "pnpm run docker:builder && node scripts/docker-build.ts alpine:amd64",
    "docker:build:alpine:arm64": "pnpm run docker:builder && node scripts/docker-build.ts alpine:arm64",
    "docker:build:amd64": "pnpm run docker:builder && node scripts/docker-build.ts amd64",
    "docker:build:arm64": "pnpm run docker:builder && node scripts/docker-build.ts arm64",
    "docker:builder": "docker buildx inspect dm-config-local >/dev/null 2>&1 || docker buildx create --name dm-config-local --driver docker-container --driver-opt network=host --config docker/buildkitd.toml --bootstrap",
    "prepare": "pnpm run build INIT_QUIET=true",
    "test": "vitest run --config tests/vitest.config.ts",
    "test:coverage": "vitest run --config tests/vitest.config.ts --coverage",
    "test:update": "vitest run --config tests/vitest.config.ts --update",
    "test:watch": "vitest watch --config tests/vitest.config.ts"
  },
  "dependencies": {
    "@datamitsu/datamitsu": "catalog:",
    "commander": "15.1.0",
    "execa": "10.2.1",
    "fast-glob": "3.3.3",
    "type-fest": "6.0.3",
    "typescript": "6.0.3"
  },
  "devDependencies": {
    "@antebudimir/eslint-plugin-vanilla-extract": "2.0.4",
    "@commander-js/extra-typings": "15.1.0",
    "@commitlint/cli": "21.3.0",
    "@commitlint/config-conventional": "21.3.0",
    "@commitlint/format": "21.3.0",
    "@commitlint/types": "21.3.0",
    "@datamitsu-build/inline-tools": "workspace:*",
    "@datamitsu-build/lefthook-sort": "workspace:*",
    "@e18e/eslint-plugin": "0.8.1",
    "@eslint-community/eslint-plugin-eslint-comments": "4.8.1",
    "@eslint-react/eslint-plugin": "5.30.9",
    "@eslint/config-helpers": "0.7.0",
    "@eslint/js": "10.0.1",
    "@next/eslint-plugin-next": "16.5.3",
    "@prettier/plugin-xml": "3.4.2",
    "@stylistic/eslint-plugin": "6.1.1",
    "@types/node": "26.6.12",
    "@typescript-eslint/utils": "8.77.0",
    "@vitest/coverage-v8": "5.1.2",
    "@vitest/eslint-plugin": "1.6.28",
    "caniuse-lite": "1.0.30001835",
    "conventional-changelog-conventionalcommits": "10.4.3",
    "cspell": "10.7.0",
    "eslint": "10.17.0",
    "eslint-config-prettier": "10.2.0",
    "eslint-flat-config-utils": "3.2.0",
    "eslint-import-resolver-typescript": "4.4.6",
    "eslint-plugin-array-func": "5.1.1",
    "eslint-plugin-baseline-js": "0.7.8",
    "eslint-plugin-boundaries": "7.4.5",
    "eslint-plugin-clsx": "0.1.0",
    "eslint-plugin-command": "4.0.0",
    "eslint-plugin-compat": "7.0.2",
    "eslint-plugin-de-morgan": "2.3.0",
    "eslint-plugin-decorator-position": "6.1.1",
    "eslint-plugin-depend": "1.5.0",
    "eslint-plugin-es-x": "10.1.0",
    "eslint-plugin-escompat": "4.1.0",
    "eslint-plugin-fsecond": "1.5.0",
    "eslint-plugin-functional": "10.0.1",
    "eslint-plugin-html": "8.2.1",
    "eslint-plugin-i18next": "6.1.5",
    "eslint-plugin-import-x": "4.20.4",
    "eslint-plugin-jsdoc": "65.9.2",
    "eslint-plugin-json": "5.0.0",
    "eslint-plugin-json-schema-validator": "6.3.2",
    "eslint-plugin-jsonc": "3.4.2",
    "eslint-plugin-jsx-a11y-x": "0.2.1",
    "eslint-plugin-n": "18.6.0",
    "eslint-plugin-no-unsanitized": "4.1.5",
    "eslint-plugin-no-use-extend-native": "0.7.3",
    "eslint-plugin-oxlint": "1.99.0",
    "eslint-plugin-perfectionist": "5.14.0",
    "eslint-plugin-playwright": "2.12.3",
    "eslint-plugin-pnpm": "1.10.0",
    "eslint-plugin-promise": "7.3.0",
    "eslint-plugin-react-hooks": "7.1.1",
    "eslint-plugin-react-prefer-function-component": "5.0.0",
    "eslint-plugin-react-refresh": "0.5.8",
    "eslint-plugin-react-you-might-not-need-an-effect": "1.4.0",
    "eslint-plugin-regexp": "3.3.3",
    "eslint-plugin-security": "4.2.1",
    "eslint-plugin-sonarjs": "4.2.3",
    "eslint-plugin-storybook": "11.1.0",
    "eslint-plugin-svelte": "3.24.1",
    "eslint-plugin-turbo": "2.11.17",
    "eslint-plugin-unicorn": "81.0.2",
    "eslint-plugin-unused-imports": "4.4.1",
    "eslint-typegen": "2.3.2",
    "globals": "17.15.1",
    "json-schema-to-typescript": "16.0.0",
    "knip": "6.57.0",
    "oxfmt": "0.84.0",
    "oxlint": "1.99.0",
    "prettier": "3.10.3",
    "prettier-plugin-embed": "0.8.2",
    "prettier-plugin-jsdoc": "1.8.1",
    "prettier-plugin-sql": "0.20.0",
    "remove-markdown": "0.8.4",
    "stylelint": "18.2.0",
    "svelte": "5.63.0",
    "tsdown": "catalog:",
    "turbo": "catalog:",
    "typescript-eslint": "8.77.0",
    "unrun": "catalog:",
    "vitest": "5.1.2",
    "yaml": "2.9.1"
  },
  "packageManager": "pnpm@12.30.1",
  "engines": {
    "node": ">=22.12.0"
  },
  "devEngines": {
    "runtime": {
      "name": "node",
      "onFail": "warn",
      "version": ">=26.15.1"
    }
  }
}
`,
      expectChainHash: "xxh3:9b612f7c75bbbac61ce412122aeae9e7",
      scope: "git-root",
    },
    "pnpm-workspace.yaml": {
      ...config.managedConfigs?.["pnpm-workspace.yaml"],
      content: () => /*yaml*/ `allowBuilds:
  esbuild: false
  unrs-resolver: false
audit:
  level: high
autoInstallPeers: true
blockExoticSubdeps: true
catalog:
  "@antebudimir/eslint-plugin-vanilla-extract": 2.0.0
  "@commander-js/extra-typings": 15.1.0
  "@commitlint/cli": 21.2.4
  "@commitlint/config-conventional": 21.2.4
  "@commitlint/format": 21.2.3
  "@commitlint/types": 21.2.3
  "@datamitsu/datamitsu": 0.0.0-unstable.202612301422.52768948228.1
  "@e18e/eslint-plugin": 0.8.1
  "@eslint-community/eslint-plugin-eslint-comments": 4.8.1
  "@eslint-react/eslint-plugin": 5.30.7
  "@eslint/config-helpers": 0.7.0
  "@eslint/js": 10.0.1
  "@next/eslint-plugin-next": 16.4.6
  "@prettier/plugin-xml": 3.4.2
  "@stylistic/eslint-plugin": 6.0.1
  "@types/node": 26.6.12
  "@types/remove-markdown": 0.3.4
  "@typescript-eslint/utils": 8.74.0
  "@vitest/coverage-v8": 5.1.2
  "@vitest/eslint-plugin": 1.6.28
  caniuse-lite: 1.0.30001835
  commander: 15.1.0
  conventional-changelog-conventionalcommits: 10.4.3
  cspell: 10.5.2
  eslint: 10.16.0
  eslint-config-prettier: 10.1.9
  eslint-flat-config-utils: 3.2.0
  eslint-import-resolver-typescript: 4.4.5
  eslint-plugin-array-func: 5.1.1
  eslint-plugin-baseline-js: 0.7.8
  eslint-plugin-boundaries: 7.4.5
  eslint-plugin-clsx: 0.1.0
  eslint-plugin-command: 4.0.0
  eslint-plugin-compat: 7.0.2
  eslint-plugin-de-morgan: 2.3.0
  eslint-plugin-decorator-position: 6.1.1
  eslint-plugin-depend: 1.5.0
  eslint-plugin-es-x: 10.1.0
  eslint-plugin-escompat: 4.1.0
  eslint-plugin-fsecond: 1.5.0
  eslint-plugin-functional: 10.0.1
  eslint-plugin-html: 8.2.1
  eslint-plugin-i18next: 6.1.5
  eslint-plugin-import-x: 4.20.4
  eslint-plugin-jsdoc: 65.9.2
  eslint-plugin-json: 5.0.0
  eslint-plugin-json-schema-validator: 6.3.2
  eslint-plugin-jsonc: 3.4.2
  eslint-plugin-jsx-a11y-x: 0.2.0
  eslint-plugin-n: 18.6.0
  eslint-plugin-no-unsanitized: 4.1.5
  eslint-plugin-no-use-extend-native: 0.7.3
  eslint-plugin-oxlint: 1.99.0
  eslint-plugin-perfectionist: 5.14.0
  eslint-plugin-playwright: 2.12.2
  eslint-plugin-pnpm: 1.10.0
  eslint-plugin-promise: 7.3.0
  eslint-plugin-react-hooks: 7.1.1
  eslint-plugin-react-prefer-function-component: 5.0.0
  eslint-plugin-react-refresh: 0.5.8
  eslint-plugin-react-you-might-not-need-an-effect: 1.3.3
  eslint-plugin-regexp: 3.3.3
  eslint-plugin-security: 4.2.1
  eslint-plugin-sonarjs: 4.2.3
  eslint-plugin-storybook: 10.6.9
  eslint-plugin-svelte: 3.24.1
  eslint-plugin-turbo: 2.11.13
  eslint-plugin-unicorn: 80.0.0
  eslint-plugin-unused-imports: 4.4.1
  eslint-typegen: 2.3.2
  execa: 10.2.1
  fast-glob: 3.3.3
  globals: 17.15.1
  json-schema-to-typescript: 16.0.0
  knip: 6.57.0
  oxfmt: 0.80.0
  oxlint: 1.99.0
  prettier: 3.10.1
  prettier-plugin-embed: 0.8.2
  prettier-plugin-jsdoc: 1.8.1
  prettier-plugin-sql: 0.20.0
  remove-markdown: 0.8.4
  stylelint: 18.1.0
  svelte: 5.63.0
  tsdown: 0.23.11
  turbo: 2.11.17
  type-fest: 6.0.3
  typescript: 6.0.3
  typescript-eslint: 8.74.0
  unrun: 0.3.1
  vitest: 5.1.2
  yaml: 2.9.1
dangerouslyAllowAllBuilds: false
dedupeDirectDeps: true
enablePrePostScripts: false
engineStrict: true
hoistPattern: []
lockfile: true
minimumReleaseAge: 10080
minimumReleaseAgeExclude:
  - "@datamitsu/*"
  - "@ovineko/*"
optimisticRepeatInstall: true
overrides:
  "@datamitsu/datamitsu": "catalog:"
  debug@4.4.3: npm:debug@3.2.7
packageExtensions:
  # Both packages import these at runtime and declare neither a dependency nor a peer on them, so
  # under pnpm's isolated layout they simply cannot resolve. They only ever worked by accident,
  # through whatever else happened to drag the package into the tree — which is why enabling the
  # plugins surfaced a crash rather than a lint result.
  "@antebudimir/eslint-plugin-vanilla-extract":
    dependencies:
      "@typescript-eslint/utils": "*"
  eslint-plugin-compat:
    dependencies:
      caniuse-lite: "*"
packages:
  - packages/*
permissions:
  tsdown:
    skills: false
preferFrozenLockfile: true
resolutionMode: lowest-direct
savePrefix: ""
strictDepBuilds: true
strictSsl: true
trustLockfile: true
trustPolicy: no-downgrade
trustPolicyExclude:
  - semver@6.3.1
unsafePerm: false
updateNotifier: false
verifyDepsBeforeRun: install
verifyStoreIntegrity: true
virtualStoreType: global
`,
      expectChainHash: "xxh3:bec36a5fa2d3f0c924f3740ec69435c7",
    },
    "turbo.json": {
      ...config.managedConfigs?.["turbo.json"],
      content: ({ existingContent, originalContent }) => {
        if (existingContent === undefined || originalContent === undefined) return existingContent;

        const incoming = JSON.parse(existingContent);
        const project = JSON.parse(originalContent);
        // Only the root build task replaces a wrapper default; retain the rest of the incoming graph.
        if (project.tasks?.build !== undefined) incoming.tasks.build = project.tasks.build;
        return JSON.stringify(incoming, null, 2) + "\n";
      },
    },
  },
  tools: {
    ...config.tools,
    "ls-lint": {
      ...config.tools!["ls-lint"]!,
      skip: false,
    },
  },
});
globalThis.getConfig = _getConfig;

const _getMinVersion = () => "0.5.3";
globalThis.getMinVersion = _getMinVersion;

const cspellWords: string[] = [
  "jscodeshift",
  "kache",
  "kunobi",
  "rustc",
  "lindell",
  "nosystem",
  "rollouts",
  "unrequested",
  // The dotfile browserslist reads, named in the comment that explains why `compat` and `escompat`
  // are gated on the manifest field instead.
  "browserslistrc",
  "datetimez",
  // Plural of the shell glob form `?(a|b)`, which `toOxlintIgnorePatterns` expands because oxlint's
  // matcher has no extglob support.
  "extglobs",
  "frontmatter",
  "gomod",
  "rightarg",
  "triaging",
  "errmsg",
  "flynt",
  "perflint",
  "pygrep",
  "pyupgrade",
  "tryceratops",
  "yesqa",
  "softprops",
  "amannn",
  "footgun",
  "slugified",
  "footguns",
  "goja",
  "unrs",
  "tfupdate",
  "swiftlint",
  "lintable",
  "minamijoyo",
  "nicklockwood",
  "hclfmt",
  "ktfmt",
  "alphabetised",
  "summarise",
  "initialising",
  "govulncheck",
  "GOPATH",
  "depguard",
  "daemonpilot",
  "procguard",
  "hashutil",
  "forbidigo",
  "gosec",
  "wrapcheck",
  "asciicheck",
  "asasalint",
  "arangolint",
  "bidichk",
  "bodyclose",
  "canonicalheader",
  "clickhouselint",
  "containedctx",
  "contextcheck",
  "copyloopvar",
  "decoder",
  "dupword",
  "durationcheck",
  "embeddedstructfieldcheck",
  "errcheck",
  "errchkjson",
  "errorlint",
  "exptostd",
  "fatcontext",
  "forcetypeassert",
  "funcorder",
  "gocheckcompilerdirectives",
  "gochecksumtype",
  "gocritic",
  "gocyclo",
  "godoclint",
  "gomoddirectives",
  "gomodguard",
  "goprintffuncname",
  "govet",
  "ginkgolinter",
  "imports",
  "inamedparam",
  "ineffassign",
  "interfacebloat",
  "intrange",
  "iotamixing",
  "loggercheck",
  "makezero",
  "musttag",
  "nakedret",
  "nilerr",
  "nilnesserr",
  "nilnil",
  "noctx",
  "nolintlint",
  "nosprintfhostport",
  "perfsprint",
  "prealloc",
  "predeclared",
  "promlinter",
  "protogetter",
  "recvcheck",
  "rowserrcheck",
  "sloglint",
  "spancheck",
  "sqlclosecheck",
  "staticcheck",
  "tagalign",
  "testableexamples",
  "testifylint",
  "thelper",
  "tparallel",
  "unconvert",
  "unparam",
  "unqueryvet",
  "usestdlibvars",
  "usetesting",
  "wastedassign",
  "zerologlint",
  "cyclop",
  "dupl",
  "exhaustruct",
  "funlen",
  "gochecknoglobals",
  "gochecknoinits",
  "gocognit",
  "goconst",
  "godox",
  "goheader",
  "gosmopolitan",
  "ireturn",
  "maintidx",
  "nestif",
  "nlreturn",
  "noinlineerr",
  "nonamedreturns",
  "paralleltest",
  "testpackage",
  "varnamelen",
  "errorf",
  "gofmt",
  "gofumpt",
  "goimports",
  "decorder",
  "importas",
  "Dockerfiles",
  "zstd",
  "klauspost",
  "mediatypes",
  "buildkitd",
  "buildx",
  "ustar",
  "typeflag",
  "airgap",
  "oras",
  "skopeo",
  "cdef",
  "noci",
  "dockerhub",
  "endgroup",
  "chgrp",
  "bierner",
  "postpack",
  "jscowsay",
  "pycowsay",
  "ldflag",
  "runtimeconfig",
  "Kysely",
  "sqlc",
  "ELIFECYCLE",
  // Rule names that appear in the generated src/lint-rules/rule-inventory.json: environment names
  // from `globals`, and the deliberate misspellings that typo-detection rules are named after.
  "applescript",
  "atomtest",
  "autofixers",
  "bject",
  "destructurings",
  "duplicative",
  "embertest",
  "esmodule",
  "formart",
  "gnored",
  "mymethod",
  "nashorn",
  "prototypejs",
  "rray",
  "serviceworker",
  "strnig",
  "thenables",
  "canparse",
  "charcode",
  "lookarounds",
  "extensionless",

  "classlist",
  "categorises",
  "severitied",
  "proptypes",
  "polyfillio",
  "nonconstructor",
  "nonoctal",
  "misrefactored",
  "uninvoked",
  "textnodes",
  "innerhtml",
  "multilines",
  "chunkname",
  "backet",
  "networkidle",
  "flowtype",
  "opensearchservice",
  "httponly",
  "mischeck",
  "incdec",
  "unthrown",

  // knip's cache directory under {toolCache}, and the package it resolves a
  // formatter through for `--fix --format` — both named in the Knip section.
  "knipcache",
  "Formatly",

  // Extensionless tool configs, named in the knip operation's comment as
  // examples of inputs an enumerated glob list cannot cover.
  "swcrc",
  "graphqlrc",
  // Forges datamitsu derives an app's officialUrl from, named in the synced
  // src/datamitsu-config/datamitsu.config.d.ts.
  "codeberg",
  "gitea",
  "Forgejo",
  // blint's vulnerability database (tools.ts) and the filesystem driver dockle builds without cgo
  // for (apps.ts).
  "blintdb",
  "btrfs",
  "digitalstudium",
  "helmfmt",
  "gotmpl",
  "GHES",
  "GOARCH",
  "goreleaser",
  "multiarch",
  "postpublish",
];
