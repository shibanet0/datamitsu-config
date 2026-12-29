import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const taskfiles = ["Taskfile.yaml", "tests/Taskfile.yaml", "website/Taskfile.yaml"] as const;

describe("Taskfile descriptions", () => {
  it.each(taskfiles)("documents every task in %s", (file) => {
    const path = new URL(`../../${file}`, import.meta.url);
    const { tasks } = parse(readFileSync(path, "utf8")) as {
      tasks: Record<string, { desc?: string }>;
    };
    const undocumented = Object.entries(tasks)
      .filter(([, task]) => !task.desc?.trim())
      .map(([name]) => name);
    expect(undocumented).toEqual([]);
  });
});
