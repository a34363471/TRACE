---
title: "Recording TRACE for a video: re-check each step script against the current screens and wait for lists to load before clicking"
author: A34363471
date: 2026-12-10
branch: main
cost: { minutes: 23, tokens: 226388 }
id: l-0539e13a
scope: repo
status: active
src: agent
touches:
  - "我的檔案/5_製作筆記/TRACE專題定稿_2026-12-10/steps/probe8.js"
  - "我的檔案/5_製作筆記/TRACE專題定稿_2026-12-10/steps/probe9.js"
  - "我的檔案/5_製作筆記/TRACE專題定稿_2026-12-10/steps/probe10.js"
  - "我的檔案/5_製作筆記/TRACE專題定稿_2026-12-10/steps/c8_video.js"
  - "我的檔案/5_製作筆記/TRACE專題定稿_2026-12-10/steps/c9_works.js"
  - "我的檔案/5_製作筆記/TRACE專題定稿_2026-12-10/steps/c10_end.js"
  - "我的檔案/5_製作筆記/TRACE專題定稿_2026-12-10/render.py"
  - "我的檔案/5_製作筆記/TRACE專題定稿_2026-12-10/steps/probe11.js"
---

## Decided
- Recording scripts click by visible text, so after any UI change, dry-run every step on a spare port (5331, demo data) with the estimated timeline before the real take, and stop the whole chain at the first ERR (later chapters depend on the screen the previous one leaves).
- Subtitles: never split inside a Latin word (TRACE), do not split at 、 , merge 1-3 character pieces into a neighbour, keep the bottom margin clear of the chat bar (MarginV ~118 at 1080p).

## Tried and ruled out
- Clicking a card right after opening the style gallery (300 ms wait): the gallery was not loaded, the text match fell through to an older deck's button and opened its direction viewer. Wait for the card to exist first.

## Watch out
- The deck form now hides 給誰看 / 想達成什麼 / 一定要放的內容 under 「更多設定（都可以不填）」; open the summary first.
- Full-screen pages (成果展示) hide the top bar, so the 今天 AI usage chip cannot be clicked there; go back to the house and open the bed.
- Headless screencast sends frames only when the page repaints: a static page (GitHub) may give one frame, so scroll it into place before the segment starts. The README pictures lower down show an old deck theme; keep them off screen.
- An element mark that measures before a smooth scroll ends gets a wrong or zero-height box.

In the code: 我的檔案/5_製作筆記/TRACE專題定稿_2026-12-10/rec2.mjs (seg clears MARKS/SOUNDS per segment), steps/c3_deck.js, c9_works.js, c10_end.js, render.py (split14).
