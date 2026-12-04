---
title: English translations miss any line whose dictionary key still has real digits or that is split across several page pieces
author: a34363471
date: 2026-12-03
branch: main
cost: { minutes: 14, tokens: 146906 }
id: l-10127a78
scope: repo
status: active
src: agent
touches:
  - "我的檔案/5_製作筆記/TRACE_五分鐘介紹片/script.py"
  - app/src/i18n.ts
  - app/src/i18n/en.json
  - app/src/i18n/guide.en.json
  - app/src/guide-content.ts
---

## Decided
The English interface translates text nodes on the page by looking each one up in a dictionary keyed by the Chinese text. Before the lookup every number is replaced by {n}, so a key that contains digits (Qwen3, 3.3 GB, qwen3.5:4b) never matches and the line silently stays Chinese. Write such keys with {n} in place of each number.

## Watch out
A sentence built from several JSX pieces in one element (plain text followed by {value} and more text) becomes several text nodes, and only whole nodes are translated: put each translatable piece in its own span, or build the whole line as one template string.
Check new screens by switching to English in the real app and listing visible text nodes that still contain Chinese; the only expected one is the 中 button that switches back.

In the code: app/src/i18n.ts (NUM, norm, t), app/src/i18n/en.json, app/src/i18n/guide.en.json (English copies of the guide pages, edit them together with app/src/guide-content.ts).
