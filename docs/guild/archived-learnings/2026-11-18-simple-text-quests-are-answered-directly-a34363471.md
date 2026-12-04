---
title: Simple text quests are answered directly with the worker model; the cheap research model writes badly when asked for a finished short text
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 12, tokens: 106997 }
id: l-31b854e7
scope: repo
status: active
src: agent
touches:
  - public/guild/plaza/hall.js
  - server/orchestrator.js
---

## Decided
On 2026-11-19 a real quest ("three home-warming tips, under 150 characters") went through the research-note path: 8 web lookups and ~1,500 characters (39k context, 4.2k output tokens). Text-only quests with no lookup words (查、研究、資料、來源、比較、最新…, see LOOKUP_RE) now get one "direct" subtask: no web tools, no research-note format, and the worker model (sonnet) instead of models.research (haiku). Result: 2 calls, ~6.9k context, ~1.2k output, passed QA first try.

## Tried and ruled out
Keeping haiku for direct answers with stricter wording: haiku opened with an English preamble ("Ten things…"), wrote two tips instead of three, and the task failed QA after one rewrite.

## Watch out
When sending Chinese JSON to the local API from Git Bash, use a heredoc with --data-binary @-; an inline argument is sent in the ANSI code page and the task title and result folder name come out garbled.

In the code: server/orchestrator.js rulePlan (simpleText, LOOKUP_RE), workerTools (sub.direct), the model choice line with !sub.direct
