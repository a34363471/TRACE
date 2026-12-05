---
title: Screenshots for the public GitHub page come from an empty test server with the account name removed
author: A34363471
date: 2026-12-05
branch: main
cost: { minutes: 2, tokens: 36418 }
id: l-0aaa278c
scope: repo
status: active
src: agent
touches:
  - app/server/archive.mjs
  - app/server/index.mjs
  - app/server/stickers.mjs
  - app/src/archive.tsx
  - app/src/popup.tsx
  - app/src/stickers.tsx
  - app/src/tools.tsx
  - app/src/workpage.css
  - app/_shot3.mjs
  - README.md
---

## Decided
2026-12-06: pictures on the public README are taken from a TRACE started on a spare port with an empty temporary data folder, so no works or usage show.
In the code: README.md, docs/readme/.
## Tried and ruled out
Using the screenshots made while testing: they showed the signed-in account name, taken from the email address, in the top bar.
## Watch out
An empty data folder does not hide it: the top bar still names the real CLI account. Replace that text in the page before capturing, then look at every picture before committing.
