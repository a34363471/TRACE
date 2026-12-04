---
title: "Chat can show and tidy a folder because the looking up and sorting happen on this PC, not in the AI"
author: a34363471
date: 2026-12-01
branch: main
cost: { minutes: 41, tokens: 146927 }
id: l-e148e690
scope: repo
status: active
src: agent
touches:
  - app/server/prompts.mjs
  - app/server/fileops.mjs
---

## Decided
- 2026-12-01: the user felt chat could not organise files or see anything. Added: show what is in a folder, and sort loose files into folders by type. Names stay on this PC and nothing moves before the confirm button.
- Organising leaves folders, shortcuts, programs and unknown types alone.
## Tried and ruled out
- Leaving it to the AI: with real calls, "what is on my desktop" answered "not found" and "tidy my desktop" only asked questions.
## Watch out
- Test chat behaviour with real sentences on fake folders, not only the file functions.
In the code: listDir and organize in app/server/fileops.mjs, APP_FACTS in app/server/prompts.mjs.
