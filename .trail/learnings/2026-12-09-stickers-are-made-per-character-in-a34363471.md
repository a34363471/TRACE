---
title: "Stickers are made per character in the user's own words, and reference folders live in a 素材 tab"
author: A34363471
date: 2026-12-09
branch: main
cost: { minutes: 26, tokens: 298500 }
id: l-4721cdd2
scope: repo
status: active
src: agent
touches:
  - app/server/deck/job.mjs
  - app/server/deck/prompts.mjs
  - app/server/index.mjs
  - app/server/providers.mjs
  - app/server/stickers.mjs
  - app/server/tools.mjs
  - app/src/App.tsx
  - app/src/api.ts
  - app/src/composer.tsx
  - app/src/decks.tsx
---

## Decided
The sticker studio is organised by character, not by a list of memes. Each character (TRACE, the black-haired boy, and any the user adds with one picture and a name) has a wall of every sticker drawn for it. A new sticker is written in the user's own words: what the character does (required), the expression and the words on it (both optional). The 40 2025 buzzwords are only an optional idea pack. Avoid the word 梗 in the UI. In 成果展示, 貼圖 shows one stacked cover per character, which opens to all its pictures, plus the exported sets. Folders named 角色-… or containing 素材 (reference pictures, design drafts) go to their own 素材 tab, not 圖片.

## Watch out
The black-haired boy's 10 old pictures in 4_做好的作品/角色-黑髮男生 are copied once into his wall (characters.json imported.black). The originals are never touched. They have no prompt or seed, so redrawing one needs an action written first.

In the code: app/server/stickers.mjs (chars(), importBlack, addCharacter/updateCharacter/removeCharacter, addCustom with char, updateOwn, drop); app/src/stickers.tsx (StickerWorkshop, StickerShowcase); app/src/gallery.tsx isMaterialGroup; data/stickers/characters.json, data/stickers/<kN>/ref.*
