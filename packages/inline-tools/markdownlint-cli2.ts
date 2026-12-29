import { exec } from "node:child_process";
import { promisify } from "node:util";
import { defineConfig } from "tsdown";

import { tsdownConfigBanner } from "../../scripts/bundling/banner";

const execAsync = promisify(exec);

export default defineConfig({
  dts: true,
  entry: ["../../src/apps/markdownlint-cli2/index.ts"],
  fixedExtension: false,
  hooks: {
    "build:done": async () => {
      await execAsync("node ../../scripts/inject-jsdoc.ts dist/markdownlint-cli2");
      await execAsync(
        "node ../../scripts/bundle-dist-inline.ts dist/markdownlint-cli2 dist/markdownlint-cli2.js",
      );
    },
  },
  outDir: "dist/markdownlint-cli2",
  outputOptions: {
    banner: tsdownConfigBanner,
  },
});
