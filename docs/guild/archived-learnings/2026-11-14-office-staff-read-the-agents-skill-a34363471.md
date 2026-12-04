---
title: "Office staff read the agents skill copy while Claude Code reads its own copy, so the two must be kept in sync by hand"
author: a34363471
date: 2026-11-14
branch: master
cost: { minutes: 1, tokens: 1801 }
id: l-ed12df76
scope: repo
status: active
src: agent
touches:
  - server/orchestrator.js
  - server/designdeck.js
  - server/directorvideo.js
  - server/talkinghead.js
---

## Decided
The web office staff and Claude Code read skills from two different folders, because the office server loads skill text itself from the project's .agents folder while Claude Code only discovers skills under .claude. Staff get the shared workflow skill plus their own role skill injected into every AI call; a few pipelines also read huashu-design, hyperframes, hyperframes-registry and media-use. Animation skills (screenwriter, claude-animation-base-native), prompt-master, theme-factory, huashu-motion, huashu-art-motion, reverse-any-video, style-sampling and worknest-hyperframes are used only when chatting with Claude Code directly, because no office pipeline loads them; so staff such as Xiaozi cannot do p5.brush animation on their own.

## Watch out
The two copies are not linked, otherwise edits would carry over; they had already drifted by 2026-11-14: claude-animation-base-native was newer in .claude (it also had a benchmarks folder), while animation-screenwriter was newer in .agents. Editing one copy does not update the other, so office staff can follow an outdated rule.

In the code:
- server/orchestrator.js skillText/staffSkillBlock reads .agents/skills/<name>/SKILL.md (worknest-workflow + worknest-<staffId>), injected in callAi
- server/designdeck.js reads .agents/skills/huashu-design
- server/directorvideo.js and server/talkinghead.js read ~/.claude/skills/hyperframes, hyperframes-registry, media-use (user-level, not the project folder)
- Claude Code reads .claude/skills; compare with: diff -rq .claude/skills .agents/skills
