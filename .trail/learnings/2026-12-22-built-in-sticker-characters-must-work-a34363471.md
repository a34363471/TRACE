---
title: "Built-in sticker characters must work on a new computer, so their reference pictures ship with the app"
author: A34363471
date: 2026-12-22
branch: main
cost: { minutes: 39, tokens: 344530 }
id: l-c1d82d5d
scope: repo
status: active
src: agent
touches:
  - app/server/deck/index.mjs
  - app/server/deck/signatures.mjs
  - app/tests/run-all.mjs
  - app/server/video/topic.mjs
  - app/tests/deck.mjs
  - app/server/assets/char-trace.png
  - app/server/stickers.mjs
  - app/src/stickers.tsx
---

## Decided
2026-12-23 full app test on a fresh data folder (like a school PC): 貼圖工作室 said 「找不到 TRACE 小助手的參考圖」, because both built-in characters (TRACE 小助手, 小黑) read their reference picture only from 我的檔案, which is not on GitHub and is empty on a new computer. Copies now ship in the app; the copy in 我的檔案 still wins when it exists.

## Watch out
Never run `npm test` while a preview TRACE uses the same port (default 5399): the test server cannot start and the suites silently test and change the preview's data (5 false failures, a real Claude call from the repeat-loop test). run-all now stops when its own server exited; use TRACE_TEST_PORT=5397 when a preview is on 5399.
The sticker draw request answers only when the picture is done, so the UI refreshes once after 0.8 s to show 「正在畫」.

In the code: app/server/assets/char-trace.png, char-black.png; pickRef in app/server/stickers.mjs; act in app/src/stickers.tsx; app/tests/run-all.mjs.
