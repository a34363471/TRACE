---
title: Decks never show placeholders; long game recordings are cut by finding the kill icon under the crosshair
author: a34363471
date: 2026-11-27
branch: main
id: l-c5ebd297
scope: repo
status: active
src: agent
touches:
  - app/server/deck/job.mjs
  - app/server/deck/prompts.mjs
  - app/server/deck/validate.mjs
  - app/server/docx.mjs
  - app/server/index.mjs
  - app/server/prompts.mjs
  - app/server/video/analyze_edit.py
  - app/server/video/edit.mjs
  - app/server/video/pick.py
  - app/server/video/topic.mjs
---

## Decided
- Deck slides must never show 待補/○○/XX/需查證: the content prompt used to SUGGEST "待補：○○數據"; it now forbids them and asks for a separate `missing` list, which the deck card shows to the user. checkScript rejects a script with placeholders (one retry, the AI is told which pages). Cost: when the AI ignores it the first time, the content call runs twice (seen once: 24k instead of 15k tokens).
- 「幫我剪片」 game mode accepts one long recording: kills = new sharp detail appearing in a small box under the crosshair (VALORANT-style kill icon) while the whole picture does not flash, then snapped to the shot's sound. On the user's 148 s VALORANT montage: all 13 hand-marked kills found, and most of the 32 candidates were real kills (the hand labels had missed them). The user ticks/unticks every kill before cutting. Kills < 2.2 s apart in one clip stay in one segment, each gets its flash.
- Studio text outputs download as Word (.docx) built with JSZip (no new dependency); the studio prompt now forbids chatty openers/emoji because the text becomes the document.
- Voice: each line 3 takes, lines still under 0.85 recognition match get 3 more (clearest of 6 kept). Avg match 0.86 -> 0.90. The real limit is the 11 s reference; a longer clean recording with exact text is the fix.

## Tried and ruled out
- Loudest moments as kills in a long game recording: about half were ability casts or gunfire, not kills.
- Red-pixel share under the crosshair: ability glows and full-screen flashes triggered it.

## Watch out
- The TRACE facts given to the video script writer must list every feature; without 幫我剪片 in it, a video about auto-editing described style learning instead.

In the code: app/server/deck/{prompts,validate,job}.mjs, app/server/video/{analyze_edit.py,edit.mjs,topic.mjs,tts.py,pick.py}, app/server/docx.mjs, /export-docx/ in app/server/index.mjs.
