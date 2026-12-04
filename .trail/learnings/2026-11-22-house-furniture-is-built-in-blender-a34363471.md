---
title: House furniture is built in Blender by a headless script and loaded as GLB with the toon look
author: a34363471
date: 2026-11-22
branch: main
id: l-72fb5db9
scope: repo
status: active
src: agent
touches:
  - prototypes/house3d/src/scene/kit.tsx
  - prototypes/house3d/src/scene/nav.ts
  - prototypes/house3d/src/scene/rooms/Bedroom.tsx
  - prototypes/house3d/src/scene/rooms/Living.tsx
  - prototypes/house3d/src/scene/rooms/Workspace.tsx
---

## Decided
House furniture is modelled in Blender by a headless Python script, not hand-placed in the browser and not through Blender MCP (MCP is not registered on this machine, and its skill pack would add a dozen skills to every session). The script `prototypes/house3d/blender/build_assets.py` builds each asset (bevel before subsurf, puffed cushions, a cloth-simulated duvet, pleated curtains, leaf-mesh plants), exports one GLB per asset, and can render Workbench previews for QA. `prototypes/house3d/src/scene/models.tsx` loads them and swaps every material to the house's toon ramp, keyed on material names of the form "<kind>_<label>". The living room was re-arranged to match the reference: the sofa is under the left window facing +x, so the camera sees its front.

## Tried and ruled out
- Installing roble3/cc-blender-skill: every recipe calls mcp__blender tools, and it is about 20 skills.
- Sparse tree foliage (9 leaves per cluster): it read as a sapling; 22 bigger leaves per cluster reads like the reference.
- The sofa facing the TV wall (-z): from the default camera only its back was visible.

## Watch out
Re-run the builder after changing it: blender --background --factory-startup --python blender/build_assets.py -- --out public/models [--only name] [--preview dir]. The GLBs are about 7.5 MB uncompressed; meshopt compression is still to do. Assets face -Y in Blender, which is +z in three.js.

In the code:
- prototypes/house3d/blender/build_assets.py (ASSETS map, soft_block, leaf_obj, cloth duvet in a_bed)
- prototypes/house3d/src/scene/models.tsx (Model, toIllustration, tints)
- kit.tsx LeafPlant, TreePlant, TableLamp, FloorLamp and Window curtains now render Models
- nav.ts sofa [-3.95,0,1.6] and sofaApproach
