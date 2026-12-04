---
title: "TRACE's English mode translates pieces and patterns, and never half-translates content"
author: a34363471
date: 2026-11-27
branch: master
cost: { minutes: 1, tokens: 1646 }
id: l-cf161575
scope: repo
status: active
src: agent
---

## Decided
The 中／EN switch translates the screen as it is drawn (a DOM layer over Chinese source), not with t() calls in every component. Lines the code builds from pieces match the dictionary through fallbacks: (1) dictionary keys with {n} act as patterns where {n} is "anything" (a title, a name), and what filled it is translated too if it is interface text; (2) a line joined with ：・·（），、；「」 is translated piece by piece; (3) a leading emoji is kept and the rest translated.
## Watch out
A line with an untranslated piece of 10+ Chinese characters is treated as content (AI suggestion, transcript) and left whole; without this, AI sentences came out half English. User and AI content stays Chinese on purpose.
JSX like `這台電腦有 {a} 個 skill：…` becomes separate text nodes, so the dictionary needs the fragments, not the whole sentence.
In the code (app repo C:/dev/TRACE): app/src/i18n.ts (t, pattern, joined), app/src/i18n/en.json, app/server/skill-intros.en.json for the 42 built-in skill intros.
