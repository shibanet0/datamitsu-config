import fsPromise from "node:fs/promises";
import path from "node:path";

const SCHEMA_URL = "https://www.schemastore.org/dependabot-2.0.json";

const response = await fetch(SCHEMA_URL);
if (!response.ok) {
  throw new Error(`Failed to fetch ${SCHEMA_URL}: ${response.status} ${response.statusText}`);
}

const schema: unknown = await response.json();

const schemaPath = path.join(import.meta.dirname, ".cache/schemas/dependabot_2.0_schema.json");
await fsPromise.mkdir(path.dirname(schemaPath), { recursive: true });
await fsPromise.writeFile(schemaPath, `${JSON.stringify(schema, null, 2)}\n`, "utf8");

console.log(`Wrote ${schemaPath} from ${SCHEMA_URL}`);
