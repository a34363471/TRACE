---
title: "SPRITFY video is a 3D-to-pixel promo, kept as two skills: character method and beat-locked editing style"
author: a34363471
date: 2026-11-21
branch: master
cost: { minutes: 25, tokens: 194987 }
id: l-675867b4
scope: repo
status: active
src: agent
touches:
  - "工作素材/TRACE角色風格與3D工作室/成果.md"
  - "工作素材/SPRITFY教學影片分析/分析報告.md"
  - ".agents/skills/spritfy-character/SKILL.md"
  - ".agents/skills/tutorial-editing-style/scripts/render_promo.py"
  - ".agents/skills/tutorial-editing-style/SKILL.md"
  - docs/TRACE_產品規格_v0.1.md
---

## Decided
The SPRITFY reference video (參考/SPRITFY.mp4) is a 32-second music-only promo for a browser tool that turns rigged 3D models into pixel sprites; it does not teach rigs, layers or joints. Two separate skills came out of it: spritfy-character (what the video shows, with timestamps, plus TRACE's own 3D-to-pixel pipeline clearly labelled as ours) and tutorial-editing-style (120 BPM bar-grid editing rules plus a local Pillow/numpy/ffmpeg renderer driven by a JSON storyboard). The idea kept for TRACE: animate one 3D model and render it to pixels, so every frame and direction keeps the same look, and hand-draw the eyes as a separate layer.

## Tried and ruled out
- Drawing every action frame with Qwen-Image-Edit: the face, hair and pixel size drift between generations, so it cannot guarantee an identical character.
- faster-whisper on the GPU: cudnn_ops64_9.dll is missing; CPU int8 works.

## Watch out
When the user asks how SPRITFY does something the video does not show, say it is not taught; do not invent parameters. The renderer music is a synthesised placeholder.

In the code:
- .agents/skills/spritfy-character/SKILL.md
- .agents/skills/tutorial-editing-style/SKILL.md, scripts/render_promo.py
- 工作素材/SPRITFY教學影片分析/分析報告.md (time-coded analysis)
- Local ComfyUI: C:\AI\ComfyUI_windows_portable, script C:\AI\work\gen.py
