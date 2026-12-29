import { exec } from "node:child_process";
import { promisify } from "node:util";
import { defineConfig } from "tsdown";

const execAsync = promisify(exec);

export default defineConfig({
  dts: false,
  entry: ["../../src/apps/agent-workspace/index.ts"],
  fixedExtension: true,
  format: ["esm"],
  hooks: {
    "build:done": async () => {
      await execAsync(
        "node ../../scripts/bundle-dist-inline.ts dist/agent-workspace dist/agent-workspace.js",
      );
    },
  },
  outDir: "dist/agent-workspace",
  platform: "node",
});
