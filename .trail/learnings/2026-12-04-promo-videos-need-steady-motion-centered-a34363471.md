---
title: "Promo videos need steady motion, centered captions and a varied technique mix, not one framed screen recording"
author: a34363471
date: 2026-12-04
branch: main
cost: { minutes: 1, tokens: 2267 }
id: l-908030a9
scope: repo
status: active
src: agent
touches:
  - "我的檔案/5_製作筆記/TRACE_五分鐘介紹片/成果.md"
---

## Decided
The user reviewed the 2026-12-04 five-minute TRACE promo (no re-render wanted) and said: the picture keeps shaking, the captions look crooked, every shot uses the same technique, and the earlier trick of cutting a real page element out (background removed) and enlarging it was never used. Next promo: plan a technique mix per chapter before editing, and read the editing handbook (我的檔案/4_做好的作品/2026-12-01_剪輯手法手冊/剪輯手法手冊.html) and past edits first. Applies to .agents/skills/stage-tutorial-style.

## Watch out
- ffmpeg zoompan rounds the crop position to whole pixels every frame, so a slow push-in on a screen recording jitters; with d=1 on video it is worse. Use float scale+crop or a CSS transform in the HTML stage instead.
- A host character that bobs constantly (and bounces while speaking) reads as camera shake over 5 minutes.
- Captions centered on the right-hand screen area instead of the full frame, plus a trailing full-width 。, look off-centre. Center on the full frame, drop the final 。, and check full-size stills.
These causes were found by reading the code, not measured frame by frame.

In the code (gitignored case folder): 我的檔案/5_製作筆記/TRACE_五分鐘介紹片/build.py lines 91 and 104 (zoompan), stage.html line 145 (host bob), line 30 (#cap left:516px).
