---
title: "Class names left, right and trace are already taken by the home screen; new components must use other names"
author: a34363471
date: 2026-11-26
branch: main
id: l-16b5ef29
scope: repo
status: active
src: agent
touches:
  - app/package.json
  - app/server/db.mjs
  - app/server/index.mjs
  - app/server/providers.mjs
  - app/src/App.tsx
  - app/src/Scene.tsx
  - app/src/api.ts
  - app/src/pages.tsx
  - app/src/styles.css
  - app/tests/regression.mjs
---

## Watch out
- `.left` / `.right` (sidebars) and `.trace` (character sprite) in `app/src/styles.css` are global layout classes. Reusing them stretched TRACE to sidebar size (walking "left" flip) and broke the skill book pages (`bpage left/right`). Both bit us on 2026-11-26; renamed to `.flip`, `.bl`, `.br`.

In the code: app/src/styles.css, app/src/skillbook.tsx, app/src/Scene.tsx.
