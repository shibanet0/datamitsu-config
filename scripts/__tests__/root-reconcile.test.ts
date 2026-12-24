import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { fixtureEnvironment } from "../../src/apps/test-support/env.js";

const ROOT = join(import.meta.dirname, "../..");
const fixtures: string[] = [];

const makeFixture = () => {
  const cwd = mkdtempSync(join(tmpdir(), "root-reconcile-"));
  fixtures.push(cwd);
  execFileSync("git", ["init", "--quiet", cwd], { env: fixtureEnvironment() });
  for (const file of [
    "datamitsu.config.ts",
    "droast.toml",
    "package.json",
    "pnpm-workspace.yaml",
  ]) {
    copyFileSync(join(ROOT, file), join(cwd, file));
  }
  return cwd;
};

const reconcile = (cwd: string) =>
  spawnSync(
    process.execPath,
    [
      join(ROOT, "bin/datamitsu.js"),
      "--binary-command",
      "pnpm dm",
      "config",
      "reconcile",
      "--skip-fix",
    ],
    {
      cwd,
      encoding: "utf8",
      env: fixtureEnvironment({ DATAMITSU_DEV_MODE: "true", DATAMITSU_PACKAGE_NAME: "./dist" }),
    },
  );

afterEach(() => {
  for (const fixture of fixtures.splice(0)) rmSync(fixture, { force: true, recursive: true });
});

describe("root managed manifest", () => {
  it("keeps the public Node floor when reconciling the development checkout", () => {
    const cwd = makeFixture();
    const manifestPath = join(cwd, "package.json");
    const original = JSON.parse(readFileSync(manifestPath, "utf8"));
    expect(original.engines.node).toBe(">=22.12.0");

    const result = reconcile(cwd);
    expect(result.status, result.stderr).toBe(0);
    const rendered = JSON.parse(readFileSync(manifestPath, "utf8"));
    expect(rendered.engines.node).toBe(original.engines.node);
    expect(rendered.devEngines).toEqual(original.devEngines);
  });

  it("rejects incoming changes before replacing the root manifest or workspace", () => {
    const cwd = makeFixture();
    const manifestPath = join(cwd, "package.json");
    const workspacePath = join(cwd, "pnpm-workspace.yaml");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    manifest.scripts["probe"] = "node --version";
    const changedManifest = JSON.stringify(manifest, null, 2) + "\n";
    const changedWorkspace = readFileSync(workspacePath, "utf8").replace(
      "  caniuse-lite:",
      "  sample-package: 1.0.0\n  caniuse-lite:",
    );
    writeFileSync(manifestPath, changedManifest);
    writeFileSync(workspacePath, changedWorkspace);

    const result = reconcile(cwd);
    expect(result.status, result.stderr).toBe(1);
    expect(result.stderr).toContain("chain-hash verification failed for 2 config file(s)");
    expect(result.stderr).toContain('"probe": "node --version"');
    expect(result.stderr).toContain("sample-package: 1.0.0");
    expect(readFileSync(manifestPath, "utf8")).toBe(changedManifest);
    expect(readFileSync(workspacePath, "utf8")).toBe(changedWorkspace);
  });
});
