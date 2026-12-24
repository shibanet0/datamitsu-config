import { expect, test } from "vitest";

import { scanBlobEntries, startBlobProcess } from "../lib/oci-blob-process.ts";

test("rejects a blob scan when the helper fails after closing stdout", async () => {
  const blob = startBlobProcess(process.execPath, [
    "-e",
    'require("node:fs").closeSync(1); setImmediate(() => process.exit(7));',
  ]);
  await expect(scanBlobEntries(blob, 16, () => false)).rejects.toThrow(
    "OCI blob transport failed (7)",
  );
});
