import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const WORKFLOW_DIR = join(import.meta.dirname, "../../.github/workflows");

const files = readdirSync(WORKFLOW_DIR).filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"));

describe("workflow CI guards", () => {
  for (const file of files) {
    const content = readFileSync(join(WORKFLOW_DIR, file), "utf8");

    // Regression guard: `pnpm exec datamitsu` resolves the global binary and
    // skips `--before-config`, which silently changes the resolved config (and
    // thus the configHash used to seed the store), breaking offline `exec`.
    // The wrappers `pnpm dm` and `node packages/datamitsu-config/bin/datamitsu.js` always pass it.
    it(`${file}: no bare 'pnpm exec datamitsu'`, () => {
      const matches = [...content.matchAll(/pnpm exec datamitsu\b/g)];
      expect(
        matches,
        `Found ${matches.length} bare 'pnpm exec datamitsu' in ${file}. ` +
          `Use 'pnpm dm' or 'node packages/datamitsu-config/bin/datamitsu.js' so --before-config is always passed.`,
      ).toHaveLength(0);
    });
  }

  it("selects the version before the producer build and does not install in the npm publisher", () => {
    const release = readFileSync(join(WORKFLOW_DIR, "release.yml"), "utf8");
    const build = release.slice(
      release.indexOf("  build:"),
      release.indexOf("  determine-release-type:"),
    );
    const publishNpm = release.slice(
      release.indexOf("  publish-npm:"),
      release.indexOf("  publish-oci-bundle:"),
    );

    const selection = build.indexOf("scripts/select-release-version.mjs");
    const setup = build.indexOf("uses: ./.github/actions/setup-environment");
    expect(selection).toBeGreaterThanOrEqual(0);
    expect(setup).toBeGreaterThan(selection);
    expect(publishNpm).not.toContain("scripts/select-release-version.mjs");
    expect(publishNpm).toContain('install-dependencies: "false"');
  });

  it("found at least one workflow to scan", () => {
    expect(files.length).toBeGreaterThan(0);
  });
});
