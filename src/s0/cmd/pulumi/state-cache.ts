import { execa } from "execa";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { getStateGuardDir } from "./state-guard";

export interface PairCache {
  ciphertextSha256: string;
  compatibility?: "encrypt-only" | "yaml-structure";
  plaintextSha256: string;
  version: 2;
}

export function isPairCached(
  cache: PairCache | undefined,
  ciphertext: Buffer,
  plaintext: Buffer,
): boolean {
  if (cache?.version !== 2) return false;
  const hash = (content: Buffer) => crypto.createHash("sha256").update(content).digest("hex");
  return cache.ciphertextSha256 === hash(ciphertext) && cache.plaintextSha256 === hash(plaintext);
}

export async function readPairCache(checkpoint: string): Promise<PairCache | undefined> {
  try {
    const value: unknown = JSON.parse(await fs.readFile(await cachePath(checkpoint), "utf8"));
    if (!value || typeof value !== "object") return undefined;
    const { ciphertextSha256, compatibility, plaintextSha256, version } = value as Partial<
      Record<keyof PairCache, unknown>
    >;
    const digest = /^[a-f0-9]{64}$/;
    if (
      version !== 2 ||
      typeof ciphertextSha256 !== "string" ||
      !digest.test(ciphertextSha256) ||
      typeof plaintextSha256 !== "string" ||
      !digest.test(plaintextSha256) ||
      (compatibility !== undefined &&
        compatibility !== "yaml-structure" &&
        compatibility !== "encrypt-only")
    ) {
      return undefined;
    }
    return {
      ciphertextSha256,
      plaintextSha256,
      version,
      ...(compatibility ? { compatibility } : {}),
    };
  } catch {
    return undefined;
  }
}

export async function withCheckpointLock<T>(
  checkpoint: string,
  action: () => Promise<T>,
): Promise<T> {
  const dir = path.join(getStateGuardDir(), "locks");
  await fs.mkdir(dir, { mode: 0o700, recursive: true });
  const key = crypto.createHash("sha256").update(path.resolve(checkpoint)).digest("hex");
  const lock = new DatabaseSync(path.join(dir, `${key}.sqlite`));
  try {
    try {
      lock.exec("CREATE TABLE IF NOT EXISTS checkpoint_lock (reserved INTEGER)");
      lock.exec("BEGIN IMMEDIATE");
    } catch (error) {
      // cspell:ignore errcode
      if (error instanceof Error && "errcode" in error && error.errcode === 5) {
        throw new Error(
          `Another SOPS operation is already processing ${path.basename(checkpoint)}`,
          { cause: error },
        );
      }
      throw error;
    }
    return await action();
  } finally {
    lock.close();
  }
}

export async function writePairCache(
  checkpoint: string,
  ciphertext: Buffer,
  plaintext: Buffer,
  compatibility?: PairCache["compatibility"],
): Promise<void> {
  let temp: string | undefined;
  const value: PairCache = {
    ciphertextSha256: crypto.createHash("sha256").update(ciphertext).digest("hex"),
    plaintextSha256: crypto.createHash("sha256").update(plaintext).digest("hex"),
    version: 2,
    ...(compatibility ? { compatibility } : {}),
  };
  try {
    const file = await cachePath(checkpoint);
    await fs.mkdir(path.dirname(file), { mode: 0o700, recursive: true });
    temp = `${file}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(temp, `${JSON.stringify(value)}\n`, { flag: "wx", mode: 0o600 });
    await fs.rename(temp, file);
  } catch {
    if (temp) await fs.rm(temp, { force: true }).catch(() => {});
    console.warn(
      `Could not cache verified state for ${path.basename(checkpoint)}; SOPS will recheck it next time.`,
    );
  }
}

async function cachePath(checkpoint: string): Promise<string> {
  const absolute = path.resolve(checkpoint);
  const key = crypto.createHash("sha256").update(absolute).digest("hex");
  const fallback = path.join(getStateGuardDir(), "pairs", key);
  try {
    const { stdout: root } = await execa("git", ["rev-parse", "--show-toplevel"], {
      cwd: path.dirname(absolute),
    });
    const relative = `.pulumi-sops/pairs/${key}`;
    const options = { cwd: root };
    const directory = path.join(root, ".pulumi-sops");
    await fs.mkdir(directory, { mode: 0o700, recursive: true });
    if (!(await fs.lstat(directory)).isDirectory()) return fallback;
    const ignoreFile = path.join(directory, ".gitignore");
    try {
      await fs.writeFile(ignoreFile, "*\n", { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    const ignored = await execa("git", ["check-ignore", "--no-index", "--", relative], options)
      .then(() => true)
      .catch(() => false);
    const { stdout: tracked } = await execa(
      "git",
      ["ls-files", "--cached", "--", ".pulumi-sops"],
      options,
    );
    return ignored && !tracked ? path.join(root, relative) : fallback;
  } catch {
    return fallback;
  }
}
