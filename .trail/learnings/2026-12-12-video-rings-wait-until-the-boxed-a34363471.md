---
title: "Video rings wait until the boxed content is really on screen, checked against the recorded frames"
author: A34363471
date: 2026-12-12
branch: main
cost: { minutes: 11, tokens: 64423 }
id: l-94d75c51
scope: repo
status: active
src: agent
touches:
  - scripts/pdf_ocr.ps1
  - scripts/pdf_pages.ps1
  - app/public/atlas/index.html
  - app/public/atlas/media/st-1.png
  - app/public/atlas/media/st-2.png
  - app/public/atlas/media/st-3.png
  - app/public/atlas/media/st-4.png
  - app/public/atlas/media/st-5.png
  - app/public/atlas/media/st-6.png
  - app/public/atlas/media/st-7.png
---

## Decided
2026-12-13: the user called the 4K 專題 film their favourite version so far. Three yellow rings still came too early (2:02, 3:20, 5:00): a page was still loading, a dialog was not open yet, the layout shifted after the box was measured, or a chapter cross-fade was still running. Rings are timed from the script, but the picture follows the real recording, so planned times alone can never be trusted. The editor now looks at the frames. A ring and its zoom start only when the boxed area matches its picture at the end of the mark and has stayed still for 0.3 s. No ring runs within 0.3 s of a cross-fade, and a ring whose content never settles is dropped. The user also wants the voice louder: music sits at −26 dB under speech (it was −20) and the film is normalised to −14 LUFS (it was −16).
## Tried and ruled out
Starting the ring 0.5 s before its planned time so the zoom eases in. That is exactly what showed empty boxes. Timing marks from the moment the recorder's mark() call ran was also ruled out: the element exists in the DOM before it is painted or laid out.
## Watch out
Read the render log's "ring waits" and "ring dropped" lines and look at those seconds before delivering.
In the code: 我的檔案/5_製作筆記/TRACE專題第三版_2026-12-13/render.py (settle_marks, mark_at ramp, mix gains, loudnorm). New films should copy that render.py. The checklist is in 我的檔案/5_製作筆記/影片製作系統/影片錯誤清單.md, items 19–20.
