# TRACE app code

Shared TRACE rules: `AGENTS.md` in this repo is the one source (Codex reads it too); edit rules there. The user's own files are in `我的檔案/` (gitignored, created by the app on first start).

@AGENTS.md

Setting TRACE up on a new computer: follow `SETUP.md`.

## Reading code here

- This repo (`app/`, `prototypes/`) is indexed by Trail in `.trail/cache/`. Use `trail ask "<task>" --source`, `trail grep`, `trail skeleton <file>` and `trail callers <symbol>` before opening source files, and open files only at the line ranges Trail gives.
- Never read `node_modules/`, `dist/` or generated images; they are blocked in `.claude/settings.json`.
- After big code changes run `trail build`.
