---
"@convex-dev/prosemirror-sync": minor
---

Report server steps that the editor can't read or apply, for example after a
newer version of the app added a node, as an `IncompatibleStepsError`.
`onSyncError` gets it once and the editor stops syncing, where every local edit
fetched the steps and failed again before. (#309)
