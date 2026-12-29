import { data } from "@datamitsu-build/inline-tools/agent-workspace";

import nodeVersions from "../registries/nodeVersions.json";

export const agentWorkspaceApp: BinManager.App = {
  archives: { main: { inline: data } },
  bun: {
    binPath: "index.mjs",
    // The managed Bun installer requires a package and lock. The inline archive owns the CLI.
    ...nodeVersions.yaml,
    lockFile:
      "br:G6EBIBwHdjtOkFuxyiSE51NDdtt/WiSVN/rKDaIw17dBXNDyDp5Tn1PFI5IKf0yhI1z1uk3w6LiqGG7maYkFwa4zt44aWKUYuFB6LQiyd7TWZrW6g+8uGohGQ4PlSto1ul9OBR4LWAgVIXB1B1pRQi3JuNitwOKOz07HaUJZyOmu4SiVYvcYNT7s0qbUCsZwjIJdBHhp/g2a/mf3+GrAdiayHMlXn0rBZaVe/uZ92adH+xh81437yGYVH1UBGH1e8kQ+LQLQpy/1aTNSvOu3baPIO7+mIb9XJ1xv+WMHRVSsfoUczrlv9DbNQyjXyzX/bPrSwJaJFSgJPrHZDHi7s5ZTO8+uV+6ZCgTwDwE=",
  },
  dependsOn: ["jj", "wt"],
  description: "Isolate parallel agent changes in worker workspaces attached to a task checkout",
  runtimeEnv: {
    DATAMITSU_AGENT_WORKSPACE_JJ: "${APP_BIN:jj}",
    DATAMITSU_AGENT_WORKSPACE_WT: "${APP_BIN:wt}",
  },
  versionCheck: { disabled: true },
};
