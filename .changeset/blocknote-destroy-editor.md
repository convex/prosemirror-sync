---
"@convex-dev/prosemirror-sync": patch
---

Destroy the editor `useBlockNoteSync` creates once it's unmounted or replaced,
so it stops syncing and submits the steps the server hasn't confirmed yet. Edits
typed just before switching documents were lost before (#302).
