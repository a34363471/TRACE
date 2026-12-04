---
title: "Guild village houses face the camera, and anything blocking the camera fades out"
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 57, tokens: 447325 }
id: l-4e987535
scope: repo
status: active
src: agent
touches:
  - public/guild/plaza/proto3d.js
  - public/guild/plaza/scene.js
  - public/guild/plaza/layout.js
  - public/guild/plaza/village.js
  - public/guild/plaza/life.js
  - public/guild/plaza/props.js
  - public/guild/plaza/textures.js
---

## Decided
- The boss picked the low-poly chibi style (KayKit, CC0) over the anime VRoid test for 3D characters. Buildings are pieced together from the Quaternius village kit (CC0) with textures shrunk to 1K.
- Every staff house's front door faces the camera, not the plaza. The camera always looks north, so houses that faced the plaza showed only their backs and sides. Roads bend: plaza edge, then a spot in front of the door, then the door.
- Houses and the big village trees that sit between the camera and the player fade to see-through.

## Tried and ruled out
- Doors facing the plaza: you only see walls and roofs.
- Upright collision boxes around rotated houses and desks: they sealed off door and work spots. Use the rotated boxes (oboxes) instead.

## Watch out
- Many props share one material (the tree ground-shadow plane, leaf and bark materials). Fading or changing a shared material changes every tree. Clone per object, and keep the original opacity and transparency (it once turned all ground shadows into black squares).
- Changing material.transparent at runtime needs material.needsUpdate = true, or trees with custom shaders don't change.
- Houses must leave a clear front yard: a house in front of another house's yard boxed in its work spot. Run the reachability check after moving houses.

In the code: public/guild/plaza/layout.js (applyWorld, oboxes, ROADS), village.js (kit houses and signs), scene.js (setVillage, fadeOccluders), props.js (low-poly trees, roads in groundMask), textures.js (smooth ground), server/guild/world.js LAYOUT_VERSION.
