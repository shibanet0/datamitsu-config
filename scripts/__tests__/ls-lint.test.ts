import { afterEach, describe, expect, it, vi } from "vitest";
import { parse, stringify } from "yaml";

import { lsLintYml } from "../../src/datamitsu-config/managed-configs/_ls_lint_yml";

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

  it("preserves the repository directory exclusions on reconcile", () => {
    vi.stubGlobal("YAML", { parse, stringify });
    const config = { ignore: ["vendor-tools"], ls: {} };
    const result = lsLintYml.content!({ originalContent: stringify(config) } as never);
    expect(parse(result)).toEqual(config);
  });
});
