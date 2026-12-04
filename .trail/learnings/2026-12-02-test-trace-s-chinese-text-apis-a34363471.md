---
title: "Test TRACE's Chinese-text APIs with a Node script, never with curl from Git Bash on this PC"
author: a34363471
date: 2026-12-02
branch: main
cost: { minutes: 48, tokens: 438794 }
id: l-d7ef2df4
scope: repo
status: active
src: agent
touches:
  - app/scripts/make-deck-samples.mjs
  - app/server/deck/transcribe.py
  - app/server/deck/refs.mjs
  - app/server/deck/layouts.mjs
  - app/server/deck/prompts.mjs
  - app/server/index.mjs
  - app/server/tools.mjs
  - app/src/voice.tsx
  - app/src/tools.tsx
  - app/server/intent.mjs
---

## Decided
Drive TRACE's API from a small Node script (fetch + JSON.stringify) when a test sends Chinese text. Git Bash's curl on this Windows PC sent the request body in Big5, so the server received U+FFFD garbage.

## Tried and ruled out
- curl -d '{"text":"今天…"}': the voice clone then read garbage (speech recognition heard "UIS-AFJ-SC", match 0.33) and a Chinese picture edit left the picture unchanged. That looked like "the model cannot follow Chinese" and "the edit model cannot draw from text". Both were wrong: with UTF-8 the voice matched 100% and Qwen-Image-Edit-2511 both edits from a Chinese sentence and draws from text alone (no input picture) in ~10 s.

## Watch out
Before concluding a model "cannot do X", look at the request that reached the server (the job's meta.json brief).
In the code: app/server/tools.mjs (small tools), a Node client example lived in the session scratchpad as tool.mjs.
