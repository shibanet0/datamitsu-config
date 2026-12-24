import { execa } from "execa";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, test } from "vitest";

import { isPairCached, type PairCache, withCheckpointLock } from "../state-cache.js";
import { getStateGuardDir } from "../state-guard.js";

describe("state pair cache", () => {
  it("invalidates legacy fingerprint entries after format changes", () => {
    const ciphertext = Buffer.from("encrypted");
    const plaintext = Buffer.from("plaintext");
    const legacy = {
      ciphertextSha256: "ciphertext-fingerprint",
      plaintextSha256: "plaintext-fingerprint",
      version: 1 as const,
    } as unknown as PairCache;

    expect(isPairCached(legacy, ciphertext, plaintext)).toBe(false);
  });
});

test("excludes another process only while the same checkpoint is locked", async () => {
  const cacheHome = await fs.mkdtemp(path.join(os.tmpdir(), "pulumi-sops-lock-test-"));
  const previous = process.env.XDG_CACHE_HOME;
  process.env.XDG_CACHE_HOME = cacheHome;
  try {
    const checkpoint = path.join(cacheHome, "checkpoint.json");
    const otherCheckpoint = path.join(cacheHome, "other.json");
    const locks = path.join(getStateGuardDir(), "locks");
    const key = createHash("sha256").update(checkpoint).digest("hex");
    const otherKey = createHash("sha256").update(otherCheckpoint).digest("hex");
    const attempt = (dbFile: string) =>
      execa(
        process.execPath,
        [
          "--input-type=module",
          "--eval",
          `
      import { DatabaseSync } from "node:sqlite";
      const db = new DatabaseSync(process.argv[1]);
      try {
        db.exec("BEGIN IMMEDIATE");
        console.log("acquired");
      } catch (error) {
        if (error.errcode !== 5) throw error;
        console.log("busy");
      } finally {
        db.close();
      }
    `,
          dbFile,
        ],
        { timeout: 2000 },
      );

    const same = path.join(locks, `${key}.sqlite`);
    const other = path.join(locks, `${otherKey}.sqlite`);
    await withCheckpointLock(checkpoint, async () => {
      const [sameLock, otherLock] = await Promise.all([attempt(same), attempt(other)]);
      expect(sameLock.stdout).toBe("busy");
      expect(otherLock.stdout).toBe("acquired");
    });
    expect((await attempt(same)).stdout).toBe("acquired");
  } finally {
    if (previous === undefined) delete process.env.XDG_CACHE_HOME;
    else process.env.XDG_CACHE_HOME = previous;
    await fs.rm(cacheHome, { recursive: true });
  }
});
