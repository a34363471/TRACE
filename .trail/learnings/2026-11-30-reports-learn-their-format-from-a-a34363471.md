---
title: "Reports learn their format from a dropped Word file, not from built-in examples"
author: a34363471
date: 2026-11-30
branch: master
cost: { minutes: 1, tokens: 3064 }
id: l-eb8af744
scope: repo
status: active
src: agent
---

## Decided
2026-12-01: the user kept only two parts of the report redesign mockup: drop a Word template to get the same format, or drop an assignment document and follow its requirements, then confirm the read requirements before writing. Unreadable items stay blank and are never guessed. Reading is local; only the explicit "read requirements" button sends text to an AI.
In the code: C:/dev/TRACE/app/server/report.mjs, app/src/report.tsx, app/tests/report.mjs.
## Tried and ruled out
The built-in example picker from the same mockup was left out of the user's choice, so it was not built, and method cards were not merged or removed.
## Watch out
The app serves the built dist folder and the server does not reload itself: after changes, build and restart it. Cover pages, images, tables of contents and text boxes in a template are not carried over.
