---
title: Emptying the opening or closing of an outline silently throws away the whole approved outline
author: A34363471
date: 2026-12-07
branch: main
cost: { minutes: 2, tokens: 25674 }
id: l-dce25fae
scope: repo
status: active
src: agent
touches:
  - app/server/story.mjs
  - app/server/index.mjs
  - app/server/deck/job.mjs
---

## Decided
A plain answer-only homework needs a real app option, because clearing the two fields in the outline editor does not work. Not built yet, because the user has not approved it.

## Tried and ruled out
Telling the user to delete the hook and closing before approving was ruled out, because the validation returns nothing when either is empty and the full-text step then falls back to the default skeleton, so the edited points are lost without an error (read from the code, not run).

## Watch out
The deck path rejects the same case with an error, but the creation-room path does not, so an option must be handled in both the validation and the prompt, otherwise the result still gets framing.
In the code: app/server/story.mjs (cleanOutline, storyBlock), app/server/index.mjs near the creation-room full-text call, app/server/deck/job.mjs (approve).
