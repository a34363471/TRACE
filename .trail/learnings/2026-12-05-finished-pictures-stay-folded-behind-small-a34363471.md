---
title: "Finished pictures stay folded behind small covers, and sticker renaming redraws the words on a kept wordless picture"
author: A34363471
date: 2026-12-05
branch: main
cost: { minutes: 7, tokens: 52893 }
id: l-50c4d031
scope: repo
status: active
src: agent
touches:
  - app/server/index.mjs
  - app/server/stickers.mjs
  - app/server/worknotes.mjs
  - app/src/anim.tsx
  - app/src/archive.tsx
  - app/src/decks.tsx
  - app/src/gallery.tsx
  - app/src/pages.tsx
  - app/src/stickers.tsx
  - app/src/tools.tsx
---

## Decided
2026-12-06, from the user: finished results are not all laid out; show one small cover each and open one to act on it. In a sticker set the user picks the cover, renames and deletes pictures.
The words under a sticker are part of the image, so a rename redraws them on the drawing without words, kept beside each new set; the old file goes to the Recycle Bin.
In the code: app/src/tools.tsx (PictureShelf), app/src/popup.tsx, app/server/stickers.mjs (setEdit, exportPack), <set folder>/assets/ holds the wordless copies and 封面.txt.
## Tried and ruled out
Listing every finished picture full size: the user read it as an unexplained pick of a few and disliked the layout (they were simply all the jobs).
## Watch out
Sets made before this have no wordless copy, so a rename uses the app's current drawing and asks first if it was redrawn since.
