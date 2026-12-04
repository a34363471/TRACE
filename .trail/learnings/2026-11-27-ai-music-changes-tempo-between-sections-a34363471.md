---
title: "AI music changes tempo between sections, so beats are snapped to real kicks instead of a fixed grid"
author: a34363471
date: 2026-11-27
branch: main
id: l-d464bfba
scope: repo
status: active
src: agent
touches:
  - app/server/index.mjs
  - app/server/music/ace_gen.py
  - app/server/video/analyze_edit.py
  - app/server/video/edit.mjs
  - app/src/videos.tsx
---

## Decided
- 「幫我剪片」 can compose its own music on this PC with ACE-Step 1.5 (MIT, C:/AI/tools/ace-step, torch 2.7.1+cu128 works on the RTX 5070 Ti). Instrumental only, no language model needed (thinking=False); a 30 s track takes 1-2 s, the first run downloads the model (~4 min). The track is made after the cut is known (length estimated from the chosen kills), then its beats are measured like the user's own music.
- Beats = the tracker's beats moved onto the real low-band kick onset within 120 ms ("strong" beats). Kills go to a strong bar start, else any strong beat, else any beat. Result on the user's VALORANT montage: 26/26 kills within 30 ms of a real kick (median 5-9 ms); the synth-beat regression still measures 1 ms in the finished video.
- Every style caption asks for a steady kick on every beat; without it ACE-Step left long stretches with no drums at all (64 kicks in 89 s).

## Tried and ruled out
- One fixed tempo grid fitted to the whole AI track: the model changes feel between sections (129 -> 161 -> 91 -> 129 BPM by kick spacing), so the grid drifted ~100 ms off the kicks.
- Judging sync by the strongest attack within ±80 ms of the MIXED audio: gunshots and bass notes fooled it. Measure against kick onsets of the music track alone.

In the code: app/server/music/ace_gen.py, music step and MUSIC_STYLES in app/server/video/edit.mjs, beat code in app/server/video/analyze_edit.py, /api/music-styles in app/server/index.mjs.
