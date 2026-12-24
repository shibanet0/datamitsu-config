import { statSync } from "node:fs";
import { dirname, resolve } from "node:path";

const nodeDir = dirname(process.execPath);
export const npmCli = resolve(
  nodeDir,
  process.platform === "win32" ? "node_modules" : "../lib/node_modules",
  "npm/bin/npm-cli.js",
);

if (!statSync(npmCli, { throwIfNoEntry: false })?.isFile()) {
  throw new Error(`The selected Node.js distribution does not contain the npm CLI: ${npmCli}`);
}
