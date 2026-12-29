import { exec } from "node:child_process";
import { promisify } from "node:util";
import { defineConfig } from "tsdown";

import { tsdownConfigBanner } from "../../scripts/bundling/banner";
import { prettierDeps } from "../../src/datamitsu-config/apps/prettier.deps";

const execAsync = promisify(exec);

export default defineConfig({
  deps: { neverBundle: Object.keys(prettierDeps) },
  dts: true,
  entry: ["../../src/apps/prettier/index.ts"],
  fixedExtension: false,
  hooks: {
    "build:done": async () => {
      await execAsync("node ../../scripts/inject-jsdoc.ts dist/prettier");
      await execAsync("node ../../scripts/bundle-dist-inline.ts dist/prettier dist/prettier.js");
    },
  },
  outDir: "dist/prettier",
  outputOptions: {
    banner: tsdownConfigBanner,
  },
});
