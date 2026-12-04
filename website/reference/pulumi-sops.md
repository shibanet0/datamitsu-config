# Pulumi State with SOPS

Run `s0 pulumi-sops` from the repository root with one of these operations:

| Operation           | Behavior                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `encrypt-all-state` | Encrypt local state to `.enc` files.                                                                                      |
| `decrypt-all-state` | Restore plaintext from `.enc` files.                                                                                      |
| `cleanup-all-state` | Remove local plaintext only when its encrypted counterpart matches the copy in Git `HEAD` and decrypts to the same state. |

Encrypt and decrypt run one SOPS process at a time by default to avoid overlapping key prompts.
Use `--jobs <count>` to increase concurrency when the keys do not require interactive input.

When encrypt or decrypt creates a file, the checkout must be on a filesystem that supports
hard links. The command uses a hard link to publish the complete file without replacing a file
that appeared while SOPS was running. If hard links are not available, move the checkout to a
filesystem that supports them.

Before cleanup, commit the `.enc` files and push if the branch has an upstream. Cleanup keeps
plaintext when the encrypted file is absent from `HEAD` or differs from the committed bytes.
A local commit is not a remote backup when no upstream is configured.

## Resolve a state conflict

If `.enc` and plaintext differ and the cache cannot establish that `.enc` is unchanged,
encryption stops without overwriting either file. This can happen after a checkout or after
clearing the cache. Local changes still encrypt normally when the cache confirms that `.enc`
has not changed. Decryption also refuses to overwrite different plaintext by default.

After determining which copy is authoritative, run the matching command:

- Local plaintext: `s0 pulumi-sops encrypt-all-state --force`.
- Encrypted state: `s0 pulumi-sops decrypt-all-state --force`. The command saves the previous
  plaintext to a private backup in the user cache.

## Avoid concurrent writers

Do not run Pulumi or Git operations that can write either file while `s0 pulumi-sops` is running.
The per-checkpoint lock coordinates only `s0 pulumi-sops` commands that use the same path and
cache directory. It does not lock the state files against other programs. The commands recheck
inputs before replacing or removing a file, but another program can still write after that check.
