---
title: "問答・找梗 searches the web only through the Claude CLI; other AI services answer from memory and say so"
author: A34363471
date: 2026-12-05
branch: main
cost: { minutes: 9, tokens: 46227 }
id: l-e46503df
scope: repo
status: active
src: agent
touches:
  - app/server/index.mjs
  - app/src/tools.tsx
  - app/server/ask.mjs
  - app/server/providers.mjs
---

## Decided
2026-12-05: the 問答・找梗 tab makes one AI call per question. Web search is turned on only when the chosen AI is Claude (the CLI gets WebSearch and WebFetch). Codex and the local Ollama model answer from their own knowledge, and the page says "這次沒有上網查".

## Tried and ruled out
Leaving the CLI tool list as Read only: then no web search at all. Adding a search tool to Codex or Ollama: not available in their CLI or local model here, so it would be a fake promise.

## Watch out
In the code: app/server/providers.mjs (runAI takes a tools list, default ['Read']), app/server/ask.mjs (askOnce, SYSTEM prompt, CHARACTER_OPENING), app/src/tools.tsx (AskResultView, 問答・找梗 tab).
Only the flag was checked with a real Claude call (2026-12-05, about $0.002); a question that really runs a web search has not been run live yet.
