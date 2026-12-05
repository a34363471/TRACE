---
title: "Every work has one 做法 button; stickers are shown as sets with one cover, with no prompt text on the pictures"
author: A34363471
date: 2026-12-05
branch: main
cost: { minutes: 18, tokens: 253753 }
id: l-fd9188ff
scope: repo
status: active
src: agent
touches:
  - app/_shot.mjs
  - app/src/stickers.tsx
  - app/src/pages.tsx
---

## Decided
2026-12-06, from the user: anywhere a work appears (video, animation film, deck, picture, music, sticker set) there is the same 做法 button, opening one full page in the storyboard-preview look that teaches how it was made and keeps the prompt, for people and for an AI to recall later. Stickers are sets (第一彈, 第二彈): one cover, open it to see them; ticking pictures makes a new set in its own folder.
In the code: app/src/worknotes.tsx (HowButton), app/server/worknotes.mjs, records in 我的檔案/5_製作筆記/作品頁.json.
## Tried and ruled out
Sticker group filter buttons, per-card prompt and meme-direction boxes (also a merged one-box version), inline collapsible work pages, and an 其他 tab: the user rejected them as unintuitive.
## Watch out
A new place that lists works needs the 做法 button too. Records hold only what was really recorded. The built-in browser pane blocks the sandboxed storyboard frame; check it in headless Edge.
