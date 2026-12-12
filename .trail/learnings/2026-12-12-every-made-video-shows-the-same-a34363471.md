---
title: "Every made video shows the same single character picture; the 40 stickers are never used, and question-and-answer is only a voice checkbox"
author: A34363471
date: 2026-12-12
branch: main
cost: { minutes: 5, tokens: 131731 }
id: l-b798348b
scope: repo
status: active
src: agent
touches:
  - "我的檔案/5_製作筆記/TRACE專題正式版_2026-12-12/第二輪_先看這兩張圖.html"
  - "我的檔案/5_製作筆記/TRACE專題正式版_2026-12-12/第二輪_剪法整理第二版.html"
  - app/server/index.mjs
  - app/server/video/stage.html
  - app/server/stickers.mjs
  - app/server/video/topic.mjs
  - app/src/composer.tsx
---

## Decided
Found 2026-12-12 while answering the user's "videos all use the same picture and layout" complaint. Proposed (awaiting user yes): the script writer tags each line with a mood taken from the sticker moods, the renderer picks a matching sticker without repeating one twice in a row, and rotates layouts (corner, pop-up centre, peek from edge, two at the end). Also proposed merging 8 cuts into 6 (橫式講解, 一問一答, 直式解說 = news+host+mascot, 節拍卡點 = promo+game+vlog, 講話精華, 動畫片), one style card per cut; talk/game/vlog/anim cards would be labelled "內建規則" because they were never learned from a reference.

## Watch out
- The demo video for 講話精華 (v-talk) looks identical to the stage cut.
- 一問一答 already works as voice.dialog with a second voice, but is not a cut of its own.

In the code: app/server/index.mjs:959 and :1179 pass hostPng = public/art/trace.png to topic and footage jobs; app/server/video/stage.html:116 uses DATA.host as one background image with fixed positions per skin (:117-120). Sticker moods are in app/server/stickers.mjs ROWS (L27-70), pictures in data/stickers/pics/01-40.png. Dialog prompt: app/server/video/topic.mjs:38,52; UI checkbox app/src/composer.tsx:188.
