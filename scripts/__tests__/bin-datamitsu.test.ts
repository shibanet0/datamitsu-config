import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect } from "vitest";

import { fixtureEnvironment } from "../../src/apps/test-support/env";

const wrapper = join(import.meta.dirname, "../../packages/datamitsu-config/bin/datamitsu.js");

test("keeps the wrapper's base configuration and records its own launcher", () => {
  const project = mkdtempSync(join(tmpdir(), "datamitsu-wrapper-"));
  try {
    const options = {
      cwd: project,
      encoding: "utf8" as const,
      env: fixtureEnvironment({
        DATAMITSU_CACHE_DIR: join(project, "cache"),
        DATAMITSU_DEV_MODE: undefined,
        DATAMITSU_NO_OCI: "1",
        DATAMITSU_OFFLINE: "1",
      }),
    };
    execFileSync("git", ["init", "--quiet"], options);
    const config = join(project, "fixture.config.js");
    writeFileSync(
      config,
      `globalThis.getMinVersion = () => "0.0.0";
globalThis.getConfig = (base) => ({
  name: base.name,
  version: "fixture",
  apps: {}, runtimes: {}, tools: {},
  sharedStorage: { baseLoaded: String(!!base.bundles?.agents_md?.files?.["agents-base.md"]) },
});
`,
    );
    const run = (...args: string[]) =>
      execFileSync(
        process.execPath,
        [wrapper, "--no-auto-config", "--config", config, ...args],
        options,
      );

    const shown = JSON.parse(run("config", "show")) as {
      name: string;
      sharedStorage: Record<string, string>;
    };
    expect(shown.name).toBe("shibanet0/datamitsu-config");
    expect(shown.sharedStorage.baseLoaded).toBe("true");

    for (const { expected, flags } of [
      { expected: "datamitsu", flags: [] },
      { expected: "explicit launcher", flags: ["--binary-command=explicit launcher"] },
    ]) {
      run(...flags, "init", "--quiet");
      const marker = JSON.parse(
        readFileSync(join(project, ".datamitsu", "launcher.json"), "utf8"),
      ) as {
        command: string;
      };
      expect(marker.command).toBe(expected);
    }
  } finally {
    rmSync(project, { force: true, recursive: true });
  }
});
