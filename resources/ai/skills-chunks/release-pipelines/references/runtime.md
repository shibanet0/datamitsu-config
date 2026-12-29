# Run the installed helpers

Use this contract for `contract.mjs`, `profiles.mjs`, and tests that execute them. Use the native Datamitsu CLI to start the managed Node.js interpreter. Do not use `node` from `PATH`, `npx`, or an npm script from the product. A Go or Python consumer does not need a `package.json` for this task. The helper runtime does not select the product toolchain, supported consumer versions, or container entrypoint.

## Select the trusted configuration

Use the control revision to select the CLI, configuration layers, runtime key, approved version, and installed guide. Use absolute paths. Verify the origin of the CLI and bundle before use. The `.datamitsu/launcher.json` from a trusted installation identifies its native `binaryPath` and `coreVersion`. Never take that file, the configuration, or a command from `product_ref`. Use a clean environment and trusted tools. Do not inherit product-controlled `PATH`, `NODE_OPTIONS`, module loaders, or Datamitsu overrides. Protect these inputs, the runtime store, and the bundle against changes by the build job.

In `datamitsu-config`, the project wrapper adds `datamitsu.config.base.js` before the repository configuration. The checked profile uses the key `node`, kind `node`, and mode `managed`. The effective configuration pins `node.nodeVersion` and the platform archive with its checksum. For this revision the pin is `26.13.1`; the ESM build target is Node 22.12. Do not select the newest version or infer a key from the language name. For another project, use its approved key and compatible pin. Check the requirements of the helpers and tests independently of product requirements.

Configure the following shell functions in the trusted control environment. Set `DM_BIN` to the absolute native executable. Set `DM_CONFIG` to the absolute trusted configuration. If the wrapper uses a base layer, set `DM_BASE` to its absolute path. Otherwise leave `DM_BASE` unset. Set `DM_NODE_KEY` and `DM_NODE_VERSION` from approved configuration, not from the product. Use the same flags for inventory and execution. `--no-auto-config` excludes configuration discovered from the current checkout; `--config` alone does not. If a configuration reads other files, keep those files and its working directory trusted too.

```sh
dm_control() {
  if [ -n "${DM_BASE:-}" ]; then
    "$DM_BIN" --no-auto-config --before-config "$DM_BASE" --config "$DM_CONFIG" "$@"
  else
    "$DM_BIN" --no-auto-config --config "$DM_CONFIG" "$@"
  fi
}

skill_node() (
  set -eu
  inventory=$(dm_control runtime list --json)
  if ! printf '%s\n' "$inventory" | jq -e --arg key "$DM_NODE_KEY" --arg pin "$DM_NODE_VERSION" '
    .schema == "datamitsu.runtimes/1" and
    ([.runtimes[] | select(.name == $key)] | length == 1 and
     all(.[]; .kind == "node" and .effectiveMode == "managed" and
         .runnable == true and .version == $pin and .status == "installed"))' >/dev/null; then
    printf '%s\n' "Expected installed managed Node.js $DM_NODE_KEY at $DM_NODE_VERSION; check runtime list." >&2
    exit 1
  fi
  actual=$(dm_control runtime run "$DM_NODE_KEY" -- --version)
  if [ "$actual" != "v$DM_NODE_VERSION" ]; then
    printf '%s\n' "Unexpected Node.js version: $actual" >&2
    exit 1
  fi
  dm_control runtime run "$DM_NODE_KEY" -- "$@"
)
```

The example uses a trusted `jq` to check the inventory. If the CLI, inventory schema, key, mode, or version cannot be verified, stop. Do not substitute the system interpreter. The version check runs before the module and does not consume its stdin.

Use `dm_control config show` to inspect the effective `runtimes` map. Select the exact key from trusted policy. A dry run reports readiness, not the effective mode. A system interpreter of the correct version still fails the mode check.

## Prepare the runtime before offline validation

During authorized setup, inspect `dm_control runtime list --json`. Use `dm_control runtime run --dry-run "$DM_NODE_KEY" -- --version` to inspect readiness without installing or executing the interpreter. If a verified managed pin is missing, provision it in the setup environment. A real `runtime run` can install it on demand; this can require a download. Do not provision it with publisher credentials.

After setup, require the installed runtime and bundle. Deny network access during offline validation. Keep the configuration and cache fixed between the checks and execution. Use `skill_node` as shown in [Analyze the example offline](records.md#analyze-the-example-offline). The import executes trusted JavaScript. The helper reads local JSON as data. It does not need registry access, package installation, or release permissions.

## Maintain the helpers

Consumers run the installed ESM files. Maintainers edit `src/skills/release-pipelines/contract.ts` and `src/skills/release-pipelines/profiles.ts` in `datamitsu-config`. Do not edit the generated `.mjs` files. Run `pnpm dm exec task -- generate:skills` in the configuration source repository. The task compiles both TypeScript modules before it generates `src/datamitsu-config/skills.ts`.

For maintainer tests, use the same `skill_node` function from the trusted checkout. Pass the installed Vitest module, not a shell shim: `skill_node ./node_modules/vitest/vitest.mjs run src/skills/release-pipelines/__tests__ scripts/__tests__/reconcile-skills.test.ts`. These tests require the configuration repository's development dependencies. The offline example does not.
