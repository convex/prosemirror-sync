---
"@convex-dev/prosemirror-sync": minor
---

Report steps that the editor's schema can't read, for example after a newer
version of the app added a node, as a `SchemaMismatchError`. `onSyncError` gets
it once and the editor stops syncing, where every local edit fetched the steps
and failed again before. (#309)
