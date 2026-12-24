import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

import { npmCli } from "./bundled-npm.js";

test("installs compatible workspace tarballs and resumes only the missing publication", () => {
  const root = mkdtempSync(join(tmpdir(), "offline-workspace-"));
  try {
    const ws = join(root, "workspace");
    const out = join(root, "tarballs");
    mkdirSync(ws);
    mkdirSync(out);
    const json = (file: string, value: unknown) => writeFileSync(file, JSON.stringify(value));
    const run = (bin: string, args: string[], cwd: string) =>
      execFileSync(bin, args, {
        cwd,
        encoding: "utf8",
        env: {
          HOME: root,
          npm_config_audit: "false",
          npm_config_cache: join(cwd, ".cache"),
          npm_config_fund: "false",
          npm_config_ignore_scripts: "true",
          npm_config_offline: "true",
          npm_config_registry: "http://127.0.0.1:1",
          PATH: process.env.PATH,
        },
        stdio: "pipe",
        timeout: 30_000,
      });
    json(join(ws, "package.json"), {
      name: "workspace",
      private: true,
      workspaces: ["packages/*"],
    });
    const source = (
      id: string,
      version: string,
      payload: string,
      fields: Record<string, unknown> = {},
    ) => {
      const cwd = join(ws, "packages", id);
      mkdirSync(cwd, { recursive: true });
      json(join(cwd, "package.json"), {
        exports: "./index.js",
        files: ["index.js"],
        name: "@acme/" + id,
        type: "module",
        version,
        ...fields,
      });
      writeFileSync(join(cwd, "index.js"), payload);
      return cwd;
    };
    const core = source("core", "2.0.0", "export const value = 20;");
    source("codegen", "0.0.0", "export const increment = 2;", { private: true });
    source("independent", "8.0.0", "export const other = true;");
    const client = source("client", "3.0.0", "", { dependencies: { "@acme/core": "^2.0.0" } });
    const increment = run(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        "import {increment} from '../codegen/index.js'; console.log(increment)",
      ],
      client,
    ).trim();
    writeFileSync(
      join(client, "index.js"),
      `import { value } from '@acme/core'; export const answer = value + ${Number(increment)};`,
    );
    const pack = (cwd: string) =>
      join(
        out,
        JSON.parse(
          run(
            process.execPath,
            [npmCli, "pack", "--ignore-scripts", "--pack-destination", out, "--json"],
            cwd,
          ),
        )[0].filename,
      );
    const coreFile = pack(core);
    const clientFile = pack(client);
    const metadata = JSON.parse(run("tar", ["-xOf", clientFile, "package/package.json"], out));
    expect(metadata.dependencies).toEqual({ "@acme/core": "^2.0.0" });
    const install = (id: string, archives: string[]) => {
      const dir = join(root, id);
      mkdirSync(dir);
      json(join(dir, "package.json"), { name: "consumer", private: true, type: "module" });
      run(process.execPath, [npmCli, "install", "--offline", "--ignore-scripts", ...archives], dir);
      return dir;
    };
    const consumer = install("positive", [coreFile, clientFile]);
    expect(
      run(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          `import {answer} from '@acme/client'; import {createRequire} from 'node:module'; import {realpathSync} from 'node:fs'; const inside=createRequire(import.meta.resolve('@acme/client')); console.log(answer,realpathSync(inside.resolve('@acme/core')));`,
        ],
        consumer,
      ).trim(),
    ).toBe(`22 ${run("pwd", ["-P"], consumer).trim()}/node_modules/@acme/core/index.js`);
    const old = source("core", "1.0.0", "export const value = -1;");
    expect(() => install("incompatible", [pack(old), clientFile])).toThrow(
      /request to .*@acme(?:%2f|\/)core.*only-if-cached/i,
    );

    const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
    const saved = new Map([
      ["client@3.0.0", readFileSync(clientFile)],
      ["core@2.0.0", readFileSync(coreFile)],
    ]);
    const registry = new Map([["core@2.0.0", Buffer.from(saved.get("core@2.0.0")!)]]);
    const ready = () =>
      [...saved].every(([k, v]) => registry.has(k) && sha(registry.get(k)!) === sha(v));
    expect(ready()).toBe(false);
    const writes: string[] = [];
    for (const [k, bytes] of saved) {
      const existing = registry.get(k);
      if (existing) {
        expect(sha(existing)).toBe(sha(bytes));
        continue;
      }
      registry.set(k, Buffer.from(bytes));
      writes.push(k);
    }
    expect(writes).toEqual(["client@3.0.0"]);
    expect(ready()).toBe(true);
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
}, 60_000);
