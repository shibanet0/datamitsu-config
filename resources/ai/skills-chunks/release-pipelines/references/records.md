# Release evidence: verify a handoff and select a recovery point

The operator starts with two questions: What should exist? What independent evidence confirms that this exact result exists? If both answers come from the same product archive, the check proves nothing. A successful run, a publisher's intent and a destination receipt are different evidence.

For the reference profile, the type, set membership and relationship checks in [contract.mjs](contract.mjs) are normative. [example.json](example.json) shows a minimal TypeScript package release to npm. [example-composite.json](example-composite.json) is a historical composite example. It shows a partial result set for two registries. It has no GitHub Release destination. Do not infer the JSON schema or required release contents from the examples.

`validate(expected, preparation, records)` takes three separate inputs. It throws an exception for invalid data. On success, it returns a recovery decision. It does not authenticate input providers, read a registry or grant write permission. See the [main guide](../instructions.md) for route selection and [publication.md](publication.md) for publication and writer coordination.

In the example, one call checks one coordinated group. `expected.targets` comes from pinned policy. `expected.producers` comes from confirmed job information. Read `expected.locator` and `expected.seal` from the protected preparation record. The locator identifies where to retrieve the immutable preparation manifest. The `seal` field contains the digest of the canonical manifest bytes. For schema 1, store the manifest as UTF-8 JSON without whitespace or a trailing newline. Sort object keys as JavaScript `sort()` does. Keep array order. Before parsing the downloaded manifest, compare the digest of the downloaded bytes with `expected.seal`. `contract.mjs` also checks the content in canonical form. A hash supplied by the product itself authorizes nothing.

The preparation run need not create the artifact itself. For each target, bind `expected.producers[t.id]` to the preparation and target using independently confirmed information, not product input. The `run`, `attempt` and `artifact` fields must match this record exactly.

`transport` is the SHA-256 of the exact transport archive. `unsigned` is the SHA-256 of the verified file or the digest of the root OCI manifest/index. `manifests` and `blobs` are digests of its contents. Before sealing, traverse the descriptors and check platform membership, lengths and bytes under `build.md`. The `finalize` operation binds `before` (original file) to `after` (final file). For `publish` and `promote`, obtain the receipt's `after` value by independently reading and hashing at the destination. Do not copy it from the intent. For `promote`, the target in the protected plan uniquely determines the channel coordinate. Authenticate the origin of records and check the current state under lock. JSON validation does not replace these checks.

The `superseded` phase closes only the corresponding open `promote` intent for the specific channel. It is a journal entry, not a `promotion-receipt`. It makes no destination write. The `before` field must repeat the original intent's `before`. The `after` field must contain the digest actually read under the channel lock. Even if the bytes match, a newer preparation can own the pointer.

On the first locked read with no promotion intent, use `promote/retained` if the observed owner is strictly newer. Set `before` and `after` to the observed digest. Complete the channel without an intent, move or promotion receipt.

Both phases require the same independent pointer decision. Pass `verifiedDecisions` as the fourth argument to `validate`, keyed by `observation.decision`. Bind `{result:'retain-newer', candidate, target, channel, incumbent, digest}` to the original and newer manifest digests, original target ID, exact channel and digest actually read. Reconstruct the map from protected evidence, not the journal itself. Without this proof, neither phase completes the channel.

## Establish the expected set

**Inputs.** Pinned trusted repository configuration, event, route, control workflow SHA and separately resolved product SHA. The policy owner specifies products, release-together groups, platforms, destinations and required checks in protected configuration. The agent configures retrieval of this information. The operator selects a defined route but does not edit the expected list in response to build results.

**Actions.** The trusted publisher or its validator derives `expected` from this configuration itself. By default, manual selection includes all declared releasable products. A tag must uniquely identify a product or group. Expand an explicit release-together group in full. An ordinary build dependency does not become a release without a declared release relationship. Do not take the matrix, destination owner or channel list from the product branch. Before writes, check for usable routes and coordinates for the entire `unstable` request. Do not silently remove an unsupported product.

**Outputs.** The complete expected set of named outputs and handoffs for the route, with group boundaries. Independent groups can advance independently only after the entire set passes the check.

For a registry-only route, one platform-independent tarball or file with `platform: any` is sufficient. If policy does not require finalization, use the verified bytes identified by the sealed preparation manifest. If the profile declares no channel, the exact publication receipt completes the route. No `promote` record is necessary.

**Gate.** Require an authorized source for the event and control code. Selection must be unambiguous, without guesswork. A successful `verify` does not become a publication route.

**Records.** Save the policy revision, original event and selection basis so the same expectations can be derived independently for the original preparation.

**Failure and retry.** For an ambiguous tag, unknown product or incomplete destination, stop before writing. Identify the exact gap to the policy owner. Do not select a smaller set based on successful jobs.

## Verify the preparation and seal the manifest

**Inputs.** Publisher expectations, observations from the trusted run environment (`preparation`), actual job outputs and object bytes. The example keeps its three parts together only for offline analysis. In a workflow, delivery of all three by the product does not establish a trust boundary.

**Actions.** Use authenticated environment information to check the repository, event, caller workflow, its ref and SHA, pinned publisher, source SHA, run and initial preparation attempt. Match each expected output to the job and actual run/attempt that produced it, its artifact ID and the checks for its platform. Completing a missing output retains the original preparation identity. The actual attempt number can differ but must be confirmed for that output. A filename, the last successful run or claims inside a downloaded package cannot establish this binding.

The verifier computes checksums independently and compares them with independently protected values. Each comparison applies to a specific object:

- The transport hash covers the exact bytes of the received artifact archive, even if it contains only an index. The archive ID is not its hash.
- The manifest hash covers the original stored document bytes, not a newly serialized JSON document. A file or installable package hash covers that file or package. Extract an embedded file and check it separately under [build.md](build.md).
- For OCI, check the index or manifest bytes against its digest. Check the descriptor relationships to platform manifests and their contents. After delivery, compare the digest and platforms read from the destination. The OCI transport archive hash is not the image digest.

**Outputs.** The sealed preparation manifest is an immutable document. It lists the versions, exact outputs, origins and verification evidence for the complete expected set. For handoff, supply the immutable manifest locator and the manifest digest.

**Gate.** Before sealing, rule out missing, extra and duplicate results, unconfirmed attempts and byte mismatches. Do not run product code for verification in the publisher context.

**Records.** The trusted job stores the manifest and its binding to the original run outside the product build's write access. Save confirmation of the index itself separately from confirmations of the objects it lists.

**Failure and retry.** Until the manifest is sealed, complete only missing outputs with the original inputs. Prove the actual producer of each output. Once the manifest is sealed, do not change it or replace objects at the original locator.

## Bind unsigned bytes to final bytes

**Inputs.** Use the sealed preparation manifest and the exact verified files and packages. If the profile requires finalization, authenticate the finalizer. Verify which pinned tools the finalizer used and the evidence for this operation. Require this evidence even when the payload bytes do not change.

**Actions.** For each target, bind the original unsigned file to the final file and the original package to the final package. Verify the signature and final package contents. The actual extracted file must match the final file for the same target. Do not apply an unsigned input's checksum to a changed output. If the bytes did not change, the attestation must apply to the same verified bytes.

**Outputs.** Supply the verified final bytes for delivery. Do not recompile. If the profile requires finalization, produce a separate immutable finalization record. Bind the record to the original preparation manifest digest, the target, and the verified input digest. Record the actual final payload digest even if it equals the input digest. For a detached signature, verify the signature separately against the exact payload. The signature does not replace the required record.

**Gate.** Only the authorized finalizer for the route can finalize. `verify` stops before external finalization.

**Records.** Save both sides of each pair with locators, checksums, finalizer identity and verification result. Consumer checksums apply to the final files.

**Failure and retry.** If finalization state is unknown, check with the service owner before repeating the operation. Do not sign again on a guess or present an unsigned package as final.

## Confirm immutable publication separately from promotion

**Inputs.** The sealed preparation manifest, exact bytes, trusted journal and observations from the specific destination. If finalization is necessary, also require the linked finalization record. The journal is append-only. Correct an error with a new linked record. Do not replace history.

**Actions.** The single active preparation handler saves an immutable publication intent **before** requesting a write. Identify the preparation, object, destination and digest. After the authorized operation, read the object back from the destination. Check identity and contents. Only then append the publication receipt. A successful command or an existing version does not replace this read. For GitHub, also check the original tag and SHA, Release ID, flags and files. For a language package, check its exact version and bytes.

When build provenance is required, verify authenticated original build evidence binding builder workflow ref and SHA (A) and selected product repository and commit (B) to the saved exact bytes. Check required repository and owner IDs against authenticated context. Record the current Recover executor (C) separately; never use its identity as A. Hold if original evidence is missing or the destination cannot verify A/B. Before a receipt, retrieve the destination attestation and verify its signature, issuer, signer, subject name/version, digest and A/B. Record the verified reference and comparisons. Login or matching bytes alone cannot unblock a receipt, dependent publication or promotion.

Handle each actual pointer separately. After the required group receipts, acquire the lock common to all its writers. Read the current target and history. Check order under [publication.md](publication.md). Within one producer and epoch, order preparations by `run_number`. For a new preparation in the same run, use the initial preparation attempt as the additional key. `run_id` is not a clock. Before an authorized change, append a separate promotion intent with the previous and expected targets. While still holding the lock, read the target after the change and save the promotion receipt. If you hold a pointer unchanged, record the reason, not a receipt for a move.

**Outputs.** For each destination, identify whether it received the immutable bytes. For each channel, identify its actual target. Include only confirmed coordinates in the installation summary.

**Gate.** The workflow checks authorization for the specific write. Preparation ownership and pointer locking serve different purposes. Artifact files provide neither.

**Records.** Link each publication or pointer write to its intent, destination observation and outcome. Bind receipts to the original preparation and exact destination. Do not store secrets.

**Failure and retry.** An open intent is not proof of absence. Append `publish/rejected` only to an exact pending publish intent after independently verifying service rejection proof bound to that request, preparation, coordinate and payload digest. Close it at `publication-rejected`: no receipt, promotion or unchanged retry. A timeout leaves it open for R5 reconciliation. Do not roll back a confirmed channel.

For `publish/rejected`, set `observation` to `{decision}`. Use the digest of the authenticated service evidence as the key in `verifiedDecisions`. Its value is `{result:"publication-rejected", seal, target, coordinate, payload, seq}`. Use the exact target ID and immutable coordinate, the submitted digest and the sequence number of the **intent**, not the rejection. Rebuild this map independently on reload.

## Recover from original evidence

**Inputs.** Give the separate trusted `Recover` the immutable locator for the original preparation manifest and the digest of that manifest. Identify the original preparation. Do not create a new manual `stable`. Require preserved expectations, preparation observations, records and bytes for the first unconfirmed handoff.

**Actions.** Check retention time, availability, authenticity and record version. For an older supported version, select its explicit parser and check the original bytes. Reject unknown formats. Do not add fields to a sealed manifest. Derive expectations again from pinned policy. Check the preparation bindings and manifest digest. Before any new write, exclude other writers and reconcile the journal with the actual destination:

- If the object already matches, keep the existing receipt or, after a full read, append the missing confirmation to the original intent. If absence is proven, consider delivering only the missing original bytes. On a mismatch or incomplete visibility, stop without overwriting.
- If the promotion response was lost (R5), read the pointer and journal under the channel lock. If the target matches the expected target and evidence proves it belongs to the operation, confirm without another move. If the target is unchanged and the previous preparation still owns the pointer, check all promotion conditions again.
- If another preparation owns the pointer, do not move the channel back. For `superseded`, authenticate the owner from the actual pointer. Prove under R12 that the observed preparation is strictly newer than the original. For `stable`, compare versions by SemVer. Otherwise, compare producer preparation order within a comparable epoch. If ownership or order is unconfirmed, or order is equal or incomparable, keep the intent open. Continue checking without writing to the destination.
- After you verify ownership and strictly newer order, append a `superseded` phase record to the original intent with `observation = {channel, seal, decision}`. Set `channel` to the intent's exact channel. Set `seal` to the authenticated manifest digest for the newer preparation. It must differ from the original preparation manifest digest. In `decision`, store the digest of trusted evidence of the pointer read and the R12 decision. The evidence must bind the decision to both manifest digests, the intent target, the exact channel and the observed `after` digest. Report `superseded`, not `promoted`, for this channel. Determine other channel outcomes independently.

**Outputs.** A decision for each handoff: equality proven, missing result eligible for consideration, move held or recovery unavailable. The decision does not authorize a release.

**Gate.** The default window is **14 days**, only if retention settings and actual availability of evidence and bytes cover that period. Record the start and deadline in UTC for the original preparation. A retry does not extend the window. The window is closed at and after the deadline. If a required object becomes unavailable before the deadline, the result is “recovery unavailable”, not “object absent at destination”.

**Records.** Protected artifact storage with confirmed retention and immutable attachments suffices for the necessary bytes and documents. The journal, preparation ownership and writer serialization require protected coordination independent of the untrusted cache and build outputs. A temporary artifact from one run is not a transactional lock or a durable journal. Do not store unnecessary data. Do not delete the only copy of evidence within the promised window.

**Failure and retry.** On expiry, unavailable evidence, conflict or unknown format, identify the exact boundary to the operator. Stop dependent writes. Do not reconstruct evidence with a new build. An old format might prove equality of an immutable object but not channel provenance. In that case, confirm only the object.

## Analyze the example offline

**Inputs.** Use the trusted installed `instructions.md`, its adjacent `references/` directory and the runtime specified in the [runtime contract](runtime.md). Provisioning the runtime may require a download. After preparation, validate the example offline. The example stores the three inputs together for inspection. It does not sign them.

**Actions.** Replace the path argument with the absolute path to the installed `instructions.md`. Resolve both files relative to that guide, not the working directory. Importing `contract.mjs` executes JavaScript. Import only the verified installed module. Never import a module from a product archive. Parse the example JSON as data; do not execute it.

```sh
skill_node --input-type=module - '/path/to/installed/instructions.md' <<'JS'
import { readFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
const path = process.argv[2];
if (!isAbsolute(path)) throw new Error('Use an absolute path to instructions.md');
const base = pathToFileURL(path);
const { validate } = await import(new URL('references/contract.mjs', base).href);
const { expected, preparation, records } = JSON.parse(
  await readFile(new URL('references/example.json', base), 'utf8')
);
console.log(validate(expected, preparation, records));
JS
```

**Outputs.** The positive example returns a decision. An exception instead of a decision means rejection of the data. For example, if evidence proves the immutable package but one channel lacks a receipt, do not report that channel as confirmed. The first recovery check reads the actual channel target. It does not republish the package.

**Gate.** During offline validation, use no credentials, network or registry access. Do not install packages or perform a real release.

**Records.** The result appears in the terminal. It is evidence of checking the example, not a registry receipt or a check of external permissions.

**Failure and retry.** On an exception, compare the input with the checks for that module version. Do not weaken the validator to get a positive decision. A retry on the same files must not require a change to the publication environment.
