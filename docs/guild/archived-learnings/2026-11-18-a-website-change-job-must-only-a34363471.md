---
title: "A website-change job must only apply files Xiaohei edited, and topic-only requests about the site are not website changes"
author: a34363471
date: 2026-11-18
branch: guild/stage-1-hall
cost: { minutes: 15, tokens: 127673 }
id: l-610eba05
scope: repo
status: active
src: agent
touches:
  - server/orchestrator.js
  - server/improve.js
  - server/charts.js
  - server/docgen.js
---

## Decided
The site sandbox records a fingerprint of every file when it is copied. Only files whose sandbox copy differs from that fingerprint count as Xiaohei's change, and applying refuses any file whose live copy changed meanwhile, because the old "compare sandbox to live" rule pushed stale files back over newer live edits. Requests that only use the site as a topic (介紹、說明書、企劃書、簡報、報告、Excel…) are not routed to the site job unless they say 改網站 or ask to fix or improve the page. Tasks that mention AI RPG GUILD get the real roster, houses and features injected, because staff otherwise filled tables with "待核對" placeholders.

## Tried and ruled out
The broad site detector from 2026-11-18: "以 AI RPG GUILD 這個網站為主題，整理一頁重點" was sent to Xiaohei as a site change, and the apply re-inserted test code that had already been removed from scene.js and shell.js.

## Watch out
Word pictures used to come only from Xiaolv's charts; a solo Word job wrote a figure caption with no picture. Word now has a "flow" block drawn by flowPng. Excel charts are PNG pictures, not live Excel charts, so they do not update when numbers change. The hidden Claude browser pane stops requestAnimationFrame completely, so movement tests need a visible pane or headless Edge over CDP.

In the code: server/improve.js makeSandbox (_orig.json), diffSandbox, applyProposal clash check; server/orchestrator.js isSiteRequest, guildFacts/ABOUT_SITE_RE, saveDeliverable flow blocks; server/charts.js flowPng; server/docgen.js heading keepNext
