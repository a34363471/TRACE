---
title: "WorkNest = user's 3D virtual AI office project"
author: a34363471
date: 2026-11-07
id: l-2bfa0fd4
scope: repo
status: active
touches:
  - install.bat
  - start-worknest.bat
---

## Decided
WorkNest: 3D low-poly virtual AI office where AI employees (小白 manager, 小黑 engineer, 小紅 Word, 小藍 research, 小綠 Excel, 小紫 video/subtitles, proposed 小橘 PPT) do real work and idle around the office. Decided 2026-11-05: use only Claude (Pro subscription via Claude Code CLI); multi-AI later. Wants a battery-style Claude usage meter (as a Skill/statusline). Key use case: generate Word files that exactly follow a given format spec (e.g., programming contest entry forms).

Visual style locked 2026-11-05: preview/office-preview-d.html (warm-white minimal isometric office, low-poly, big Q-version chibi characters with per-person hair/accessory, zones: 總經理室/工作區/會議室/休息區/遊戲區(桌球)/茶水間). User disliked slim normal-proportion characters.

Notifications: Discord is the main channel (user's preference); LINE optional later.

**Why:** User's own learning project / 專題.

2026-11-05 later: lean Claude CLI mode (custom system prompt + --tools "" etc.) measured 23,299 → 672 tokens overhead per call; short output names (小紅_報名書.docx); UI redesign w/ 3D avatars, task board, thumbnails; smooth camera; BGM; teammates install via install.bat with their OWN Claude account (don't share Pro).
Status 2026-11-05: Phase 1 (live office, dispatch, battery meter, /quota skill, Discord) and Phase 2 (Word format templates + AI conversion of pasted rules, Excel, PPT, 成果/ folders) done. Remaining: phase 3 projects mgmt, phase 4 video/subtitles, multi-AI, Discord bot.

## Watch out
My PowerShell tool is sandboxed (writes to AppData are NOT real); run the server and claude via the user's terminal tabs using start-worknest.bat / login-claude.bat. Claude CLI is logged in on the real machine. Follow discuss-before-building.

_From Claude Code's memory of this repo, last updated Nov 4._
