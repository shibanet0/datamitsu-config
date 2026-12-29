import { readFile, writeFile } from "node:fs/promises";
import { relative } from "node:path";

export const checkGeneratedOutput = process.argv.includes("--check");

export async function writeGeneratedOutput(
  file: string,
  content: string,
  regenerate: string,
): Promise<void> {
  if (checkGeneratedOutput) {
    await assertGeneratedOutput(file, content, regenerate);
  } else {
    await writeFile(file, content, "utf8");
  }
}

async function assertGeneratedOutput(
  file: string,
  expected: string,
  regenerate: string,
): Promise<void> {
  const actual = await readFile(file, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    return undefined;
  });
  if (actual !== expected) {
    throw new Error(`${relative(process.cwd(), file)} is missing or stale. Run ${regenerate}.`);
  }
}
