---
title: "Installing TRACE sets up only the base; every other feature is a resource pack the user chooses, and private things travel by 搬家"
author: a34363471
date: 2026-12-03
branch: main
cost: { minutes: 33, tokens: 166028 }
id: l-0da9fb3f
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - app/server/packs.mjs
  - app/src/packs.tsx
  - scripts/check-private.mjs
  - app/public/atlas/media/voice-demo.mp3
  - app/server/index.mjs
  - scripts/install.ps1
  - app/src/pages.tsx
---

## Decided
2026-12-04 user: the public GitHub repo carries the app, skills and safe finished works; private things (voice samples, chat) travel only in the 搬家 zip, and logins are never packed (sign in again on the new PC). Installing TRACE only sets up the base; everything else is a "resource pack" (資源包, settings -> 資源包與搬家) the user installs when they want that feature, like game resource packs, because the AI models alone are over 60 GB (measured: Qwen3-TTS 9.4, ACE-Step 16, ComfyUI 34, Ollama 6.4). Each card says what it unlocks, its size, and whether this PC can take it (NVIDIA memory, free disk).
Packs that need complex setup (voice, music, image models) open the official guide and say so honestly; the others open a visible PowerShell window with fixed commands (winget / npm / pip), never text from the page.
離開這台電腦 signs out the CLIs and permanently deletes voice samples, chat and the ledger (not the Recycle Bin: the next user of a borrowed PC could restore them).

## Watch out
A program installed while TRACE runs is not on TRACE's PATH: the shelf re-reads PATH from the registry on 重新檢查.
Never test 離開這台電腦 on a server that can see the real claude/codex commands: it signs the user out. Test with a PATH that has only node and System32.
The commit hook (scripts/githooks, core.hooksPath) blocks 我的檔案/, data/, logins, voice files, databases, keys and files over 95 MB; a fresh clone gets it from install.ps1.
app/public/atlas/media/voice-demo.mp3 is narration made with a cloned voice and has been public since 2026-12-02; ask the user before removing it from history.

In the code: app/server/packs.mjs, app/src/packs.tsx, /api/packs, /api/leave and BACKUP_DIRS in app/server/index.mjs, scripts/check-private.mjs, scripts/install.ps1.
