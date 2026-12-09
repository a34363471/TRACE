---
title: Homework made in the creation room still gets an opening hook and a closing line
author: A34363471
date: 2026-12-07
branch: main
cost: { minutes: 1, tokens: 1007 }
id: l-4656e249
scope: repo
status: active
src: agent
touches:
  - app/server/story.mjs
  - app/src/story.tsx
---

## Decided
Nothing changed yet, because the user has not approved an app change. The user wants school assignments to only answer each question, because extra framing made the homework feel too complicated. An opt-out of the story outline for homework mode was proposed.

## Tried and ruled out
Asking for no summary in the requirement box did not stop it, because the shared outline step still asks for a hook and a closing and the full text follows the approved outline.

## Watch out
Change only the homework path, because the outline rules are shared with decks and video scripts.
In the code: app/server/story.mjs (OUTLINE, storyBlock), app/src/story.tsx (OutlineEditor).
