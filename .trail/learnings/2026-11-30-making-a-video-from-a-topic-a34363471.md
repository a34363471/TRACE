---
title: "Making a video from a topic is back in the app after being removed earlier, because the user wants old finished videos to be reproducible inside TRACE"
author: a34363471
date: 2026-11-30
branch: main
id: l-6e4c7633
scope: repo
status: active
src: agent
touches:
  - app/index.html
  - app/server/db.mjs
  - app/server/deck/job.mjs
  - app/server/deck/prompts.mjs
  - app/server/index.mjs
  - app/server/models.mjs
  - app/server/prompts.mjs
  - app/server/video/edit.mjs
  - app/src/App.tsx
  - app/src/api.ts
---

## Decided
- 2026-12-01: the user's priorities for video are (1) the app can make the earlier finished videos, (2) it can also make new, high-quality rhythm and effects without copying them. Phase 1 restored `makeTopicJobs` in `app/server/video/topic.mjs`, removed on 2026-11-27 at the user's request. Do not remove it again as leftover.
- Restore was a hand merge of only the removed parts, because the app files had many uncommitted changes. Delete wording became permanent delete to match the current rule.
- Later phases (not started): promo-video and operation-tutorial layouts, then a shared rhythm/effects library. The hand-drawn bird-nest animation is a separate decision; its engine was not found on this PC.

## Tried and ruled out
- Reverting the removal commit: would overwrite newer uncommitted work.
- Reading old files with `git show <commit>^:path` from Node on Windows: cmd eats the caret and silently returns the newer version; use `<commit>~1`.

## Watch out
- Both styles were re-made with a real AI call on 2026-12-01 and looked like the originals. The script differs every time, so "reproduce" means same style, not same frames.

In the code: `app/server/video/topic.mjs`, `app/server/video/render.mjs`, `app/server/video/stage.html`, `app/tests/topic-job.mjs`.
