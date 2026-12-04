---
title: "Gameplay edits learn from a reference only through bounded engine settings, not its cut rhythm"
author: a34363471
date: 2026-11-08
branch: master
cost: { minutes: 369, tokens: 3837896 }
id: l-4de9cb09
scope: repo
status: active
src: agent
touches:
  - ".agents/skills/worknest-xiaocheng/SKILL.md"
  - ".agents/skills/worknest-xiaohong/SKILL.md"
  - ".agents/skills/worknest-xiaozi/SKILL.md"
  - ".agents/skills/worknest-xiaozi/references/hyperframes-local.md"
  - data/capabilities.json
  - public/app.js
  - public/index.html
  - scripts/transcribe.py
  - server/capabilities.js
  - server/directorvideo.js
---

## Decided
A reference video for a gameplay montage is turned into a tuned copy of an existing edit style. Xiaozi looks at sampled frames and may only set numbers the engine already supports; the boss's saved preferences override the reference.

## Tried and ruled out
Leaving the colour options as bare names failed: Xiaozi saw a vivid reference and chose "pop", which actually means black and white with only red kept. Each option now states what it looks like in the prompt.

## Watch out
Measured shot length from a reference cannot be applied, because the montage engine keeps one continuous segment and does not cut between shots. Sampled frames also cannot reveal slow motion or sound, so those values should stay unset rather than guessed. The "keep whole clip" path ignores references.

In the code: scripts/montage.py apply_tune and TUNE_LIMITS; montageTunePrompt in server/editorfolders.js; reference step in runMontageSub in server/orchestrator.js.
