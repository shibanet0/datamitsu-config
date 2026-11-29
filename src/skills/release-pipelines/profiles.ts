type Event = { kind: unknown; mode?: unknown; tag?: unknown };
type Product = { group?: unknown; requiredUnstable?: unknown; unstable?: unknown };
type Profile = {
  dependencies: Record<string, string[]>;
  products: Record<string, Product>;
  tagGrammars: Record<string, RegExp>;
};
// profile and plan are defined by the pinned control revision. The caller verifies observed authenticity.
type Value = Record<string, unknown>;

export function select(profile: Profile, event: Event) {
  const products = Object.keys(profile.products);
  let release: string[];
  if (event.kind === "manual") release = products;
  else if (event.kind === "tag") {
    if (typeof event.tag !== "string") throw new Error("unknown event");
    if (event.tag.startsWith("auto-prerelease/")) return { build: [], release: [] };
    const owners = Object.entries(profile.tagGrammars).filter(([, regex]) =>
      regex.test(event.tag as string),
    );
    if (owners.length !== 1) throw new Error("no unique tag owner");
    const owner = owners[0]?.[0];
    if (owner === undefined) throw new Error("no unique tag owner");
    release = products.filter((p) => (profile.products[p]?.group ?? p) === owner);
  } else throw new Error("unknown event");
  if (!release.length) throw new Error("empty release set");
  if (event.mode === "unstable") {
    for (const p of release) {
      const product = profile.products[p];
      if (!product) throw new Error("unsupported release set");
      const unstable = product.unstable;
      const requiredUnstable = product.requiredUnstable;
      if (!Array.isArray(unstable) || !unstable.length) throw new Error("unsupported release set");
      if (
        Object.hasOwn(product, "requiredUnstable") &&
        (!Array.isArray(requiredUnstable) ||
          Array.from(requiredUnstable).some((dest) => !nonempty(dest) || !unstable.includes(dest)))
      ) {
        throw new Error("missing required unstable destination");
      }
    }
  }
  const build = new Set(release);
  const pending = [...release];
  let index = 0;
  while (index < pending.length) {
    const component = pending[index];
    index += 1;
    if (!component || !Object.hasOwn(profile.dependencies, component))
      throw new Error("unknown build component");
    for (const dependency of profile.dependencies[component] ?? []) {
      if (!build.has(dependency)) {
        build.add(dependency);
        pending.push(dependency);
      }
    }
  }
  return { build: [...build], release };
}

const nonempty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const record = (value: unknown): value is Value =>
  value !== null &&
  typeof value === "object" &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const origin = [
  "product",
  "name",
  "target",
  "workflow",
  "event",
  "source",
  "suite",
  "testedSha",
  "run",
];
const cellKey = (cell: Value) => JSON.stringify([cell.product, cell.name, cell.target]);

export function ciGate(plan: unknown, observed: unknown) {
  if (
    !record(plan) ||
    plan.status !== "success" ||
    plan.complete !== true ||
    !Array.isArray(plan.cells) ||
    !Array.isArray(observed) ||
    observed.length !== plan.cells.length
  )
    return false;
  if (!plan.cells.length) return nonempty(plan.noOpReason);
  if (plan.noOpReason !== null) return false;
  const pending = new Map<string, Value>();
  for (const cell of plan.cells) {
    if (!validCell(cell) || !Array.isArray(cell.outputs)) return false;
    const outputs: unknown[] = cell.outputs;
    const names = new Set(outputs);
    if (names.size !== outputs.length || ![...names].every(nonempty)) return false;
    const key = cellKey(cell);
    if (pending.has(key)) return false;
    pending.set(key, cell);
  }
  for (const row of observed) {
    if (!validCell(row) || row.conclusion !== "success" || !record(row.outputs)) return false;
    const key = cellKey(row);
    const cell = pending.get(key);
    if (!cell || origin.some((field) => row[field] !== cell[field]) || row.attempt !== cell.attempt)
      return false;
    const outputs = cell.outputs;
    if (
      !Array.isArray(outputs) ||
      outputs.some((name) => !Object.hasOwn(row.outputs as object, name as PropertyKey))
    )
      return false;
    for (const [name, proof] of Object.entries(row.outputs)) {
      if (
        !nonempty(name) ||
        !record(proof) ||
        proof.run !== cell.run ||
        proof.attempt !== cell.attempt ||
        !nonempty(proof.artifact) ||
        !nonempty(proof.digest)
      )
        return false;
    }
    pending.delete(key);
  }
  return pending.size === 0;
}

// Compare two authenticated orders under the actual pointer lock. No absence/unknown inference.
export function compareOrder(candidate: unknown, incumbent: unknown) {
  if (
    !record(candidate) ||
    !record(incumbent) ||
    !candidate.owner ||
    !candidate.epoch ||
    candidate.owner !== incumbent.owner ||
    candidate.epoch !== incumbent.epoch
  )
    return "hold";
  for (const key of ["number", "initialAttempt"]) {
    if (
      [candidate[key], incumbent[key]].some(
        (n) => typeof n !== "number" || !Number.isSafeInteger(n) || n <= 0,
      )
    )
      return "hold";
  }
  const delta =
    (candidate.number as number) - (incumbent.number as number) ||
    (candidate.initialAttempt as number) - (incumbent.initialAttempt as number);
  if (delta <= 0) return delta === 0 ? "verify-equality" : "retain";
  return "advance";
}

function validCell(cell: unknown): cell is Value {
  return (
    record(cell) &&
    (!Object.hasOwn(cell, "applicable") || cell.applicable === true) &&
    origin.every((key) => Object.hasOwn(cell, key) && nonempty(cell[key])) &&
    /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(cell.testedSha as string) &&
    Object.hasOwn(cell, "attempt") &&
    Number.isSafeInteger(cell.attempt) &&
    (cell.attempt as number) > 0 &&
    Object.hasOwn(cell, "outputs")
  );
}
