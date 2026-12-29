import { exec } from "node:child_process";
import { promisify } from "node:util";
import { defineConfig } from "tsdown";

import { tsdownConfigBanner } from "../../scripts/bundling/banner";
import { stylelintDeps } from "../../src/datamitsu-config/apps/stylelint.deps";

const execAsync = promisify(exec);

export default defineConfig({
  deps: { neverBundle: Object.keys(stylelintDeps) },
  dts: true,
  entry: ["../../src/apps/stylelint/index.ts"],
  fixedExtension: false,
  hooks: {
    "build:done": async () => {
      await execAsync("node ../../scripts/inject-jsdoc.ts dist/stylelint");
      await execAsync("node ../../scripts/bundle-dist-inline.ts dist/stylelint dist/stylelint.js");
    },
  },
  outDir: "dist/stylelint",
  outputOptions: {
    banner: tsdownConfigBanner,
  },
});
