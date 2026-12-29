# Release pipeline acceptance: scenarios, profiles and failures

These are acceptance criteria, not a report of completed tests. Use the [installed instructions](../instructions.md) to make decisions. For details, see [build](build.md), [CI and events](ci.md), [publication and recovery](publication.md) and [records and evidence](records.md). The links refer to files in the same installation, regardless of the current working directory.

All examples are hypothetical. “Writes” are permitted changes **in the model**. The verifier compares the simulator log and final state with the expected results. The verifier does not contact real destinations. Diagnostics can describe a failure. “Zero writes” does not mean that you must hide the reason for failure. The agent describes or configures the route within the assignment. The operator selects an authorized task. Only the corresponding workflow job receives permission for a specific write. An example does not grant that permission.

By default, one `Release` graph handles the release route, including calls through `workflow_call`. T14 describes an alternative with `workflow_run`. The CI graph alone does not request delivery. The standard selector selects the workflow revision. The form fields are exactly `mode` and optional `product_ref`, except as specified in R1. The manual route selects the entire set that the trusted local repository profile declares for release. The release summary distinguishes `Mode`, `Actual outcome`, `What to install` and `Next safe action`. Give installation coordinates only after confirmation of delivery.

## Selection and build results

### T01 — One Go CLI with OSS and Pro variants

- **Inputs:** Manual `verify`. The profile declares one CLI. Select one available packaging implementation for it. Use OSS by default. Use Pro only with confirmed capabilities and access.
- **Actions:** Pin the SHA. Build one reference binary per variant and target. Extract the binaries from the packages. Check installation for each variant. Check an operation characteristic of each variant.
- **Outputs:** A variant matrix with digests and smoke test results. A manifest on complete success. `What to install: None`.
- **Gate:** Permit only safe preparation and verification without publisher privileges. Apply the same restrictions to hooks.
- **Writes:** Temporary files, safe run artifacts and the summary. No registry writes, tags or draft Release.
- **Failure and retry:** Absence of Pro does not block an applicable OSS profile. If the selected profile requires an unavailable capability, stop before any write. Identify the prerequisite. Do not hand off even a successful `verify` to the publisher.

### T02 — A tag selects a product, not the entire workspace

- **Inputs:** Independent API, CLI and SDK. A push of tag `cli/v2.3.0`. The CLI build requires the SDK.
- **Actions:** Match the tag to the CLI. Use version `2.3.0` and the event SHA. Use the SDK as a build input. Do not treat it as a release request.
- **Outputs:** A release plan and manifest for the CLI only. Then confirmations for its destinations only. If the profile declares a joint release group instead of an independent CLI, select the entire group.
- **Gate:** Require an unambiguous match to a product or group. Before publication, the tag must still point to the prepared SHA.
- **Writes:** Write only to the authorized destinations of the selected release unit. In the original example, do not publish the API or SDK.
- **Failure and retry:** Reject an unknown or ambiguous tag before any write. Do not select a product by directory name.

### T03 — A shared check within a group

- **Inputs:** A manual release. The entire set passes the preliminary check. Group A+B requires one shared result. Product C is independent.
- **Actions:** Simulate failure of the shared A+B check after the preliminary check passes. Evaluate the required results for C separately.
- **Outputs:** The same established cause blocks both parts of group A+B. C has its own outcome and, if delivery succeeds, its own receipt.
- **Gate:** Accept C only if its own conditions have confirmation. Partial success for A+B does not qualify C.
- **Writes:** Permit the writes that the route confirms for C. Do not publish or promote A or B.
- **Failure and retry:** Restore the missing shared result. Do not exclude B. Do not release C again if its release is complete.

### T04 — Embedded UI from a clean checkout

- **Inputs:** A clean checkout of the selected SHA without a prepared `dist`. The Go product delivers an embedded UI. One variant includes WASM.
- **Actions:** Prepare the resources before the Go build. Run the installed package without the source tree. In the HTTP model, get the page. Then fetch the JS and CSS at the addresses in the page. Check the type and expected content, not just the status. For the WASM variant, fetch the module itself. Check the module.
- **Outputs:** The relationship between the resources and the build inputs. Results of requests to the delivered binary for each variant.
- **Gate:** The resources must match the specific variant. Reject an HTML placeholder in place of JS.
- **Writes:** Local outputs and safe `verify` evidence only. Do not publish.
- **Failure and retry:** Reject the package if a resource is missing. After correction, repeat the same installation check. Do not put files next to the binary to make the check pass.

### T05 — Empty or stale `dist`

- **Inputs:** Two states after UI preparation. In one, the directory is empty. In the other, it contains files that do not match the resources of the selected revision.
- **Actions:** Before handoff to Go, check completeness. Compare the resources with the expected preparation result.
- **Outputs:** A reason for rejection that identifies the missing resource or the resource with incorrect content. The Go build has not started.
- **Gate:** The existence of the directory alone is not sufficient.
- **Writes:** Local preparation diagnostics only. No Go binary, release package or external writes.
- **Failure and retry:** Restore the resources from the recorded inputs. Repeat the comparison. Do not use files left from another build.

### T06 — Explicit OCI name exception for `unstable`

- **Inputs:** Manual `unstable`. The profile explicitly uses **only the normal name** `image` for unstable OCI delivery. It also declares npm package `pkg`.
- **Actions:** Prepare unstable version `V` from the selected SHA. Map the OCI version to `image:V` and its separate channel tag to `image:unstable`. For npm, use `pkg@V` and `pkg@unstable`.
- **Outputs:** Verified exact coordinates, digests and separate results for the channel moves. The exception applies to the OCI name, not to content identity, ownership or the trust model.
- **Gate:** Check the entire set in advance. Require a trusted publisher. Require all mandatory receipts before promotion.
- **Writes:** Write only to the specified destinations. Do not copy to `image-unstable`. Do not change `latest`, `preview`, `next`, a Git tag or a GitHub Release.
- **Failure and retry:** Without explicit configuration, do not infer an exception from the presence of an image. Stop the write if the coordinates differ from the plan.

### T07 — A branch moves after reference resolution

- **Inputs:** `unstable`. At resolution, `product_ref` pointed to SHA A. At the start of the build, it points to B.
- **Actions:** Pass A to all product jobs. Do not resolve the reference again. Get the publisher code from an independently pinned trusted revision.
- **Outputs:** The manifest, package metadata and receipts agree on A. The B now visible does not change the preparation version.
- **Gate:** Branch movement alone does not invalidate A. Accept only confirmed results for A.
- **Writes:** Only the normal writes of the selected route for A.
- **Failure and retry:** Reject a substituted result for B before acceptance or publication. Do not continue with the current branch tip.

### T08 — Incomplete set of `unstable` destinations

- **Inputs:** Manual `unstable` selects the CLI and SDK. The SDK has an npm destination. The CLI has no suitable unstable destination.
- **Actions:** Check the entire requested set, including the CLI, before any write. Do not filter products by publisher availability.
- **Outputs:** Rejection of the entire request. Identify the CLI and the reason. `What to install: None`.
- **Gate:** A successful check of only the SDK does not open an independent route before the preliminary check of the entire set.
- **Writes:** Zero preparation or release writes for either product.
- **Failure and retry:** Do not substitute another mode. Do not silently reduce the request. Permit a new plan only after correction of the discrepancy with the profile.

## Delivery, order and ownership

### T09 — npm accepted the package, but OCI is absent

- **Inputs:** One release requires npm and OCI. An npm receipt exists. OCI reported an error.
- **Actions:** Read the actual npm bytes. Read the OCI state. If you prove that OCI is absent, transfer only the original verified OCI content. Check the index and platforms at the destination.
- **Outputs:** First, a partial outcome with the exact npm coordinate. Then, both receipts for the same manifest, not a promise to move the channel.
- **Gate:** Confirm the identity of the original records and payload. Promotion requires a separate transition after all mandatory receipts.
- **Writes:** Only the missing immutable OCI object and its receipt. Do not change channels at this step.
- **Failure and retry:** Stop if the bytes differ or the state is unknown. Do not republish npm. Do not rebuild OCI.

### T10 — Only promotion remains

- **Inputs:** All mandatory immutable destinations have confirmation. The channel move is incomplete.
- **Actions:** Select only promotion. Hold the lock for the actual pointer. Read the state again under the lock. Compare the candidate's precedence under the lock.
- **Outputs:** A decision for the pointer and a confirmed final target.
- **Gate:** Require verified receipts and authorization for the move. If the pointer already has the same target, prove that the content is identical.
- **Writes:** Only the permitted move and its record. Zero product builds, packaging operations or publications.
- **Failure and retry:** On conflict, do not change the pointer. If the content is provably identical, record the result without another move.
- **Offline group control:** Give one of nine required versions a verified receipt and leave eight missing. Expect zero consumer alias writes, even for the visible member. Supply all nine receipts and split the current pointers between older, identical and newer owners. Expect only strictly forward moves of older pointers; retain the newer owner even if the bytes match.

### T11 — The higher-precedence candidate finished first

- **Inputs:** `latest` already points to `1.10.0`. Version `1.9.10` becomes ready later. For `preview`, the channel already accepted `run_number=32`. Run `31` of the same producer and epoch becomes ready later.
- **Actions:** Compare candidates under the lock. For stable, use SemVer precedence. For a preliminary channel, use the established order by `run_number` for the producer and epoch. For equal numbers, use the original preparation attempt to distinguish only genuinely new preparations.
- **Outputs:** Both current targets stay unchanged. Show the reason for holding the channel separately from successful immutable publication.
- **Gate:** `run_id` identifies a run. It does not establish chronology. A new publisher attempt does not make the preparation newer.
- **Writes:** Permit the immutable objects of the older candidate and the decision record. Do not roll back either channel.
- **Failure and retry:** For an unknown epoch, incomparable producers or a conflict at equal precedence, hold the channel until confirmation of the order and target.
- **Offline journal control:** On the first locked read with no intent, independently verify a retain-newer decision for this candidate, incumbent, target, channel and observed digest. Expect `promote/retained`, both digests equal to the observed digest, and completion without a pointer write. With an open intent, expect `superseded` instead. Reject swapped phases, unequal retained digests, missing proof or a decision for a different channel.

### T12 — The write succeeded, but the receipt is missing

- **Inputs:** The connection failed after transmission of an immutable package but before the receipt record.
- **Actions:** Use the original manifest to read the exact coordinate. Compare the identity and actual bytes with the expected values.
- **Outputs:** For a match, a recovered receipt with evidence of the read. An error status alone does not prove absence of the package.
- **Gate:** The same version number is not sufficient.
- **Offline PUT controls:** Model acceptance followed by `404` then matching bytes and required provenance: one PUT, bounded reads, one receipt. Lose the response and return only `404` through the limit: intent open, no receipt, resend or promotion. Independently verify service `E422` proof for the exact pending PUT: `publish/rejected` closes it at `publication-rejected`, without a receipt or unchanged retry. Reject a closure with no pending intent, journal-only proof or proof for another request or digest.

### T13 — A generated Git tag does not request a second release

- **Inputs:** Manual `prerelease` with empty `product_ref`. Tag `auto-prerelease/<product-or-group>/<V>` points to the event SHA. In one model, `GITHUB_TOKEN` suppressed the event. In the other, App/PAT generated a real tag-push event.
- **Actions:** Check the prefix exclusion in **all** tag-push producers, regardless of the token. In the first model, the manual graph continues without a second event. In the second, the event does not select a preparation route.
- **Outputs:** In both token cases, the manual route owns the source tag and the single preparation. If the profile declares a GitHub Release destination, publish exactly one GitHub Release marked Pre-release, not Latest. For registry-only delivery, do not create a GitHub Release.
- **Gate:** Obtain the right to process the release before any write. A matching tag name does not prove that the tag belongs to the earlier preparation.
- **Writes:** Only the owner of the manual route writes. The tag-push handler does not create a second preparation, tag or release.
- **Failure and retry:** If the origin of an existing name is unknown, hold the release. Do not move the tag. Check a confirmed retry against the original preparation.

### T14 — Where to find the outcome of a split graph

- **Inputs:** In the `workflow_run` alternative, the original `Release` finished preparation. Publication belongs to a different run.
- **Actions:** Link the original run/attempt and immutable index to the trusted receiver. Provide a way to find the corresponding outcome from the preparation result. Identify the source in the final summary.
- **Outputs:** The operator can distinguish “prepared only” from the final outcome. The operator can find the specific run with the receipts or the reason why no such outcome exists.
- **Gate:** The receiver must be active on the default branch. Verify the initiator. Confirm successful preparation. Confirm that the request specifies publication, not `verify`.
- **Writes:** Summaries of the corresponding runs. Only the receiver that passes the gate can make the authorized publication writes.
- **Failure and retry:** If there is no receiver, do not report preparation as delivery. Identify the missing transition. Do not invent a Summary for a job that did not run.

### T15 — Two repositories share one pointer

- **Inputs:** Two independent repositories update the same `pkg@next`. Both specify the same `concurrency.group` string.
- **Actions:** Simulate concurrent reads of the same old target. Check that the serialization mechanism covers both writers from the read through the decision write.
- **Outputs:** Identical group names in different repositories do not provide a shared lock. Record a decision to hold the channel or prove the sequence of updates.
- **Gate:** All writers of the actual pointer must participate in one effective mutual exclusion mechanism.
- **Writes:** Without that proof, make zero moves of the shared channel. With serialization, each candidate must check the current target again.
- **Failure and retry:** Do not use completion order to resolve the race. After restoration of single ownership, read the destination again.

### T16 — Cancellation and queue overflow

- **Inputs:** A writer is active. The waiting queue has reached its configured maximum. The next request suffers eviction, cancellation or failure to enter the queue.
- **Actions:** Compare durable records of waiting requests with actual queue outcomes. Identify a request without confirmation. Do not rely on scheduler order.
- **Outputs:** For each request, show the outcome, the reason for skipping it, or its waiting status and reconciliation action. Disappearance of a run does not mean completion.
- **Gate:** Do not interrupt an active write with a new request. Before continuing, check the owner, destination and precedence again.
- **Writes:** A durable record of the wait and decision. Only the active owner can change the pointer under the lock.
- **Failure and retry:** If cancellation follows a possible write, check the target first. Return only an incomplete request with provable inputs to processing. Do not promote a stale request.

## Evidence, trust boundaries and recovery

### T17 — The PR head passes, but the test merge fails

- **Inputs:** The check passes for the PR head SHA. A mandatory check fails for the corresponding test-merge SHA.
- **Actions:** Match each event and SHA to its specific result. Show both results. Do not transfer status between revisions.
- **Outputs:** Head: `passed`. Test-merge: `failed`, with the reason. The results do not confirm successful integration.
- **Gate:** The mandatory result must apply to the required revision.
- **Writes:** Safe CI diagnostics. No merge or publication.
- **Failure and retry:** Locate the error on the test-merge revision. A new head or a new base requires its own evidence.

### T18 — An inapplicable matrix cell and a missing matrix cell

- **Inputs:** In the first set, all mandatory targets are ready. An optional target does not apply. In the second set, the same conditions apply except that a mandatory archive is missing.
- **Actions:** For each target independently, match the product, platform and artifact ID to the expected producer run (`run_id`, `attempt`). Do not substitute the aggregator run.
- **Outputs:** The first set is complete with an explanation for the skip. The second set is incomplete even if the group status shows success. Name the missing target.
- **Gate:** Only the first set permits a complete manifest record and continuation on the requested route.
- **Writes:** For the second set, record evidence for available results and diagnostics. Do not publish or promote.
- **Failure and retry:** Obtain only the missing output under the original preparation identity. Check the entire set. Do not borrow a similar archive from a neighboring run.

### T19 — Completeness before publication of an immutable Release

- **Inputs:** The tag requires release notes and two files. In one case, the published immutable object lacks the second file. In the other, the object is still a draft.
- **Actions:** Under the lock, check the exact tag, SHA, ID, notes, files and digests. For a draft, complete the set. Verify the set **before** publication of the same ID.
- **Outputs:** For a complete draft, confirmation of the published ID with the final files and correct flags. For an incomplete immutable object, an explicit conflict.
- **Gate:** Before publishing the draft, prove its uniqueness, origin and completeness. Evaluate Latest under its own policy. Publication does not change repository visibility.
- **Writes:** Only missing elements of an eligible draft and the authorized transition to the published state. Do not repair an immutable object.
- **Failure and retry:** Do not create a replacement or duplicate. After an interruption, read the state of the same ID again under the lock.

### T20 — Bind the finalization result to the verified input

- **Inputs:** The preparation manifest identifies a verified unsigned package. Model three protected finalization cases: signing changes the binary, signing or stapling changes only the package, or the signer returns a detached signature.
- **Actions:** Verify the input. Finalize without compilation. Check the signature, any required stapled confirmation and the actual final files. If the binary changes, link its unsigned and signed hashes and compare the packaged binary with the signed hash. If only the package bytes change, record the new package digest and compare the enclosed binary with the original. For a detached signature, verify its separate bytes against the exact payload. The payload digest stays unchanged.
- **Outputs:** Immutable references and digests for the preparation manifest and the finalization record. The finalization record identifies the preparation, actor and final files.
- **Gate:** Verify both records, their binding, the finalization permissions and the actual final bytes. A missing or invalid binding blocks delivery even if the signer responded successfully. `verify` does not use signing services.
- **Writes:** Only the specified finalization, final artifacts and evidence. Use the checksums of the final files for delivery.
- **Failure and retry:** If the records do not link the original and final bytes, block delivery. Stop if the digest of the final payload differs from the digest in the verified finalization record. If the signing service result is unknown, read its state before you decide whether to retry. Do not sign again blindly.
- **Offline provenance control:** Serve a retained valid signed attestation for the exact platform package from the simulated destination. Matching subject, digest, workflow and product identities permit its receipt and, after all required dependency receipts, its wrapper. Remove the attestation or change the signature, subject, digest or either identity in turn. Even with successful registry authentication and identical bytes, expect no affected receipt, wrapper PUT or promotion.

### T21 — A trusted dispatch does not make product code trusted

- **Inputs:** The standard selector specifies `main`. The mode is `unstable`. `product_ref` specifies an unmerged, untrusted branch that can execute its own hooks.
- **Actions:** Check isolation before execution. Build the SHA on an isolated executor. Verify it there. Do not share a runner or daemon with trusted work. Do not permit writes to a cache that the publisher can access. Do not provide secrets or OIDC. Pass the verified packages to the publisher as data.
- **Outputs:** Separate identities for the product and control code, evidence of isolation and a verifiable handoff. The product does not need to merge into `main`.
- **Gate:** Reject unsafe configurations during the preliminary check. Selection of `main` does not replace proof of trust in the publisher and the calling workflow.
- **Writes:** Permit only temporary work and safe artifacts in the untrusted job. Only a separately authorized publisher can make an external write.
- **Failure and retry:** If product code has a shared daemon, write access to a trusted cache or OIDC, reject the request before execution of that code and before any write. Do not use manual approval to compensate for these risks.
- **Offline identity control:** Use the real trusted statement generator without signing, OIDC or network. Supply three distinct revisions: original builder A on `main`, product B on an unmerged ref and Recover executor C. Bind A/B and authenticated repository and owner IDs to the saved bytes using original build evidence. Expect A then B in the pinned npm verifier's dependency order and C only in the executor report. Swap slots, substitute C for A, omit or substitute IDs, remove original evidence or change its digest: require rejection. If the simulated destination can verify only C/B, hold even with matching bytes.
- **Offline authority control:** For both paths require a separate protected job and environment per service; deny failed policy reads, missing protections or a disallowed ref. For OIDC require matching registry trust; deny failed trust or exchange without token fallback. For an unsupported operation, admit explicitly authorized non-OIDC without an OIDC binding only with exclusive job custody and destination-enforced scope. Remove authorization, share the credential or broaden its destination or operation: expect zero writes.

### T22 — Parameter substitution before preparation

- **Inputs:** Three separate requests. The first has an unknown or compound `mode` value. In the second, a product input replaces the destination. In the third, the plan lacks a mandatory variant.
- **Actions:** Check the mode and permitted field combination against the interface. Compare destinations and variants with the trusted profile. Treat strings as data.
- **Outputs:** Three rejections. Identify the specific field or variant in each case. No request has an executable plan.
- **Gate:** Require a known mode, exact destinations and a complete set. Do not switch automatically to a more convenient mode.
- **Writes:** Zero preparation, package, tag or channel writes.
- **Failure and retry:** Correct the cause at the corresponding source. Do not execute strings. Do not complete a trusted plan with untrusted input.

### T23 — Recovery when the original run cannot run again

- **Inputs:** The original run is unavailable for rerun. A separate trusted `Recover` has an immutable locator for the original manifest and its digest. One set retains the records and payload. In the other set, retention of the necessary bytes has expired.
- **Actions:** Verify the locator, digest, original preparation identity, linked evidence and actual destination state. Identify the first incomplete transfer.
- **Outputs:** A plan to recover the specific missing part of the original release, or `blocked` with the name of the missing evidence or file.
- **Gate:** The normal window is 14 days if the settings support it and evidence proves retention of all necessary records and bytes. Run age alone guarantees nothing.
- **Writes:** Only the authorized operation for a result whose absence has separate confirmation, and its receipt. No manual `stable` or new preparation.
- **Failure and retry:** If payload retention has expired, make zero release writes, even if you know the digest. Do not take another package. Do not rebuild a replacement.

### T24 — Tag lookup returns `404`, but the draft is on the second page

- **Inputs:** Tag lookup returned `404`. Across all pages, exactly one draft matches. It is on page 2. File A matches. B is absent.
- **Actions:** Confirm that the publisher credentials can see drafts in the specific target repository. Under the lock, examine all pages. Check the ID, tag, SHA, preparation and assets under the lock.
- **Outputs:** One confirmed ID and a list of differences: keep A and add B. After reading B, confirm the complete set.
- **Gate:** Prove that the publisher can see drafts and that only one Release matches. Access to published Releases or a `404` does not prove draft visibility. If the target repository is private, check access for that repository. If it uses GHES, check draft visibility and pagination for that GHES version.
- **Writes:** Add only B to the ID that you found. Apply T19 to subsequent publication. Do not create a new draft.
- **Failure and retry:** If you lack visibility, miss a page or find a duplicate, stop with zero writes. On retry, check the object and files again.

### T25 — A schema error outside the route and a false join of events

- **Inputs:** In an unselected workflow, a job with `steps` lacks `runs-on`. Separately, in a valid schema, `workflow_run` lists two predecessors.
- **Actions:** Use a schema validator to check the entire chain, including the unselected file. For the second model, supply completion of only one predecessor. The list of names means OR. It does not wait for both predecessors.
- **Outputs:** Diagnostics identify the exact file and job. In the second model, list the missing mandatory outputs explicitly. Do not report false overall success.
- **Gate:** A call through `jobs.<id>.uses` can correctly omit `runs-on`. Neither a valid schema nor a single event is sufficient for publication.
- **Writes:** Diagnostics. Neither an invalid graph nor an incomplete set permits release writes.
- **Failure and retry:** After correction of the structure, check the entire list. Check the negative control. Separately confirm the `needs` relationships or the transfer of a complete manifest. Do not treat an event as a join of results.

### T26 — Clean installation and repeat reconciliation of two adapters

- **Inputs:** A clean consumer model. Use standard initialization and reconciliation of both specified adapters from the consumer root. Then supply the same input a second time.
- **Actions:** Compare the resulting instructions and resources for each adapter with the expected set. Follow links from the **installed** `instructions.md` into its `references/`. For links between chapters, start at the referring file. Do not substitute the source skill directory or the current process directory.
- **Outputs:** Both adapters install all declared resources. The links resolve. The second reconciliation produces no unexpected diff.
- **Gate:** Success for one adapter does not prove installation completeness. A file present only in the source tree does not prove it either.
- **Writes:** Only the specified local initialization and reconciliation results in the model. No external writes or unrelated files.
- **Failure and retry:** Reject a missing chapter, an unresolved link or an unexpected change on the second reconciliation. Identify the adapter and the difference. Do not hide the defect by copying a resource manually.

## Exercises for future authorized verification

Use these exercises with simulators. Do not start a live release. You may vary the product names, platform count, version values, event order and interruption point. Keep the conditions under test.

1. Given three products and one joint group, compare manual selection, a product tag and failure of one destination. Which results are still permitted?
2. Using the original manifest, you found the exact version in the registry. The channel now points to a newer target. The receipt for the first operation is missing. Which reads are necessary? Which writes are prohibited?

For isolated checks of tag selection, group membership, required CI and the order of candidates for prerelease channels, use the pure functions in [profiles.mjs](profiles.mjs). For helper requirements, see [runtime](runtime.md). These functions model decisions. They do not publish.

## P01–P10 — The profile determines what to deliver

The rows specify example destinations. They do not authorize writes. The mode and event determine writes under §3 of the [instructions](../instructions.md). `verify` has no write destinations. Use [CI](ci.md) for the plan and gate. Use [records](records.md) to commit the immutable preparation manifest. Use [publication](publication.md) only for requested delivery. The “Chapter” column identifies the applicable part of [build](build.md).

| ID  | Selection / build inputs                                                                                  | CI cells → artifact and consumer check                                                                                                                                                              | Profile destinations                                       | Chapter           | Reason for N/A                                                                              |
| --- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------- |
| P01 | `slug` / source JS                                                                                        | Tests → `.tgz`. An import from a clean installation returns the expected string.                                                                                                                    | npm `@acme/slug`                                           | R3, npm           | Transpilation: the package delivers source JS.                                              |
| P02 | `math` / TS                                                                                               | Type checks, tests and compilation → `.tgz` with JS and `.d.ts`. The consumer calls the export. It checks the result type.                                                                          | npm `@acme/math`                                           | R3, npm           | CLI: no `bin`.                                                                              |
| P03 | `types` / declarations                                                                                    | Packaging → `.tgz`. A clean TS consumer resolves `import type`. It rejects an incompatible type.                                                                                                    | npm `@acme/types`                                          | R3, npm           | Runtime smoke test: no executable API.                                                      |
| P04 | `fmt` / JS CLI                                                                                            | Tests → `.tgz`. After installation, call the declared `bin` with a sample. Compare the output.                                                                                                      | npm `@acme/fmt`                                            | R3, npm           | Native archives: Node.js executes the CLI.                                                  |
| P05 | Group `core` + `client` / both packages and private `codegen`. The selection excludes independent `docs`. | Build and packaging → two `.tgz` files. For the first time, `client@3.0.0` requires `core@^2.0.0`. A clean consumer uses both prepared packages without network access.                             | npm `@acme/core@2.0.0`, then `@acme/client@3.0.0`          | R3, npm workspace | Publication of `codegen`: build input only. `docs`: outside the group and dependency graph. |
| P06 | `scan` / Go CLI                                                                                           | Go tests and `linux/amd64` build → archive. The extracted `scan` processes a sample.                                                                                                                | GitHub Release `acme/scan`, file `scan-linux-amd64.tar.gz` | R3, GoReleaser    | npm: no wrapper.                                                                            |
| P07 | `probe` / Go CLI and npm wrapper. The selection excludes the independent JS SDK.                          | Go tests and `linux/amd64` build → binary. The npm `.tgz` contains the same bytes. The installed `bin` executes those bytes on the target platform.                                                 | npm `@acme/probe`; not `@acme/probe-sdk`                   | R3, Go and npm    | Separate archive: the profile delivers the CLI through npm.                                 |
| P08 | `api` / TS service                                                                                        | Type checks, tests and compilation → JS. OCI layout for `linux/amd64`. The container returns the expected JSON in response to a request.                                                            | OCI `ghcr.io/acme/api`                                     | R3, OCI           | npm: the image contains the JS. The profile declares no package.                            |
| P09 | `panel` / Go service and UI                                                                               | UI tests and build → resources. Go tests and build with embed → binary. OCI layout for `linux/amd64`. Get the HTML from the container. Fetch the JS/CSS that the HTML specifies from the container. | OCI `ghcr.io/acme/panel`                                   | R3, R10, OCI      | Separate UI publication: the binary embeds the resources.                                   |
| P10 | `units` / Python                                                                                          | Tests and packaging → `acme_units-1.2.0-py3-none-any.whl`. A clean environment installs the wheel. It calls the unit conversion.                                                                    | PyPI `acme-units`                                          | R3, wheel         | Native ABI matrix: the wheel contains no extensions.                                        |

## N01–N08 — Conditions and expected write limits

| ID  | Condition in the model                                                                                                                                                                        | Expected result and writes                                                                                                                                                                 | Source               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| N01 | Both products require `test` on the same platform. First obtain both results. Then remove only the `package-b` result.                                                                        | The complete set passes. The `package-a` result alone does not confirm `package-b`.                                                                                                        | [R9](ci.md)          |
| N02 | A substitution changes the product, target, workflow, event, suite, source, SHA, run or attempt. Alternatively, the file comes from a different attempt.                                      | Reject an incorrect cell or an unconfirmed output at the gate.                                                                                                                             | [R9](ci.md)          |
| N03 | One cell has two results, or the plan repeats a key.                                                                                                                                          | Reject the set even if both results show success.                                                                                                                                          | [R9](ci.md)          |
| N04 | The plan is empty after a planner error, an incomplete diff or a complete analysis with an explicit reason for no work.                                                                       | Only the last case permits a no-op. Make no writes.                                                                                                                                        | [R9](ci.md)          |
| N05 | Separate tarballs lack a declared export, a declaration, a `bin` file or a resource.                                                                                                          | The installed-package check detects the defect in that specific interface.                                                                                                                 | [npm](npm.md)        |
| N06 | Use the same `client@3.0.0` tarball in both offline installations. It requires `core@^2.0.0`. Supply `core@2.0.0` first. For the negative control, change only the `core` tarball to `1.0.0`. | Normal resolution satisfies the dependency with `2.0.0`. With only `1.0.0`, installation must fail because the required dependency cannot resolve. Do not use overrides or checkout links. | [workspace](npm.md)  |
| N07 | Delivery of `core` is complete. `client` is absent.                                                                                                                                           | Confirm the `core` bytes. Deliver only the retained `client`. Hold the channels until the result is complete.                                                                              | [R5](publication.md) |
| N08 | An npm-only plan has no Go, OCI or WASM. Then remove a mandatory tarball from the observed results.                                                                                           | The first case permits a complete npm set. Reject the second case. Do not add fictitious cells.                                                                                            | [R9](ci.md)          |
