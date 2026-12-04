---
title: Result folders hold only the final file; work files live outside them but keep their old web path
author: a34363471
date: 2026-11-08
branch: master
cost: { minutes: 14, tokens: 191223 }
id: l-483b9cef
scope: repo
status: superseded
src: agent
touches:
  - server/orchestrator.js
  - server/directorvideo.js
  - server/video.js
  - server/designdeck.js
  - server/storyvideo.js
  - server/index.js
---

## Decided
The boss wants every result folder as simple as possible: one final file per job (one PPT, one MP4, one DOCX, one XLSX). Code tasks stay as one folder because a program is many files by nature. PDF, HTML preview, rough cuts, previews, cover image, SRT and project folders are not deliverables.

Work files are moved out, not deleted, because Redo for design decks edits the HTML slides, and the deck PPTX is one picture per slide so it cannot be edited directly.

## Tried and ruled out
Deleting work files after delivery: Redo would have to start over and spend quota again.

## Watch out
New code must not build file URLs with a path relative to the task folder, because work files are no longer inside it and the result would contain `../`. Always use the shared helpers. Names and URLs still start with `_工作檔/` even though nothing by that name exists in the result folder.

In the code:
- server/orchestrator.js: workDir now points at data/工作檔/<task folder>; taskRel, taskUrl and taskFilePath translate between real paths and the `_工作檔/` web paths; migrateWorkFolders moves old tasks at startup.
- server/designdeck.js: exportDeck writes only the PPTX.
