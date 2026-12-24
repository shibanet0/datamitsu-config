declare const __DATAMITSU_CONFIG_VERSION__: string;

import { preferredStackFile, preferredStackLink, skillsBundleLinkRoot } from "./agent-bundle-paths";
import {
  AGENTS_BASE,
  AGENTS_DOCS_MARKDOWN,
  AGENTS_DOCS_WEBSITE,
  AGENTS_USAGE_EXAMPLES,
  PREFERRED_STACK,
} from "./agents.md";
import { mapOfApps } from "./apps";
import { initCommands, managedConfigs } from "./cmd-managed-configs";
import { buildManagedGitleaksToml } from "./gitleaks-defaults";
import { buildManagedLsLintYaml } from "./ls-lint-defaults";
import { ociBundle } from "./oci";
import { parsers } from "./parsers";
import { projectTypes } from "./project";
import runtimes from "./registries/runtimes.json";
import uvPython314 from "./registries/uv-python314.json";
import { schepherdParser } from "./schepherd-parser";
import { SKILLS } from "./skills";
import { toolsConfig } from "./tools";
import { TSCONFIG_MD } from "./tsconfig.md";
import { withTrailingNewline } from "./utils";

const mapOfRuntimes = runtimes as unknown as BinManager.MapOfRuntimes;

const skillBundle = "skills";

function getConfig(cfg: config.Config): config.Config {
  const datamitsuAgentPrompt: string = cfg.sharedStorage?.["datamitsu-agent-prompt"] || "";

  const configOutput: config.Config = {
    ai: {
      skills: Object.fromEntries(
        SKILLS.map((skill) => [
          skill.managedName,
          {
            source: { bundle: skillBundle, path: skill.managedName },
            targets: {
              agents: {},
              claude:
                skill.claudeDescription === undefined
                  ? {}
                  : { description: skill.claudeDescription },
            },
          },
        ]),
      ),
    },
    apps: mapOfApps,
    bundles: {
      agents_md: {
        files: {
          "agents-base.md": withTrailingNewline(
            [AGENTS_BASE, datamitsuAgentPrompt].filter(Boolean).join("\n\n---\n\n"),
          ),
          "agents-docs-markdown.md": withTrailingNewline(
            [AGENTS_DOCS_MARKDOWN, datamitsuAgentPrompt].filter(Boolean).join("\n\n---\n\n"),
          ),
          "agents-docs-website.md": withTrailingNewline(
            [AGENTS_DOCS_WEBSITE, datamitsuAgentPrompt].filter(Boolean).join("\n\n---\n\n"),
          ),
          "example-usage.md": withTrailingNewline(AGENTS_USAGE_EXAMPLES),
          [preferredStackFile]: withTrailingNewline(PREFERRED_STACK),
        },
        links: {
          "ai/agents/agents-base.md": "agents-base.md",
          "ai/agents/agents-docs-markdown.md": "agents-docs-markdown.md",
          "ai/agents/agents-docs-website.md": "agents-docs-website.md",
          "ai/agents/example-usage.md": "example-usage.md",
          [preferredStackLink]: preferredStackFile,
        },
      },
      "gitleaks-managed": {
        files: {
          "gitleaks-managed.toml": withTrailingNewline(buildManagedGitleaksToml()),
        },
        links: {
          "gitleaks-managed.toml": "gitleaks-managed.toml",
        },
      },
      "ls-lint-managed": {
        files: {
          "ls-lint-managed.yml": withTrailingNewline(buildManagedLsLintYaml()),
        },
        links: {
          "ls-lint-managed.yml": "ls-lint-managed.yml",
        },
      },
      [skillBundle]: {
        files: Object.fromEntries(
          SKILLS.flatMap((skill) => [
            [`${skill.name}/instructions.md`, withTrailingNewline(skill.instructions)],
            [`${skill.managedName}/SKILL.md`, withTrailingNewline(skill.adapter)],
            ...Object.entries(skill.references).map(([name, content]) => [
              `${skill.name}/references/${name}`,
              content,
            ]),
          ]),
        ),
        links: {
          [skillsBundleLinkRoot]: ".",
        },
      },
      tsconfig_guide: {
        files: {
          "tsconfig.md": withTrailingNewline(TSCONFIG_MD),
        },
        links: {
          "tsconfig.md": "tsconfig.md",
        },
      },
    },
    initCommands,
    // Display metadata only: the inspector header and its exported atlas name the configuration by
    // this. A consuming project inherits it until a layer of its own sets one — the last layer wins.
    name: "shibanet0/datamitsu-config",
    parsers: { ...parsers, schepherd: schepherdParser },
    projectTypes,
    runtimes: {
      ...mapOfRuntimes,
      "uv-python314": {
        ...mapOfRuntimes.uv,
        kind: "uv",
        mode: "managed",
        uv: uvPython314 as unknown as BinManager.RuntimeConfigUV,
      },
      ...(mapOfRuntimes?.node
        ? {
            node: {
              ...mapOfRuntimes.node,
            },
          }
        : {}),
      ...(mapOfRuntimes?.uv
        ? {
            uv: {
              ...mapOfRuntimes.uv,
            },
          }
        : {}),
    },
    version: __DATAMITSU_CONFIG_VERSION__,
    // Release builds carry the OCI bundle pin (see ./oci.ts); consumers'
    // datamitsu then seeds the tool store from the bundle on demand instead
    // of downloading every tool individually.
    ...(ociBundle ? { oci: ociBundle } : {}),
    managedConfigs,
    sharedStorage: {
      ...cfg.sharedStorage,
    },
    tools: toolsConfig,
  };

  return configOutput;
}

globalThis.getConfig = getConfig;

const getMinVersion = (): string => {
  return "0.7.3";
};

globalThis.getMinVersion = getMinVersion;
