import { readFile } from "node:fs/promises";

export async function readOxlintSchema<Schema>(): Promise<Schema> {
  const schema = await readFile(
    new URL("../node_modules/oxlint/configuration_schema.json", import.meta.url),
    "utf8",
  );
  return JSON.parse(schema) as Schema;
}
