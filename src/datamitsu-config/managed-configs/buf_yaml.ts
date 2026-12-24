import { yamlStringifyOptions } from "../constants";

export const bufYaml: config.ManagedConfig = {
  content: (context) => {
    const existing = YAML.parse(context.originalContent || "") || {};
    const version = existing.version || "v2";
    return YAML.stringify(
      merge(
        {
          breaking: { use: ["FILE"] },
          lint: { use: [version === "v2" ? "STANDARD" : "DEFAULT"] },
          version,
        },
        existing,
      ),
      yamlStringifyOptions,
    );
  },
  projectTypes: ["protobuf-project"],
  scope: "project",
  tools: ["buf"],
};
