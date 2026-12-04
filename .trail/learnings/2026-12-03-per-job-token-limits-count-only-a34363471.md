---
title: "Per-job token limits count only new tokens, because Codex reports its cached prompt inside input"
author: a34363471
date: 2026-12-03
branch: main
cost: { minutes: 25, tokens: 252343 }
id: l-dd42e167
scope: repo
status: active
src: agent
touches:
  - app/src/bgm.tsx
  - app/src/pages.tsx
  - app/src/tools.tsx
  - app/src/decks.tsx
  - app/server/index.mjs
  - app/server/deck/job.mjs
  - app/server/deck/validate.mjs
---

## Decided
2026-12-04, found while recording the promo with Codex as the app's AI: the deck (80k), topic-video (30k) and edit (20k) limits now compare `usageFor(...).fresh`, not `.total`. fresh = input + output minus cache re-reads.
Codex CLI's `input_tokens` already includes `cached_input_tokens` (~70k of cached system prompt on every call); Claude CLI reports cache reads apart from input. With `.total`, one Codex outline call (78k) filled the deck limit, so the content step or any retry was refused with "達到每份上限".

The deck placeholder check no longer bans 待確認: Codex wrote a normal agenda title 「試行提案與待確認事項」 and the whole deck failed twice. The prompt never told the AI to avoid 待確認, only the checker did. The checker's message now quotes what it found (第 2 頁「待確認」), and a refused answer is saved as rejected-<step>-<n>.txt in the deck folder.

## Watch out
- The displayed usage (`total`, "輸入 X，其中快取 Y") is unchanged; for Claude the cache is not part of "輸入", so that wording is only right for Codex.
- Uploads with the same name (every 生圖 picture is image.png) used to overwrite each other; the upload routes now return "image (2).png".

In the code: app/server/index.mjs usageFor and freeName; app/server/deck/job.mjs aiStep; app/server/deck/validate.mjs PLACEHOLDER; app/src/decks.tsx addFiles.
