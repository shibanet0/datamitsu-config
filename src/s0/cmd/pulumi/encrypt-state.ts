import crypto, { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path, { join } from "node:path";
import util from "node:util";

import { Datamitsu } from "../../../lib";
import { isExecaError } from "../../../utils/type-guards";
import { Encryptor } from "../../utils/encryption";
import { getGPGTTY } from "../../utils/tty";
import {
  DEFAULT_CONCURRENCY_LIMIT,
  detectFileType,
  getEncryptedPath,
  PULUMI_ENCRYPTED_EXCLUDE_PATTERNS,
  PULUMI_STATE_PATTERNS,
} from "./constants";
import { decryptToMemory } from "./decrypt-state";
import { isPairCached, readPairCache, withCheckpointLock, writePairCache } from "./state-cache";
import { isSameStateContent, stripInsignificantJsonWhitespace } from "./state-content";
import { findStateFiles, readStateIfExists, writeFileAtomic } from "./state-files";
import { clearDecryptConflict, hasDecryptConflict, markDecryptConflict } from "./state-guard";

export interface EncryptOptions {
  force?: boolean;
  jobs?: number;
}

export const getEditorJS = async (buf: Buffer) => {
  const encryptor = new Encryptor(crypto, util);
  const encryptionKey = encryptor.generateKey();
  const encryptionKeyName = randomUUID();

  const encryptedContentBuf = await encryptor.encrypt(buf, encryptionKey);

  // The editor runs as a standalone script built with String(), so everything it uses is passed in
  // as arguments: identifiers and dynamic imports inside it may be rewritten by the bundler or the
  // test transform.
  const editor = async (
    contentEncryptedBase64: string,
    encryptionKeyBase64: string,
    EncryptorClass: typeof Encryptor,
    stripWhitespace: typeof stripInsignificantJsonWhitespace,
    fsInner: typeof fs,
    cryptoInner: typeof crypto,
    utilInner: typeof util,
  ) => {
    const contentEncryptedBuffer = Buffer.from(contentEncryptedBase64, "base64");
    const decryptionKey = Buffer.from(encryptionKeyBase64, "base64");

    const innerEncryptor = new EncryptorClass(cryptoInner, utilInner);

    const contentBuf = await innerEncryptor.decrypt(contentEncryptedBuffer, decryptionKey);

    const filePath = process.argv.at(2);

    if (!filePath) {
      console.error("The file path is not specified");
      process.exit(1);
    }

    const isJSON = filePath.endsWith(".json") || filePath.endsWith(".json.enc");
    const currentBuf = await fsInner.readFile(filePath);

    const isUnchanged = isJSON
      ? stripWhitespace(contentBuf.toString("utf8")) ===
        stripWhitespace(currentBuf.toString("utf8"))
      : contentBuf.equals(currentBuf);

    if (isUnchanged) {
      console.log("File has not changed");
      process.exit(0);
    }

    try {
      await fsInner.writeFile(filePath, contentBuf);
      process.exit(0);
    } catch (error) {
      console.error(error);
      process.exit(1);
    }
  };

  return {
    env: { [encryptionKeyName]: encryptionKey.toString("base64") },
    scriptContent: [
      "#!/usr/bin/env node",
      'import fsModule from "node:fs/promises";',
      'import cryptoModule from "node:crypto";',
      'import utilModule from "node:util";',
      `const encryptionKey = process.env[${JSON.stringify(encryptionKeyName)}];`,
      `const Encryptor = ${String(Encryptor)};`,
      `const stripInsignificantJsonWhitespace = ${String(stripInsignificantJsonWhitespace)};`,
      `const editor = ${String(editor)};`,
      `const content = ${JSON.stringify(encryptedContentBuf.toString("base64"))};`,
      "await editor(content, encryptionKey, Encryptor, stripInsignificantJsonWhitespace, fsModule, cryptoModule, utilModule);",
      "",
    ].join("\n"),
  };
};

async function processFile(
  file: string,
  datamitsu: Datamitsu,
  GPG_TTY: string,
  options: EncryptOptions,
): Promise<void> {
  return withCheckpointLock(file, () => processFileLocked(file, datamitsu, GPG_TTY, options));
}

async function processFileLocked(
  file: string,
  datamitsu: Datamitsu,
  GPG_TTY: string,
  options: EncryptOptions,
): Promise<void> {
  const fileType = detectFileType(file);
  const relativePath = path.relative(process.cwd(), file);

  console.log(`📄 Processing: ${relativePath}`);

  const conflict = await hasDecryptConflict(file);
  if (!options.force && conflict) {
    throw new Error(
      `${relativePath} is blocked: its last decryption refused to overwrite it because it differs ` +
        `from ${relativePath}.enc, so it may be older than the encrypted file.\n` +
        `   - local file is newer: encrypt-all-state --force\n` +
        `   - encrypted file is authoritative: decrypt-all-state --force (a backup is kept)`,
    );
  }

  const plaintextSnapshot = await fs.readFile(file);
  const encryptedFile = getEncryptedPath(relativePath);
  const encryptedSnapshot = await readStateIfExists(encryptedFile);
  if (!options.force && encryptedSnapshot) {
    const cache = await readPairCache(file);
    if (
      cache?.compatibility !== "yaml-structure" &&
      isPairCached(cache, encryptedSnapshot, plaintextSnapshot)
    ) {
      console.log(`   ⏭️  Skipped: ${relativePath} (cached unchanged)\n`);
      return;
    }
    if (
      cache?.ciphertextSha256 !==
      crypto.createHash("sha256").update(encryptedSnapshot).digest("hex")
    ) {
      const encryptedPlaintext = await decryptToMemory(encryptedFile, fileType, datamitsu, GPG_TTY);
      if (!isSameStateContent(plaintextSnapshot, encryptedPlaintext, fileType)) {
        await markDecryptConflict(file);
        throw new Error(
          `${relativePath} differs from ${encryptedFile}, and the cache cannot establish which side changed.\n` +
            `   - local file is authoritative: encrypt-all-state --force\n` +
            `   - encrypted file is authoritative: decrypt-all-state --force (a backup is kept)`,
        );
      }
    }
  }
  const dir = join(os.tmpdir(), "pulumi-sops", crypto.randomUUID());

  const editor = join(dir, "editor.mjs");

  await fs.mkdir(dir, { mode: 0o700, recursive: true });
  const staged = join(dir, path.basename(encryptedFile));
  const checkInputs = async () => {
    const current = await readStateIfExists(encryptedFile);
    if (
      !plaintextSnapshot.equals(await fs.readFile(file)) ||
      (encryptedSnapshot ? !current?.equals(encryptedSnapshot) : current !== undefined)
    ) {
      throw new Error("State changed during encryption");
    }
  };

  try {
    if (encryptedSnapshot) await fs.writeFile(staged, encryptedSnapshot, { mode: 0o600 });
    const editorJS = await getEditorJS(plaintextSnapshot);
    await fs.writeFile(editor, editorJS.scriptContent, { mode: 0o700 });

    await checkInputs();
    const outcome = await datamitsu
      .exec(
        "sops",
        [
          "--input-type",
          fileType,
          "--output-type",
          fileType,
          "--filename-override",
          encryptedFile,
          staged,
        ],
        {
          cwd: process.cwd(),
          env: {
            ...process.env,
            ...editorJS.env,
            EDITOR: editor,
            GPG_TTY,
            // SOPS prefers SOPS_EDITOR over EDITOR; an inherited one would bypass the generated editor.
            SOPS_EDITOR: editor,
          },
        },
      )
      .catch((error: unknown) =>
        isExecaError(error) &&
        error.exitCode === 1 &&
        error.stderr?.includes("exit status 200") &&
        error.stdout?.includes("File has not changed")
          ? "unchanged"
          : "failed",
      );

    if (outcome === "failed") throw new Error(`Could not encrypt state: ${relativePath}`);
    if (outcome === "unchanged") {
      await checkInputs();
      if (encryptedSnapshot) await writePairCache(file, encryptedSnapshot, plaintextSnapshot);
      await clearDecryptConflict(file);
      console.log(`   ⏭️  Skipped: ${relativePath} (no changes)\n`);
      return;
    }

    const newCiphertext = await fs.readFile(staged);
    await writeFileAtomic(encryptedFile, newCiphertext, {
      beforePublish: checkInputs,
      noReplace: encryptedSnapshot === undefined,
    });
    await writePairCache(file, newCiphertext, plaintextSnapshot, "encrypt-only");
    await clearDecryptConflict(file);
    console.log(`   ✅ Encrypted: ${relativePath}.enc\n`);
  } finally {
    try {
      await fs.rm(dir, { recursive: true });
    } catch {
      // Ignore cleanup errors to avoid masking the original error
    }
  }
}

export const pulumiEncrypt = async (options: EncryptOptions = {}) => {
  const files = await findStateFiles(PULUMI_STATE_PATTERNS, PULUMI_ENCRYPTED_EXCLUDE_PATTERNS);

  console.log(`\n🔐 Found ${files.length} Pulumi state file(s) to encrypt:\n`);

  const datamitsu = new Datamitsu();
  const GPG_TTY = await getGPGTTY();

  const batchSize = options.jobs ?? DEFAULT_CONCURRENCY_LIMIT;
  let processed = 0;
  let errors = 0;

  for (let i = 0; i < files.length; i += batchSize) {
    const batch = files.slice(i, i + batchSize);

    const results = await Promise.allSettled(
      batch.map((file) => processFile(file, datamitsu, GPG_TTY, options)),
    );

    for (const result of results) {
      if (result.status === "rejected") {
        const error = result.reason;
        console.error(`\n❌ Error during encryption:`, error);
        errors++;
      }
      processed++;
    }
  }

  console.log(`\n✨ Encryption complete! (${processed - errors}/${processed} succeeded)\n`);

  if (errors > 0) {
    process.exit(1);
  }
};
