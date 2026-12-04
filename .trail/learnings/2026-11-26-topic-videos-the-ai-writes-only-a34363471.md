---
title: "Topic videos: the AI writes only a line-by-line script with one action per line; our own page draws every frame"
author: a34363471
date: 2026-11-26
branch: main
id: l-bd161ed0
scope: repo
status: active
src: agent
touches:
  - app/server/db.mjs
  - app/server/index.mjs
  - app/server/video/music.mjs
  - app/server/video/pick.py
  - app/server/video/render.mjs
  - app/server/video/stage.html
  - app/server/video/topic.mjs
  - app/server/video/tts.py
  - app/src/api.ts
  - app/src/guide-content.ts
---

## Decided
- Both learned video styles (stage tutorial from "claude in chroom", vertical 120 BPM promo from SPRITFY) are drawn by ONE deterministic page, app/server/video/stage.html: render(t) sets every element from time t, frames are screenshotted with puppeteer-core (already a dependency) and piped into ffmpeg. No Python needed for pictures, so a school PC without Python can still make videos.
- The AI is called once per video, for the script only (~10k tokens). Each line picks one act from a fixed list (big, pills, cards, steps, checklist, counter, compare, typing, chapter, end); checkVideoScript() cleans anything else into "big".
- Voice: the user's own recording (consent checkbox required) cloned locally with Qwen3-TTS (tts.py, 2 takes) and the clearest take picked by faster-whisper (pick.py). No GPU/model/profile -> captions only, and the video note says why. A voice failure falls back to captions instead of failing the video.
- When the topic mentions TRACE, the prompt includes TRACE_FACTS (real features). Without it the AI described a manual way of studying videos instead of what TRACE does.

## Watch out
- Measured: the user's cloned voice speaks ~5.4 chars/s, ~2.9 s per line, so lines = seconds / 3. With 1.9 s/line a "30 s" video came out 51 s.
- A video stays in the job list until meta.json says ready; the gallery skips folders whose job is not ready. Renaming video.part.mp4 before the probe made the gallery show a card with no length.
- Splicing a line with a `//` comment in stage.html silently commented out the rest of render(): the page never set window.__ready and the render timed out after 15 s.

In the code: app/server/video/{stage.html,render.mjs,music.mjs,topic.mjs,tts.py,pick.py}, routes /api/videos/make, /api/videos/jobs*, /api/voice in app/server/index.mjs.
