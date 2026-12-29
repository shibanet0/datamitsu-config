import { exec } from "node:child_process";
import { promisify } from "node:util";
import { defineConfig } from "tsdown";

import { tsdownConfigBanner } from "../../scripts/bundling/banner";
import { cspellDeps } from "../../src/datamitsu-config/apps/cspell.deps";

const execAsync = promisify(exec);

export default defineConfig({
  deps: { neverBundle: Object.keys(cspellDeps) },
  dts: true,
  entry: ["../../src/apps/cspell/index.ts"],
  fixedExtension: false,
  hooks: {
    "build:done": async () => {
      await execAsync("node ../../scripts/inject-jsdoc.ts dist/cspell");
      await execAsync("node ../../scripts/bundle-dist-inline.ts dist/cspell dist/cspell.js");
    },
  },
  outDir: "dist/cspell",
  outputOptions: {
    banner: tsdownConfigBanner,
  },
});
