import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { parse, stringify } from "yaml";

import { skillInstructionsPath } from "../src/datamitsu-config/agent-bundle-paths.ts";
import { generatedSourceBanner } from "./bundling/banner.ts";
import { checkGeneratedOutput, writeGeneratedOutput } from "./lib/generated-output.ts";

const skillsDir = path.join(import.meta.dirname, "../resources/ai/skills-chunks");
const outFile = path.join(import.meta.dirname, "../src/datamitsu-config/skills.ts");
const releaseModules = ["contract.mjs", "profiles.mjs"] as const;
const checkedModules: Record<string, string> = {};

if (checkGeneratedOutput) {
  const temp = await fs.mkdtemp(path.join(tmpdir(), "datamitsu-skill-references-"));
  try {
    const packageDir = path.resolve(import.meta.dirname, "../packages/skills");
    execFileSync("pnpm", ["run", "generate:skills", "--out-dir", temp], {
      cwd: packageDir,
      stdio: "inherit",
    });
    for (const module of releaseModules) {
      checkedModules[module] = await fs.readFile(path.join(temp, module), "utf8");
    }
  } finally {
    await fs.rm(temp, { force: true, recursive: true });
  }
}

const entries = await fs.readdir(skillsDir, { withFileTypes: true });
const skillDirs = entries
  .filter((e) => e.isDirectory())
  .sort((a, b) => a.name.localeCompare(b.name));

interface SkillSource {
  adapter: string;
  claudeDescription?: string;
  instructions: string;
  managedName: string;
  name: string;
  references: Record<string, string>;
  varName: string;
}

const skills: SkillSource[] = await Promise.all(
  skillDirs.map(async (dir) => {
    const skillPath = path.join(skillsDir, dir.name);
    const instructionsPath = skillInstructionsPath(dir.name);

    const instructions = await fs
      .readFile(path.join(skillPath, "instructions.md"), "utf8")
      .then((r) => r.trim());

    const managedName = `dm-${dir.name}`;
    const adapterPath = path.join(skillPath, "adapter.md");
    const { adapter, claudeDescription } = renderAdapter(
      (await fs.readFile(adapterPath, "utf8")).replaceAll(
        "{{skillInstructionsPath}}",
        instructionsPath,
      ),
      dir.name,
      managedName,
    );

    const references: Record<string, string> = {};
    const referencesPath = path.join(skillPath, "references");
    let referenceEntries;
    try {
      const referencesStat = await fs.lstat(referencesPath);
      if (!referencesStat.isDirectory()) {
        throw new Error(`Skill references path must be a directory: ${dir.name}/references`);
      }
      referenceEntries = await fs.readdir(referencesPath, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      referenceEntries = [];
    }
    for (const entry of referenceEntries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.(?:md|json|mjs)$/u.test(entry.name)) {
        throw new Error(`Unexpected skill reference name: ${dir.name}/references/${entry.name}`);
      }
      if (!entry.isFile()) {
        throw new Error(
          `Skill reference must be a regular file: ${dir.name}/references/${entry.name}`,
        );
      }
      references[entry.name] = await fs.readFile(path.join(referencesPath, entry.name), "utf8");
    }
    if (dir.name === "release-pipelines") {
      Object.assign(references, checkedModules);
      for (const module of releaseModules) {
        if (!Object.hasOwn(references, module)) {
          throw new Error(`Missing compiled skill reference: ${module}; run generate:skills`);
        }
      }
    }

    const varName = `SKILL_${dir.name.replaceAll("-", "_").toUpperCase()}`;
    return {
      adapter,
      claudeDescription,
      instructions,
      managedName,
      name: dir.name,
      references: Object.fromEntries(
        Object.entries(references).sort(([a], [b]) => a.localeCompare(b)),
      ),
      varName,
    };
  }),
);

/**
 * Escapes markdown for embedding in a template literal.
 *
 * The backslash pass has to come first, and it was missing: a chunk containing `C:\Users\…` emitted
 * `\U` into the literal, which evaluates to `U` — so the AGENTS.md shipped to consumers read
 * `C:Users…`. The blanket `/* eslint-disable *\/` this file used to carry hid it, because
 * `no-useless-escape` is exactly the rule that spots it.
 */
const escape = (s: string) =>
  s.replaceAll("\\", "\\\\").replaceAll("`", "\\`").replaceAll("${", "\\${");

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

function renderAdapter(source: string, name: string, managedName: string) {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(source);
  if (!frontmatter) {
    throw new Error(`Skill ${name}: adapter.md must begin with YAML frontmatter`);
  }
  const fields: unknown = parse(frontmatter[1]!);
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
    throw new Error(`Skill ${name}: frontmatter must be a mapping`);
  }
  const {
    "claude-description": claudeDescription,
    description,
    name: declaredName,
    ...unknown
  } = fields as Record<string, unknown>;
  if (declaredName !== name || typeof description !== "string" || !description.trim()) {
    throw new Error(`Skill ${name}: expected matching name and nonempty description`);
  }
  if (
    claudeDescription !== undefined &&
    (typeof claudeDescription !== "string" || !claudeDescription.trim())
  ) {
    throw new Error(`Skill ${name}: claude-description must be a nonempty string`);
  }
  if (Object.keys(unknown).length > 0) {
    throw new Error(
      `Skill ${name}: unsupported adapter fields: ${Object.keys(unknown).join(", ")}`,
    );
  }
  return {
    adapter: `---\n${stringify({ description, name: managedName })}---\n${source.slice(frontmatter[0].length)}`,
    ...(claudeDescription === undefined ? {} : { claudeDescription }),
  };
}

const lines: string[] = [
  generatedSourceBanner,
  "",
  "// AUTO-GENERATED by scripts/gen-skills.ts — do not edit manually",
  "",
];

for (const skill of skills) {
  lines.push(
    `// ── Skill: ${skill.name} ${"─".repeat(Math.max(1, 64 - skill.name.length))}`,
    "",
    `const ${skill.varName}_INSTRUCTIONS = \`${escape(skill.instructions)}\`;`,
    "",
    `const ${skill.varName}_ADAPTER = \`${escape(skill.adapter)}\`;`,
    "",
  );
  if (skill.claudeDescription !== undefined) {
    const description = escape(skill.claudeDescription).replaceAll("\r", "\\r");
    lines.push(`const ${skill.varName}_CLAUDE_DESCRIPTION = \`${description}\`;`, "");
  }
}
for (const skill of skills) {
  lines.push(
    `const ${skill.varName}_REFERENCES: Record<string, string> = ${JSON.stringify(skill.references)};`,
    "",
  );
}

lines.push(
  "// ── Exports ─────────────────────────────────────────────────────────────────",
  "",
  "export interface SkillDefinition {",
  "  adapter: string;",
  "  claudeDescription?: string;",
  "  instructions: string;",
  "  managedName: string;",
  "  name: string;",
  "  references: Record<string, string>;",
  "}",
  "",
  "export const SKILLS: SkillDefinition[] = [",
);

for (const skill of skills) {
  lines.push(
    "  {",
    `    adapter: ${skill.varName}_ADAPTER,`,
    ...(skill.claudeDescription === undefined
      ? []
      : [`    claudeDescription: ${skill.varName}_CLAUDE_DESCRIPTION,`]),
    `    instructions: ${skill.varName}_INSTRUCTIONS,`,
    `    managedName: ${JSON.stringify(skill.managedName)},`,
    `    name: "${skill.name}",`,
    `    references: ${skill.varName}_REFERENCES,`,
    "  },",
  );
}

lines.push("];", "");

lines.push("// ── Hashes (sha256, computed at build time) ────────────────────────────────");

for (const skill of skills) {
  lines.push(
    `export const ${skill.varName}_INSTRUCTIONS_HASH = "${sha256(skill.instructions)}"; // prettier-ignore`,
  );
  lines.push(
    `export const ${skill.varName}_ADAPTER_HASH = "${sha256(skill.adapter)}"; // prettier-ignore`,
  );
}

lines.push("");

await writeGeneratedOutput(outFile, lines.join("\n"), "task generate:skills");
