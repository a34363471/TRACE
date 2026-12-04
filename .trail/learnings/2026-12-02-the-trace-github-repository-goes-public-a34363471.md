---
title: The TRACE GitHub repository goes public so a school PC can download it without signing in
author: a34363471
date: 2026-12-02
branch: main
cost: { minutes: 30, tokens: 144844 }
id: l-aa574b4f
scope: repo
status: active
src: agent
touches:
  - app/src/decks.tsx
  - "我的檔案/5_製作筆記/TRACE_專題/交接_2026-12-03_決賽版.md"
  - app/server/deck/layouts-rich.mjs
---

## Decided
2026-12-03: the user chose to make the GitHub repository public, so the teacher's office PC can use Download ZIP without signing in to GitHub, and the competition video can show the real download page.

## Tried and ruled out
Keeping it private: every new PC would need the user's GitHub sign-in before downloading, which is awkward on someone else's computer.

## Watch out
Before switching visibility, check the whole git history: no keys or tokens, nothing from 我的檔案/ or data/ (both gitignored). Third-party skills in .agents/skills are MIT or Apache-2.0. huashu-motion has no LICENSE file in the repo, but its upstream (alchaincyf/huashu-motion) is MIT, so add a copy before going public.
Files downloaded as a ZIP carry the "from the internet" mark, so Windows may warn when 安裝 TRACE.cmd is double-clicked. Tell users to right-click the ZIP, open 內容 and tick 解除封鎖 before extracting.

In the code: visibility via `gh repo edit a34363471/TRACE --visibility public --accept-visibility-change-consequences`.
