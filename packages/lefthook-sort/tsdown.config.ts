import { exec } from "node:child_process";
import { promisify } from "node:util";
import { defineConfig } from "tsdown";

const execAsync = promisify(exec);

// Keep YAML external so the managed app owns the pinned parser dependency.
export default defineConfig({
  deps: { neverBundle: ["yaml"] },
  dts: false,
  entry: ["../../src/apps/lefthook-sort/index.ts"],
  fixedExtension: true,
  format: ["esm"],
  hooks: {
    "build:done": async () => {
      await execAsync("node ../../scripts/bundle-dist-inline.ts dist/app dist/archive.js");
    },
  },
  outDir: "dist/app",
  platform: "node",
});
