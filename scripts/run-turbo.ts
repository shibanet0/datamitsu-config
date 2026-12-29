import { spawnSync } from "node:child_process";
import { delimiter, dirname, resolve } from "node:path";

const pnpm = process.env.npm_execpath;
if (!pnpm) throw new Error("Run Turbo through pnpm so it uses the pinned package manager");

// Datamitsu's pnpm shim resolves its config from cwd, which Turbo changes per package.
const turbo = resolve(import.meta.dirname, "../node_modules/turbo/bin/turbo");
const result = spawnSync(process.execPath, [turbo, ...process.argv.slice(2)], {
  env: { ...process.env, PATH: [dirname(pnpm), process.env.PATH].join(delimiter) },
  stdio: "inherit",
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
