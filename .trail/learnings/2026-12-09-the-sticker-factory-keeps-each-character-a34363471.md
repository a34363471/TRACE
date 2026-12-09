---
title: "The sticker factory keeps each character's pictures apart, lists memes flat, and numbers non-TRACE sets in order"
author: A34363471
date: 2026-12-09
branch: main
cost: { minutes: 36, tokens: 273033 }
id: l-ef86599f
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - README.md
  - app/public/music-samples/01.mp3
  - app/public/music-samples/02.mp3
  - app/public/music-samples/03.mp3
  - app/public/music-samples/04.mp3
  - app/public/music-samples/05.mp3
  - app/public/music-samples/06.mp3
  - app/server/index.mjs
  - app/server/packs.mjs
---

## Decided
2026-12-10: the 貼圖工作台 became a factory (pick character, pick memes, watch pictures appear one by one, then gather into a set). Each character has its own folder of pictures and its own set.json; the 40 built-in memes and the user's own memes are shared by all characters. The meme picker is one flat list with a single select-all, because the user rejected category filter buttons on 2026-12-05. A set exported for a non-TRACE character, or one containing the user's own memes, numbers its pictures 01, 02… in order so renaming (which redraws the caption from assets/<id>.png) keeps working.

## Tried and ruled out
Grouped chips with a select-all per category: it looked like the filter buttons the user had already rejected, and `trail check` flagged it, so it was flattened.

## Watch out
The 黑髮男生 opening text was written from his original prompts and his own first picture is the reference; no picture has been drawn with it yet, so check his face and clothes on the first run. Custom memes with no mood or expression leave those sentences out of the prompt instead of writing empty ones.

In the code: app/server/stickers.mjs (CHARS, load, exportPack), app/src/stickers.tsx
