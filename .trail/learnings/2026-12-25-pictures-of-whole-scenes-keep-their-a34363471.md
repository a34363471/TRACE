---
title: Pictures of whole scenes keep their background; only pictures on one flat colour are cut out
author: A34363471
date: 2026-12-25
branch: main
cost: { minutes: 18, tokens: 143358 }
id: l-3b7df02c
scope: repo
status: active
src: agent
touches:
  - "我的檔案/5_製作筆記/TRACE專題第五版_2026-12-26/deck/slides.py"
  - "我的檔案/5_製作筆記/TRACE專題第五版_2026-12-26/record.sh"
  - app/server/cutout.py
---

## Decided
TRACE cuts the background only when the picture's four edges are mostly one flat colour. A scene (a room, a night sky) is kept whole, because cutting it punched white holes through the picture; this was found while filming the project video.
In the code: app/server/cutout.py flat_edges (tolerance 12, at least half of the edge pixels). Measured: the scene scored 0.1, 50+ character pictures scored 0.75 or more.
## Tried and ruled out
Using the cutting tolerance (40) for the edge test: a dark night scene still scored 0.76 because dark blues are all close to each other.
## Watch out
A Word template with a filled-in contents page also misled TRACE: contents lines (tab, then a page number) must not be read as chapters. Popups are always dark, so any light button placed in one needs its own dark colours.
