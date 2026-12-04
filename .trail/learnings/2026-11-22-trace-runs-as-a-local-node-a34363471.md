---
title: TRACE runs as a local Node server opened in an Edge app window because Smart App Control blocks Electron
author: a34363471
date: 2026-11-22
branch: main
id: l-76b87b32
scope: repo
status: active
src: agent
touches:
  - ".gitattributes"
  - app/server/providers.mjs
  - app/src/styles.css
  - app/server/index.mjs
  - app/server/db.mjs
  - app/src/App.tsx
  - app/src/Scene.tsx
  - app/src/pages.tsx
---

## Decided
The TRACE app runs as a local Node server (127.0.0.1:5320, built-in node:sqlite) serving a React UI in an Edge --app window, started by the launcher cmd. Electron was dropped because Windows Smart App Control blocks the unsigned electron.exe. Data lives in %LOCALAPPDATA%\TRACE because Documents is inside OneDrive. AI calls go through runAI in `app/server/providers.mjs`: Claude runs with --setting-sources project, --strict-mcp-config with an empty MCP file, --no-session-persistence, --tools Read, in an empty work folder (a one-line test used 2,656 input tokens, against 22,935 in WorkNest). Codex runs with --ignore-user-config, --ignore-rules and --ephemeral.

## Tried and ruled out
- Electron 45: blocked by Application Control.
- Claude --bare: it never reads OAuth, so subscription logins fail.
- curl -d with Chinese from Git Bash: the body is not UTF-8. Use --data-binary with a UTF-8 file.

## Watch out
The CSS class "trace" is the character sprite in `app/src/styles.css`; reusing it collapsed the chat bubble to 42px. The launcher .cmd files must have CRLF line endings (.gitattributes enforces this). Codex on this account hit its usage limit until Dec 4 2026, so its success path is untested.

In the code:
- app/server/index.mjs, app/server/providers.mjs, app/server/db.mjs
- app/src/App.tsx, app/src/Scene.tsx, app/src/pages.tsx
