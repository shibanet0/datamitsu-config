import { devNull } from "node:os";

export function fixtureEnvironment(overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  // Hook processes inherit repository paths and proxy state; fixtures must start outside both.
  const inherited = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !/^(?:GIT_|LEFTHOOK|DATAMITSU_LEFTHOOK_)/.test(key),
    ),
  );
  return {
    ...inherited,
    GIT_CONFIG_GLOBAL: devNull,
    GIT_CONFIG_SYSTEM: devNull,
    ...overrides,
  };
}

export function takeCoreReleaseToken(): string | undefined {
  const token = process.env.DM_CORE_RELEASE_TOKEN;
  delete process.env.DM_CORE_RELEASE_TOKEN;
  return token || undefined;
}
