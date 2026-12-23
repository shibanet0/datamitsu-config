export function githubOutputPath(): string | undefined {
  return process.env.GITHUB_OUTPUT || undefined;
}

export function githubStepSummaryPath(): string | undefined {
  return process.env.GITHUB_STEP_SUMMARY || undefined;
}
