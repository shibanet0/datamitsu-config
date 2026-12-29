import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { validate } from "../contract.js";

const fixture = () =>
  JSON.parse(
    readFileSync(
      new URL(
        "../../../../resources/ai/skills-chunks/release-pipelines/references/example-composite.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );

describe("release ledger checkpoints", () => {
  it("keeps a definitive rejection distinct from a timeout on reload", () => {
    const { expected, preparation, records } = fixture();
    const open = records.slice(0, 3);
    const intent = open[2];
    const decision = "2".repeat(64);
    const proof = {
      coordinate: expected.targets[0].coordinate,
      payload: intent.after,
      result: "publication-rejected",
      seal: expected.seal,
      seq: intent.seq,
      target: intent.target,
    };
    const journal = [...open, { ...intent, observation: { decision }, phase: "rejected", seq: 4 }];
    const proofs = new Map([[decision, proof]]);
    expect(validate(expected, preparation, open, proofs).recovery).toBe("inspect-before-retry");
    expect(validate(expected, preparation, journal, proofs)).toMatchObject({
      pending: [],
      published: [],
      recovery: "publication-rejected",
      rejected: [intent.target],
    });
    expect(() => validate(expected, preparation, journal)).toThrow("unverified");
    expect(() =>
      validate(expected, preparation, journal, new Map([[decision, { ...proof, seq: 1 }]])),
    ).toThrow("unverified");
    expect(() =>
      validate(expected, preparation, [...journal, { ...intent, seq: 5 }], proofs),
    ).toThrow();
  });
  it("inspects lost responses, finalizes before publish and then needs only promotion", () => {
    const { expected, preparation, records } = fixture();
    const decide = (count: number) =>
      validate(expected, preparation, records.slice(0, count)).recovery;
    expect([0, 1, 2, 3, 4, 5, 6].map(decide)).toEqual([
      "finalize-missing",
      "inspect-before-retry",
      "publish-missing",
      "inspect-before-retry",
      "publish-missing",
      "inspect-before-retry",
      "promotion-only",
    ]);
    const promotion = { ...records[3], operation: "promote", phase: "intent", seq: 7 };
    expect(
      validate(expected, preparation, [
        ...records,
        promotion,
        { ...promotion, phase: "receipt", seq: 8 },
      ]).promoted,
    ).toEqual(["sdk-npm"]);
    expect(() =>
      validate(expected, preparation, [...records.slice(0, 4), { ...promotion, seq: 5 }]),
    ).toThrow("group");
  });
  it("closes a lost promotion response without claiming the superseded channel", () => {
    const { expected, preparation, records } = fixture();
    const intent = { ...records[3], operation: "promote", phase: "intent", seq: 7 };
    const journal = [...records, intent];
    expect(validate(expected, preparation, journal).recovery).toBe("inspect-before-retry");
    const observation = {
      channel: expected.targets[0].channel,
      decision: "2".repeat(64),
      seal: "1".repeat(64),
    };
    const resolution = {
      ...intent,
      after: "3".repeat(64),
      observation,
      phase: "superseded",
      seq: 8,
    };
    journal.push(resolution);
    expect(() => validate(expected, preparation, journal)).toThrow("unverified supersession");
    const proofs = new Map([
      [
        observation.decision,
        {
          candidate: expected.seal,
          channel: observation.channel,
          digest: resolution.after,
          incumbent: observation.seal,
          result: "retain-newer",
          target: intent.target,
        },
      ],
    ]);
    expect(validate(expected, preparation, journal, proofs)).toMatchObject({
      pending: [],
      promoted: [],
      recovery: "promotion-only",
      superseded: ["sdk-npm"],
    });
    const retained = { ...resolution, before: resolution.after, phase: "retained", seq: 7 };
    const next = { ...records[5], operation: "promote", phase: "intent", seq: 8 };
    expect(
      validate(
        expected,
        preparation,
        [...records, retained, next, { ...next, phase: "receipt", seq: 9 }],
        proofs,
      ),
    ).toMatchObject({
      pending: [],
      promoted: [next.target],
      recovery: "complete",
      retained: [intent.target],
      superseded: [],
    });
    expect(() => validate(expected, preparation, [...records, retained])).toThrow("unverified");
    expect(() =>
      validate(expected, preparation, [...records, { ...retained, before: null }], proofs),
    ).toThrow("digest mismatch");
    expect(() =>
      validate(expected, preparation, [...records, intent, { ...retained, seq: 8 }], proofs),
    ).toThrow("unmatched");
    const other = { ...records[5], operation: "promote", phase: "intent", seq: 9 };
    expect(
      validate(
        expected,
        preparation,
        [...journal, other, { ...other, phase: "receipt", seq: 10 }],
        proofs,
      ),
    ).toMatchObject({ promoted: ["cli-oci"], recovery: "complete", superseded: ["sdk-npm"] });
    expect(() =>
      validate(expected, preparation, [...journal, { ...intent, seq: 9 }], proofs),
    ).toThrow("invalid group promotion");
  });
  it("does not accept unsigned bytes after finalization or a receipt without its intent", () => {
    const { expected, preparation, records } = fixture();
    const bad = { ...records[3], after: preparation.artifacts[0].unsigned };
    expect(() => validate(expected, preparation, [...records.slice(0, 3), bad])).toThrow(
      "finalized",
    );
    expect(() =>
      validate(expected, preparation, [...records.slice(0, 2), { ...records[3], seq: 3 }]),
    ).toThrow("unmatched");
  });
  it("binds each output to its authenticated producer, not to the preparation run", () => {
    const { expected, preparation } = fixture();
    expected.producers["cli-oci"].run = "43";
    const checkRun = (run: string) => {
      preparation.artifacts.find(
        (a: { target: { id: string } }) => a.target.id === "cli-oci",
      ).producer.run = run;
      // Seal each candidate independently so the negative case reaches the producer check.
      const bytes = JSON.stringify(preparation, (_key, value) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? Object.fromEntries(
              Object.keys(value)
                .sort()
                .map((key) => [key, value[key]]),
            )
          : value,
      );
      return validate(
        { ...expected, seal: createHash("sha256").update(bytes).digest("hex") },
        preparation,
        [],
      );
    };
    expect(checkRun("43").recovery).toBe("finalize-missing");
    expect(() => checkRun("44")).toThrow("wrong producer");
  });
  it("rejects product-selected destinations, tampered seal and unbound producers", () => {
    const { expected, preparation, records } = fixture();
    const plan = structuredClone(expected);
    plan.targets[0].channel = "npm.example/sdk@latest";
    expect(() => validate(plan, preparation, records)).toThrow("output");
    const missing = structuredClone(preparation);
    missing.artifacts.pop();
    expect(() => validate(expected, missing, records)).toThrow("seal");
    expect(expected.producers["sdk-npm"].attempt).toBe(1);
    expect(expected.producers["cli-oci"].attempt).toBe(2);
    expect(validate(expected, preparation, records).recovery).toBe("promotion-only");
    for (const target of ["sdk-npm", "cli-oci"]) {
      const wrongAttempt = structuredClone(expected);
      wrongAttempt.producers[target].attempt++;
      expect(() => validate(wrongAttempt, preparation, records)).toThrow("producer");
    }
  });
});
