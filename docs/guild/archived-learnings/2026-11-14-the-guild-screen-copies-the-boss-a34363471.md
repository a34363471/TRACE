---
title: "The guild screen copies the boss's design picture exactly, using art cut from that picture, and the Claude Code skills link was found missing"
author: a34363471
date: 2026-11-14
branch: guild/stage-1-hall
cost: { minutes: 58, tokens: 549481 }
id: l-3e535d8f
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - docs/guild/ACCOUNT_MANAGEMENT.md
  - docs/guild/ARCHITECTURE.md
  - docs/guild/CHANGELOG.md
  - docs/guild/KNOWN_ISSUES.md
  - docs/guild/PROJECT_AUDIT.md
  - docs/guild/PROVIDER_COMPATIBILITY.md
  - docs/guild/TEST_REPORT.md
  - package.json
  - public/app.js
---

## Decided
On 2026-11-15 the boss sent a design picture (1672 x 941) and asked for the site to look exactly like it. The painted art (banner, portraits, quick-entry cards, logo, avatar) cannot be drawn by hand in code, so it is cut from that picture into public/guild/art and each file can be replaced under the same name. Everything else (frame, tabs, side menu, panels, numbers) is real HTML laid out on the picture's coordinates, then the whole page is scaled to the window so proportions never change. Every number on the home page is real data; where no real figure exists (Codex has no quota percentage) it shows a dash instead of inventing one.

## Watch out
The project's .claude/skills link to .agents/skills does not exist on this machine, so Claude Code cannot see the guild's skills even though the docs say it can; the skill encyclopedia shows this and offers a repair button that only creates the link when nothing is there. The witch in the picture closely resembles an existing anime character; fine for private use, replace before sharing publicly. Text search over the code is a poor guide to which staff use a skill (plain words like pptx match), so "who uses it" comes from a hand-written list in skill-notes.js plus the staff auto-load rule.

In the code:
- public/guild/home.css, views/hall.js (layout coordinates), core.js fit() sets root zoom from 1672 x 941
- server/guild/skills.js claudeLinkStatus, repairClaudeLink; server/guild/skill-notes.js
