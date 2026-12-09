---
title: "Sticker pictures are told apart from plain pictures by a mark in the job, and the deck prompt asks for an exact page count"
author: A34363471
date: 2026-12-09
branch: main
cost: { minutes: 15, tokens: 272336 }
id: l-a3d79df9
scope: repo
status: active
src: agent
touches:
  - app/src/tools.tsx
  - app/src/gallery.tsx
  - app/server/stickers.mjs
  - app/server/providers.mjs
  - app/src/workpage.tsx
  - app/server/deck/prompts.mjs
---

## Decided
- 2026-12-10, from the user: 成果展示 has its own 貼圖 tab (one cover per 彈 folder); 圖片 lists only ordinary pictures. Sticker-factory jobs are ordinary image tool jobs underneath, so each new one carries brief.sticker = { char, id }; older ones are recognised by the direction sentence 「（以下是這張的方向，不要把文字畫進圖裡）」 that every sticker prompt contains.
- Deck prompts used to say 「頁數：N 頁左右」, and a 12-page request came back with 14–15 pages. Both the outline and content prompts now say 「正好 N 頁」, and the deck's 做法 page states 「要求 N 頁，實際做出 M 頁」 whenever they differ (the AI may still drift; the app never hides it).
- A job waiting for the one-at-a-time AI slot is listed in /api/state `waiting`; runAI's onWait(text) lets a job write 「排隊中：在等前一件…」 into its own progress (the deck card uses it).

## Watch out
- Keep the waiting loop free of awaits between the last `running` check and `running = {...}`; onWait must stay synchronous.
- ComfyUI's black window was kept visible on purpose (it is where its errors show, and the user closes it to free the graphics card); the image tab explains it instead of hiding it.

In the code: app/src/gallery.tsx (isStickerJob, isStickerGroup), app/server/stickers.mjs (makeOne brief), app/server/providers.mjs (waitingTasks, onWait), app/src/queue.tsx, app/src/workpage.tsx (DeckWork), app/server/deck/prompts.mjs + job.mjs (page wording).
