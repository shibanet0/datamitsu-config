import fs from "node:fs/promises";
import path from "node:path";

import { Datamitsu } from "../../../lib";
import { getGPGTTY } from "../../utils/tty";
import {
  DEFAULT_CONCURRENCY_LIMIT,
  detectFileType,
  getDecryptedPath,
  PULUMI_ENCRYPTED_STATE_PATTERNS,
} from "./constants";
import { isPairCached, readPairCache, withCheckpointLock, writePairCache } from "./state-cache";
import { isSameStateContent } from "./state-content";
import { findStateFiles, readStateIfExists, writeFileAtomic } from "./state-files";
import {
  backupPlaintext,
  clearDecryptConflict,
  hasDecryptConflict,
  markDecryptConflict,
} from "./state-guard";

export interface DecryptOptions {
  /**
   * Replace plaintext state that differs from its encrypted file. The previous plaintext is kept as
   * a backup in the user cache (see `getStateGuardDir`).
   */
  force?: boolean;
  jobs?: number;
}

type DecryptOutcome = "created" | "replaced" | "unchanged";

/**
 * SOPS stdout is the plaintext, and execa copies stdout into its error message; a failure (for
 * example exceeding maxBuffer) must not print the state, so only non-sensitive fields are
 * rethrown.
 */
export async function decryptToMemory(
  file: string,
  fileType: "json" | "yaml",
  datamitsu: Datamitsu,
  GPG_TTY: string,
): Promise<string> {
  let exitCode: number | undefined;
  try {
    const { stdout } = await datamitsu.exec(
      "sops",
      [
        "--decrypt",
        "--input-type",
        fileType,
        "--output-type",
        fileType,
        "--filename-override",
        file,
        file,
      ],
      {
        cwd: process.cwd(),
        env: { ...process.env, GPG_TTY },
        stripFinalNewline: false,
      },
    );
    return String(stdout);
  } catch (error: unknown) {
    ({ exitCode } = (error ?? {}) as { exitCode?: number });
  }
  throw new Error(`SOPS could not decrypt ${file} (exit code ${exitCode ?? "unknown"})`);
}

async function decryptFile(
  file: string,
  datamitsu: Datamitsu,
  GPG_TTY: string,
  options: DecryptOptions,
): Promise<DecryptOutcome> {
  return withCheckpointLock(getDecryptedPath(file), () =>
    decryptFileLocked(file, datamitsu, GPG_TTY, options),
  );
}

async function decryptFileLocked(
  file: string,
  datamitsu: Datamitsu,
  GPG_TTY: string,
  options: DecryptOptions,
): Promise<DecryptOutcome> {
  const relativePath = path.relative(process.cwd(), file);
  console.log(`📄 Decrypting: ${relativePath}`);

  const outputFile = getDecryptedPath(file);
  const relativeOutput = path.relative(process.cwd(), outputFile);
  const fileType = detectFileType(file);

  // Decrypt into memory instead of `--output`: SOPS truncates the target before writing, and the
  // plaintext may be newer than the encrypted file (a `pulumi up` that was not encrypted yet).
  const ciphertext = await fs.readFile(file);
  const existing = await readStateIfExists(outputFile);
  const conflict = await hasDecryptConflict(outputFile);
  const cache = await readPairCache(outputFile);
  if (
    !options.force &&
    !conflict &&
    existing &&
    cache?.compatibility !== "encrypt-only" &&
    isPairCached(cache, ciphertext, existing)
  ) {
    console.log("   Skipped: cached unchanged");
    return "unchanged";
  }
  const decryptedText = await decryptToMemory(file, fileType, datamitsu, GPG_TTY);
  const checkInputs = async () => {
    const current = await readStateIfExists(outputFile);
    if (
      !ciphertext.equals(await fs.readFile(file)) ||
      (existing ? !current?.equals(existing) : current !== undefined)
    ) {
      throw new Error("State changed during decryption");
    }
  };
  await checkInputs();

  if (existing === undefined) {
    await writeFileAtomic(outputFile, decryptedText, {
      beforePublish: checkInputs,
      noReplace: true,
    });
    await clearDecryptConflict(outputFile);
    await writePairCache(outputFile, ciphertext, Buffer.from(decryptedText));
    console.log(`   ✅ Decrypted: ${relativeOutput}\n`);
    return "created";
  }

  if (isSameStateContent(existing, decryptedText, fileType)) {
    await clearDecryptConflict(outputFile);
    await writePairCache(
      outputFile,
      ciphertext,
      existing,
      fileType === "yaml" && !existing.equals(Buffer.from(decryptedText))
        ? "yaml-structure"
        : undefined,
    );
    console.log(`   ⏭️  Unchanged: ${relativeOutput}\n`);
    return "unchanged";
  }

  if (!options.force) {
    await markDecryptConflict(outputFile);
    throw new Error(
      `${relativeOutput} differs from ${relativePath}; refusing to overwrite local state.\n` +
        `   Encryption of this file is blocked until the difference is resolved:\n` +
        `   - local file is newer: encrypt-all-state --force\n` +
        `   - encrypted file is authoritative: decrypt-all-state --force (a backup is kept)`,
    );
  }

  const backup = await backupPlaintext(outputFile, existing);
  await writeFileAtomic(outputFile, decryptedText, { beforePublish: checkInputs });
  await clearDecryptConflict(outputFile);
  await writePairCache(outputFile, ciphertext, Buffer.from(decryptedText));
  console.log(`   ✅ Replaced: ${relativeOutput} (backup: ${backup})\n`);
  return "replaced";
}
export const pulumiDecrypt = async (options: DecryptOptions = {}) => {
  const files = await findStateFiles(PULUMI_ENCRYPTED_STATE_PATTERNS);

  console.log(`\n🔓 Found ${files.length} encrypted file(s) to decrypt:\n`);

  const datamitsu = new Datamitsu();
  const GPG_TTY = await getGPGTTY();

  // Process in batches
  const batchSize = options.jobs ?? DEFAULT_CONCURRENCY_LIMIT;
  let processed = 0;
  let errors = 0;

  for (let i = 0; i < files.length; i += batchSize) {
    const batch = files.slice(i, i + batchSize);

    const results = await Promise.allSettled(
      batch.map((file) => decryptFile(file, datamitsu, GPG_TTY, options)),
    );

    for (const result of results) {
      if (result.status === "rejected") {
        console.error(`\n❌ Decryption error:`, result.reason);
        errors++;
      }
      processed++;
    }
  }

  console.log(`\n✨ Decryption complete! (${processed - errors}/${processed} succeeded)\n`);

  if (errors > 0) {
    process.exit(1);
  }
};
