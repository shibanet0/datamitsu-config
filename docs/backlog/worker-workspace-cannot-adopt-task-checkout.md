---
worth: later
added: 2026-12-29
---

# The worker workflow cannot adopt an existing task checkout

The worker launcher uses a separate metadata directory backed by the task checkout's Git store.
The supported CLI does not offer a command to register an existing linked checkout in that
workspace registry. This keeps the coordinator's Git index and checkout outside the worker
workflow, but it requires a separate metadata directory and explicit workspace cleanup.

Revisit when a stable upstream release can adopt an existing linked checkout. Adoption is only
worth using here if the coordinator retains its branch and index semantics, normal hook behavior,
and a safe cleanup path that does not remove a worker's unexported files. Check those properties
with two workers and the real coordinator checkout before replacing the current design.
