---
title: Auto-edit puts each kill exactly on a music downbeat; the user confirms kill times and nothing is slowed down
author: a34363471
date: 2026-11-27
branch: main
id: l-c8a3fee9
scope: repo
status: active
src: agent
touches:
  - app/server/index.mjs
  - app/server/video/analyze_edit.py
  - app/server/video/edit.mjs
  - app/server/video/topic.mjs
  - app/src/guide-content.ts
  - app/src/styles.css
  - app/src/videos.tsx
---

## Decided
- Game edits: the user hand-trims one kill per clip; TRACE finds the kill as the LOUDEST moment (then backs up to where that sound starts), shows it for the user to confirm, and places it on a music downbeat. Flash/zoom only on that frame. No automatic slow motion: the user's earlier tool slowed down at random points mid-fight and without frame interpolation it looks choppy (their RIFE tool stays outside this repo).
- Talk edits: captions are OFF unless the user ticks the box. Footage that already has subtitles (like the reference videos) got a second layer in testing; the user said it is not wanted.
- The AI is used only in talk mode, only when ticked, and only sees the transcript text (1 call). Game and vlog edits use 0 tokens.

## Tried and ruled out
- Kill = strongest onset (spectral change): picked ordinary gunfire in 2 of 4 test clips. Loudness picks all 4 within 5 ms.
- Beats from the full spectrum: librosa locked onto hi-hat off-beats. Beats from the kick band (fmax 200) are right.

## Watch out
- Sync chain measured on the finished MP4 (flash vs kick): 31-59 ms -> fine attack timing -> snap every segment to whole frames of the final timeline (removed drift) -> reset start times in the final pass (concat started the video 21 ms after the audio: AAC priming) -> 2 ms.
- faster-whisper's own decoder breaks with this PC's PyAV (open() got 'metadata_errors'); decode with ffmpeg and pass the array. The CUDA build crashes the process when cuDNN is missing, so use CPU int8.

In the code: app/server/video/analyze_edit.py, app/server/video/edit.mjs, /api/edits* routes in app/server/index.mjs.
