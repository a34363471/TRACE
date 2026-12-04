---
title: "Streamed files must be closed when the player hangs up, or Windows cannot recycle them"
author: a34363471
date: 2026-12-03
branch: main
cost: { minutes: 10, tokens: 112782 }
id: l-0bd348b8
scope: repo
status: active
src: agent
touches:
  - app/server/index.mjs
  - app/server/archive.mjs
  - app/server/recycle.mjs
---

## Decided
Every file the app streams to a player (music, voice, video, archive files) is sent with stream.pipeline, never .pipe(res). With .pipe the file stays open after the browser stops or seeks, and Windows then refuses to move it to the Recycle Bin (丟回收筒 failed with 500 on a song that had been played). The tools file route also answers Range requests now; without them the music player could not fast-forward.

## Watch out
Before a 丟回收筒 request the UI stops and unloads any playing audio/video, and recycle() retries 3 times 500 ms apart, because a player that just stopped can hold the file for a moment.

In the code: app/server/index.mjs /tools/ route; app/server/archive.mjs serveArchive; app/server/recycle.mjs; Trash in app/src/gallery.tsx.
