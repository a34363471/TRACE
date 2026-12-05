---
title: "Fix part of a long rendered video by re-rendering only that stretch and splicing it in, not by re-rendering the whole film"
author: A34363471
date: 2026-12-04
branch: main
cost: { minutes: 19, tokens: 111285 }
id: l-09b272de
scope: repo
status: active
src: agent
---

## Decided
The user asked for this on 2026-12-05. When a fix touches only part of a finished promo or tutorial video, render only the changed stretch and splice it into the old video. Re-render the whole film only when the change runs throughout it.

## Watch out
- The splice point must be a keyframe in the old video, and it must fall after the changed stretch ends. Render the new frames up to that time, and stream-copy the old video from that keyframe on. Use the same x264 settings in both parts so the concat demuxer joins them cleanly.
- Afterwards, check that frames after the change match the old video (mean difference ≤1/255), that the duration and frame count are unchanged, and run OCR on only the new stretch.
- The Windows OCR script reads only *.jpg files. Extracting PNGs makes it read nothing, and it fails silently.

In the code:
- The `render out N` subcommand renders the first N frames.
- Find keyframes: `ffprobe -skip_frame nokey -show_entries frame=pts_time`.
- Copy the old tail: `ffmpeg -ss <kf> -i old.mp4 -c copy -avoid_negative_ts make_zero tail.mp4`.
- Join: `ffmpeg -f concat -i list -c copy`, then mux the audio.
