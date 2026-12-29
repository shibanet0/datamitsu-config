import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
  for (const file of ["datamitsu.config.ts", "package.json", "pnpm-workspace.yaml"]) {
    copyFileSync(join(ROOT, file), join(cwd, file));
  }
  return cwd;
};

const reconcile = (cwd: string) =>
  spawnSync(
    process.execPath,
    [
      join(ROOT, "packages/datamitsu-config/bin/datamitsu.js"),
      "--binary-command",
      "pnpm dm",
      "config",
      "reconcile",
      "--skip-fix",
    ],
    {
      cwd,
      encoding: "utf8",
      env: fixtureEnvironment({
        DATAMITSU_DEV_MODE: "true",
        DATAMITSU_PACKAGE_NAME: "./packages/datamitsu-config/dist",
      }),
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

  it("renders local tool configs without replacing a private workspace manifest", () => {
    const cwd = makeFixture();
    const child = join(cwd, "packages", "probe");
    mkdirSync(child, { recursive: true });
    const manifest = '{"name":"@datamitsu-build/probe","private":true,"type":"module"}\n';
    writeFileSync(join(child, "package.json"), manifest);
    writeFileSync(join(child, "index.ts"), "export const probe = true;\n");

    const result = reconcile(cwd);
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(join(child, "package.json"), "utf8")).toBe(manifest);
    const eslint = readFileSync(join(child, "eslint.config.mjs"), "utf8");
    const oxlint = readFileSync(join(child, "oxlint.config.mts"), "utf8");
    expect(eslint).toContain('"../../.datamitsu/eslint.config.mjs"');
    expect(eslint).toContain('"../../packages/datamitsu-config/dist/type-fest"');
    expect(oxlint).toContain('"../../.datamitsu/oxlint.config.js"');
    for (const content of [eslint, oxlint]) expect(content).toContain('"./package.json"');
    expect(readFileSync(join(child, "prettier.config.mjs"), "utf8")).toContain(
      '"../../.datamitsu/prettier.config.mjs"',
    );
    expect(readFileSync(join(child, "stylelint.config.mjs"), "utf8")).toContain(
      '"../../.datamitsu/stylelint.config.mjs"',
    );
  });

  it("keeps local Turbo tasks and carries through the core source-farm environment", () => {
    const cwd = makeFixture();
    const turboPath = join(cwd, "turbo.json");
    const build = { inputs: ["src/**"], outputs: ["dist/**"] };
    writeFileSync(
      turboPath,
      JSON.stringify({
        globalEnv: ["CI", "BUILD_TARGET"],
        globalPassThroughEnv: ["PROJECT_ENV"],
        tasks: { build },
      }),
    );

    const result = reconcile(cwd);
    expect(result.status, result.stderr).toBe(0);
    const rendered = readFileSync(turboPath, "utf8");
    const turbo = JSON.parse(rendered);
    expect(turbo.globalPassThroughEnv).toEqual(["DATAMITSU_FARM", "PROJECT_ENV"]);
    expect(turbo.globalEnv.toSorted()).toEqual(["BUILD_TARGET", "CI", "PORT", "TZ"]);
    expect(turbo.tasks.build).toEqual(build);

    // A previous reconcile can leave a build:lib definition from an older wrapper on disk.
    turbo.tasks["build:lib"] = { outputs: ["old-output/**"] };
    writeFileSync(turboPath, JSON.stringify(turbo));
    const repeated = reconcile(cwd);
    expect(repeated.status, repeated.stderr).toBe(0);
    expect(readFileSync(turboPath, "utf8")).toBe(rendered);
  });

  it("adds the repository Docker exceptions inside the nested Droast policy", () => {
    const cwd = makeFixture();
    const configPath = join(cwd, "datamitsu.config.ts");
    writeFileSync(
      configPath,
      readFileSync(configPath, "utf8").replace(
        "  ...config,\n",
        '  ...config,\n  ejectConfigs: ["droast"],\n',
      ),
    );
    writeFileSync(join(cwd, "Dockerfile"), "FROM scratch\n");
    writeFileSync(
      join(cwd, "droast.toml"),
      '[tool.droast]\n[[tool.droast.overrides]]\npaths = ["Dockerfile"]\nskip = ["DF033"]\n',
    );

    const result = reconcile(cwd);
    expect(result.status, result.stderr).toBe(0);
    const rendered = readFileSync(join(cwd, "droast.toml"), "utf8");
    expect(rendered).toMatch(/^\[tool\.droast\]\nfail-on = ['"]info['"]/m);
    expect(rendered.match(/^\[\[tool\.droast\.overrides\]\]$/gm)).toHaveLength(2);
    expect(rendered).not.toContain("[[overrides]]");
    expect(rendered).toContain("DF033");
    expect(rendered).toContain("DF022");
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
