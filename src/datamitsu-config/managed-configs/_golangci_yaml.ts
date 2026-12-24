import { yamlStringifyOptions } from "../constants";

export const golangciYaml: config.ManagedConfig = {
  content: (context) => {
    const previous = YAML.parse(context.originalContent || "") ?? {};
    const prevLinters = previous.linters ?? {};
    const prevSettings = prevLinters.settings ?? {};
    const prevExclusions = prevLinters.exclusions ?? {};
    const deprecatedExhaustruct = "exhaustruct";
    const currentExhaustruct = "exhaustruct_v5";
    const legacySettings = prevSettings[deprecatedExhaustruct];
    if (legacySettings !== undefined) {
      const migratedSettings = { ...legacySettings };
      const settingNames = [
        ["include", "enforce-patterns"],
        ["exclude", "ignore-patterns"],
        ["allow-empty-rx", "allow-empty-patterns"],
      ] as const;
      for (const [legacyName, currentName] of settingNames) {
        if (legacyName in migratedSettings) {
          migratedSettings[currentName] = migratedSettings[legacyName];
          delete migratedSettings[legacyName];
        }
      }
      if (
        Array.isArray(legacySettings.include) &&
        legacySettings.include.length > 0 &&
        !("explicit-mode" in migratedSettings)
      ) {
        migratedSettings["explicit-mode"] = true;
      }
      prevSettings[currentExhaustruct] = merge(
        migratedSettings,
        prevSettings[currentExhaustruct] ?? {},
      );
      delete prevSettings[deprecatedExhaustruct];
    }
    for (const names of [prevLinters.enable, prevLinters.disable]) {
      if (!Array.isArray(names)) continue;
      for (let index = 0; index < names.length; index += 1) {
        if (names[index] === deprecatedExhaustruct) {
          names[index] = currentExhaustruct;
        }
      }
    }
    for (const rule of prevExclusions.rules ?? []) {
      if (!Array.isArray(rule.linters)) continue;
      rule.linters = rule.linters.map((name: string) =>
        name === deprecatedExhaustruct ? currentExhaustruct : name,
      );
    }
    // Linter selection ported from the datamitsu core .golangci.yaml (golangci-lint v2).
    // Core-specific logic is intentionally NOT brought into this shared baseline:
    // depguard (xxh3/hashutil deny), forbidigo (os.Getenv policy), the gosec
    // file-manager excludes and the wrapcheck datamitsu-module glob all live in the
    // core repo's own config layer. Add such project-specific rules per project.
    const baselineEnable = [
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
      "decorder",
      "dogsled",
      "dupword",
      "durationcheck",
      "embeddedstructfieldcheck",
      "errcheck",
      "exhaustruct_v5",
      "errchkjson",
      "errname",
      "errorlint",
      "exhaustive",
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
      "gomodguard_v2",
      "goprintffuncname",
      "gosec",
      "govet",
      "ginkgolinter",
      "grouper",
      "iface",
      "importas",
      "inamedparam",
      "ineffassign",
      "interfacebloat",
      "intrange",
      "iotamixing",
      "loggercheck",
      "makezero",
      "mirror",
      "misspell",
      "modernize",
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
      "reassign",
      "recvcheck",
      "revive",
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
      "unused",
      "usestdlibvars",
      "usetesting",
      "wastedassign",
      "whitespace",
      "wrapcheck",
      "zerologlint",
    ];
    const baselineDisable = [
      "cyclop",
      "dupl",
      "err113",
      "funlen",
      "gochecknoglobals",
      "gochecknoinits",
      "gocognit",
      "goconst",
      "godot",
      "godox",
      "goheader",
      "gosmopolitan",
      "ireturn",
      "lll",
      "maintidx",
      "mnd",
      "nestif",
      "nlreturn",
      "noinlineerr",
      "nonamedreturns",
      "paralleltest",
      "tagliatelle",
      "testpackage",
      "varnamelen",
      "wsl_v5",
    ];

    // Lay the project's existing config and the baseline on top of each other, then
    // resolve mutual exclusion so a linter is never both enabled and disabled — the
    // managed baseline is authoritative on the linters it has an opinion about.
    const enable = new Set([...(prevLinters.enable ?? []), ...baselineEnable]);
    const disable = new Set([...(prevLinters.disable ?? []), ...baselineDisable]);
    for (const name of baselineEnable) {
      disable.delete(name);
    }
    for (const name of baselineDisable) {
      enable.delete(name);
    }
    for (const name of enable) {
      disable.delete(name);
    }

    // Generic test-file exclusions ported from core. The forbidigo / internal-env
    // exclusions are dropped along with forbidigo itself.
    const baselineExclusionRules = [
      { linters: ["noctx", "errchkjson", "forcetypeassert", "dogsled"], path: "_test\\.go" },
      { linters: ["gocyclo", "unparam"], path: "_test\\.go" },
      { linters: ["gosec"], path: "_test\\.go" },
      { linters: ["wrapcheck"], path: "_test\\.go" },
    ];
    const seenRules = new Set();
    const exclusionRules = [...(prevExclusions.rules ?? []), ...baselineExclusionRules].filter(
      (rule) => {
        const key = JSON.stringify(rule);
        if (seenRules.has(key)) {
          return false;
        }
        seenRules.add(key);
        return true;
      },
    );

    // Generic revive ruleset (golangci's conventional default minus unused-parameter,
    // which overlaps the unparam linter). A project's own revive settings win via the
    // prevSettings spread below.
    const reviveRules = [
      "blank-imports",
      "context-as-argument",
      "context-keys-type",
      "dot-imports",
      "empty-block",
      "error-naming",
      "error-return",
      "error-strings",
      "errorf",
      "exported",
      "increment-decrement",
      "indent-error-flow",
      "package-comments",
      "range",
      "receiver-naming",
      "redefines-builtin-id",
      "superfluous-else",
      "time-naming",
      "unexported-return",
      "unreachable-code",
      "var-declaration",
      "var-naming",
    ].map((name) => ({ name }));

    return YAML.stringify(
      {
        ...previous,
        formatters: {
          ...previous.formatters,
          enable: [
            ...new Set([
              ...(previous.formatters?.enable ?? []),
              "gofmt",
              "gofumpt",
              "goimports",
              "swaggo",
            ]),
          ],
        },
        linters: {
          ...prevLinters,
          disable: [...disable].sort(),
          enable: [...enable].sort(),
          exclusions: {
            ...prevExclusions,
            rules: exclusionRules,
          },
          settings: {
            // Since golangci-lint 2.13.2, canonicalheader accepts one spelling per header and
            // `--fix` rewrites the other. With the default exclusions that spelling is the common
            // one (`X-Request-ID`, `ETag`), not Go's canonical key (`X-Request-Id`, `Etag`).
            canonicalheader: { "use-default-exclusions": true },
            gocyclo: { "min-complexity": 20 },
            revive: { rules: reviveRules },
            ...prevSettings,
          },
        },
        version: "2",
      },
      yamlStringifyOptions,
    );
  },
  otherFileNameList: [".golangci.yml", ".golangci.yaml", ".golangci.toml", ".golangci.json"],
  projectTypes: ["golang-package"],
  tools: ["golangci-lint", "golangci-lint-fmt"],
};
