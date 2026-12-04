---
title: App code work happens in the app repo where Trail maps it; Prompt Master is opened only when writing a prompt
author: a34363471
date: 2026-11-23
branch: main
cost: { minutes: 3, tokens: 73796 }
id: l-cc81784d
scope: repo
status: active
src: agent
touches:
  - CLAUDE.md
  - app/server/db.mjs
---

## Decided
- On 2026-11-23, to cut token use: the Trail graph in the planning folder only maps an old animation folder, not the TRACE app. The app repo (C:/dev/TRACE) has its own Trail graph, so app code work should be done in sessions opened there. A CLAUDE.md was added there that imports the planning folder's AGENTS.md and tells agents to use Trail first; reads of node_modules, dist and package-lock.json are denied.
- The Prompt Master skill (~34KB, roughly 8-10k tokens, estimate) is no longer opened on every message just to classify intent; it is opened only when actually writing a prompt.
- Slide skills: huashu-design leads new deck design, pptx handles reading/editing/final checks, theme-factory only for a quick preset theme (not together with huashu's three directions).

## Tried and ruled out
- Installing extra slide or token skills found via find-skills (html-ppt, thumbnail-of-pptx, token-audit skills): duplicate what is installed or only give advice.

## Watch out
- The app's own AI calls run in %LOCALAPPDATA%\TRACE\work, so the new app-repo CLAUDE.md does not add tokens to them; keep it that way.
- pptx's thumbnail script needs LibreOffice, which is not installed; PowerPoint is installed and can export slides to images instead (user not yet asked to choose).

In the code: C:/dev/TRACE/CLAUDE.md, C:/dev/TRACE/.claude/settings.json, AGENTS.md "Prompt Master routing", app/server/db.mjs WORK_DIR.
