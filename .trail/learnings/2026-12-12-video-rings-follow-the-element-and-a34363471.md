---
title: Video rings follow the element and start only when its content has settled; a school report outline may have up to 40 lines
author: A34363471
date: 2026-12-12
branch: main
cost: { minutes: 1, tokens: 1399 }
id: l-d81be2ee
scope: repo
status: active
replaces: l-94d75c51
src: agent
touches:
  - app/server/story.mjs
---

## Decided
- 2026-12-13: the user flagged rings that came too early at 2:00, 3:20 and 5:00 (page still loading, layout shifting, dialog not open yet). Rings now start only when the boxed area already looks like it does at the end of the mark and has held still for 0.3 s. There is no ring within 0.3 s of a chapter switch, and none within 0.7 s of the element moving. A box that is empty (flat grey) or off screen at the end is dropped. A short mark whose content is ready is stretched to 0.6 s.
- The recorder now follows the marked element every 120 ms until the mark ends (a `track` list on each mark), and the ring is drawn where the element really is. Before measuring, it scrolls the element into view and waits 650 ms, because a box measured mid-scroll pointed 165 px off.
- In 創作室's report outline, `cleanOutline` kept only 16 points, which cut a school thesis outline (about 21 points) off at chapter 3. It now keeps 40.

## Tried and ruled out
- Comparing frames with the mean pixel difference: the moving mouse cursor counted as motion. Use the 70th percentile for stillness, and the 88th percentile for "matches the end picture", so a small button on a plain background still counts.
- Single-pass loudnorm targeting −14 came out at −16 LUFS (it falls back to dynamic mode). A two-pass linear loudnorm on the finished mp4 (video copied) gave −14.6 LUFS.

## Watch out
- Read the render log's "ring waits" and "ring dropped" lines, and look at those seconds in the encoded video, not in the screenshots.
- TRACE's own report Word export does not yet follow the school format: the cover is not its own page, chapters don't start on new pages, the TOC page numbers are typed as text, and there are no Roman numerals. For the 正修 thesis, the app's text was laid out with the case-note builder (build_report.mjs).

In the code: 我的檔案/5_製作筆記/TRACE專題第三版_2026-12-13/render.py settle_marks, box_at; rec2.mjs mark() follow; app/server/story.mjs cleanOutline slice(0, 40).
