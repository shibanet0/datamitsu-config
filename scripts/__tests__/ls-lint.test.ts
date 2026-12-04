import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parse, stringify } from "yaml";

import { lsLintYml } from "../../src/datamitsu-config/managed-configs/_ls_lint_yml";

const read = (file: string) =>
  parse(readFileSync(new URL(`../../${file}`, import.meta.url), "utf8"));

describe("repository naming-lint adoption", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("enables ls-lint and preserves its operations", async () => {
    vi.stubGlobal("getConfig", undefined);
    vi.stubGlobal("getMinVersion", undefined);
    await import("../../datamitsu.config");
    const inheritedLsLint = {
      operations: { lint: { args: ["-config", "managed.yml"] } },
      skip: true,
    };
    const result = globalThis.getConfig!({
      tools: {
        "ls-lint": inheritedLsLint,
        other: { operations: {}, skip: true },
      },
    });
    expect(result.tools!["ls-lint"]).toEqual({ ...inheritedLsLint, skip: false });
    expect(result.tools!.other).toEqual({ operations: {}, skip: true });
  });

  it("leaves directory names to the managed ls-lint base", () => {
    expect(read(".ls-lint.yml")).toEqual({ ignore: ["dist-inline-eslint-config"], ls: {} });
  });

  it("preserves the repository directory exclusions on reconcile", () => {
    vi.stubGlobal("YAML", { parse, stringify });
    const onDisk = readFileSync(new URL("../../.ls-lint.yml", import.meta.url), "utf8");
    expect(parse(lsLintYml.content!({ originalContent: onDisk } as never))).toEqual(parse(onDisk));
  });
});
