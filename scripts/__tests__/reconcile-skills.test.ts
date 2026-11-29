import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { parse } from "yaml";

import { fixtureEnvironment } from "../../src/apps/test-support/env.js";
import { SKILLS } from "../../src/datamitsu-config/skills.js";

const ROOT = join(import.meta.dirname, "../..");
const CORE_CLI = join(
  dirname(fileURLToPath(import.meta.resolve("@datamitsu/datamitsu/package.json"))),
  "bin/index.js",
);
const fixtures: string[] = [];

const baseConfigPath = join(ROOT, "datamitsu.config.base.js");
afterEach(() => {
  for (const fixture of fixtures.splice(0)) {
    rmSync(fixture, { force: true, recursive: true });
  }
});

describe("skill reconciliation", () => {
  it("migrates managed Codex prompts into discoverable skills without deleting user prompts", () => {
    const cwd = mkdtempSync(join(tmpdir(), "datamitsu-skills-"));
    fixtures.push(cwd);
    const env = fixtureEnvironment();
    execFileSync("git", ["init", "--quiet", cwd], { env });
    writeFileSync(
      join(cwd, "datamitsu.config.js"),
      `function getMinVersion() { return "0.5.1"; }
function getConfig(input) {
  return {
    ...input,
    initCommands: [],
    managedConfigs: Object.fromEntries(
      Object.entries(input.managedConfigs).filter(([name]) =>
        name.startsWith(".agents/skills/") ||
        name.startsWith(".claude/skills/") ||
        name.startsWith(".codex/prompts/") ||
        name === "removed-skills-cleanup"
      )
    ),
    tools: {},
  };
}
`,
    );
    const prompts = join(cwd, ".codex/prompts");
    mkdirSync(prompts, { recursive: true });
    for (const skill of SKILLS) {
      writeFileSync(join(prompts, `${skill.name}.md`), `# /${skill.name}\n`);
    }
    const customPrompt = "# Project-specific prompt\n";
    writeFileSync(join(prompts, "custom.md"), customPrompt);

    const args = [
      CORE_CLI,
      "--before-config",
      join(ROOT, "datamitsu.config.base.js"),
      "config",
      "reconcile",
      "--skip-fix",
    ];
    execFileSync(process.execPath, args, { cwd, env, stdio: "pipe" });

    for (const skill of SKILLS) {
      const skillPath = join(cwd, ".agents/skills", skill.name, "SKILL.md");
      const content = readFileSync(skillPath, "utf8");
      const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(content);
      expect(frontmatter, skillPath).not.toBeNull();
      const metadata = parse(frontmatter![1]!);
      expect(metadata.name).toBe(skill.name);
      expect(metadata.description).toEqual(expect.any(String));
      expect(metadata.description.trim().length).toBeGreaterThan(0);
      expect(metadata.description.length).toBeLessThanOrEqual(1024);
      expect(existsSync(join(prompts, `${skill.name}.md`))).toBe(false);
      expect(existsSync(join(cwd, ".claude/skills", skill.name, "SKILL.md"))).toBe(true);
    }
    expect(readFileSync(join(prompts, "custom.md"), "utf8")).toBe(customPrompt);

    const first = SKILLS.map((skill) =>
      readFileSync(join(cwd, ".agents/skills", skill.name, "SKILL.md"), "utf8"),
    );
    execFileSync(process.execPath, args, { cwd, env, stdio: "pipe" });
    expect(
      SKILLS.map((skill) =>
        readFileSync(join(cwd, ".agents/skills", skill.name, "SKILL.md"), "utf8"),
      ),
    ).toEqual(first);
    expect(readFileSync(join(prompts, "custom.md"), "utf8")).toBe(customPrompt);
  });
  it("installs references on init and resolves both adapters from the consumer root", () => {
    const cwd = mkdtempSync(join(tmpdir(), "datamitsu-skills-init-"));
    fixtures.push(cwd);
    const env = fixtureEnvironment();
    execFileSync("git", ["init", "--quiet", cwd], { env });
    writeFileSync(
      join(cwd, "datamitsu.config.js"),
      `function getMinVersion() { return "0.5.1"; }
function getConfig(input) {
  return { ...input, bundles: { skills: input.bundles.skills }, initCommands: [], tools: {},
    managedConfigs: Object.fromEntries(Object.entries(input.managedConfigs).filter(([name]) =>
      name.startsWith(".agents/skills/") || name.startsWith(".claude/skills/"))) };
}
`,
    );

    const cli = [CORE_CLI, "--before-config", baseConfigPath];
    execFileSync(process.execPath, [...cli, "init"], { cwd, env, stdio: "pipe" });
    const resourcesRoot = join(cwd, ".datamitsu/ai/skills");
    const installed = SKILLS.flatMap((skill) =>
      Object.entries(skill.references).map(([name, contents]) => {
        const resource = join(resourcesRoot, skill.name, "references", name);
        expect(readFileSync(resource, "utf8")).toBe(contents);
        return [skill.name, name, contents] as const;
      }),
    );
    const args = [...cli, "config", "reconcile", "--skip-fix"];
    execFileSync(process.execPath, args, { cwd, env, stdio: "pipe" });
    for (const adapterRoot of [".agents/skills", ".claude/skills"]) {
      const adapter = readFileSync(join(cwd, adapterRoot, "release-pipelines/SKILL.md"), "utf8");
      const instructionPath = /`([^`]+\/release-pipelines\/instructions\.md)`/u.exec(adapter)?.[1];
      expect(instructionPath).toBe(".datamitsu/ai/skills/release-pipelines/instructions.md");
      expect(readFileSync(join(cwd, instructionPath!), "utf8")).toContain("Release pipelines");
      expect(
        readFileSync(
          join(cwd, ".datamitsu/ai/skills/release-pipelines/references/build.md"),
          "utf8",
        ),
      ).toContain("Go");
    }
    const skillPaths = SKILLS.flatMap((skill) =>
      [".agents/skills", ".claude/skills"].map((root) => join(cwd, root, skill.name, "SKILL.md")),
    );
    const first = skillPaths.map((file) => readFileSync(file, "utf8"));
    execFileSync(process.execPath, args, { cwd, env, stdio: "pipe" });
    expect(skillPaths.map((file) => readFileSync(file, "utf8"))).toEqual(first);
    expect(
      SKILLS.flatMap((skill) =>
        Object.keys(skill.references).map((name) =>
          readFileSync(join(resourcesRoot, skill.name, "references", name), "utf8"),
        ),
      ),
    ).toEqual(installed.map((entry) => entry[2]));
  });
});
