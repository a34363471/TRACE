---
title: "Promo cut-outs must be measured on the exact frame they are cut from, and privacy is checked with the OCR built into Windows"
author: A34363471
date: 2026-12-04
branch: main
cost: { minutes: 29, tokens: 340600 }
id: l-bd242d6d
scope: repo
status: active
src: agent
touches:
  - ".agents/skills/claude-animation-base-native/SKILL.md"
  - ".agents/skills/stage-tutorial-style/SKILL.md"
  - README.md
  - "我的檔案/5_製作筆記/TRACE_五分鐘介紹片_v2/分鏡預覽.html"
---

## Decided
- In the v2 five-minute promo, every cut-out comes from the same frozen frame the background shows at that moment, so it is always aligned. Its position is measured on that frame, never on an older contact sheet.
- The privacy check uses the text recognition built into Windows (Windows.Media.Ocr through PowerShell), so nothing has to be installed. The final video is sampled at 2 frames per second and searched for the email, the Windows user name and the GitHub owner name.
- TRACE's own finished videos have captions burned in. They are shown at 1600x900 near the top so their captions sit above the promo's caption pill.

## Tried and ruled out
- Crop boxes estimated from earlier contact sheets: 6 cut-outs grabbed the house instead of the panel, because the source start time was 1-2 s before the panel opened. Only the full-size stills showed it.

## Watch out
- The GitHub Clone dropdown shows the owner name in the repo URL. It needs its own blur box, besides the header and the commit author.
- Only the zh-Hant OCR language is installed. It reads Latin letters too, but is not a guarantee.
- A large frame-to-frame difference around the host circle at a scene boundary is the scene change, not shake. Measure stillness in the middle of scenes.

In the code: working scripts are copied to 我的檔案/5_製作筆記/TRACE_五分鐘介紹片_v2/程式/ (shots.py scene table, stage.html, build2.py prep|stills|render|final, ocr.ps1). The lift crop is taken from frames/<scene>/<k>.jpg at the lift start.
