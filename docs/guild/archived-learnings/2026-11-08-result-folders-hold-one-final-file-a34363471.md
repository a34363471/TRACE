---
title: "Result folders hold one final file, programs ship as a desktop app, and leftovers are cleaned when a task finishes"
author: a34363471
date: 2026-11-08
branch: master
cost: { minutes: 11, tokens: 84255 }
id: l-5e33f23c
scope: repo
status: active
replaces: l-483b9cef
src: agent
touches:
  - server/cleanup.js
  - server/desktopapp.js
  - server/video.js
  - server/orchestrator.js
  - public/app.js
---

## Decided
The boss wants every result folder as simple as possible: one final file per job (one PPT, MP4, DOCX or XLSX). Programs are delivered as one double-click Windows app with a desktop icon. Only programs that cannot be a desktop app, such as websites or libraries, stay as one folder.

Work files live outside the result folder so Redo still works, because design decks are one picture per slide and Redo edits the HTML slides. When a task finishes, anything Redo does not read is deleted automatically, because the boss does not want folders to keep growing.

## Tried and ruled out
Deleting all work files after delivery: Redo would have to start over and spend quota again.
Handing over the source folder when packaging fails: the boss wants the tool, so a failed package is reported as a failure.

## Watch out
New code must not build file URLs relative to the task folder, because work files are not inside it. Names and URLs still start with `_工作檔/` even though nothing by that name exists in the result folder.
A packaged windowed app shows crashes in a dialog and stays open, so its health check uses `--selftest` with a timeout rather than launching it normally.
The cleanup rules are tied to what Redo reads. If Redo starts reading a new file, check it is not on the cleanup list. Uploaded originals and old versions are deliberately not cleaned.

In the code:
- server/orchestrator.js: workDir is data/工作檔/<task folder>; taskRel, taskUrl and taskFilePath translate paths; the code branch of saveDeliverable reads app.json and packages.
- server/cleanup.js: pruneTree holds the cleanup rules and runs when a task reaches done.
- server/desktopapp.js: builds in a throwaway temp venv with PyInstaller, then runs the self-test, then adds the desktop shortcut.
