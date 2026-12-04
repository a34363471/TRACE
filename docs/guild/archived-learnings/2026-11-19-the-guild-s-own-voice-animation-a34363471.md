---
title: "The guild's own voice, animation and image tools: what each can really do before integrating them"
author: a34363471
date: 2026-11-19
branch: guild/stage-1-hall
cost: { minutes: 5, tokens: 61341 }
id: l-188ea1d4
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - README.md
  - docs/guild/ARCHITECTURE.md
  - docs/guild/CHANGELOG.md
  - docs/guild/KNOWN_ISSUES.md
  - docs/guild/TEST_REPORT.md
  - package.json
  - public/guild/accounts.js
  - public/guild/plaza/hall.js
  - public/guild/plaza/homes.js
---

## Decided
On 2026-11-19 the three local tools were surveyed (read-only) for a future shared tool layer that both 小白 and 小橘 can call. Recommended order: natural character actions first (KayKit), then voice dispatch (speech-to-text), then voice replies, then the image tool, then hand-painted cutscenes. Tools must run only inside a boss-dispatched quest or a button press, never on a timer, and through a local command plus one short skill rather than MCP (MCP schemas add tokens to every call and server calls run with MCP turned off).

## Tried and ruled out
Using ClaudeAnimationBase for the guild characters' in-world animation: it is a 2D p5.brush engine whose rules forbid 3D, while the guild world is Three.js with KayKit skeletal models. It only suits 2D painted cutscenes or portraits.

## Watch out
The KayKit rigs already include sit-down/stand-up and lie-down/get-up transition clips that the guild does not use yet, which is why sitting snaps into place; there is no dedicated "think" clip. The voice model is the Base variant, which only clones from reference audio, so 小白 and 小橘 need two separately licensed reference voices (do not reuse the boss's own voice). The image model is an anime character model, weak at buildings and props, and voice plus image generation share one 16 GB graphics card, so they need a one-at-a-time GPU queue. Latency, VRAM use and Taiwan Mandarin transcription accuracy were not measured.

In the code: voice at %LOCALAPPDATA%\WorkNest\codex-voice (Qwen3-TTS-12Hz-0.6B-Base, qwen_tts 0.1.1, faster-whisper small via scripts/transcribe.py); animation engine at %LOCALAPPDATA%\WorkNest\ClaudeAnimationBase (p5 + p5.brush, render.mjs); image tool at %LOCALAPPDATA%\WorkNest\ComfyUI (ComfyUI 0.45.0, animagine-xl-4.0-opt + controlnet-openpose-sdxl, API 127.0.0.1:8188, scripts/guild/gen_characters.py); guild clip map in public/guild/plaza/chars3d.js CLIP
