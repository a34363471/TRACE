---
title: Finished files open inside TRACE; PPTX and Word are shown as a PDF made on this PC
author: a34363471
date: 2026-12-02
branch: main
cost: { minutes: 70, tokens: 1038503 }
id: l-d8195c5f
scope: repo
status: active
src: agent
touches:
  - app/server/index.mjs
  - app/src/App.tsx
  - app/src/archive.tsx
  - app/src/decks.tsx
  - app/src/pages.tsx
  - app/src/styles.css
  - README.md
  - SETUP.md
  - app/server/deck/index.mjs
  - app/server/docx.mjs
---

## Decided
2026-12-02 the user asked that HTML, PPTX and Word results open inside the app, not in a new window or another program. HTML plays in an in-app frame; PPTX/Word are converted to PDF with LibreOffice (headless) on this PC and shown in the same frame.

## Watch out
Without LibreOffice the preview says so and offers 下載／打開位置. Previews are cached by file path + modified time, in the app data folder.
In the code: app/server/index.mjs (/api/archive/preview, /archive-preview/), app/src/archive.tsx, app/src/decks.tsx (play opens a viewer).
