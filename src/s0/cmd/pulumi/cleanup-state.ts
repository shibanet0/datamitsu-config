import { execa } from "execa";
import fs from "node:fs/promises";
import path from "node:path";

import { Datamitsu } from "../../../lib";
import { hasMessage } from "../../../utils/type-guards";
import { getGPGTTY } from "../../utils/tty";
import { detectFileType, getDecryptedPath, PULUMI_ENCRYPTED_STATE_PATTERNS } from "./constants";
import { decryptToMemory } from "./decrypt-state";
import { withCheckpointLock } from "./state-cache";
import { isSameStateContent } from "./state-content";
import { findStateFiles, readStateIfExists } from "./state-files";

/**
 * Check Git repository safety before cleanup
 */
async function checkGitSafety(): Promise<void> {
  // Check if we're in a git repository
  try {
    await execa("git", ["rev-parse", "--git-dir"], { cwd: process.cwd() });
  } catch {
    throw new Error("❌ Not in a git repository. Cleanup requires git for safety.");
  }

  // Check if we're at the root of the repository
  const { stdout: gitRoot } = await execa("git", ["rev-parse", "--show-toplevel"], {
    cwd: process.cwd(),
  });
  const currentDir = process.cwd();

  if (path.resolve(gitRoot) !== path.resolve(currentDir)) {
    throw new Error(
      `❌ Not at repository root.\n   Current: ${currentDir}\n   Root: ${gitRoot}\n   Please run from repository root.`,
    );
  }

  // Check for uncommitted changes
  const { stdout: status } = await execa("git", ["status", "--porcelain"], {
    cwd: process.cwd(),
  });

  if (status.trim()) {
    throw new Error(
      "❌ Uncommitted changes detected. Please commit or stash changes before cleanup.",
    );
  }

  // Check for unpushed commits
  try {
    const { stdout: unpushed } = await execa("git", ["log", "@{u}..", "--oneline"], {
      cwd: process.cwd(),
    });

    if (unpushed.trim()) {
      throw new Error("❌ Unpushed commits detected. Please push commits before cleanup.");
    }
  } catch (error: unknown) {
    // If there's no upstream branch, warn but allow
    if (hasMessage(error) && error.message.includes("no upstream")) {
      console.warn("⚠️  Warning: No upstream branch configured. Proceeding with caution...\n");
    } else {
      throw error;
    }
  }
}

export const pulumiCleanup = async () => {
  await checkGitSafety();

  const encryptedFiles = await findStateFiles(PULUMI_ENCRYPTED_STATE_PATTERNS);

  console.log(`\n🧹 Scanning for unencrypted files to clean up...\n`);

  const datamitsu = new Datamitsu();
  const GPG_TTY = await getGPGTTY();

  const candidates: string[] = [];
  for (const encFile of encryptedFiles) {
    try {
      await fs.access(getDecryptedPath(encFile));
      candidates.push(encFile);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  if (candidates.length === 0) {
    console.log(`✨ No unencrypted files to clean up!\n`);
    return;
  }

  console.log(`🗑️  Found ${candidates.length} unencrypted file(s) to verify:\n`);
  for (const encFile of candidates) {
    console.log(`   - ${path.relative(process.cwd(), getDecryptedPath(encFile))}`);
  }

  console.log(`\n🧹 Cleaning up...\n`);

  let removed = 0;
  let failed = 0;
  for (const encFile of candidates) {
    const file = getDecryptedPath(encFile);
    try {
      const didRemove = await withCheckpointLock(file, async () => {
        const plaintext = await readStateIfExists(file);
        if (plaintext === undefined) return false;
        const ciphertext = await fs.readFile(encFile);
        const fileType = detectFileType(encFile);
        const decrypted = await decryptToMemory(encFile, fileType, datamitsu, GPG_TTY).catch(
          () => undefined,
        );
        if (decrypted === undefined || !isSameStateContent(plaintext, decrypted, fileType)) {
          console.warn(
            `   ⚠️  ${path.relative(process.cwd(), encFile)} does not decrypt to the current plaintext, keeping original`,
          );
          return false;
        }
        const gitPath = path.relative(process.cwd(), encFile).split(path.sep).join("/");
        const committed = await execa("git", ["cat-file", "blob", `HEAD:${gitPath}`], {
          cwd: process.cwd(),
          encoding: "buffer",
          stripFinalNewline: false,
        }).catch(() => undefined);
        if (!committed || !ciphertext.equals(committed.stdout)) {
          throw new Error(
            `${gitPath} does not match an encrypted copy in Git HEAD; commit the encrypted file before cleanup`,
          );
        }
        const currentCiphertext = await fs.readFile(encFile);
        const currentPlaintext = await fs.readFile(file);
        if (!ciphertext.equals(currentCiphertext) || !plaintext.equals(currentPlaintext)) {
          throw new Error("State changed during cleanup");
        }
        await fs.unlink(file);
        return true;
      });
      if (didRemove) {
        console.log(`   ✅ Removed: ${path.relative(process.cwd(), file)}`);
        removed++;
      }
    } catch (error) {
      failed++;
      console.error(`   ❌ Failed to remove: ${path.relative(process.cwd(), file)}`, error);
    }
  }

  console.log(`\n✨ Cleanup complete! (${removed}/${candidates.length} removed)\n`);

  if (failed > 0) process.exit(1);
};
