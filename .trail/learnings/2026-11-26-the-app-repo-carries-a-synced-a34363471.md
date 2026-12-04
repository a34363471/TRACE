---
title: The app repo carries a synced copy of the rules and skills so it works on a school PC; the planning folder stays the source and stays off GitHub
author: a34363471
date: 2026-11-26
branch: main
id: l-f6a60c7d
scope: repo
status: active
src: agent
touches:
  - scripts/sync-from-planning.ps1
  - AGENTS.md
---

## Decided
- 2026-11-26: the planning folder (OneDrive desktop TRACE) holds the user's voice recording, result videos and reference videos, so it is not pushed. `scripts/sync-from-planning.ps1` copies AGENTS.md (marked as a copy), `.agents/skills` (without node_modules, showcase GIFs, music, files over 5 MB; 57 MB) and `docs/TRACE_*.md` into this repo. Edit rules in the planning folder, then sync.
- The skill book reads the planning folder first and falls back to the repo copy; `TRACE_PROJECT_DIR` overrides the path. `安裝 TRACE.cmd` makes the `.claude/skills` junction (ignored by git).
- Moving data between PCs is export/import in Settings (decks, videos, styles, cards, projects); usage ledger, logins and reference-video originals are not packed; importing never overwrites existing items.

## Watch out
- PowerShell 5.1 reads a .ps1 without a BOM as ANSI: Chinese text breaks the parser. Save .ps1 files as UTF-8 with BOM.
- robocopy /MIR does not purge files it is told to exclude: when changing the exclusions, delete the destination first.
- Verified only with a fresh clone in a temp folder (no planning folder); not yet on a real school PC.
