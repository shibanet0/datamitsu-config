import { AGENTS_MD, upgradeAgentsReference } from "../agents-upgrade";
import { withTrailingNewline } from "../utils";

export const aiTools: config.MapOfManagedConfigs = {
  ".cursor/rules": {
    linkTarget: "../AGENTS.md",
    scope: "git-root",
  },
  ".cursorrules": {
    linkTarget: "AGENTS.md",
    scope: "git-root",
  },
  ".github/copilot-instructions.md": {
    linkTarget: "../AGENTS.md",
    scope: "git-root",
  },
  ".windsurfrules": {
    linkTarget: "AGENTS.md",
    scope: "git-root",
  },
  "AGENTS.md": {
    content: (context) => {
      // Prefer existingContent (reflects prior layer merge transformations),
      // fall back to originalContent (raw file from disk)
      const existing = context.existingContent ?? context.originalContent;
      if (existing) {
        return withTrailingNewline(upgradeAgentsReference(existing));
      }

      // Fallback for new files (no existing content)
      return withTrailingNewline(AGENTS_MD);
    },
    scope: "git-root",
  },
  "CLAUDE.md": {
    linkTarget: "AGENTS.md",
    scope: "git-root",
  },
  "GEMINI.md": {
    linkTarget: "AGENTS.md",
    scope: "git-root",
  },
};
