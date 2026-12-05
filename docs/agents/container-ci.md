# Container CI rules

## Docker CI Cache

PR Docker builds use no GitHub Actions cache. The smoke check runs in the same job as the multi-platform build and loads the amd64 image from the builder that just built it. Do not bring `cache-to: type=gha` back: a cache a PR writes is visible only to that PR, no build step ever came back from it, exporting it took 9-31 minutes per variant, and the repository cache ran past its quota until evictions failed builds.

Branch protection requires `Docker Build Test (debian)` and `Docker Build Test (alpine)`.
Keep these names independent of the architecture matrix. Both checks require the full native
Docker build and smoke matrix to succeed, even when an upstream job fails or is skipped.

The Lefthook proxy's `versionCheck.args` uses `--proxy-version` to verify the proxy artifact itself.
Dependency-aware Docker slices also provision the private upstream. Keep the proxy version probe
independent of upstream resolution; ordinary `version`/`--version` calls and the final image smoke
test must still execute the upstream binary. The Alpine generator force-includes the static
private upstream because its registry entry only declares glibc; `dependsOn` does not add platform metadata.
