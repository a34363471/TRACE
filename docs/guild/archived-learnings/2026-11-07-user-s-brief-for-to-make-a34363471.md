---
title: "User's brief for 小紫 to make SaaS-style website intro/tutorial videos, plus the…"
author: a34363471
date: 2026-11-07
id: l-fa3bd53d
scope: repo
status: active
touches:
  - scripts/transcribe.py
---

## Decided
On 2026-11-07 the user pasted a "AI 影音製作總導演" brief to teach 小紫 how to make website product intros and tutorials. Inventory was done; nothing has been built in WorkNest yet, and the user must approve before building.

Style wanted: clean SaaS product film, viewers truly understand the product, no flashy AI effects. Rules: no pretending a tool can do something, tell costs before paid services, no recording of secrets, one stage's output feeds the next.

Measured 2026-11-07 (Windows, RTX 5070 Ti):
- Works: HyperFrames 0.9.19 check / snapshot / preview / render to MP4 (5 s draft took 11 s), footage + animated fake cursor + voice in one composition, catalog (448 items), Windows voice Hanhan, scripts/transcribe.py.
- Fails: `hyperframes capture` on localhost:3939 returns a 403 block though curl gets 200; cause unknown. faster-whisper needs the ffmpeg pre-decode in transcribe.py because of the av version mismatch.
- Missing: Playwright, OBS websocket setting not found, Kokoro, whisper-cpp, HeyGen sign-in. OBS 33.0.1 is installed but untested.
- Gap in code: orchestrator `PROMO_RE` sends 介紹影片/產品影片 to the Concat cute-story film, and a 教學 request with no attachment fails. 小紫's Claude calls cannot invoke Skills, so manuals get copied into `_hf/`.

**Why:** the user's 專題 needs repeatable product videos made from the real site.

## Watch out
follow discuss-before-building. Never film the Settings dialog because it shows the Discord webhook. Builds on hyperframes-talking-head-workflow and worknest-project.

_From Claude Code's memory of this repo, last updated Nov 6._
