---
title: Sticker meanings the user has not confirmed stay out of the image prompt; old pictures keep no seed
author: A34363471
date: 2026-12-05
branch: main
cost: { minutes: 3, tokens: 112770 }
id: l-74ab879c
scope: repo
status: active
src: agent
touches:
  - app/server/index.mjs
  - app/server/stickers.mjs
  - app/src/gallery.tsx
  - app/src/scenes.css
  - app/src/stickers.tsx
  - app/server/video/topic.mjs
  - app/src/pages.tsx
  - app/src/videos.tsx
  - app/src/anim.tsx
---

## Decided
Each sticker's prompt is the fixed character opening, then its meme meaning, mood, action and expression, then the fixed background line. A meaning that is not confirmed (no source found) is left out of the prompt and shown as 未確認, so the image model never gets an invented meaning.

## Tried and ruled out
Writing a plausible meaning for every meme: rejected, because the user asked that unsure meanings never be written as fact.

## Watch out
In the code: app/server/stickers.mjs (ROWS, directionText, load), app/src/stickers.tsx. The 38 pictures made before the app kept the set have no seed or prompt on record, so they cannot be reproduced exactly; they are labelled 舊圖. Editing a meaning marks the picture stale until it is redone. Items 32 to 40 are 2025 代表字, not memes.
To test with a temporary data folder, also set TRACE_MY_DIR to the real 我的檔案, or the app looks for the reference picture in the temp folder.
