---
title: The cloned voice reads Chinese far more accurately when given Simplified characters
author: a34363471
date: 2026-12-03
branch: main
cost: { minutes: 25, tokens: 325527 }
id: l-eaadd7e7
scope: repo
status: active
replaces: l-3fb23072
src: agent
touches:
  - app/server/voices.mjs
  - app/src/gallery.tsx
  - app/server/export.mjs
  - app/server/index.mjs
  - app/server/video/say.py
  - "我的檔案/4_做好的作品/TRACE角色素材/角色提示詞.md"
  - app/public/art/trace.png
---

## Decided
2026-12-03: the voice model gets Simplified characters; captions, scripts and scoring text stay as written. The user reported 「告」 sounding like 「菇」. With Traditional input a sentence ending in 期末報告 came out wrong in 2 of 3 takes (heard as 寂寞鮑菇) and 網站 in 0 of 3 was right; the same sentences in Simplified were right. Over 7 sentences x 3 takes: Traditional 15/21 clean, Simplified 19/21. A user-editable "read this word as" list covers what is left.
## Tried and ruled out
Waiting for it to improve with use: the model weights are fixed and nothing is kept from earlier runs.
## Watch out
Scoring is speech recognition against the script, so odd tone or stress can still score high; the user's own ears are the real check. The conversion needs the opencc package in the system Python (not the voice model's venv); without it the voice still works, less accurately.
In the code: app/server/video/say.py writes ln['tts'] before tts.py; pick.py compares both sides in Simplified and stores what it heard in Traditional.
