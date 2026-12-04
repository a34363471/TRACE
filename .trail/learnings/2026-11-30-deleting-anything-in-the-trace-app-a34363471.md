---
title: "Deleting anything in the TRACE app is permanent, behind one confirm dialog"
author: a34363471
date: 2026-11-30
branch: master
cost: { minutes: 1, tokens: 2661 }
id: l-58353c72
scope: repo
status: active
src: agent
---

## Decided
- 2026-11-30: the user asked for delete buttons to remove files for good instead of moving them to a trash folder (decks, videos, edit jobs, styles, reference files). Each asks once and says it cannot be undone.
## Tried and ruled out
- Keeping the recycle behaviour and deleting only the one demo item: the user chose changing the buttons.
## Watch out
- Do not reintroduce move-to-trash as a "safety improvement". Keep the confirm dialog on every file delete.
In the code: `C:/dev/TRACE/app/server/index.mjs` DELETE routes (outside this repo), decision #21 in docs.
