import { execFileSync } from "node:child_process";
import { chmod, lstat, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const [source, destination] = process.argv.slice(2);
if (!source || !destination) {
  throw new Error("Usage: node scripts/pack-npm-package.mjs <prepared-package> <destination>");
}
const manifest = JSON.parse(await readFile(join(source, "package.json"), "utf8"));
if (manifest.name !== "@shibanet0/datamitsu-config" || manifest.private || manifest.scripts) {
  throw new Error("Expected a prepared public npm manifest without lifecycle scripts");
}
// Artifact downloads normalize file modes, but npm pack preserves them in the tarball.
for (const bin of new Set(Object.values(manifest.bin))) {
  if (typeof bin !== "string" || !/^bin\/[a-z][a-z0-9-]*\.js$/.test(bin)) {
    throw new Error(`Unexpected public binary path: ${bin}`);
  }
  const file = join(source, bin);
  if (!(await lstat(file)).isFile()) throw new Error(`Expected a regular binary file: ${bin}`);
  await chmod(file, 0o755);
}
execFileSync("npm", ["pack", "--ignore-scripts", "--pack-destination", resolve(destination)], {
  cwd: source,
  stdio: "inherit",
});
