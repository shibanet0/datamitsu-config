const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

interface Manifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

interface Workspace {
  catalog?: Record<string, unknown>;
}

export function resolvePublishCatalog(manifest: Manifest, workspace: Workspace): Manifest {
  for (const field of DEPENDENCY_FIELDS) {
    const dependencies = manifest[field];
    if (!dependencies) continue;

    for (const [name, specifier] of Object.entries(dependencies)) {
      if (specifier !== "catalog:" && specifier !== "catalog:default") continue;

      const version = workspace.catalog?.[name];
      if (typeof version !== "string" || version.length === 0) {
        throw new Error(`Could not resolve ${name}@${specifier} from the default pnpm catalog`);
      }
      dependencies[name] = version;
    }
  }

  return manifest;
}
