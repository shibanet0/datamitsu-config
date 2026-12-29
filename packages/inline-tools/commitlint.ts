import { exec } from "node:child_process";
import { promisify } from "node:util";
import { defineConfig } from "tsdown";

import { tsdownConfigBanner } from "../../scripts/bundling/banner";
import { commitlintDeps } from "../../src/datamitsu-config/apps/commitlint.deps";

const execAsync = promisify(exec);

export default defineConfig({
  deps: { neverBundle: Object.keys(commitlintDeps) },
  dts: true,
  entry: ["../../src/apps/commitlint/index.ts"],
  fixedExtension: false,
  hooks: {
    "build:done": async () => {
      await execAsync("node ../../scripts/inject-jsdoc.ts dist/commitlint");
      await execAsync(
        "node ../../scripts/bundle-dist-inline.ts dist/commitlint dist/commitlint.js",
      );
    },
  },
  outDir: "dist/commitlint",
  outputOptions: {
    banner: tsdownConfigBanner,
  },
});
