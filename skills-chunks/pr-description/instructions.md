# PR description

If asked only for a description, return only the ready-to-copy PR or MR body in chat. If asked to open or create a new PR or MR, compose its body using this guidance, then continue the authorized creation workflow with that body rather than stopping at a chat draft.

Follow the repository's existing template or conventions when present. The authoritative comparison is the PR or MR diff the forge shows reviewers for the intended source and target. Honor an explicit target; do not assume `main`. If that diff is unavailable and a local comparison is already permitted, compare the merge base of the intended source and target to the intended source commit, not the two branch tips. Label it as an estimate. Without the forge diff, state what evidence the draft uses and what could not be verified. Do not include uncommitted changes, guess, or run Git or remote operations automatically.

This skill grants no permission to change files, fetch remotely, post, operate on branches, or perform release actions. Do not infer permission to commit, push, or merge, and do not post unsolicited comments.

Lead with the smallest meaningful change a consumer would notice: what happened before and what happens now. Pair it with concrete evidence when available. Distinguish intended effects from observed results, and name material checks that were not run. For a behavior-preserving refactor, lead instead with the behavior meant to stay unchanged and cite concrete evidence for that invariant; note any evidence gap rather than claiming total equivalence.

If a migration, written data, or client state will outlast a code revert, identify who or what is affected, what reverting code will not restore, and what separate recovery steps are needed. Mark untested recovery steps as untested; say when recovery is unknown.

A single line can cover a trivial change. Do not impose headings, diagrams, or boilerplate danger scores. Before replying, match each observed result to its evidence and remove unsupported claims.
