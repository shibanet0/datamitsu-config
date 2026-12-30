import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "vitest";

const ROOT = join(import.meta.dirname, "../..");

// Run the wrapper through Node, as a package manager does. This catches POSIX-only child
// process launches on Windows before they fail in a consumer's build.
test("runs the bundled tsc and passes arguments through", () => {
  const wrapper = join(ROOT, "packages/datamitsu-config/bin/tsc.js");
  const result = spawnSync(process.execPath, [wrapper, "--version"], { encoding: "utf8" });

  expect(result.error).toBeUndefined();
  expect(result.status).toBe(0);
  expect(result.stdout).toMatch(/^Version \d+\./);
});
