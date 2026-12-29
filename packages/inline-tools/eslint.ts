import { exec } from "node:child_process";
import { promisify } from "node:util";
import { defineConfig } from "tsdown";

import { tsdownConfigBanner } from "../../scripts/bundling/banner";
import { eslintDeps } from "../../src/datamitsu-config/apps/eslint.deps";

const execAsync = promisify(exec);

export default defineConfig({
  deps: { neverBundle: [...Object.keys(eslintDeps), "type-fest"] },
  dts: true,
  entry: ["../../src/apps/eslint/index.ts"],
  fixedExtension: false,
  hooks: {
    "build:done": async () => {
      await execAsync("node ../../scripts/inject-jsdoc.ts dist/eslint");
      await execAsync("node ../../scripts/bundle-dist-inline.ts dist/eslint dist/eslint.js");
    },
  },
  outDir: "dist/eslint",
  outputOptions: {
    banner: tsdownConfigBanner,
  },
});
