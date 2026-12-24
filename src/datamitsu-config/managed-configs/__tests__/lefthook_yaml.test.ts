import { beforeAll, describe, expect, it } from "vitest";

import { lefthookYaml } from "../lefthook_yaml.js";

// The goja YAML/facts globals aren't available under vitest. Stub YAML with a
// JSON round-trip and facts with fixed identities so we can exercise the merge
// and read the rendered config back.
const render = (originalContent?: string, packageName = "datamitsu"): Record<string, any> => {
  (globalThis as Record<string, unknown>).facts = () => ({
    binaryCommand: "node bin/datamitsu.js",
    env: {},
    packageName,
  });
  const out = lefthookYaml.content!({ originalContent } as never);
  return JSON.parse(out as string) as Record<string, any>;
};

const preCommitCommands = (originalContent?: string): Record<string, any> =>
  render(originalContent)["pre-commit"].commands as Record<string, any>;

describe("lefthookYaml", () => {
  beforeAll(() => {
    (globalThis as Record<string, unknown>).YAML = {
      parse: (text: string) => (text ? JSON.parse(text) : undefined),
      stringify: (value: unknown) => JSON.stringify(value),
    };
  });

  it("sorts and validates the lefthook config via tools, not bespoke hook jobs", () => {
    // `lefthook-sort` (fix) and `lefthook-validate` (lint) live in toolsConfig,
    // so they run inside `datamitsu check` instead of as their own commands.
    const commands = preCommitCommands();
    expect(commands["sort-lefthook"]).toBeUndefined();
    expect(commands["lefthook-validate"]).toBeUndefined();
    expect(commands["datamitsu-check"].run).toBe("node bin/datamitsu.js check --file-scoped");
  });

  it("orders the fix band so init runs before ensure-configs and check", () => {
    const commands = preCommitCommands();
    const initP = commands["datamitsu-init"].priority as number;
    const ensureP = commands["datamitsu-ensure-configs"].priority as number;
    const checkP = commands["datamitsu-check"].priority as number;

    expect(initP).toBeLessThan(ensureP);
    expect(ensureP).toBeLessThan(checkP);
    // all sit in the fix band (10–90)
    expect(initP).toBeGreaterThanOrEqual(10);
    expect(checkP).toBeLessThanOrEqual(90);
  });

  it("provisions new monorepo subprojects before check via create-missing", () => {
    const commands = preCommitCommands();
    expect(commands["datamitsu-ensure-configs"]).toMatchObject({
      run: "node bin/datamitsu.js config reconcile --create-missing --no-verify-hash",
      stage_fixed: true,
    });
    const postCheckout = render()["post-checkout"].commands as Record<string, any>;
    expect(postCheckout["datamitsu-ensure-configs"]).toBeUndefined();
  });

  it("keeps hooks sequential so priority is honoured", () => {
    // lefthook ignores `priority` when `parallel: true`; these hooks must stay
    // sequential for the band ordering to mean anything.
    const config = render();
    expect(config["pre-commit"].parallel).toBe(false);
    expect(config["post-checkout"].parallel).toBe(false);
  });

  it("preserves pre-existing pre-commit commands when merging", () => {
    const existing = JSON.stringify({
      "pre-commit": { commands: { "my-custom": { priority: 5, run: "echo hi" } } },
    });
    const commands = preCommitCommands(existing);
    expect(commands["my-custom"]).toEqual({ priority: 5, run: "echo hi" });
    // and the managed jobs are still present alongside it
    expect(commands["datamitsu-check"]).toBeDefined();
    expect(commands["datamitsu-init"]).toBeDefined();
  });

  it("removes the obsolete post-checkout provisioning command but preserves custom commands", () => {
    const existing = JSON.stringify({
      "post-checkout": {
        commands: {
          "custom-ensure-configs": { run: "pnpm dm config reconcile --create-missing" },
          "datamitsu-ensure-configs": { run: "pnpm dm config reconcile --create-missing" },
          "other-ensure-configs": { run: "echo keep" },
          "restore state": { priority: 3, run: "echo restore {3}" },
        },
        parallel: false,
      },
    });
    const config = render(existing, "custom");
    const commands = config["post-checkout"].commands as Record<string, any>;
    expect(commands).not.toHaveProperty("datamitsu-ensure-configs");
    expect(commands).not.toHaveProperty("custom-ensure-configs");
    expect(commands["other-ensure-configs"]).toEqual({ run: "echo keep" });
    expect(config["pre-commit"].commands["custom-ensure-configs"].stage_fixed).toBe(true);
    expect(commands["restore state"]).toEqual({ priority: 3, run: "echo restore {3}" });
    expect(commands["install deps"]).toBeDefined();
    expect(commands["init custom"]).toBeDefined();
    expect(config["post-checkout"].parallel).toBe(false);
  });

  it("keeps rendering stable when applied to its own output", () => {
    const existing = JSON.stringify({
      "post-checkout": { commands: { "restore state": { priority: 3, run: "echo restore" } } },
      "pre-commit": { commands: { "my-custom": { priority: 5, run: "echo hi" } } },
    });
    const once = render(existing);
    const twice = render(JSON.stringify(once));
    expect(twice).toEqual(once);
  });
});
