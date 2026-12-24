import { createHash } from "node:crypto";

interface Artifact extends UnknownRecord {
  blobs: string[];
  manifests: string[];
  producer: Producer;
  target: Target;
  transport: string;
  unsigned: string;
}
interface Identity extends UnknownRecord {
  attempt: number;
  epoch: string;
  event: string;
  group: string;
  mode: string;
  number: number;
  owner: string;
  productSha: string;
  publisher: string;
  repository: string;
  run: string;
  tag: null | string;
  time: string;
  versions: Record<string, string>;
  workflow: string;
}
interface LedgerRecord extends UnknownRecord {
  after: null | string;
  before: null | string;
  executor: string;
  observation?: UnknownRecord;
  operation: string;
  phase: string;
  schema: number;
  seal: string;
  seq: number;
  target: string;
}
interface Producer extends UnknownRecord {
  artifact: string;
  attempt: number;
  run: string;
}
interface Target extends UnknownRecord {
  channel: null | string;
  coordinate: null | string;
  finalize: boolean;
  id: string;
  kind: string;
  platform: string;
  product: string;
  version: string;
}
type UnknownRecord = Record<string, unknown>;
// Trusted JSON inputs only. This interpreter returns a checkpoint, never write permission.
function check(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error(reason);
}
function keys(o: unknown, fields: string): asserts o is UnknownRecord {
  check(
    o &&
      typeof o === "object" &&
      !Array.isArray(o) &&
      Object.keys(o).sort().join(" ") === fields.split(" ").sort().join(" "),
    "unexpected record shape",
  );
}
const name = (x: unknown): x is string =>
  typeof x === "string" && /^[A-Za-z0-9@][A-Za-z0-9@.:/_-]*$/u.test(x);
const hash = (x: unknown): x is string => typeof x === "string" && /^[a-f0-9]{64}$/u.test(x);
const git = (x: unknown): x is string =>
  typeof x === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/u.test(x);
const nat = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) > 0;
const utc = (x: unknown): x is string =>
  typeof x === "string" && Number.isFinite(Date.parse(x)) && new Date(x).toISOString() === x;
const canonical = (x: unknown): string =>
  Array.isArray(x)
    ? "[" + x.map(canonical).join(",") + "]"
    : x && typeof x === "object"
      ? "{" +
        Object.keys(x)
          .sort()
          .map((k) => JSON.stringify(k) + ":" + canonical((x as UnknownRecord)[k]))
          .join(",") +
        "}"
      : JSON.stringify(x);
const same = (a: unknown, b: unknown): boolean => canonical(a) === canonical(b);
const unique = (a: unknown): a is unknown[] => Array.isArray(a) && new Set(a).size === a.length;
export function validate(
  expected: unknown,
  preparation: unknown,
  records: unknown,
  verifiedDecisions: Map<string, unknown> = new Map(),
): {
  pending: string[];
  promoted: string[];
  published: string[];
  recovery: string;
  rejected: string[];
  retained: string[];
  superseded: string[];
} {
  keys(expected, "identity targets producers seal locator");
  keys(preparation, "schema identity artifacts");
  check(objectRecord(expected) && objectRecord(preparation), "unexpected record shape");
  check(objectRecord(expected.identity), "unexpected record shape");
  decodeIdentity(expected.identity);
  check(
    Array.isArray(expected.targets) &&
      expected.targets.length &&
      Array.isArray(preparation.artifacts),
    "empty plan",
  );
  const targets = expected.targets as unknown[];
  check(
    objectRecord(expected.producers) && objectRecord(preparation.identity),
    "unexpected record shape",
  );
  check(preparation.artifacts.every(objectRecord), "unexpected record shape");
  check(
    preparation.schema === 1 && name(expected.locator) && hash(expected.seal),
    "unknown schema or locator",
  );
  check(
    createHash("sha256").update(canonical(preparation)).digest("hex") === expected.seal,
    "seal mismatch",
  );
  const i = expected.identity;
  decodeIdentity(preparation.identity);
  check(
    [i.repository, i.group, i.owner, i.epoch, i.run].every(name) &&
      [i.workflow, i.publisher, i.productSha].every(git) &&
      nat(i.number) &&
      nat(i.attempt) &&
      utc(i.time),
    "invalid identity",
  );
  check(
    ["push", "workflow_dispatch"].includes(i.event) &&
      ["prerelease", "stable", "unstable", "verify"].includes(i.mode),
    "unsupported route",
  );
  check(
    i.event === "push"
      ? ["prerelease", "stable"].includes(i.mode) && name(i.tag)
      : i.mode !== "stable" && i.tag === null,
    "invalid route",
  );
  check(same(i, preparation.identity), "producer identity mismatch");
  check(
    objectRecord(i.versions) &&
      Object.keys(i.versions).length &&
      Object.entries(i.versions).every(([p, v]) => name(p) && name(v)),
    "invalid product versions",
  );
  check(expected.targets.length, "empty plan");
  const plans = new Map<string, Target>();
  const coordinates = new Set<string>();
  const channels = new Set<string>();
  for (const rawTarget of targets) {
    decodeTarget(rawTarget);
    const t = rawTarget;
    check(
      [t.id, t.product, t.platform, t.version].every(name) &&
        ["file", "oci"].includes(t.kind) &&
        typeof t.finalize === "boolean" &&
        Object.hasOwn(i.versions, t.product),
      "invalid target",
    );
    check(
      i.mode === "verify"
        ? t.coordinate === null && t.channel === null && !t.finalize
        : name(t.coordinate) && (t.channel === null || name(t.channel)),
      "invalid destination",
    );
    check(
      !plans.has(t.id) &&
        (!t.coordinate || !coordinates.has(t.coordinate)) &&
        (!t.channel || !channels.has(t.channel)),
      "duplicate target or destination",
    );
    if (t.coordinate) coordinates.add(t.coordinate);
    if (t.channel) channels.add(t.channel);
    plans.set(t.id, t);
  }
  check(
    [...coordinates].every((c) => !channels.has(c)) &&
      Object.keys(i.versions).every((p) =>
        targets.some((rawTarget: unknown) => {
          check(objectRecord(rawTarget), "unexpected record shape");
          return rawTarget.product === p;
        }),
      ),
    "incomplete or colliding plan",
  );
  keys(expected.producers, [...plans.keys()].join(" "));
  const artifacts = new Map<string, Artifact>();
  const final = new Map<string, string>();
  const published = new Set<string>();
  const promoted = new Set<string>();
  const pending = new Map<string, LedgerRecord>();
  const rejected = new Set<string>();
  const retained = new Set<string>();
  const superseded = new Set<string>();
  for (const rawArtifact of preparation.artifacts) {
    decodeArtifact(rawArtifact);
    const a = rawArtifact;
    check(objectRecord(a.target) && objectRecord(a.producer), "unexpected record shape");
    const targetId = a.target.id;
    const t = typeof targetId === "string" ? plans.get(targetId) : undefined;
    check(
      t && same(t, a.target) && !artifacts.has(t.id),
      "unexpected, missing or duplicate output",
    );
    decodeProducer(a.producer);
    check(
      name(a.producer.run) &&
        nat(a.producer.attempt) &&
        name(a.producer.artifact) &&
        same(a.producer, expected.producers[t.id]),
      "wrong producer",
    );
    check(
      hash(a.transport) &&
        hash(a.unsigned) &&
        [a.manifests, a.blobs].every((ds: unknown) => unique(ds) && ds.every(hash)),
      "invalid digest",
    );
    check(
      t.kind === "oci"
        ? a.manifests.length > 0 && a.blobs.length > 0 && !t.finalize
        : !a.manifests.length && !a.blobs.length,
      "invalid OCI graph",
    );
    artifacts.set(t.id, a);
    if (!t.finalize) final.set(t.id, a.unsigned);
  }
  check(artifacts.size === plans.size, "missing artifact");
  check(
    Array.isArray(records) && (!records.length || i.mode !== "verify"),
    "verify forbids writes",
  );
  for (const [n, rawRecord] of records.entries()) {
    decodeLedgerRecord(rawRecord);
    const r = rawRecord;
    const firstRead = r.phase === "retained";
    const displaced = r.phase === "superseded" || firstRead;
    const refusal = r.phase === "rejected";
    const t = plans.get(r.target);
    const k = r.operation + ":" + r.target;
    check(
      r.schema === 1 && r.seq === n + 1 && r.seal === expected.seal && t && name(r.executor),
      "unbound ledger record",
    );
    check(
      ["finalize", "promote", "publish"].includes(r.operation) &&
        (["intent", "receipt"].includes(r.phase) ||
          (displaced && r.operation === "promote") ||
          (refusal && r.operation === "publish")),
      "unknown transition",
    );
    const intent = r.phase === "intent";
    const prior = pending.get(k);
    check(intent || firstRead ? !prior : prior && prior.before === r.before, "unmatched operation");
    if (r.operation === "finalize") {
      check(
        t.finalize &&
          !final.has(t.id) &&
          r.before === artifacts.get(t.id)?.unsigned &&
          (intent ? r.after === null : hash(r.after)),
        "invalid finalization",
      );
      if (!intent && typeof r.after === "string") final.set(t.id, r.after);
    } else if (r.operation === "publish") {
      check(
        !rejected.has(t.id) &&
          !published.has(t.id) &&
          final.has(t.id) &&
          r.before === null &&
          r.after === final.get(t.id),
        "publication must use finalized bytes",
      );
      if (refusal) {
        keys(r.observation, "decision");
        const decision = r.observation.decision;
        check(prior && hash(decision), "invalid publication rejection");
        const proof = verifiedDecisions.get(decision);
        check(
          proof &&
            same(proof, {
              coordinate: t.coordinate,
              payload: r.after,
              result: "publication-rejected",
              seal: r.seal,
              seq: prior.seq,
              target: t.id,
            }),
          "unverified publication rejection",
        );
        rejected.add(t.id);
      } else if (!intent) published.add(t.id);
    } else {
      check(
        t.channel &&
          published.size === plans.size &&
          !promoted.has(t.id) &&
          !superseded.has(t.id) &&
          !retained.has(t.id) &&
          (r.before === null || hash(r.before)),
        "invalid group promotion",
      );
      if (displaced) {
        check(!firstRead || r.before === r.after, "retained digest mismatch");
        check(objectRecord(r.observation), "unexpected record shape");
        keys(r.observation, "channel seal decision");
        const { channel, decision, seal } = r.observation;
        check(
          channel === t.channel && hash(seal) && seal !== r.seal && hash(decision) && hash(r.after),
          "invalid pointer observation",
        );
        const proof = verifiedDecisions.get(decision as string);
        check(
          proof &&
            same(proof, {
              candidate: r.seal,
              channel,
              digest: r.after,
              incumbent: seal,
              result: "retain-newer",
              target: t.id,
            }),
          "unverified supersession",
        );
        (firstRead ? retained : superseded).add(t.id);
      } else {
        check(r.after === final.get(t.id), "invalid group promotion");
        if (!intent) promoted.add(t.id);
      }
    }
    if (intent) pending.set(k, r);
    else pending.delete(k);
  }
  const recovery =
    i.mode === "verify"
      ? "verified-only"
      : rejected.size
        ? "publication-rejected"
        : pending.size
          ? "inspect-before-retry"
          : final.size < plans.size
            ? "finalize-missing"
            : published.size < plans.size
              ? "publish-missing"
              : promoted.size + superseded.size + retained.size < channels.size
                ? "promotion-only"
                : "complete";
  return {
    pending: [...pending.keys()],
    promoted: [...promoted],
    published: [...published],
    recovery,
    rejected: [...rejected],
    retained: [...retained],
    superseded: [...superseded],
  };
}
function decodeArtifact(value: unknown): asserts value is Artifact {
  keys(value, "target producer transport unsigned manifests blobs");
}
function decodeIdentity(value: unknown): asserts value is Identity {
  keys(
    value,
    "repository group event mode tag productSha workflow publisher owner epoch number run attempt time versions",
  );
}
function decodeLedgerRecord(value: unknown): asserts value is LedgerRecord {
  check(objectRecord(value), "unexpected record shape");
  keys(
    value,
    "schema seq seal target operation phase executor before after" +
      (["rejected", "retained", "superseded"].includes(String(value.phase)) ? " observation" : ""),
  );
}
function decodeProducer(value: unknown): asserts value is Producer {
  keys(value, "run attempt artifact");
}
function decodeTarget(value: unknown): asserts value is Target {
  keys(value, "id product platform kind version coordinate channel finalize");
}
function objectRecord(value: unknown): value is UnknownRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
