# CI: Results that permit the next stage

Use this section when you design CI, check the `Release` graph, or investigate a skipped job. R7 applies: select checks for the selected products and route. **CI coverage does not select products for release.** Neither successful CI nor manual selection by the operator authorizes publication. The agent uses only authorized files and evidence. A safe local check within the existing assignment does not need new approval. The operator is responsible for authorized external transitions. The workflow enforces the gate conditions. The examples specify checks for the reviewer. They are not instructions to run commands.

## R9. Calculate the required set and check it in full

**Inputs.** Use the trusted repository profile at a pinned revision. It specifies products, joint release groups, the dependency graph, and path ownership. For each product or group, the profile explicitly specifies required checks by event, build target, and distribution form. For each check, it specifies the exact name, expected GitHub App/source, workflow, and permitted `check suite` for the event. The event supplies the source revision and comparison base. The jobs that actually appear do not constitute a plan.

**Actions.** For a PR or an ordinary push, map changed paths to their owners. Include transitive consumers of changed components. Include the dependencies necessary to build those consumers. A change to a shared module, root lockfile, packager configuration, or CI requires checks for all affected consumers. If you cannot reliably narrow the scope of a shared change, check the entire declared set. For a merge queue, include the entire group under test, not the diff of one PR. Do not treat an incomplete diff as an empty change.

For `Release`, use a different basis for the plan. By default, the manual route includes all declared releasable products. A tag selects the product or group that uniquely matches it. Expand an explicit joint release group in full. A dependency alone adds build work, not a publication destination. A path filter must not reduce the operator's request. For `unstable`, check destination eligibility for the **entire** requested set before the first write to any destination. Independent groups can proceed separately only after this common check succeeds.

The trusted planner builds the `product × target × check` list independently of `select`. For each target, it derives the checks and required output names from the distribution form, standard toolchain, and consumer requirements. The selector result, matrix contents, and existing artifacts do not determine this list.

- For pure JS without a build stage, run the standard tests. Check that the distributed module imports correctly. Do not add a fictitious build. For JS/TS with a lockfile, install dependencies without changing the lockfile.
- For TS, check types. If the product supplies declarations, check that the consumer can resolve them. Do not require executable JS for a types-only package.
- For a CLI, check the entry point from the distributed package. For Go, check the applicable packages and the build for the declared target. For a frontend with a build stage, check the build output and the standard tests.
- For OCI, check the built image for the declared platform. For WASM, check that the distributed consumer loads and uses the actual module. The presence of TS neither cancels nor requires these checks.

Require a snapshot only if the [build rules](build.md) specify one for that form. Do not rebuild the same binaries for packaging.

**Outputs.** Produce a plan with named cells and a separate justification for inapplicable work. Keep one aggregator, `CI / required`, present at all times. Keep its name unchanged in protection rules. Do not apply path or branch filters that could suppress the required workflow on an event it serves. Select work **inside** the graph. The aggregator depends on the planner and all runner families through `needs`. Evaluate it with `always()`, even if a dependency fails. It does not execute product code.

**Gate.** `ciGate(plan, observed)` receives the trusted plan for the current event and revision. For the profile helper requirements, see [runtime](runtime.md). The plan format is `{status:"success", complete:true, noOpReason:null, cells:[...]}`. Include only applicable cells in `cells`. Justify exceptions before results arrive. Do not create `N/A` cells.

A cell has the fields `{product, name, target, workflow, event, source, suite, testedSha, run, attempt, outputs:[names]}`. The first ten fields define its identity. `testedSha` is a full SHA. Identifiers are nonempty strings. `attempt` is a positive integer. For each target, use the producer's `run` and `attempt`, not the aggregator's.

Each record in `observed` contains the same identity, `conclusion`, and `outputs:{name:{run,attempt,artifact,digest}}`. A source outside the product code authenticates the observations. It confirms check completion and binds each output name, artifact ID, and digest to the cell and producer attempt. A job's own report does not establish this link. These are inputs to the aggregator, not a new log schema.

```text
ciGate(plan, observed):
    require a trusted plan, status == "success", complete == true
    check the structure and types of both inputs; require authenticated observed
    if cells is empty:
        pass only if observed is empty, noOpReason is a nonempty string,
        and the reason documents an explicit planner decision after the coverage check
    else:
        require noOpReason == null
        reject duplicate keys (product, target, name) in each list
        require identical key sets in cells and observed
        for each cell and its corresponding record obs:
            require an exact match for all identity fields
            require obs.conclusion == "success" for the completed check
            reject empty, duplicate, or ambiguous output names
            for each name in cell.outputs:
                require exactly one record e = obs.outputs[name]
                require e.run == cell.run and e.attempt == cell.attempt
                require verified artifact and digest for this specific output
    reject any violation; otherwise permit only the next stage of the route
```

`skipped`, `neutral`, cancellation, failure, a pending result, and a missing required cell do not equal `success`. This applies even if the interface treats a conditionally skipped job as successful. A planner failure, an empty runner matrix, or a skipped dependency does not prove that there is no work.

| Context                            | What to bind the result to                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pull_request`                     | Identify the change by repository, PR number, and **current** head SHA. Record separately the SHA that CI actually tested. Use the current test merge commit for that base/head pair if CI evaluates the checks there. Otherwise, use the current head if that is the expected suite. Do not choose a more convenient successful SHA.                                                                           |
| `merge_group` (`checks_requested`) | Use a separate handler. Confirm that the current group on the required base includes the current PR with the same head. Confirm that the required suite succeeded on that group's exact SHA. A result from an earlier group or an individual PR cannot replace it.                                                                                                                                              |
| `push` for stable                  | Require the successful `push` suite that the profile specifies. It must come from the trusted source at the exact product SHA from the tag event. Confirm the required branch/line and the standard history and version restrictions. The tag itself, a dispatch at the same SHA, and a successful PR do not prove that the push checks passed. Before a write, the tag must still resolve to the prepared SHA. |

**Records.** Record the source SHA separately from the tested SHA. Record the event and base, group membership, plan version, check name and source, series/suite ID, actual run/attempt, result, and evidence link for each cell ([record format](records.md)). After an authorized PR handoff, report `PR opened` separately from `pending`, `passed`, `failed`, or `unavailable`. Do not wait for `pending` to finish. Read only authorized information. For GitHub evaluation rules, see [required checks, sources, queues, and skipped checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks).

**Failure and retry.** Identify the first unconfirmed cell and the reason. If the head, base, or queue membership changes, reestablish the link to the current suite. Do not accept a check of the same name from another app or a manual run at a matching SHA. An unavailable status means that evidence is missing. It does not authorize continuation.

## R8. Separate runners by trust level

**Inputs.** Identify the control workflow revision and the independently pinned publisher. Resolve `product_ref` once to the product SHA. Identify the runner profile, hosting platform, and pinned versions of the actions, runner, and validation tool. If the repository uses GitHub Enterprise Server (GHES), identify its version. Trust in the control branch does not extend to the code under build.

**Actions.** Build, install, and smoke-test product code without publication secrets, repository write access, or `id-token: write`. Grant only the access necessary to read source files. Do not persist credentials in the checkout. Use separate clean, disposable environments for build runners and trusted jobs. Do not share a Docker socket/daemon, working directories, processes, volumes, accessible credentials, mutable code, or caches. A self-hosted runner label, a container on a shared host, or new registration on a machine that is not clean does not prove isolation. Prevent access to host service credentials. See [runner isolation and checkout of product code](https://docs.github.com/en/actions/reference/security/secure-use).

Before code execution, establish whether the [cache access restrictions](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching) apply to the actual versions. `cache-mode: none` prohibits reads and writes. Permit `read` only for authorized reads of nonsecret dependencies without write capability. These modes limit the **cache token**. They are not `permissions` values for `GITHUB_TOKEN`. Set the mode at workflow or job level. Check all job-level overrides. Set an explicit limit on the calling `jobs.<id>.uses`, or confirm that it inherits an **explicit** limit. The platform must reject a reusable workflow's request for more access. Do not let the called workflow choose the upper limit. Include `setup-*` caches, post steps, and other backends, including the OCI builder cache. The GitHub mode does not protect a separate store.

The usual restriction for low-trust events does not protect `workflow_dispatch` on `main`. The event permits writes to the default branch cache even if the selected `product_ref` comes from another party. Removing the save step, using new keys, using a restore-only action, or manually setting `ACTIONS_CACHE_MODE` does not revoke the token's capability. Trusted jobs must not restore a cache that product code could have populated.

**Outputs.** A separate trusted job without write access verifies the initiator, workflow, route, completeness of results, and immutable manifest with its digest. Only a positive decision from this job opens the separate publisher job through `needs`. The publisher uses pinned trusted code. It accepts artifacts as data. It does not execute workflows, actions, hooks, scripts, or binaries from the artifacts. `verify` ends here with a report and no publisher.

**Gate.** GitHub issues the [job token](https://docs.github.com/en/actions/concepts/security/github_token) when the job starts, not after a successful step. Do not check product input in a job that already has privileges on the promise that it will “enable privileges later.” For `workflow_call`, the token belongs to the caller's repository, not the reusable workflow's repository. The chain can retain or reduce privileges. It cannot increase them. Set minimum privileges on the calling job. Check all nested calls. Environment and OIDC conditions apply to a specific destination. Neither the choice of `mode` nor `workflow_call` increases trust in the calling code.

Assign one protected environment and distinct trusted publisher job per publishing service. Do not share credentials across services or expose them to build or verify jobs. For either authentication method, read the effective protections and branch/tag allowlist; verify that they admit the controlling workflow ref. A named environment alone proves nothing. Hold on a failed read, missing policy or mismatch. Provisioning environments, credentials or registry trust requires separate authority.

For each public registry operation, require trusted OIDC publishing if supported. Verify the destination's binding to the authorized repository, workflow and environment. Grant `id-token: write` only to the trusted job needing the exchange. Failed exchange or misconfigured trust is not lack of support: hold without token fallback. For an unsupported operation, require explicit non-OIDC authorization. Verify that only the designated protected job can obtain the credential and that destination-side grants limit it to the exact destination and operation. Hold if either proof is missing; do not require an OIDC binding for this path.

On Recover, these checks authorize only the current executor C. Its workflow identity does not replace original builder A in provenance for product B.

**Records.** For each boundary, identify who could execute code and where that code came from. Record the actual privileges, environment, stores, and cache scope available. Identify the nonsecret evidence that confirms these facts. Distinguish the desired configuration from a proven platform restriction.

**Failure and retry.** If the runner or validation tool does not support a required restriction or its syntax, block the route. On GHES, apply the same check to the installed GHES version. If evidence does not prove isolation, block the route. Accept an independent equivalent only if evidence shows enforcement outside the control of product code. Examples include a completely inaccessible cache service and isolated disposable machines. The equivalent configuration must also pass schema validation. Do not hide a validation tool error. Do not simulate protection with an environment variable.

## A4. Check the entire chain before merge

**Inputs.** List all callers, reusable workflows, and receivers with their revisions, including unselected destinations. Include the input/output contract, tool versions, and event rules. By default, use one active `Release` DAG, including when you use `workflow_call`: `resolve → prepare/build → package/smoke → commit manifest`. After that, permit only authorized route jobs. A split through `workflow_run` is an alternative. It is not a second concurrent publisher.

**Actions.** The authorized reviewer compares the **entire list** with the [GitHub Actions syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax). The reviewer checks the entire list with pinned [actionlint](https://github.com/rhysd/actionlint). In a test copy, the reviewer removes `runs-on` from a downstream job with `steps`, even outside the selected route. The same check must identify the error in that copy. After restoration of the valid input, the entire list must pass. A job that calls a reusable workflow through `jobs.<id>.uses` normally has no `runs-on`. A YAML parser does not check this distinction.

For each input, trace the value types and sources, `if`, `needs`, matrix, named output, and receiving job. For manual input, apply R1 and the standard workflow branch selector. The default branch must contain `workflow_dispatch` for the form to be available. In every tag-push producer, exclude the reserved prefix `auto-prerelease/` (manual tags `auto-prerelease/<product-or-group>/<V>`), regardless of the token in use. Do not rely on `GITHUB_TOKEN` event suppression.

For a split graph, check the [`workflow_run` semantics](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run). The receiver file must exist on the default branch for this event. The `workflows` list means **OR**. Completion of one listed workflow triggers the receiver. It does not confirm completion of the others. `completed` includes unsuccessful results. The receiver checks `workflow_run.conclusion == success`, source, event, route, and preparation identity. The receiver's own default branch SHA does not replace the product SHA. For each required output, the receiver checks the actual source run, attempt, ID, and digest, not the “latest successful” attempt. Multiple producers need an explicit barrier for the complete plan of one preparation. The documented limit is three consecutive downstream `workflow_run` transitions after the initial workflow. Do not plan a fourth transition this way.

**Outputs.** Map each event to its required cell, checked output, and consumer: event → required cell → checked output → consumer. Give separate decisions on schema validity, graph behavior, and observed activation. The following short negative controls apply to T17/T18/T21/T25. They do not replace the common scenario table.

- A shared input changed, but the selector returned an empty matrix. Even if the matrix job succeeded, `CI / required` must reject the plan because consumers are missing.
- The PR head did not change, but the test merge commit changed. A successful check with the same name belongs to the old suite. Reject the result until evidence confirms the current suite. The queue separately requires the current `merge_group`.
- A dispatch from `main` builds a `product_ref` with changes not yet in the default branch. The cache save step is absent, but the job still has write access to the trusted cache. Reject the route before product code executes.
- The first `workflow_run` succeeded, but one required platform has not yet supplied a result. The receiver blocks publication. Accept a cell from another attempt only if evidence binds it to the same preparation and to the exact attempt that produced the output.

**Gate.** To claim a verified graph, require a positive schema control, rejection of the damaged input, and condition checks on data with simulated publishers. A permitted skip of an optional branch does not block the route. A skipped required branch always blocks it. None of these checks confirms registry acceptance. None requires a trial dispatch, merge, or publication.

**Records.** Record the files and revisions, validation tool version and applicability, negative control diagnostics, actual results, and gaps. Only authorized service-side evidence linked to the original run confirms receiver activation. Do not attribute a `Summary` to a graph that was not scheduled to run.

**Failure and retry.** Find the first handoff that did not occur. Do not rebuild successful products to diagnose the receiver. An unavailable check means “not confirmed.” Acceptance of a negative control means “check ineffective.” Report the specific gap to the responsible party. After manifest commitment, the [publication and recovery rules](publication.md) govern continuation. Do not use a new manual `stable`.
