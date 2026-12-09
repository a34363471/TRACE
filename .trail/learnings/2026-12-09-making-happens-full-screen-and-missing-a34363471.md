---
title: "Making happens full screen, and missing data is asked for at the outline step with a jump to Q&A, never fetched automatically"
author: A34363471
date: 2026-12-09
branch: main
cost: { minutes: 13, tokens: 141954 }
id: l-0f07e05a
scope: repo
status: active
src: agent
touches:
  - app/server/story.mjs
  - app/server/deck/job.mjs
  - app/src/handoff.ts
  - app/src/stickers.tsx
---

## Decided
2026-12-10: the user approved a full-screen design and asked for it everywhere it fits. Places where things are made or viewed big (decks, videos, the creation room, the showcase, the knowledge atlas, small tools) open over the whole window with a dark bar and ← 回小屋. Quick pages stay the side paper. ⛶ switches either way, remembered per page.
Missing data is asked for at the outline step, before the full text, so the first result is finished. The outline call itself lists missing items, so there is no extra AI call. Each item can be typed in, looked up in Q&A, or left empty (then the writer avoids it and makes nothing up).
Any page can send the user to Q&A with the question already written. Q&A runs only when the user presses 送出, and the answer comes back with one button (sticker ideas → 做成貼圖; facts → fill the missing item). This replaces the old after-the-fact note on decks.

## Tried and ruled out
Fetching missing data automatically in the background. Earlier automation re-read the same things over and over and burned tokens, and TRACE must never start AI calls the user did not start.

## Watch out
Pages remount on every jump, so anything typed before going to Q&A must live in sessionStorage: deck outline edits, the answers for missing items, and the 創作室 draft.

In the code: app/src/handoff.ts (askFor, bringBack, takeBack, answersOf), App.tsx trace-go event, story.tsx MissingAsk/missingExtra, server/story.mjs OUTLINE missing + extraFacts, deck/job.mjs approve(extra), /api/create extra, server/ask.mjs purpose sticker ideas, pages.tsx FULL_FIRST
