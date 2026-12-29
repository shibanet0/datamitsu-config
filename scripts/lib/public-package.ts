import { fileURLToPath } from "node:url";

export const publicPackageDir = fileURLToPath(
  new URL("../../packages/datamitsu-config/", import.meta.url),
);
