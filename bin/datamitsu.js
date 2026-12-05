#!/usr/bin/env node

import { getExePath, withBinaryCommand } from "@datamitsu/datamitsu/get-exe.js";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const args = withBinaryCommand(process.argv.slice(2), { caller: import.meta.url });

const result = spawnSync(
  getExePath(),
  ["--before-config", join(import.meta.dirname, "../datamitsu.config.base.js"), ...args],
  {
    env: {
      ...process.env,
      DATAMITSU_PACKAGE_NAME: process.env.DATAMITSU_PACKAGE_NAME || "@shibanet0/datamitsu-config",
    },
    stdio: "inherit",
  },
);

if (result.error) {
  throw result.error;
}

if (result.signal) {
  process.kill(process.pid, result.signal);
} else {
  process.exitCode = result.status ?? 1;
}
