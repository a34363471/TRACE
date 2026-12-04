---
title: "Deck agenda pages and section tag numbers are derived from the deck, matching sections by name before number"
author: a34363471
date: 2026-12-02
branch: main
cost: { minutes: 51, tokens: 227549 }
id: l-d78dc674
scope: repo
status: active
src: agent
touches:
  - app/server/deck/index.mjs
  - app/tests/deck.mjs
  - app/src/pages.tsx
  - app/src/decks.tsx
---

## Decided
The 目錄 page numbers and the number on every page's section tag are worked out from the deck itself. Each agenda item is matched, in order, to the first later page whose tag name fits the item title (「問題」 fits 「問題與原因」); only if that fails is the tag number used, then the page title. When every item is found in order, every numbered tag is rewritten to the agenda section it falls in.

Why: on 2026-12-03 the AI wrote 6 agenda items but tagged 7 sections ("01 問題", "02 原因與做法", …). Matching by number alone made every agenda page number after that point one page too early, and the tags (03, 04, 06, 07) disagreed with the 目錄 (01–06). The deck QA does not catch this because nothing overflows.

## Watch out
Several pages can share one section, so tags inside a section may repeat the same number with different names ("01 問題", "01 原因與做法"). That is intended.
Tags are only renumbered when all items are found in order; otherwise the AI's tags stay untouched.

In the code: numberAgenda in app/server/deck/index.mjs; tests at the end of app/tests/deck.mjs (「目錄 pages follow the section tags」). Re-assembling an existing deck via POST /api/decks/:id/restyle (no AI call) applies it to old decks.
