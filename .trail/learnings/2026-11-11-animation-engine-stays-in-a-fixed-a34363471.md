---
title: "Animation engine stays in a fixed local folder, each film works in its own linked copy driven by one shot list"
author: a34363471
date: 2026-11-11
branch: master
cost: { minutes: 9, tokens: 90469 }
id: l-a9c2937b
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - CLAUDE.md
  - scripts/animation/studio.mjs
  - scripts/animation/template/config.js
  - scripts/animation/template/scene.js
  - scripts/animation/template/shotlist.js
---

## Decided
- The official ClaudeAnimationBase install is kept clean in a permanent local folder, outside both the temp folder and OneDrive. The earlier copy sat in Temp and had already lost its dependencies, so it could not render. OneDrive would also churn on thousands of package files.
- Each film gets its own work copy, which links to the engine's packages instead of copying them (88 MB). It is deleted after delivery.
- One shot list file per film holds length, tempo, shots, viewer reads, key poses, crops and props. Config, scene registration, the storyboard and the checks all read it, so shot times are never written twice.

## Tried and ruled out
- Swapping in OpenCV or Pillow when the native renderer was blocked (the 今晚的神操作 case): the result was not p5.brush output. On 2026-11-11, native headless Chrome rendered fine here (RTX 5070 Ti, about 0.5 s per frame on one worker, about 0.18 s with 4 workers), so there is no reason to substitute.

## Watch out
- A work copy's node_modules is a junction to the clean install. Remove the junction itself (rmdir) before deleting the folder recursively, or the engine's packages could go with it. `clean` already does this and then confirms the engine still has p5.brush.
- p5.brush logs five "not from the associated program" WebGL warnings per page. They are harmless and are filtered out; any other page error fails the render.
- Lint passing only means the shot list is consistent. Someone still has to open every check image.

In the code:
- Engine: %LOCALAPPDATA%\WorkNest\ClaudeAnimationBase (git clone of JohnHeibel/ClaudeAnimationBase, then npm ci)
- Work copies: %LOCALAPPDATA%\WorkNest\ClaudeAnimationBase_work\<case>
- CLI: node scripts/animation/studio.mjs new|board|lint|check|render|final|clean <case>
- Single source: src/scenes/shotlist.js in the work copy (template in scripts/animation/template/)
