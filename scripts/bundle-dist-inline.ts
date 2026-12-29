import { execFileSync } from "node:child_process";
import { existsSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

const [distPath, tsPath] = process.argv.slice(2);

if (!distPath || !tsPath) {
  console.error("Usage: node scripts/bundle-dist-inline.ts <dist-dir> <output.ts>");
  process.exit(1);
}

const resolvedDist = resolve(distPath);
const resolvedTs = resolve(tsPath);

if (!existsSync(resolvedDist) || !statSync(resolvedDist).isDirectory()) {
  console.error(`Error: "${resolvedDist}" is not a directory`);
  process.exit(1);
}

const require = createRequire(import.meta.url);
const manifestPath = require.resolve("@datamitsu/datamitsu/package.json");
const { bin } = require("@datamitsu/datamitsu/package.json") as { bin: { datamitsu: string } };
const base64 = execFileSync(
  process.execPath,
  [
    resolve(dirname(manifestPath), bin.datamitsu),
    "--no-auto-config",
    "devtools",
    "pack-inline-archive",
    resolvedDist,
  ],
  {
    maxBuffer: 256 * 1024 * 1024,
  },
)
  .toString("utf8")
  .trim();

writeFileSync(resolvedTs, `// prettier-ignore\nexport const data = "${base64}";\n`);

const kb = ((base64.length * 0.75) / 1024).toFixed(1);
console.log(`Packed ${resolvedDist} → ${resolvedTs} (≈${kb} KB compressed)`);
