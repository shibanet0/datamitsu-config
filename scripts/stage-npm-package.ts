import { cp, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";

import { publicPackageDir } from "./lib/public-package.ts";
import { resolvePublishCatalog } from "./resolve-publish-catalog.ts";

const repoRoot = resolve(import.meta.dirname, "..");
const baseline = "datamitsu.config.base.js";
const payload = [baseline, "bin", "dist", "tsconfig"] as const;

export async function stageNpmPackage(destination: string): Promise<void> {
  const manifest = JSON.parse(
    await readFile(join(publicPackageDir, "package.json"), "utf8"),
  ) as Parameters<typeof resolvePublishCatalog>[0] & Record<string, unknown>;
  if (manifest.name !== "@shibanet0/datamitsu-config" || manifest.private) {
    throw new Error("Expected the public wrapper manifest");
  }
  for (const field of ["scripts", "devDependencies", "packageManager", "devEngines"]) {
    delete manifest[field];
  }
  resolvePublishCatalog(
    manifest,
    parse(await readFile(join(repoRoot, "pnpm-workspace.yaml"), "utf8")),
  );
  for (const dependencies of [
    manifest.dependencies,
    manifest.optionalDependencies,
    manifest.peerDependencies,
  ]) {
    for (const [name, specifier] of Object.entries(dependencies ?? {})) {
      if (/^(?:catalog|file|link|workspace):/.test(specifier)) {
        throw new Error(`Not a publishable dependency: ${name}@${specifier}`);
      }
    }
  }
  for (const file of [
    ...payload,
    "bin/datamitsu.js",
    "dist/datamitsu-api/index.js",
    "dist/datamitsu-api/index.d.ts",
  ]) {
    await stat(join(publicPackageDir, file));
  }
  await mkdir(destination, { recursive: true });
  if ((await readdir(destination)).length)
    throw new Error(`Package staging directory is not empty: ${destination}`);
  await Promise.all([
    ...payload.map((file) =>
      cp(join(publicPackageDir, file), join(destination, file), { recursive: true }),
    ),
    ...["LICENSE", "README.md"].map((file) => cp(join(repoRoot, file), join(destination, file))),
    cp(join(publicPackageDir, baseline), join(destination, "datamitsu.config.js")),
    writeFile(join(destination, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`),
  ]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const destination = process.argv[2];
  if (!destination) throw new Error("Usage: node scripts/stage-npm-package.ts <destination>");
  await stageNpmPackage(resolve(destination));
}
