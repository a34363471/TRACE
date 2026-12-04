---
title: The chat assistant only plans computer file actions; the user confirms each one on a card
author: a34363471
date: 2026-11-30
branch: main
id: l-ab2b5c8c
scope: repo
status: active
src: agent
touches:
  - app/index.html
  - app/server/db.mjs
  - app/server/deck/job.mjs
  - app/server/deck/prompts.mjs
  - app/server/index.mjs
  - app/server/models.mjs
  - app/server/prompts.mjs
  - app/server/video/edit.mjs
  - app/src/App.tsx
  - app/src/decks.tsx
---

## Decided
2026-11-30: the user found a text-only assistant useless and chose "AI proposes, user presses confirm" for files on Desktop, Documents and Downloads (find, show location, new folder, rename, move, delete). Computer files are deleted to the Recycle Bin, as offered in the option the user picked; deleting TRACE's own items stays permanent. File names are resolved on this PC so no file list goes to the cloud AI, and reply text stays free of names because chat history is sent with the next message.
In the code: app/server/fileops.mjs, /api/chat/plan in app/server/index.mjs, PlanCard in app/src/chat.tsx, tests/fileops.mjs (TRACE_FILE_ROOTS points tests at throwaway folders).
## Tried and ruled out
A fully autonomous agent with command access: wrong actions would run unseen, collected reference works could inject instructions, and token use grows.
## Watch out
The planning folder, the app repo and the data folder are protected on purpose, so the chat refuses to move them. Do not add names or listings to the reply text.
