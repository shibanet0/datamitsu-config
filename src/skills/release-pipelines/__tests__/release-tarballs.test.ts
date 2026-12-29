import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { validate } from "../contract.js";
import { ciGate, select } from "../profiles.js";
import { npmCli } from "./bundled-npm.js";

type PackageKind = "cli" | "js" | "ts" | "types";
const require = createRequire(import.meta.url);
const digest = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");
const run = (command: string, args: string[], cwd: string, timeout = 30_000) =>
  execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      HOME: cwd,
      npm_config_audit: "false",
      npm_config_fund: "false",
      npm_config_offline: "true",
      npm_config_userconfig: join(cwd, ".npmrc"),
    },
    stdio: ["ignore", "pipe", "pipe"],
    timeout,
  });
const writeJson = (path: string, value: unknown) =>
  writeFileSync(path, JSON.stringify(value, null, 2));

function consume(kind: PackageKind, p: { consumer: string }): string {
  const installed = join(p.consumer, "node_modules/@acme/math");
  const tsc = require.resolve("typescript/bin/tsc", { paths: [process.cwd()] });
  switch (kind) {
    case "js": {
      expect(
        run(
          process.execPath,
          [
            "--input-type=module",
            "-e",
            `import {add} from '@acme/math'; import data from '@acme/math/data.json' with {type:'json'}; if(add(2,3)!==5||data.answer!==42)process.exit(1); console.log(add(2,3),data.answer)`,
          ],
          p.consumer,
        ).trim(),
      ).toBe("5 42");
      return "5 42";
    }
    case "ts": {
      writeFileSync(
        join(p.consumer, "index.mts"),
        "import { add } from '@acme/math'; const value: number = add(1, 2); void value;\n",
      );
      writeJson(join(p.consumer, "tsconfig.json"), {
        compilerOptions: {
          module: "NodeNext",
          moduleResolution: "NodeNext",
          noEmit: true,
          skipLibCheck: true,
          strict: true,
          target: "ES2022",
          types: [],
        },
        files: ["index.mts"],
      });
      run(process.execPath, [tsc, "-p", "tsconfig.json"], p.consumer);
      expect(readFileSync(join(installed, "dist/index.d.ts"), "utf8")).toContain("add");
      expect(readFileSync(join(installed, "dist/index.js"), "utf8")).toContain("add");
      return "ts consumer passed";
    }
    case "types": {
      writeFileSync(
        join(p.consumer, "index.mts"),
        "import type { Point } from '@acme/math'; const point: Point = { x: 1, y: 2 }; void point;\n",
      );
      writeJson(join(p.consumer, "tsconfig.json"), {
        compilerOptions: {
          module: "NodeNext",
          moduleResolution: "NodeNext",
          noEmit: true,
          skipLibCheck: true,
          strict: true,
          target: "ES2022",
          types: [],
        },
        files: ["index.mts"],
      });
      run(process.execPath, [tsc, "-p", "tsconfig.json"], p.consumer);
      expect(readFileSync(join(installed, "index.d.ts"), "utf8")).toContain("interface Point");
      return "types consumer passed";
    }
    default: {
      const output = run(
        join(p.consumer, "node_modules/.bin/acme-math"),
        ["2", "3"],
        p.consumer,
      ).trim();
      expect(output).toBe("5");
      return output;
    }
  }
}

function packed(kind: PackageKind, mutate?: (pkg: Record<string, unknown>) => void) {
  const temp = mkdtempSync(join(tmpdir(), "release-tarball-"));
  try {
    const source = join(temp, "source");
    const consumer = join(temp, "consumer");
    mkdirSync(source);
    mkdirSync(consumer);
    writeJson(join(consumer, "package.json"), { private: true, type: "module" });
    project(source, kind);
    const manifestPath = join(source, "package.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
    mutate?.(manifest);
    writeJson(manifestPath, manifest);
    const result = run(process.execPath, [npmCli, "pack", "--json", "--silent"], source);
    const entries = JSON.parse(result) as { filename: string }[];
    const name = entries[0]?.filename;
    if (typeof name !== "string" || name.length === 0)
      throw new Error("npm pack returned no tarball filename");
    const archive = join(source, name);
    run(
      process.execPath,
      [
        npmCli,
        "install",
        "--offline",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        "--cache",
        join(temp, "cache"),
        archive,
      ],
      consumer,
    );
    return { archive, consumer, name, temp };
  } catch (error) {
    rmSync(temp, { force: true, recursive: true });
    throw error;
  }
}

function project(dir: string, kind: PackageKind) {
  mkdirSync(join(dir, "src"), { recursive: true });
  const pkg: Record<string, unknown> = { name: "@acme/math", type: "module", version: "1.0.0" };
  switch (kind) {
    case "js": {
      pkg.exports = { ".": "./src/index.js", "./data.json": "./data.json" };
      writeFileSync(join(dir, "src/index.js"), "export const add = (a, b) => a + b;\n");
      writeJson(join(dir, "data.json"), { answer: 42 });

      break;
    }
    case "ts": {
      pkg.exports = { ".": { import: "./dist/index.js", types: "./dist/index.d.ts" } };
      mkdirSync(join(dir, "src"), { recursive: true });
      writeFileSync(
        join(dir, "src/index.ts"),
        "export const add = (a: number, b: number): number => a + b;\n",
      );
      writeJson(join(dir, "tsconfig.json"), {
        compilerOptions: {
          declaration: true,
          module: "NodeNext",
          moduleResolution: "NodeNext",
          outDir: "dist",
          rootDir: "src",
          strict: true,
          target: "ES2022",
          types: [],
        },
        include: ["src/**/*.ts"],
      });
      const tsc = require.resolve("typescript/bin/tsc", { paths: [process.cwd()] });
      run(process.execPath, [tsc, "-p", "tsconfig.json"], dir);

      break;
    }
    case "types": {
      pkg.types = "./index.d.ts";
      writeFileSync(join(dir, "index.d.ts"), "export interface Point { x: number; y: number }\n");

      break;
    }
    default: {
      pkg.bin = { "acme-math": "./bin/cli.js" };
      mkdirSync(join(dir, "bin"));
      writeFileSync(
        join(dir, "bin/cli.js"),
        "#!/usr/bin/env node\nconst values=process.argv.slice(2).map(Number); if(values.length!==2||values.some(Number.isNaN))process.exit(2); console.log(values[0]+values[1]);\n",
      );
    }
  }
  writeJson(join(dir, "package.json"), pkg);
}

describe("offline npm tarball consumers", () => {
  it("packs, installs, and consumes JS, TS declarations, types-only, and CLI products", () => {
    const expected: Record<PackageKind, string> = {
      cli: "5",
      js: "5 42",
      ts: "ts consumer passed",
      types: "types consumer passed",
    };
    for (const kind of ["js", "ts", "types", "cli"] as const) {
      const p = packed(kind);
      try {
        expect(consume(kind, p)).toBe(expected[kind]);
      } finally {
        rmSync(p.temp, { force: true, recursive: true });
      }
    }
  });

  it.each([
    [
      "missing export",
      "js",
      (pkg: Record<string, unknown>) => {
        delete (pkg.exports as Record<string, unknown>)["./data.json"];
      },
      "import '@acme/math/data.json' with { type: 'json' }",
      /\[ERR_PACKAGE_PATH_NOT_EXPORTED\]/,
    ],
    [
      "missing types file",
      "types",
      (pkg: Record<string, unknown>) => {
        pkg.types = "./missing.d.ts";
        pkg.files = ["package.json"];
      },
      "import type { Point } from '@acme/math'; const point: Point = { x: 1, y: 2 }; void point;",
      undefined,
    ],
    [
      "missing bin file",
      "cli",
      (pkg: Record<string, unknown>) => {
        pkg.bin = { "acme-math": "./bin/missing.js" };
      },
      "",
      undefined,
    ],
    [
      "excluded resource",
      "js",
      (pkg: Record<string, unknown>) => {
        pkg.files = ["src"];
      },
      "import '@acme/math/data.json' with { type: 'json' }",
      /\[ERR_MODULE_NOT_FOUND\]/,
    ],
  ] as const)("rejects %s in the installed consumer", (_label, kind, mutate, source, error) => {
    const p = packed(kind, mutate);
    try {
      if (kind === "cli")
        expect(() =>
          run(join(p.consumer, "node_modules/.bin/acme-math"), ["2", "3"], p.consumer),
        ).toThrow();
      else if (kind === "types") {
        const tsc = require.resolve("typescript/bin/tsc", { paths: [process.cwd()] });
        writeFileSync(join(p.consumer, "index.mts"), source);
        writeJson(join(p.consumer, "tsconfig.json"), {
          compilerOptions: {
            module: "NodeNext",
            moduleResolution: "NodeNext",
            noEmit: true,
            skipLibCheck: true,
            strict: true,
            types: [],
          },
          files: ["index.mts"],
        });
        expect(() => run(process.execPath, [tsc, "-p", "tsconfig.json"], p.consumer)).toThrow();
      } else
        expect(() =>
          run(process.execPath, ["--input-type=module", "-e", source], p.consumer),
        ).toThrow(error);
    } finally {
      rmSync(p.temp, { force: true, recursive: true });
    }
  });

  it("binds the exact local tarball digest into ledger validation and requires output evidence", () => {
    const p = packed("js");
    try {
      consume("js", p);
      const bytes = readFileSync(p.archive);
      const hash = digest(bytes);
      const { expected, preparation, records } = JSON.parse(
        readFileSync(
          new URL(
            "../../../../resources/ai/skills-chunks/release-pipelines/references/example.json",
            import.meta.url,
          ),
          "utf8",
        ),
      );
      preparation.artifacts[0].transport = hash;
      preparation.artifacts[0].unsigned = hash;
      const canonical = (x: unknown): string =>
        Array.isArray(x)
          ? "[" + x.map(canonical).join(",") + "]"
          : x && typeof x === "object"
            ? "{" +
              Object.keys(x)
                .sort()
                .map((k) => JSON.stringify(k) + ":" + canonical((x as Record<string, unknown>)[k]))
                .join(",") +
              "}"
            : JSON.stringify(x);
      expected.seal = digest(canonical(preparation));
      records.forEach((record: { after: string; seal: string }) => {
        record.seal = expected.seal;
        record.after = hash;
      });
      const profile = {
        dependencies: { math: [] },
        products: { math: { group: "math", unstable: [] } },
        tagGrammars: { math: /^v1\.0\.0$/ },
      };
      const selected = select(profile, { kind: "tag", tag: "v1.0.0" });
      const product = selected.release[0];
      const cell = {
        attempt: 1,
        event: "push",
        name: "consumer",
        outputs: [`${product}-tarball`],
        product,
        run: "42",
        source: "actions",
        suite: "consumer",
        target: "npm",
        testedSha: "e".repeat(40),
        workflow: "release",
      };
      const plan = { cells: [cell], complete: true, noOpReason: null, status: "success" };
      const observation = {
        ...cell,
        conclusion: "success",
        outputs: {
          [`${product}-tarball`]: { artifact: p.name, attempt: 1, digest: hash, run: "42" },
        },
      };
      expect(selected.release).toEqual(["math"]);
      expect(ciGate(plan, [observation])).toBe(true);
      expect(ciGate(plan, [{ ...observation, outputs: {} }])).toBe(false);
      const registry = join(p.temp, "model-registry.json");
      writeJson(registry, { [p.name]: { digest: hash, outputs: observation.outputs } });
      const readback = JSON.parse(readFileSync(registry, "utf8")) as Record<
        string,
        { digest: string }
      >;
      expect(readback[p.name]?.digest).toBe(hash);
      expect(validate(expected, preparation, records).recovery).toBe("complete");
      expect(() => validate(expected, { ...preparation, artifacts: [] }, records)).toThrow("seal");
      expect(plan.cells).toHaveLength(1);
    } finally {
      rmSync(p.temp, { force: true, recursive: true });
    }
  });
});
