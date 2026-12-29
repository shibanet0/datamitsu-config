import { exec } from "node:child_process";
import { promisify } from "node:util";
import { defineConfig } from "tsdown";

import { tsdownConfigBanner } from "../../scripts/bundling/banner";

const execAsync = promisify(exec);

export default defineConfig({
  dts: true,
  entry: ["../../src/apps/oxlint/index.ts"],
  fixedExtension: false,
  hooks: {
    "build:done": async () => {
      await execAsync("node ../../scripts/inject-jsdoc.ts dist/oxlint");
      await execAsync("node ../../scripts/bundle-dist-inline.ts dist/oxlint dist/oxlint.js");
    },
  },
  outDir: "dist/oxlint",
  outputOptions: {
    banner: tsdownConfigBanner,
  },
});
