---
title: "Each 創作室 kind has its own output format, not just a different story order"
author: A34363471
date: 2026-12-09
branch: main
cost: { minutes: 13, tokens: 219723 }
id: l-2d147ec5
scope: repo
status: active
src: agent
touches:
  - app/src/decks.tsx
  - app/src/voice.tsx
  - app/server/prompts.mjs
  - app/src/pages.tsx
---

## Decided
2026-12-10: the user asked whether 作業／報告, 簡報大綱, 影片腳本 and 社群貼文 really give different documents. Before this they only differed by the story skeleton (order of beats); only 簡報大綱 had its own page format, so a video script or social post came out looking like an article. Now every kind has a fixed shape: report = article with chapters; deck outline = one page per heading with 2-4 short points and a layout hint; video script = total length, then scenes with 畫面／旁白／字幕音效 and seconds; social post = 150-300 words, hook first line, short paragraphs, call to action, hashtags, image suggestion. The 創作室 page shows one line under the kind buttons saying what that kind gives back.

## Watch out
The "不要表情符號" rule now lives per kind: social posts may use 2-4 emoji, the others may not. 簡單作答 homework still uses the report format plus PLAIN_RULES.

In the code: app/server/prompts.mjs (CREATE, KIND_FORMAT), app/src/pages.tsx (KIND_HINT).
