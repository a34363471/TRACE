---
title: First milestone is only the 3D house home page; assistant is an original fusion of two picked designs
author: a34363471
date: 2026-11-21
branch: main
cost: { minutes: 8, tokens: 94468 }
id: l-1f7f0e5d
scope: repo
status: active
src: agent
touches:
  - prototypes/house3d/src/store.ts
  - prototypes/house3d/src/scene/nav.ts
  - prototypes/house3d/src/scene/parts.tsx
  - prototypes/house3d/src/scene/House.tsx
  - prototypes/house3d/src/scene/Character.tsx
  - prototypes/house3d/src/App.tsx
  - prototypes/house3d/src/ui/Overlay.tsx
  - prototypes/house3d/src/index.css
---

## Decided
On 2026-11-22 the user ended Phase 0 and chose the first milestone: only the interactive 3D house home page, viewed in a browser, with no AI or database yet. Spec section 9 was taken as recommended: Electron, used by the user alone first, data in the local Documents folder, code outside OneDrive at C:\dev\TRACE. The assistant character is one original design that fuses the "01 sky-blue ribbon" design with the SPRITFY-style "B" study; the B study itself is someone else's design and must not ship. Tools approved: Pixel Snapper, Blender with Blender MCP, and a private GitHub backup.

## Tried and ruled out
- Building the desktop app with real Claude/Codex status first, or the PPTX import and AI analysis core first: the user wanted to see the house first.
- The Rust Pixel Snapper binary: Windows Application Control blocked the freshly compiled build (os error 4551). Security settings were not changed; a Python version was written instead.
- Generating the character on a dark navy background: dark shoes get cut out with the background. Use a flat light background.

## Watch out
- When the browser pane is hidden, requestAnimationFrame stops, so the character looks stuck. Check the walk logic with the Node simulation instead.
- Registering the Blender MCP server was refused by the auto-permission check; the user must run it themselves, with DISABLE_TELEMETRY=true.

In the code:
- docs/TRACE_決定紀錄.md (all decisions)
- C:\dev\TRACE\prototypes\house3d (React Three Fiber prototype; local git commit 5eba0f3, not pushed)
- .agents/skills/spritfy-character/scripts/pixel_snap.py (FFT grid detection, one colour per cell, background cut, gap fill, fixed palette)
- Blender add-on installed as blender_mcp_addon in Blender 5.3; MCP command: uvx mcp-for-blender
