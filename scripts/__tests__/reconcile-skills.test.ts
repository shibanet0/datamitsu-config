import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

const baseConfigPath = join(ROOT, "packages/datamitsu-config/datamitsu.config.base.js");
afterEach(() => {
  for (const fixture of fixtures.splice(0)) {
    rmSync(fixture, { force: true, recursive: true });
  }
});

describe("skill provisioning", () => {
  it("installs managed skills without changing legacy adapters or prompts", () => {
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
    apps: {},
    bundles: { skills: input.bundles.skills },
    initCommands: [],
    managedConfigs: Object.fromEntries(
      Object.entries(input.managedConfigs).filter(([name]) =>
        name.startsWith(".agents/skills/") ||
        name.startsWith(".claude/skills/") ||
        name.startsWith(".codex/prompts/") ||
        name === "removed-skills-cleanup"
      )
    ),
    runtimes: {},
    tools: {},
  };
}
`,
    );
    const prompts = join(cwd, ".codex/prompts");
    const legacy = join(cwd, ".agents/skills/backlog/SKILL.md");
    const legacyContent = Buffer.from("# Customized project adapter\r\n");
    mkdirSync(dirname(legacy), { recursive: true });
    writeFileSync(legacy, legacyContent);
    execFileSync("git", ["add", "--", legacy], { cwd, env });
    mkdirSync(prompts, { recursive: true });
    for (const skill of SKILLS) {
      writeFileSync(join(prompts, `${skill.name}.md`), `# /${skill.name}\n`);
    }
    const customPrompt = "# Project-specific prompt\n";
    writeFileSync(join(prompts, "custom.md"), customPrompt);

    const args = [
      CORE_CLI,
      "--before-config",
      join(ROOT, "packages/datamitsu-config/datamitsu.config.base.js"),
      "init",
    ];
    execFileSync(process.execPath, args, { cwd, env, stdio: "pipe" });

    for (const skill of SKILLS) {
      const name = `dm-${skill.name}`;
      const skillPath = join(cwd, ".agents/skills", name, "SKILL.md");
      const content = readFileSync(skillPath, "utf8");
      const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(content);
      expect(frontmatter, skillPath).not.toBeNull();
      const metadata = parse(frontmatter![1]!);
      expect(metadata.name).toBe(name);
      expect(readFileSync(join(prompts, `${skill.name}.md`), "utf8")).toBe(`# /${skill.name}\n`);
      const claude = readFileSync(join(cwd, ".claude/skills", name, "SKILL.md"), "utf8");
      const claudeFrontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(claude);
      expect(claudeFrontmatter, name).not.toBeNull();
      const claudeMetadata = parse(claudeFrontmatter![1]!);
      expect(claudeMetadata.name).toBe(name);
      expect(claude.slice(claudeFrontmatter![0].length)).toBe(
        content.slice(frontmatter![0].length),
      );
      const instructions = `.datamitsu/ai/skills/${skill.name}/instructions.md`;
      expect(content).toContain(instructions);
      expect(claude).toContain(instructions);
      const installedInstructions = readFileSync(join(cwd, instructions), "utf8");
      expect(installedInstructions).toMatch(/^# /u);
      for (const [file, text] of [
        [skillPath, content],
        [`${name} Claude adapter`, claude],
        [instructions, installedInstructions],
      ]) {
        expect(text, file).not.toMatch(/https?:\/\//u);
      }
      expect(claudeMetadata).not.toHaveProperty("claude-description");
      if (skill.name === "backlog") {
        expect(claudeMetadata.description).not.toBe(metadata.description);
      }
    }
    expect(readFileSync(join(prompts, "custom.md"), "utf8")).toBe(customPrompt);
    expect(readFileSync(legacy)).toEqual(legacyContent);

    const first = SKILLS.map((skill) =>
      readFileSync(join(cwd, ".agents/skills", `dm-${skill.name}`, "SKILL.md"), "utf8"),
    );
    execFileSync(process.execPath, args, { cwd, env, stdio: "pipe" });
    execFileSync(process.execPath, [...args.slice(0, -1), "config", "reconcile", "--skip-fix"], {
      cwd,
      env,
      stdio: "pipe",
    });
    expect(
      SKILLS.map((skill) =>
        readFileSync(join(cwd, ".agents/skills", `dm-${skill.name}`, "SKILL.md"), "utf8"),
      ),
    ).toEqual(first);
    expect(readFileSync(join(prompts, "custom.md"), "utf8")).toBe(customPrompt);
    for (const skill of SKILLS) {
      expect(readFileSync(join(prompts, `${skill.name}.md`), "utf8")).toBe(`# /${skill.name}\n`);
    }
    expect(readFileSync(legacy)).toEqual(legacyContent);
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
        const installedReference = readFileSync(resource, "utf8");
        expect(installedReference).toBe(contents);
        if (name.endsWith(".md")) expect(installedReference, resource).not.toMatch(/https?:\/\//u);
        return [skill.name, name, contents] as const;
      }),
    );
    const args = [...cli, "config", "reconcile", "--skip-fix"];
    execFileSync(process.execPath, args, { cwd, env, stdio: "pipe" });
    for (const adapterRoot of [".agents/skills", ".claude/skills"]) {
      const adapter = readFileSync(join(cwd, adapterRoot, "dm-release-pipelines/SKILL.md"), "utf8");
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
    const multiRepoInstructions = join(resourcesRoot, "multi-repo-changes", "instructions.md");
    const examplePath = /\[transformation examples\]\(([^)]+)\)/u.exec(
      readFileSync(multiRepoInstructions, "utf8"),
    )?.[1];
    expect(examplePath).toBe("references/examples.md");
    const examples = readFileSync(join(dirname(multiRepoInstructions), examplePath!), "utf8");
    expect(examples).toContain("## Replace an exact Docker base image");
    expect(examples).toContain("## Update an exact JSON dependency pin");

    const skillPaths = SKILLS.flatMap((skill) =>
      [".agents/skills", ".claude/skills"].map((root) =>
        join(cwd, root, skill.managedName, "SKILL.md"),
      ),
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
