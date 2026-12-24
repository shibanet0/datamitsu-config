import { describe, expect, it } from "vitest";

import { ciGate, compareOrder, select } from "../profiles.js";

const profile = {
  dependencies: { api: ["shared"], cli: ["shared"], sdk: [], shared: [] },
  products: {
    api: { group: "api", unstable: ["oci"] },
    cli: { group: "tools", unstable: [] },
    sdk: { group: "tools", unstable: ["npm"] },
  },
  tagGrammars: { api: /^api\/v2\.3\.0$/, tools: /^tools\/v2\.3\.0$/ },
};
describe("offline decisions for a pinned release profile", () => {
  it("selects the tag owner; build dependencies do not acquire release rights", () => {
    expect(select(profile, { kind: "tag", tag: "api/v2.3.0" })).toEqual({
      build: ["api", "shared"],
      release: ["api"],
    });
    expect(select(profile, { kind: "tag", tag: "tools/v2.3.0" })).toEqual({
      build: ["cli", "sdk", "shared"],
      release: ["cli", "sdk"],
    });
    expect(() => select(profile, { kind: "tag", tag: "sdk/v2.3.0" })).toThrow("owner");
    expect(
      select(profile, { kind: "tag", tag: "auto-prerelease/tools/2.3.0-pre.1" }).release,
    ).toEqual([]);
    expect(select(profile, { kind: "manual", mode: "verify" }).release).toEqual([
      "api",
      "cli",
      "sdk",
    ]);
    expect(() => select(profile, { kind: "manual", mode: "unstable" })).toThrow(
      "unsupported release set",
    );
  });
  const common = {
    attempt: 2,
    event: "pull_request",
    name: "test",
    outputs: ["archive"],
    run: "42",
    source: "GitHub Actions",
    suite: "s1",
    target: "node",
    testedSha: "a".repeat(40),
    workflow: "ci.yml",
  };
  const cells = ["package-a", "package-b"].map((product) => ({ ...common, product }));
  const plan = { cells, complete: true, noOpReason: null, status: "success" };
  const green = cells.map((cell) => ({
    ...cell,
    conclusion: "success",
    outputs: {
      archive: {
        artifact: cell.product,
        attempt: cell.attempt,
        digest: "e".repeat(64),
        run: cell.run,
      },
    },
  }));
  it("requires both products even when their checks have identical names", () => {
    expect(ciGate(plan, green)).toBe(true);
    expect(ciGate(plan, green.slice(0, 1))).toBe(false);
  });
  it("checks the tested revision, producer, qualified cell and required output", () => {
    for (const patch of [
      { target: "browser" },
      { product: "other" },
      { workflow: "other.yml" },
      { source: "other" },
      { event: "push" },
      { suite: "s2" },
      { testedSha: "b".repeat(40) },
      { run: "43" },
      { attempt: 1 },
      { conclusion: "skipped" },
      { outputs: {} },
      { outputs: { archive: { ...green[1]!.outputs.archive, run: "43" } } },
    ]) {
      expect(ciGate(plan, [green[0], { ...green[1], ...patch }])).toBe(false);
    }
  });
  it("rejects ambiguous results and duplicate expected keys", () => {
    expect(ciGate(plan, [...green, { ...green[0], conclusion: "failure" }])).toBe(false);
    expect(ciGate({ ...plan, cells: [cells[0], cells[0]] }, [green[0]])).toBe(false);
  });
  it("accepts a documented no-op only after complete successful planning", () => {
    const noop = {
      ...plan,
      cells: [],
      noOpReason: "Only documentation changed; complete path coverage",
    };
    expect(ciGate(noop, [])).toBe(true);
    expect(ciGate({ ...noop, complete: false }, [])).toBe(false);
    expect(ciGate({ ...noop, status: "failure" }, [])).toBe(false);
    expect(ciGate({ ...noop, noOpReason: null }, [])).toBe(false);
  });
  it("a later recovery cannot advance an older preparation or compare different epochs", () => {
    const current = { epoch: 1, initialAttempt: 1, number: 19, owner: "Release" };
    expect(compareOrder({ ...current, initialAttempt: 3, number: 18 }, current)).toBe("retain");
    expect(compareOrder({ ...current, epoch: 2, number: 20 }, current)).toBe("hold");
    expect(compareOrder({ ...current, number: 20 }, current)).toBe("advance");
  });
});
