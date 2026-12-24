import { filterIgnore, ignoreGroups } from "../ignore";

export const dockerignore: config.ManagedConfig = {
  content: (context) => {
    const mergedRules = tools.Ignore.parse(
      [tools.Ignore.stringify(ignoreGroups), filterIgnore(context.originalContent || "")].join(
        "\n",
      ),
    );

    return (
      tools.Ignore.stringify(mergedRules.groups, {
        groupOrder: mergedRules.groupOrder,
        lineEnding: "lf",
      }) + "\n"
    );
  },
  scope: "git-root",
};
