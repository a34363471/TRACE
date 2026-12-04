---
title: Voice take picking cannot judge how natural a word sounds
author: a34363471
date: 2026-12-03
branch: main
cost: { minutes: 1, tokens: 850 }
id: l-3fb23072
scope: repo
status: active
src: agent
touches:
  - app/server/video/tts.py
---

## Decided
Suggested a speech-only pronunciation dictionary and left it for the user to approve, because changing the spoken text directly would also change captions or scoring.
## Tried and ruled out
Ruled out "use it more and it improves", because the voice model's weights are fixed and the pipeline keeps nothing from earlier runs.
## Watch out
Listen to takes yourself, because scoring only compares recognised characters with the script, so odd tone or stress can still score high.
In the code: app/server/video/tts.py reads ln['say']; pick.py beside it scores against the same field.
