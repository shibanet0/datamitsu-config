import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "tsdown";

import { resolveDatamitsuConfigVersion } from "../config-version";
import { tsdownConfigBanner } from "./banner";

const datamitsuConfigVersion = resolveDatamitsuConfigVersion();
export default defineConfig({
  cwd: resolve(import.meta.dirname, "../.."),
  define: {
    __DATAMITSU_CONFIG_VERSION__: JSON.stringify(datamitsuConfigVersion),
  },
  deps: { alwaysBundle: [/^@datamitsu-build\//] },
  entry: { "datamitsu.config": "src/datamitsu-config/datamitsu-config.ts" },
  fixedExtension: false,
  hooks: {
    "build:done": () => {
      const outFile = resolve(
        "packages/datamitsu-config/dist-datamitsu-config/datamitsu.config.js",
      );
      const content = readFileSync(outFile, "utf8");
      writeFileSync(outFile, content.replace(/^export \{\};\s*$/m, ""), "utf8");
    },
  },
  outDir: "packages/datamitsu-config/dist-datamitsu-config",
  outputOptions: {
    banner: tsdownConfigBanner,
  },
});
