import { fix } from "@datamitsu/datamitsu";
import { execa } from "execa";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { selectDatamitsuBin } from "./datamitsu-cli.ts";

export interface WriteAndFixOptions {
  content: string;
  encoding?: BufferEncoding;
  filePath: string;
  verbose?: boolean;
}

export interface WriteAndFixResult {
  filePath: string;
  fixResult?: {
    error?: string;
    success: boolean;
  };
  success: boolean;
}

/**
 * Writes content to a file and automatically runs datamitsu fix on it. Creates parent directories
 * if they don't exist.
 *
 * @param options - Configuration for writing and fixing the file
 * @returns Result object indicating success/failure
 */
export async function writeAndFix(options: WriteAndFixOptions): Promise<WriteAndFixResult> {
  const { content, encoding = "utf8", filePath, verbose = false } = options;

  try {
    // Step 1: Ensure directory exists
    mkdirSync(dirname(filePath), { recursive: true });

    // Step 2: Write the file
    writeFileSync(filePath, content, encoding);

    if (verbose) {
      console.log(`Wrote ${filePath}`);
    }

    // Step 3: Run fix on the specific file
    const { bin } = selectDatamitsuBin();
    const fixResult = bin
      ? await execa(
          bin,
          [
            "--before-config",
            join(import.meta.dirname, "../../packages/datamitsu-config/datamitsu.config.base.js"),
            "--binary-command",
            "pnpm",
            "fix",
            filePath,
          ],
          { stdio: "pipe" },
        ).then(() => ({ success: true as const }))
      : await fix({
          beforeConfig: [
            join(import.meta.dirname, "../../packages/datamitsu-config/datamitsu.config.base.js"),
          ],
          files: [filePath],
          stdio: "pipe",
        });

    if (verbose && fixResult.success) {
      console.log(`Fixed ${filePath}`);
    }

    return {
      filePath,
      fixResult: {
        error: "error" in fixResult ? fixResult.error : undefined,
        success: fixResult.success,
      },
      success: fixResult.success,
    };
  } catch (error) {
    return {
      filePath,
      fixResult: {
        error: error instanceof Error ? error.message : String(error),
        success: false,
      },
      success: false,
    };
  }
}
