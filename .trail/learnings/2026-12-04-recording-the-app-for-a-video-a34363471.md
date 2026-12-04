---
title: "Recording the app for a video: blur account names inside the page, then check the finished video with Windows OCR"
author: a34363471
date: 2026-12-04
branch: main
cost: { minutes: 23, tokens: 82781 }
id: l-cec4d5bb
scope: repo
status: active
src: agent
touches:
  - app/server/docx.mjs
  - app/server/report.mjs
  - app/tests/word-thesis.mjs
  - AGENTS.md
  - SETUP.md
  - app/server/archive.mjs
  - app/server/deck/job.mjs
  - app/server/deck/validate.mjs
  - app/server/export.mjs
  - app/server/index.mjs
---

## Decided
- When AI records TRACE for a promo, the recorder script blurs anything showing the signed-in account: it asks the app's /api/providers for the account e-mails and adds a blur class to the parent element of any text containing them (or any e-mail pattern), every 100 ms. It never wraps or moves React's text nodes (that can break React's own updates).
- The finished video is checked by sampling 2 frames per second and running Windows' built-in OCR (Windows.Media.Ocr through PowerShell, nothing to install) for the account name and "@...com".
- Every screen piece is snapped to whole frames and forced to its exact frame count; 136 pieces drifted almost 1 s otherwise and the pictures fell behind the voice.

## Tried and ruled out
- Adding the blur <style> at the top of a script run on every new document: at that moment the page has no <html> yet, the line throws and the whole protection silently stops. Add the style lazily once document.head exists.
- Writing the e-mail regex inside a JS template literal: `\w` becomes `w`; use String.raw.

## Watch out
- Screenshots taken by the recorder are not proof; check the encoded video frames.
- In the build, the header badge region is blurred again as a second layer.

In the code: recorder scripts live in the session scratchpad (seg.mjs, build.py); the copy kept for reuse is 我的檔案/5_製作筆記/TRACE_五分鐘介紹片/ (build.py, edl.py, stage.html).
