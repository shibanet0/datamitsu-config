import { safeJsonParse } from "../utils";

export const turboJson: config.ManagedConfig = {
  content: (context) => {
    const data = safeJsonParse(context.existingContent ?? context.originalContent);
    const project = safeJsonParse(context.originalContent);

    return (
      JSON.stringify(
        {
          ...data,
          $schema: "https://turbo.build/schema.json",
          globalEnv: [
            ...new Set([
              "CI",
              "PORT",
              "TZ",
              ...(Array.isArray(data.globalEnv) ? data.globalEnv : []),
              ...(Array.isArray(project.globalEnv) ? project.globalEnv : []),
            ]),
          ],
          tasks: {
            ...data.tasks,
            build: {
              dependsOn: ["build:lib", "^build"],
              outputs: ["dist/**", ".next/**", "!.next/cache/**"],
            },
            "build:lib": {
              dependsOn: ["^build:lib"],
              outputs: ["dist/**", ".next/**", "!.next/cache/**"],
            },
          },
        },
        null,
        2,
      ) + "\n"
    );
  },
  projectTypes: ["turbo-package"],
  scope: "git-root",
};
