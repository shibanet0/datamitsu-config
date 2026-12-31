import fsPromise from "node:fs/promises";
import path from "node:path";

import { publicPackageDir } from "./lib/public-package.ts";

const nodeVersionsPath = path.join(
  import.meta.dirname,
  "../src/datamitsu-config/registries/nodeVersions.json",
);
const packageJsonPath = path.join(import.meta.dirname, "../package.json");

const nodeVersions = JSON.parse(await fsPromise.readFile(nodeVersionsPath, "utf8")) as Record<
  string,
  {
    packageName: string;
    version: string;
  }
>;

interface Manifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  packageManager?: string;
}
const packageJson = JSON.parse(await fsPromise.readFile(packageJsonPath, "utf8")) as Manifest;
const publicManifestPath = path.join(publicPackageDir, "package.json");
const publicManifest = JSON.parse(await fsPromise.readFile(publicManifestPath, "utf8")) as Manifest;

if (nodeVersions.pnpm.version && packageJson.packageManager?.startsWith("pnpm@")) {
  packageJson.packageManager = `pnpm@${nodeVersions.pnpm.version}`;
}

for (const [_, { packageName, version }] of Object.entries(nodeVersions)) {
  if (publicManifest.dependencies?.[packageName] !== undefined) {
    publicManifest.dependencies[packageName] = version;
  }
  // The published tsc wrapper only launches the CLI. The root build still needs
  // the classic TypeScript compiler API and the typescript-eslint peer range.
  if (packageName === "typescript") {
    continue;
  }
  if (packageJson.dependencies?.[packageName] !== undefined) {
    packageJson.dependencies[packageName] = version;
  }
  if (packageJson.devDependencies?.[packageName] !== undefined) {
    packageJson.devDependencies[packageName] = version;
  }
}

await fsPromise.writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2) + "\n", "utf8");

await fsPromise.writeFile(
  publicManifestPath,
  JSON.stringify(publicManifest, null, 2) + "\n",
  "utf8",
);
