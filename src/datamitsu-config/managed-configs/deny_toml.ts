import { tomlStringifyOptions } from "../constants";

// cargo-deny policy. Baseline covers the checks datamitsu runs by default
// (`cargo deny check advisories bans`): `[advisories]` (RustSec DB) and `[bans]`
// (duplicate/forbidden crates). Add a `[licenses]` policy if you later enable the
// licenses check. User edits under these tables are preserved on reconcile.
export const denyToml: config.ManagedConfig = {
  content: (context) => {
    const data = TOML.parse(context.originalContent || "");

    return TOML.stringify(
      {
        ...data,
        advisories: { yanked: "warn", ...(data.advisories as object) },
        bans: { "multiple-versions": "warn", ...(data.bans as object) },
      },
      tomlStringifyOptions,
    );
  },
  otherFileNameList: ["deny.toml", ".deny.toml"],
  projectTypes: ["rust-project"],
  scope: "project",
  tools: ["cargo-deny"],
};
