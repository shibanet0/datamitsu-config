/**
 * Fresh-init smoke test.
 *
 * Proves a brand-new consumer repo can adopt the locally built package artifact and run onboarding
 * through its installed wrapper, including from a workspace member. A raw-core route also retains
 * coverage for auto-discovery and `getBeforeConfigs()` layering.
 *
 * The isolated pnpm store keeps reconcile/init patches off the developer's global store. The
 * wrapper artifact is packed from built outputs in a disposable copy so prepack transforms cannot
 * touch the source checkout.
 *
 * Usage: node scripts/test-fresh-init.ts [--keep] [--verbose] [--core-dev-link <path>]
 */
import { execa } from "execa";
import {
  copyFile,
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { parseAllDocuments as parseYamlDocuments } from "yaml";

import { fixtureEnvironment } from "../src/apps/test-support/env.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const BASE_CONFIG = path.join(ROOT, "datamitsu.config.base.js");

// Tools a from-scratch repo has nothing to feed yet: prose/spell linters without
// project dictionaries (vale, harper-cli, cspell) and knip (no src/ tree). They
// are reported as skipped in the fixture, not silently omitted.
const SKIP_TOOLS = ["vale", "harper-cli", "cspell", "knip"];

const args = new Set(process.argv.slice(2));
const KEEP = args.has("--keep");
const VERBOSE = args.has("--verbose");

const coreDevLinkIndex = process.argv.indexOf("--core-dev-link");
const coreDevLink = coreDevLinkIndex === -1 ? undefined : process.argv[coreDevLinkIndex + 1];
if (coreDevLinkIndex !== -1 && (!coreDevLink || coreDevLink.startsWith("--"))) {
  throw new Error("--core-dev-link requires a package directory");
}

interface StepResult {
  exitCode: number;
  stderr: string;
  stdout: string;
}

async function exists(p: string): Promise<boolean> {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

function fixtureConfig(baseRelPath: string): string {
  const skipEntries = SKIP_TOOLS.map(
    (name) =>
      `      ${JSON.stringify(name)}: { ...(config.tools && config.tools[${JSON.stringify(name)}]), ...skip },`,
  ).join("\n");
  // The raw-core pass retains getBeforeConfigs coverage; wrapper routing is tested separately.
  return `function getBeforeConfigs() {
  return [{ path: ${JSON.stringify(baseRelPath)} }];
}
globalThis.getBeforeConfigs = getBeforeConfigs;

function getConfig(config) {
  const skip = { skip: true, skipReason: "not configured in fresh-init fixture" };
  return {
    ...config,
    sharedStorage: {
      ...config.sharedStorage,
      "fresh-init-binary-command": facts().binaryCommand,
    },
    tools: {
      ...config.tools,
${skipEntries}
    },
  };
}
globalThis.getConfig = getConfig;

function getMinVersion() {
  return "0.0.0";
}
globalThis.getMinVersion = getMinVersion;
`;
}

const runningProcesses = new Set<ReturnType<typeof execa>>();

function assertOk(label: string, r: StepResult): void {
  if (r.exitCode === 0) {
    console.log(`  ✓ ${label} (exit 0)`);
    return;
  }
  if (!VERBOSE) {
    process.stdout.write(r.stdout);
    process.stderr.write(r.stderr);
  }
  throw new Error(`${label} failed with exit code ${r.exitCode}`);
}

async function cleanup(): Promise<void> {
  for (const proc of runningProcesses) {
    try {
      proc.kill("SIGTERM");
    } catch {
      // ignore
    }
  }
  process.exit(130);
}

async function main(): Promise<void> {
  if (!(await exists(BASE_CONFIG))) {
    throw new Error(`Missing ${path.relative(ROOT, BASE_CONFIG)} — run \`pnpm build\` first.`);
  }
  const base = await mkdtemp(path.join(tmpdir(), "datamitsu-fresh-init-"));
  const work = path.join(base, "repo");
  const storeDir = path.join(base, "store");
  const packageDir = path.join(base, "package");
  const packRoot = path.join(packageDir, "root");
  await Promise.all([
    mkdir(work, { recursive: true }),
    mkdir(storeDir, { recursive: true }),
    mkdir(packRoot, { recursive: true }),
  ]);
  const env = fixtureEnvironment({ npm_config_store_dir: storeDir });
  for (const key of Object.keys(env)) {
    if (key.startsWith("DATAMITSU_")) delete env[key];
  }

  try {
    const packageJson = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8")) as {
      files: string[];
      name: string;
      version: string;
    };
    if (packageJson.name !== "@shibanet0/datamitsu-config") {
      throw new Error(`unexpected wrapper package name: ${packageJson.name}`);
    }

    // Apply the package's publish transforms to its declared files in a disposable copy.
    await copyFile(path.join(ROOT, "package.json"), path.join(packRoot, "package.json"));
    await copyFile(
      path.join(ROOT, "pnpm-workspace.yaml"),
      path.join(packRoot, "pnpm-workspace.yaml"),
    );
    await mkdir(path.join(packRoot, "scripts"));
    await copyFile(
      path.join(ROOT, "scripts", "resolve-publish-catalog.ts"),
      path.join(packRoot, "scripts", "resolve-publish-catalog.ts"),
    );
    await symlink(
      path.join(ROOT, "node_modules"),
      path.join(packRoot, "node_modules"),
      process.platform === "win32" ? "junction" : "dir",
    );
    for (const file of packageJson.files) {
      const entry = file.endsWith("/**") ? file.slice(0, -3) : file;
      const sourceEntry = entry === "datamitsu.config.js" ? "datamitsu.config.base.js" : entry;
      const source = path.join(ROOT, sourceEntry);
      if (!(await exists(source))) {
        if (["bin", "datamitsu.config.base.js", "dist"].includes(sourceEntry)) {
          throw new Error(
            `Missing package artifact ${path.relative(ROOT, source)} — run \`pnpm build\` first.`,
          );
        }
        continue;
      }
      await cp(source, path.join(packRoot, entry), { recursive: true });
    }
    for (const entry of ["README.md", "LICENSE"]) {
      const source = path.join(ROOT, entry);
      if (await exists(source)) await copyFile(source, path.join(packRoot, entry));
    }
    assertOk(
      "clean publish manifest",
      await run(
        "clean publish manifest",
        "pnpm",
        ["exec", "clean-pkg-json", "clean"],
        packRoot,
        env,
      ),
    );
    assertOk(
      "resolve publish catalog",
      await run(
        "resolve publish catalog",
        process.execPath,
        ["scripts/resolve-publish-catalog.ts"],
        packRoot,
        env,
      ),
    );
    assertOk(
      "pack wrapper artifact",
      await run(
        "pack wrapper artifact",
        "pnpm",
        ["pack", "--ignore-scripts", "--pack-destination", packageDir],
        packRoot,
        env,
      ),
    );
    const archives = (await readdir(packageDir)).filter((entry) => entry.endsWith(".tgz"));
    if (archives.length !== 1) {
      throw new Error(`expected one packed wrapper artifact, found ${archives.length}`);
    }
    const wrapperTarball = path.join(packageDir, archives[0]!);
    const packedManifest = JSON.parse(
      await readFile(path.join(packRoot, "package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };
    const publishedCoreVersion = packedManifest.dependencies?.["@datamitsu/datamitsu"];
    if (!publishedCoreVersion) throw new Error("packed wrapper has no pinned core dependency");
    let expectedCoreVersion = publishedCoreVersion;
    console.log(`Fresh-init smoke test · ${packageJson.name}@${packageJson.version}`); // cspell:disable-line

    const fixtureManifest: Record<string, unknown> = {
      name: "fresh-init-fixture",
      private: true,
      type: "module",
      version: "0.0.0",
    };
    let workspaceOverrides = "";
    let coreOverridePath: string | undefined;
    if (coreDevLink) {
      const devManifest = JSON.parse(
        await readFile(path.join(path.resolve(coreDevLink), "package.json"), "utf8"),
      ) as { name: string; version: string };
      if (devManifest.name !== "@datamitsu/datamitsu") {
        throw new Error(`unexpected core dev-link package name: ${devManifest.name}`);
      }
      expectedCoreVersion = devManifest.version;
      const relativeCorePath = path
        .relative(work, path.resolve(coreDevLink))
        .split(path.sep)
        .join("/");
      coreOverridePath = relativeCorePath;
      workspaceOverrides = "overrides:\n";
      workspaceOverrides += `  "@datamitsu/datamitsu": ${JSON.stringify(`file:${relativeCorePath}`)}\n`;
      console.log(`Using isolated core dev-link override: ${relativeCorePath}`);
    }
    await writeFile(
      path.join(work, "package.json"),
      JSON.stringify(fixtureManifest, null, 2) + "\n",
    );
    const initialWorkspace = `packages:\n  - packages/*\n${workspaceOverrides}allowBuilds:\n  esbuild: false\nstoreDir: ${JSON.stringify(storeDir)}\n`;
    await writeFile(path.join(work, "pnpm-workspace.yaml"), initialWorkspace);
    await mkdir(path.join(work, "packages", "leaf"), { recursive: true });
    await writeFile(
      path.join(work, "packages", "leaf", "package.json"),
      JSON.stringify({ name: "leaf", private: true }) + "\n",
    );
    await writeFile(path.join(work, ".datamitsuignore"), "**/*: grype\n");
    await writeFile(path.join(work, ".gitignore"), "node_modules/\n");

    assertOk("git init", await run("git init", "git", ["init", "-q"], work, env));
    assertOk(
      "git config user email",
      await run(
        "git config user email",
        "git",
        ["config", "user.email", "fresh-init@example.com"],
        work,
        env,
      ),
    );
    assertOk(
      "git config user name",
      await run("git config user name", "git", ["config", "user.name", "Fresh Init"], work, env),
    );
    assertOk(
      "git disable fixture signing",
      await run(
        "git disable fixture signing",
        "git",
        ["config", "commit.gpgsign", "false"], // cspell:disable-line
        work,
        env,
      ),
    );
    assertOk(
      "stage fixture inputs",
      await run(
        "stage fixture inputs",
        "git",
        [
          "add",
          "--",
          "package.json",
          "pnpm-workspace.yaml",
          "packages/leaf/package.json",
          ".datamitsuignore",
          ".gitignore",
        ],
        work,
        env,
      ),
    );
    assertOk(
      "commit fixture inputs",
      await run(
        "commit fixture inputs",
        "git",
        ["commit", "-qm", "chore: init fixture"],
        work,
        env,
      ),
    );

    assertOk(
      "install packed wrapper",
      await run("install packed wrapper", "pnpm", ["add", "-Dw", wrapperTarball], work, env),
    );

    const wrapperRoot = await realpath(
      path.join(work, "node_modules", "@shibanet0", "datamitsu-config"),
    );
    const packageStorePrefix = `${path.resolve(work, "node_modules", ".pnpm")}${path.sep}`;
    if (!wrapperRoot.startsWith(packageStorePrefix)) {
      throw new Error(
        `wrapper package is not installed in the consumer's pnpm store: ${wrapperRoot}`,
      );
    }
    const installedManifest = JSON.parse(
      await readFile(path.join(wrapperRoot, "package.json"), "utf8"),
    ) as { bin: Record<string, string>; name: string; version: string };
    if (
      installedManifest.name !== packageJson.name ||
      installedManifest.version !== packageJson.version ||
      installedManifest.bin.datamitsu !== "bin/datamitsu.js"
    ) {
      throw new Error(`installed package does not match the packed wrapper: ${wrapperRoot}`);
    }
    if (
      (await readFile(path.join(wrapperRoot, "datamitsu.config.base.js"), "utf8")) !==
      (await readFile(BASE_CONFIG, "utf8"))
    ) {
      throw new Error("installed wrapper does not contain the built base configuration");
    }
    const pnpmShim = await readFile(
      path.join(
        work,
        "node_modules",
        ".bin",
        process.platform === "win32" ? "datamitsu.cmd" : "datamitsu",
      ),
      "utf8",
    );
    if (!pnpmShim.replaceAll("\\", "/").includes("@shibanet0/datamitsu-config/bin/datamitsu.js")) {
      throw new Error("pnpm's local datamitsu shim does not target the installed wrapper package");
    }
    const wrapperRequire = createRequire(path.join(wrapperRoot, "bin", "datamitsu.js"));
    const corePackageManifestPath = wrapperRequire.resolve("@datamitsu/datamitsu/package.json");
    const corePackageManifest = JSON.parse(await readFile(corePackageManifestPath, "utf8")) as {
      name: string;
      optionalDependencies?: Record<string, string>;
      version: string;
    };
    if (corePackageManifest.version !== expectedCoreVersion) {
      throw new Error(
        `installed core ${corePackageManifest.version} does not match expected ${expectedCoreVersion}`,
      );
    }
    const corePackageRoot = path.dirname(corePackageManifestPath);
    const coreBin = path.join(corePackageRoot, "bin", "index.js");

    // pnpm may add exact release-age exceptions for the core package and its platform binaries.
    const allowedReleaseAgeExclusions = coreDevLink
      ? []
      : [
          `${corePackageManifest.name}@${corePackageManifest.version}`,
          ...Object.entries(corePackageManifest.optionalDependencies ?? {}).map(
            ([name, version]) => `${name}@${version}`,
          ),
        ].sort();
    const installedWorkspace = await readFile(path.join(work, "pnpm-workspace.yaml"), "utf8");
    const initialWorkspaceDocument = parseYamlDocuments(initialWorkspace)[0]?.toJS() as
      | Record<string, unknown>
      | undefined;
    const installedWorkspaceDocument = parseYamlDocuments(installedWorkspace)[0]?.toJS() as
      | Record<string, unknown>
      | undefined;
    if (!initialWorkspaceDocument || !installedWorkspaceDocument) {
      throw new Error("pnpm workspace policy did not parse as a single YAML mapping");
    }
    const initialWorkspacePolicy = { ...initialWorkspaceDocument };
    delete initialWorkspacePolicy.minimumReleaseAgeExclude;
    const installedWorkspacePolicy = { ...installedWorkspaceDocument };
    const rawReleaseAgeExclusions = installedWorkspacePolicy.minimumReleaseAgeExclude;
    delete installedWorkspacePolicy.minimumReleaseAgeExclude;
    const invalidReleaseAgeExclusions =
      rawReleaseAgeExclusions !== undefined &&
      (!Array.isArray(rawReleaseAgeExclusions) ||
        rawReleaseAgeExclusions.some((value) => typeof value !== "string"));
    const actualReleaseAgeExclusions = Array.isArray(rawReleaseAgeExclusions)
      ? [...rawReleaseAgeExclusions].sort()
      : [];
    if (
      invalidReleaseAgeExclusions ||
      !isDeepStrictEqual(initialWorkspacePolicy, installedWorkspacePolicy) ||
      new Set(actualReleaseAgeExclusions).size !== actualReleaseAgeExclusions.length ||
      actualReleaseAgeExclusions.some((value) => !allowedReleaseAgeExclusions.includes(value))
    ) {
      throw new Error(
        `pnpm install added unexpected workspace policy: ${JSON.stringify(rawReleaseAgeExclusions)}`,
      );
    }
    const expectedInstallPaths = [
      "package.json",
      "pnpm-lock.yaml",
      ...(rawReleaseAgeExclusions !== undefined ? ["pnpm-workspace.yaml"] : []),
    ].sort();

    const installStatus = await run(
      "check install outputs",
      "git",
      ["status", "--porcelain=v1", "--untracked-files=all"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("check install outputs", installStatus);
    const installPaths = parseGitStatusPaths(installStatus.stdout);
    if (JSON.stringify(installPaths) !== JSON.stringify(expectedInstallPaths)) {
      throw new Error(`wrapper installation left unexpected paths: ${installPaths.join(", ")}`);
    }
    assertOk(
      "stage wrapper install",
      await run("stage wrapper install", "git", ["add", "--", ...installPaths], work, env),
    );
    assertOk(
      "commit wrapper install",
      await run(
        "commit wrapper install",
        "git",
        ["commit", "-qm", "chore: install wrapper"],
        work,
        env,
      ),
    );

    // Keep the established raw-core routes distinct from wrapper invocation.
    await copyFile(BASE_CONFIG, path.join(work, "datamitsu.config.js"));
    assertOk(
      "auto-config init",
      await run("auto-config init", process.execPath, [coreBin, "init"], work, env),
    );
    await writeFile(
      path.join(work, "datamitsu.config.js"),
      fixtureConfig(path.relative(work, BASE_CONFIG)),
    );
    assertOk(
      "layered init",
      await run("layered init", process.execPath, [coreBin, "init"], work, env),
    );

    const launcherPath = path.join(work, ".datamitsu", "launcher.json");
    await rm(launcherPath, { force: true });
    const memberShow = await run(
      "workspace-member wrapper config show",
      "pnpm",
      ["datamitsu", "config", "show"],
      path.join(work, "packages", "leaf"),
      env,
      { captureStdout: true },
    );
    assertOk("workspace-member wrapper config show", memberShow);
    const memberConfig = JSON.parse(memberShow.stdout) as {
      sharedStorage?: Record<string, unknown>;
    };
    if (memberConfig.sharedStorage?.["fresh-init-binary-command"] !== "pnpm exec datamitsu") {
      throw new Error(
        `workspace-member wrapper resolved the wrong binaryCommand: ${String(memberConfig.sharedStorage?.["fresh-init-binary-command"])}`,
      );
    }

    assertOk("wrapper init", await run("wrapper init", "pnpm", ["datamitsu", "init"], work, env));
    const launcher = JSON.parse(await readFile(launcherPath, "utf8")) as {
      binaryPath: string;
      command: string;
    };
    if (launcher.command !== "pnpm exec datamitsu") {
      throw new Error(`expected package-local pnpm launcher, found ${launcher.command}`);
    }
    const binaryPath = path.resolve(launcher.binaryPath);
    const localBinaryPrefixes = [storeDir, path.join(work, "node_modules", ".pnpm")].map(
      (directory) => `${path.resolve(directory)}${path.sep}`,
    );
    if (localBinaryPrefixes.every((prefix) => !binaryPath.startsWith(prefix))) {
      throw new Error(
        `launcher selected a binary outside the isolated consumer stores: ${launcher.binaryPath}`,
      );
    }
    console.log("  ✓ workspace-member wrapper facts and root launcher use package-local pnpm");

    const initStatus = await run(
      "check init output paths",
      "git",
      ["status", "--porcelain=v1", "--untracked-files=all"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("check init output paths", initStatus);
    const initPaths = parseGitStatusPaths(initStatus.stdout);
    const unexpectedInitPaths = initPaths.filter(
      (name) =>
        name !== "datamitsu.config.js" &&
        name !== "AGENTS.md" &&
        name !== ".datamitsu" &&
        !name.startsWith(".datamitsu/"),
    );
    if (unexpectedInitPaths.length > 0) {
      throw new Error(`init left unexpected paths:\n${unexpectedInitPaths.join("\n")}`);
    }

    const replayShow = await run(
      "replay package-local launcher",
      "pnpm",
      ["exec", "datamitsu", "config", "show"],
      path.join(work, "packages", "leaf"),
      env,
      { captureStdout: true },
    );
    assertOk("replay package-local launcher", replayShow);
    const replayConfig = JSON.parse(replayShow.stdout) as {
      sharedStorage?: Record<string, unknown>;
    };
    if (replayConfig.sharedStorage?.["fresh-init-binary-command"] !== "pnpm exec datamitsu") {
      throw new Error(
        "recorded pnpm exec datamitsu launcher did not replay from the workspace member",
      );
    }

    const reconcile = await run(
      "reconcile",
      "pnpm",
      ["datamitsu", "config", "reconcile", "--json"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("reconcile", reconcile);
    const reconcileDoc = JSON.parse(reconcile.stdout) as {
      counts: { failed: number };
      results: { path: string }[];
    };
    if (reconcileDoc.counts.failed !== 0) {
      throw new Error(`reconcile reported failed configs: ${JSON.stringify(reconcileDoc.counts)}`);
    }
    const reconcilePaths = new Set(
      reconcileDoc.results.map(({ path: file }) => file).filter(Boolean),
    );
    const workspaceAfterReconcile = await readFile(path.join(work, "pnpm-workspace.yaml"), "utf8");
    if (coreOverridePath && !workspaceAfterReconcile.includes(`file:${coreOverridePath}`)) {
      throw new Error("reconcile did not preserve the disposable core dev-link override");
    }
    const manifestBeforeSync = JSON.parse(
      await readFile(path.join(work, "package.json"), "utf8"),
    ) as { devDependencies?: Record<string, string>; packageManager?: string };
    if (manifestBeforeSync.devDependencies?.["@shibanet0/datamitsu-config"] !== "catalog:") {
      throw new Error("reconcile did not set the wrapper dependency to its published catalog spec");
    }
    const pnpmVersion = manifestBeforeSync.packageManager?.match(/^pnpm@([^+]+)(?:\+.*)?$/)?.[1];
    if (!pnpmVersion) throw new Error("reconcile did not set a pnpm packageManager version");
    const lockPath = path.join(work, "pnpm-lock.yaml");
    const lockBeforeSync = await readFile(lockPath, "utf8");
    const wrapperOverridePath = path.relative(work, wrapperTarball).split(path.sep).join("/");
    const wrapperOverrideLine = `  "@shibanet0/datamitsu-config": ${JSON.stringify(`file:${wrapperOverridePath}`)}\n`;
    let workspaceWithWrapperOverride: string;
    if (workspaceAfterReconcile.includes("overrides:\n")) {
      workspaceWithWrapperOverride = workspaceAfterReconcile.replace(
        "overrides:\n",
        `overrides:\n${wrapperOverrideLine}`,
      );
    } else if (workspaceAfterReconcile.includes("packages:\n")) {
      workspaceWithWrapperOverride = workspaceAfterReconcile.replace(
        "packages:\n",
        `overrides:\n${wrapperOverrideLine}packages:\n`,
      );
    } else {
      throw new Error("reconciled workspace config has no insertion point for the scratch tarball");
    }
    if (workspaceWithWrapperOverride === workspaceAfterReconcile) {
      throw new Error("could not reapply the packed-wrapper override in the disposable workspace");
    }
    const workspaceDocuments = parseYamlDocuments(workspaceWithWrapperOverride);
    const workspacePolicy = workspaceDocuments[0];
    if (!workspacePolicy) throw new Error("Missing reconciled workspace policy");
    if (allowedReleaseAgeExclusions.length > 0) {
      const existing = workspacePolicy.get("minimumReleaseAgeExclude", true)?.toJSON() as
        | string[]
        | undefined;
      workspacePolicy.set("minimumReleaseAgeExclude", [
        ...new Set([...(existing ?? []), ...allowedReleaseAgeExclusions]),
      ]);
    }
    await writeFile(
      path.join(work, "pnpm-workspace.yaml"),
      workspaceDocuments.map((document) => document.toString()).join(""),
    );
    const workspaceAfterOverride = await readFile(path.join(work, "pnpm-workspace.yaml"), "utf8");
    if (!workspaceAfterOverride.includes(path.basename(wrapperTarball))) {
      throw new Error("scratch workspace override does not identify the packed wrapper tarball");
    }
    const statusBeforeSync = await run(
      "pre-sync git status",
      "git",
      ["status", "--porcelain=v1", "--untracked-files=all"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("pre-sync git status", statusBeforeSync);
    const pathsBeforeSync = parseGitStatusPaths(statusBeforeSync.stdout);
    assertOk(
      "pnpm install after reconcile",
      await run(
        "pnpm install after reconcile",
        "pnpm",
        ["install", "--no-frozen-lockfile"],
        work,
        env,
      ),
    );
    const statusAfterInstall = await run(
      "post-install git status",
      "git",
      ["status", "--porcelain=v1", "--untracked-files=all"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("post-install git status", statusAfterInstall);
    const pathsAfterInstall = parseGitStatusPaths(statusAfterInstall.stdout);
    const installAddedPaths = pathsAfterInstall.filter((name) => !pathsBeforeSync.includes(name));
    const installRemovedPaths = pathsBeforeSync.filter((name) => !pathsAfterInstall.includes(name));
    if (
      installAddedPaths.some((name) => name !== "pnpm-lock.yaml") ||
      installRemovedPaths.length !== 0
    ) {
      throw new Error(
        `pnpm sync changed unexpected paths: added ${installAddedPaths.join(", ")}; removed ${installRemovedPaths.join(", ")}`,
      );
    }
    const lockAfterInstall = await readFile(lockPath, "utf8");
    type LockDocument = {
      importers?: Record<
        string,
        { packageManagerDependencies?: Record<string, { specifier?: string; version?: string }> }
      >;
    };
    const lockedPnpm = parseYamlDocuments(lockAfterInstall)
      .map(
        (document) =>
          (document.toJS() as LockDocument).importers?.["."]?.packageManagerDependencies?.pnpm,
      )
      .find((dependency) => dependency !== undefined);
    if (
      lockAfterInstall === lockBeforeSync ||
      !lockAfterInstall.includes(path.basename(wrapperTarball)) ||
      lockedPnpm?.specifier !== pnpmVersion ||
      lockedPnpm.version !== pnpmVersion
    ) {
      throw new Error(`pnpm sync did not preserve the packed wrapper and lock pnpm@${pnpmVersion}`);
    }
    console.log(`  ✓ pnpm install synced pnpm@${pnpmVersion} and kept the packed wrapper`);
    const wrapperRootAfterInstall = await realpath(
      path.join(work, "node_modules", "@shibanet0", "datamitsu-config"),
    );
    const packageStorePrefixesAfterInstall = [
      storeDir,
      path.join(work, "node_modules", ".pnpm"),
    ].map((directory) => `${path.resolve(directory)}${path.sep}`);
    if (
      packageStorePrefixesAfterInstall.every(
        (prefix) => !wrapperRootAfterInstall.startsWith(prefix),
      )
    ) {
      throw new Error(
        `pnpm install did not keep the wrapper in consumer-local storage: ${wrapperRootAfterInstall}`,
      );
    }
    const wrapperManifestAfterInstall = JSON.parse(
      await readFile(path.join(wrapperRootAfterInstall, "package.json"), "utf8"),
    ) as { bin: Record<string, string>; name: string; version: string };
    if (
      wrapperManifestAfterInstall.name !== packageJson.name ||
      wrapperManifestAfterInstall.version !== packageJson.version ||
      wrapperManifestAfterInstall.bin.datamitsu !== "bin/datamitsu.js" ||
      (await readFile(path.join(wrapperRootAfterInstall, "datamitsu.config.base.js"), "utf8")) !==
        (await readFile(BASE_CONFIG, "utf8"))
    ) {
      throw new Error("pnpm install did not retain the exact packed wrapper artifact");
    }
    const manifestAfterInstall = JSON.parse(
      await readFile(path.join(work, "package.json"), "utf8"),
    ) as { devDependencies?: Record<string, string> };
    if (manifestAfterInstall.devDependencies?.["@shibanet0/datamitsu-config"] !== "catalog:") {
      throw new Error("scratch tarball override leaked into the consumer package manifest");
    }
    const leafManifestAfterInstall = JSON.parse(
      await readFile(path.join(work, "packages", "leaf", "package.json"), "utf8"),
    ) as { devDependencies?: Record<string, string> };
    if (leafManifestAfterInstall.devDependencies?.["@shibanet0/datamitsu-config"] !== "catalog:") {
      throw new Error("scratch tarball override leaked into the workspace-member package manifest");
    }
    const coreManifestPathAfterInstall = createRequire(
      path.join(wrapperRootAfterInstall, "bin", "datamitsu.js"),
    ).resolve("@datamitsu/datamitsu/package.json");
    const coreManifestAfterInstall = JSON.parse(
      await readFile(coreManifestPathAfterInstall, "utf8"),
    ) as { version: string };
    if (coreManifestAfterInstall.version !== expectedCoreVersion) {
      throw new Error(
        `pnpm install selected core ${coreManifestAfterInstall.version}, expected ${expectedCoreVersion}`,
      );
    }
    console.log("  ✓ pnpm install kept the exact packed wrapper and expected core");
    const hookFile = await readFile(path.join(work, "lefthook.yaml"), "utf8");
    if (!hookFile.includes("pnpm exec datamitsu")) {
      throw new Error(
        "generated lefthook.yaml did not use facts().binaryCommand from the local pnpm launcher",
      );
    }

    const expected = [
      ".datamitsu",
      "eslint.config.mjs",
      "lefthook.yaml",
      "AGENTS.md",
      "prettier.config.mjs",
    ];
    for (const name of expected) {
      if (!(await exists(path.join(work, name)))) {
        throw new Error(`expected reconcile to scaffold ${name}, but it is missing`);
      }
    }
    console.log(`  ✓ scaffold present (${expected.join(", ")})`);

    // Reconcile outputs form the baseline; check must not add or alter paths.
    const allowedBaselinePaths = new Set([
      ...initPaths,
      ...reconcilePaths,
      "AGENTS.md",
      "datamitsu.config.js",
      "package.json",
      "pnpm-lock.yaml",
      "pnpm-workspace.yaml",
    ]);
    const baselinePaths = pathsAfterInstall;
    const unexpectedBaselinePaths = baselinePaths.filter((name) => !allowedBaselinePaths.has(name));
    if (unexpectedBaselinePaths.length > 0) {
      throw new Error(
        `unexpected paths before generated baseline:\n${unexpectedBaselinePaths.join("\n")}`,
      );
    }
    if (baselinePaths.length === 0) throw new Error("reconcile produced no fixture baseline paths");
    assertOk(
      "stage generated baseline",
      await run(
        "stage generated baseline",
        "git",
        ["add", "-A", "--", ...baselinePaths],
        work,
        env,
      ),
    );
    assertOk(
      "commit generated baseline",
      await run(
        "commit generated baseline",
        "git",
        ["commit", "-qm", "chore: datamitsu generated baseline"],
        work,
        env,
      ),
    );
    const baselineStatus = await run(
      "check generated baseline status",
      "git",
      ["status", "--porcelain=v1", "--untracked-files=all"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("check generated baseline status", baselineStatus);
    if (baselineStatus.stdout.trim()) {
      throw new Error(`generated baseline left unexpected paths:\n${baselineStatus.stdout}`);
    }
    assertOk(
      "datamitsu check",
      await run("datamitsu check", "pnpm", ["datamitsu", "check"], work, env),
    );
    const status = await run(
      "post-check git status",
      "git",
      ["status", "--porcelain=v1", "--untracked-files=all"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("post-check git status", status);
    if (status.stdout.trim()) {
      throw new Error(
        `datamitsu check left unexpected tracked or untracked paths:\n${status.stdout}`,
      );
    }

    // Keep this separate scenario after the clean-check snapshot; it intentionally adds a workspace member.
    await mkdir(path.join(work, "packages", "demo"), { recursive: true });
    await writeFile(
      path.join(work, "packages", "demo", "package.json"),
      JSON.stringify({ name: "demo", private: true }) + "\n",
    );
    const initialDemoStatus = await run(
      "check new project input",
      "git",
      ["status", "--porcelain=v1", "--untracked-files=all"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("check new project input", initialDemoStatus);
    if (
      JSON.stringify(parseGitStatusPaths(initialDemoStatus.stdout)) !==
      JSON.stringify(["packages/demo/package.json"])
    ) {
      throw new Error(`unexpected paths before create-missing: ${initialDemoStatus.stdout}`);
    }
    const ensure = await run(
      "create-missing",
      "pnpm",
      ["datamitsu", "config", "reconcile", "--create-missing", "--json"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("create-missing", ensure);
    const createStatus = await run(
      "check create-missing paths",
      "git",
      ["status", "--porcelain=v1", "--untracked-files=all"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("check create-missing paths", createStatus);
    const createdPaths = parseGitStatusPaths(createStatus.stdout);
    if (createdPaths.some((name) => !name.startsWith("packages/demo/"))) {
      throw new Error(
        `create-missing changed paths outside the new project:\n${createStatus.stdout}`,
      );
    }
    const ensureDoc = JSON.parse(ensure.stdout) as {
      counts: { created: number; failed: number };
      createMissing: boolean;
    };
    if (
      !ensureDoc.createMissing ||
      ensureDoc.counts.created <= 0 ||
      ensureDoc.counts.failed !== 0
    ) {
      throw new Error(
        `create-missing did not provision packages/demo: ${JSON.stringify(ensureDoc.counts)}`,
      );
    }
    const demoConfig = path.join(work, "packages", "demo", "eslint.config.mjs");
    if (!(await exists(demoConfig))) {
      throw new Error("create-missing did not create packages/demo/eslint.config.mjs");
    }
    console.log("  ✓ create-missing provisioned packages/demo");

    await writeFile(demoConfig, "// mine\n");
    const ensureAgain = await run(
      "create-missing idempotent",
      "pnpm",
      ["datamitsu", "config", "reconcile", "--create-missing", "--json"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("create-missing idempotent", ensureAgain);
    const againDoc = JSON.parse(ensureAgain.stdout) as {
      counts: { created: number; failed: number; skippedExisting: number };
    };
    if (againDoc.counts.created !== 0 || againDoc.counts.failed !== 0) {
      throw new Error(
        `create-missing re-run was not idempotent: ${JSON.stringify(againDoc.counts)}`,
      );
    }
    if (againDoc.counts.skippedExisting <= 0) {
      throw new Error("create-missing re-run reported no skipped-existing files");
    }
    if ((await readFile(demoConfig, "utf8")) !== "// mine\n") {
      throw new Error("create-missing rewrote a customized config file");
    }
    const idempotentStatus = await run(
      "check idempotent create-missing paths",
      "git",
      ["status", "--porcelain=v1", "--untracked-files=all"],
      work,
      env,
      { captureStdout: true },
    );
    assertOk("check idempotent create-missing paths", idempotentStatus);
    const idempotentPaths = parseGitStatusPaths(idempotentStatus.stdout);
    if (JSON.stringify(idempotentPaths) !== JSON.stringify(createdPaths)) {
      throw new Error(`idempotent create-missing changed paths:\n${idempotentStatus.stdout}`);
    }
    console.log("  ✓ create-missing idempotent and changed only the new project");
    console.log("\n✓ fresh-init smoke test passed");
  } finally {
    if (KEEP) {
      console.log(`\n(kept fixture at ${work})`);
    } else {
      await rm(base, { force: true, recursive: true });
    }
  }
}

function parseGitStatusPaths(output: string): string[] {
  return output
    .split("\n")
    .filter(Boolean)
    .map((line) => line.slice(3))
    .sort();
}

async function run(
  label: string,
  file: string,
  cmdArgs: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
  // Machine-readable consumers parse stdout, so a --json call must capture it
  // even under --verbose, whose default pipes inherited streams through.
  opts?: { captureStdout?: boolean },
): Promise<StepResult> {
  console.log(`\n▶ ${label}: ${file} ${cmdArgs.join(" ")}`);
  const proc = execa(file, cmdArgs, {
    cwd,
    env,
    // A SIGTERM from cleanup() escalates to SIGKILL after this long.
    forceKillAfterDelay: 2000,
    reject: false,
    stderr: VERBOSE ? "inherit" : "pipe",
    stdout: VERBOSE && !opts?.captureStdout ? "inherit" : "pipe",
  });
  runningProcesses.add(proc);
  try {
    const result = await proc;
    return {
      exitCode: result.exitCode ?? 1,
      stderr: result.stderr ?? "",
      stdout: result.stdout ?? "",
    };
  } finally {
    runningProcesses.delete(proc);
  }
}

process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);

try {
  await main();
} catch (error: unknown) {
  console.error(`\n✗ ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
