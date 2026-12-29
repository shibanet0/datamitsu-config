---
name: update-docs
description: Regenerate reference documentation when datamitsu apps, tools, project types, or managed configs change.
---

# Update reference documentation

When the configuration changes or its reference pages are out of date, run this task from the repository root:

```bash
pnpm dm exec task -- docs:generate
```

The task runs the generators for these pages:

- `website/content/reference/apps.md` lists managed applications.
- `website/content/reference/tools.md` lists configured tools and their operations.
- `website/content/reference/project-types.md` describes project type detectors.
- `website/content/reference/managed-configs.md` lists files managed by config reconciliation.

Review the diff for these four paths against the configuration change. Summarize which pages changed, or report that none changed. If an entry is wrong, correct the source and regenerate rather than editing the generated page. Leave unrelated changes untouched and stop before staging or committing.

## Pre-commit hook

Lefthook can regenerate and stage documentation during a commit. Invoking `docs:generate` directly does not run the hook, stage changes, or invoke `pnpm dm fix`.
