import { exec } from "node:child_process";
import { promisify } from "node:util";
import { defineConfig } from "tsdown";

import { tsdownConfigBanner } from "../../scripts/bundling/banner";

const execAsync = promisify(exec);

export default defineConfig({
  deps: { neverBundle: ["oxfmt"] },
  dts: true,
  entry: ["../../src/apps/oxfmt/index.ts"],
  fixedExtension: false,
  hooks: {
    "build:done": async () => {
      await execAsync("node ../../scripts/inject-jsdoc.ts dist/oxfmt");
      await execAsync("node ../../scripts/bundle-dist-inline.ts dist/oxfmt dist/oxfmt.js");
    },
  },
  outDir: "dist/oxfmt",
  outputOptions: {
    banner: tsdownConfigBanner,
  },
});
