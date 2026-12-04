import { Argument, Command } from "@commander-js/extra-typings";

import { pulumiCleanup } from "./cleanup-state";
import { DEFAULT_CONCURRENCY_LIMIT } from "./constants";
import { pulumiDecrypt } from "./decrypt-state";
import { pulumiEncrypt } from "./encrypt-state";

export const pulumiCommand = new Command("pulumi-sops")
  .description(
    "Process Pulumi state files. SOPS operations run one at a time by default so key prompts do not overlap.",
  )
  .addArgument(
    new Argument("<type>", "Type of operation").choices([
      "encrypt-all-state",
      "decrypt-all-state",
      "cleanup-all-state",
    ] as const),
  )
  .option(
    "--force",
    "resolve a refused decryption: decrypt-all-state replaces the differing plaintext (keeping a backup), encrypt-all-state encrypts it anyway",
  )
  .option(
    "--jobs <count>",
    "maximum concurrent SOPS operations",
    (value) => {
      const jobs = Number(value);
      if (!Number.isSafeInteger(jobs) || jobs < 1) {
        throw new Error("--jobs must be a positive integer");
      }
      return jobs;
    },
    DEFAULT_CONCURRENCY_LIMIT,
  )
  .action(async (type, options) => {
    switch (type) {
      case "cleanup-all-state": {
        await pulumiCleanup();

        break;
      }
      case "decrypt-all-state": {
        await pulumiDecrypt({ force: options.force === true, jobs: options.jobs });

        break;
      }
      case "encrypt-all-state": {
        await pulumiEncrypt({ force: options.force === true, jobs: options.jobs });

        break;
      }
      // No default
    }
  });
