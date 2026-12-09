# TRACE shared rules (one source for every AI)

This file is the single source of rules for Claude Code and Codex (`CLAUDE.md` only imports it), so edit rules here, never in two places.
Skills live in one shared folder, `.agents/skills/`. Edit a skill only there, and never run a find-and-replace that renames "Claude" to "Codex" or the reverse inside skills: names such as Claude Code, ClaudeAnimationBase and Codex CLI are real product names.

## What this project is

TRACE — AI Creative Studio: a Windows desktop app that collects reference works, has AI analyse how they were made, turns the analysis into reusable knowledge (Knowledge Atlas), uses that knowledge to create new work, and feeds what it learned back into the knowledge base. (No AI rating of finished work: the user removed it on 2026-12-08; do not add it back.)

- **Current stage: Phase 1 (approved by the user on 2026-11-22).** App code lives in `app/` (local Node server + React UI opened in an Edge app window; Electron is blocked by Windows Smart App Control on this PC). Decisions: `docs/TRACE_決定紀錄.md`. The home page is illustration-first (AI-drawn house, character, sky), all UI text in Traditional Chinese (Japanese-style look, no Japanese text), with a dark mode.
- The previous project in this folder, WorkNest / AI RPG GUILD, is archived history. Its server and web code are no longer on disk (only `docs/guild/` describes it). Never apply its plans, characters or visual decisions to TRACE as requirements; reuse its ideas only when they fit and say so.
- Planning documents live in `docs/`. The environment and tool inventory is `docs/TRACE_環境盤點與工具規劃_2026-11-20.md`; read it before proposing new tools.

## Where files live (since 2026-12-01)

Code, rules, skills and docs are in `C:/dev/TRACE`. The user's own files are in `我的檔案/` inside the same folder (gitignored); never commit them, and never run `git clean -x` here (it would delete them). The user does not use OneDrive. Never put folders on the user's Desktop.

| Folder | What goes there | Old name |
|---|---|---|
| `我的檔案/1_放參考影片/` | videos to study | `參考/` |
| `我的檔案/2_放要剪的素材/` | footage and voice recordings to edit | `幫我剪片/` |
| `我的檔案/3_放文件和照片/` | documents and photos | `word用/` |
| `我的檔案/4_做好的作品/` | final deliverables | `成果/` |
| `我的檔案/5_製作筆記/` | case notes and working materials | `工作素材/` |

The app database is in `%LOCALAPPDATA%/TRACE`, or in `data/` (gitignored) once the user has run the move script. Older notes still use the old names: read them through this table instead of mass-editing them.

AI sessions must never start a TRACE server on port 5320 (that is the user's app): test on another port with `TRACE_DATA_DIR` set to a temporary folder, and stop it afterwards.

## Working with the user

- Reply to the user in Traditional Chinese (繁體中文): explanations, progress, questions. Code, file contents and commit messages may stay as the project writes them.
- The user is a beginner. Explain in simple words, show pictures or mockups when describing styles or options, and get a clear go-ahead before building something new or changing a design direction.
- Report honestly: say what was tested and what was not. Do not just say "done"; give something the user can verify.
- Any delete, move, overwrite, reinstall, global-setting change or credential change needs the user's yes first.

## TRACE product rules

- **Function first, visuals second.** Every button does something real; unfinished features are labelled as unfinished.
- **No fake anything:** no placeholder data shown as real, fake progress bars, fake analysis, fake model switching, or invented token counts, quotas, reset times or costs.
- **Label data honestly.** Separate (1) usage the provider officially reports, (2) what TRACE recorded locally, (3) TRACE's estimates. Show "provider does not report this" for fields that cannot be obtained.
- **Analysis separates fact from guess:** what is directly observable in the source, what the AI infers, and what is unknown. Point back to the source (slide number, timestamp, image region).
- **No lock-in to one AI.** Every AI call goes through one provider adapter layer. Claude and Codex are the first two providers; adding another must not require rewriting the app. Model lists come from official sources or what the CLI/API actually reports, never hardcoded guesses.
- **Credentials:** never read, copy, log or commit OAuth tokens or API keys. Isolate accounts only with the official variables (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`). Store keys with Windows Credential Manager or an equivalent secure store, never in plain text.
- **Uploads:** tell the user before sending their files to a cloud AI. Never upload private files silently.
- **Token health:** TRACE must record each AI call (task, provider, account, real model, input/output/cache tokens when available, duration, errors, files read) and flag runaway use: sudden spikes, the same file read repeatedly, repeated identical actions, no progress, irrelevant reads, cache misses, API errors and rate limits. A task with a confirmed loop pauses and notifies the user instead of burning quota.
- **Handoff between AIs** uses a structured record (goal, done, not done, files touched, key findings, skills in use, working directory, errors, next step, acceptance criteria), never a raw copy of the whole conversation.
- **Never run background AI calls the user did not start.** (WorkNest once burned ~350k context tokens through an automatic background job.)

## Tools and skills

- **Code map = Trail Code** (`@trailhq/trail-code`, formerly Graft), shared by Claude Code (hooks) and Codex (MCP). It is not Lordymine/codegraph or any other project named codegraph; do not swap it for a same-named tool.
- WorkNest-era skills (staff roles, workflow, hyperframes, quota) are archived in `docs/guild/archived-skills/` so they stay out of every session's skill list; do not move them back unless the user asks.
- **Skill discovery = `find-skills`** in `.agents/skills/`. Searching is fine; installing any skill, MCP server or tool needs the user's yes, a check of source, license, dependencies and Windows support, and a test afterwards.
- **Design skills:** do not stack overlapping design skills (UI/UX Pro Max, Frontend Design, Impeccable, Taste Skill). TRACE gets one written design spec; add at most one outside design skill, chosen with the user.
- Load only the skill and references needed for the current task. Treat `.trail/learnings/` as a searchable case archive: open only the learning relevant to the task.
- For large work, give each subagent a bounded task and only the files and decisions it needs.

## Keeping session tokens low (decided 2026-11-28)

- One task per chat. When a chat gets long or the task changes, write a structured handoff and continue in a new chat.
- **Always show the savings (user request, 2026-12-04).** Every reply that touched this repo ends with the Trail lines, in Traditional Chinese, for Claude Code and Codex alike: the total of every `[trail] tokens saved ≈ N` line this turn (`🌱 trail 這回合省了約 N tokens（M 次）`), and one `📝` line naming the learning that shaped the answer (with what Trail says it saved, when it says so). If Trail was not used this turn, end with `🌱 這回合沒有用到 trail` so the user can tell "nothing saved" from "forgot to say". Never invent a number.
- Keep tool output small: filter, count or sample instead of dumping whole pages, files or DOM text; never print a whole JSON or log.
- Skills marked `disable-model-invocation: true` (docx, pptx, xlsx, pdf, skill-creator, which duplicate Claude's built-in versions; the six threejs-*; the six HyperFrames-family skills in `~/.claude/skills`) are not preloaded. The user can still call them with `/name`; do not remove the mark without asking.
- WorkNest-era Trail learnings live in `docs/guild/archived-learnings/`, outside `.trail/learnings/`, so they are not injected into sessions. The Trail hook that adds learnings after tool calls now runs only on Trail's own MCP tools (backup: `~/.claude/settings.backup-2026-11-28.json`).

## Prompt Master routing

At the start of every user request, classify intent yourself using the rules below. Do not open `.agents/skills/prompt-master/SKILL.md` (about 10k tokens) just to classify; open it, and its referenced templates and patterns, only when you are actually going to write a prompt.

- If the user gives a standalone rough idea, goal, or task description and does not clearly ask you to perform it directly, automatically produce one polished, ready-to-paste prompt for the most likely target AI. Do not wait for the user to say "write a prompt."
- If the user asks a normal question, continues a conversation, or clearly asks you to execute the work, answer or do that work directly; do not convert it into a prompt.
- Keep the skill's output format and target-routing rules. Do not explain prompt-engineering theory unless asked.

## Deliverables and working materials

- Keep final, viewable deliverables in `我的檔案/4_做好的作品/`, only the final file for each job. Keep one concise Markdown case note under `我的檔案/5_製作筆記/<case-name>/` for reusable prompts, structure, tools and how the result was made. Delete test data and leftover working files once the result is out (ask first if unsure).
- When the user asks you to make a slide deck directly (not through TRACE), use `.agents/skills/huashu-design/SKILL.md` and its deck workflow: start from audience and purpose, offer three directions for new design work, render and inspect every slide, and say which elements are editable.
  - To let the user pick a direction, give them only the three two-page HTML previews (`design-demos/dir-1/index.html`, `dir-2`, `dir-3`) to open; no other files.
  - Final deck deliverables are exactly one self-contained HTML (with the full animation) and one PPTX (native PowerPoint animations, Morph transitions with a fade fallback) in `我的檔案/4_做好的作品/<case>/`. Make a PDF only when the user asks for one.
- Standalone RIFE and LUMA tools are maintained outside this project; do not add their files here.

## Archived creative workflows (from WorkNest)

These still apply when the user asks for videos, animation or music, but they are not TRACE features.

- Video/animation: read `我的檔案/5_製作筆記/Codex桌面圖示宣傳片/成果.md` first; write scripts with `.agents/skills/animation-screenwriter/SKILL.md`; character animation follows `.agents/skills/claude-animation-base-native/SKILL.md` (p5.js + p5.brush, shot by shot, storyboard shown to the user first). Its official install at `%LOCALAPPDATA%\WorkNest\ClaudeAnimationBase` was missing on 2026-11-20: if the renderer is unavailable, stop and report; never silently switch engines.
- Music/SFX: `我的檔案/4_做好的作品/ClaudeAnimationBase_本機音樂工作台/music_workbench.py`, FFmpeg only for mixing and muxing. The user dislikes brush/scratching sound effects; omit them unless asked.

<!-- trail:start -->
## Trail — repo context graph

This repo is indexed in `.trail/cache/`: small linked markdown nodes that explain each
system and carry exact file:line spans, kept in sync with the code through git.

For ANY task here — understanding how something works, finding where code lives,
or scoping a change — get context from the graph before grepping or opening
source files. Re-ask freely (it's cheap) and reuse literal identifiers you
already have (symbol, error string, file name) as the query. New to this repo?
Run `trail map` first — a token-budgeted orientation (dir clusters, hubs,
hotspots), no LLM, no key.

- Run `trail ask "<your question>" --source` → ranked nodes with the relevant
  code spans inlined (each hit's ≤8-line crux by default; `--full` for whole
  definitions when the crux isn't enough). Match the tool to the task shape:
  for understanding or editing, the top node IS the answer — cite its
  `covers:` file:line spans and edit straight from `--source`. For
  exhaustive tasks ("every occurrence / every caller of this pattern"), ranked
  results are top-N, not complete — run `trail grep "<literal>"` instead
  (exhaustive over indexed files, grouped by enclosing symbol), falling back
  to raw `grep -rn` only for unindexed files.
- `trail skeleton <file>` → every definition's signature + span, ~10× cheaper
  than reading the file; use it to skim an API surface.
- `trail callers <symbol>` gives precomputed, exact edges — who calls this.
  Add `--direction out` for what it calls, or `--depth N` to walk
  transitively for the full blast radius. For structural questions, skip
  ranking and use this directly.
- Or browse: `.trail/cache/INDEX.md` lists every node; follow the links.
- Monorepos and folders of multiple repos rank fairly across sub-projects —
  hits carry `[scope/]` labels naming which one they're from. Narrow with
  `trail ask "<task>" --in <scope>/` once you know where you're working.

If a returned span is truncated ("+N more lines"), open the file at that exact
range before finalizing. Only open source files when a node genuinely lacks a
needed detail, and then at the exact file:line the node points to — never
re-read whole files.

After big code changes, refresh the graph with `trail build` (deterministic,
no API key, $0).
<!-- trail:end -->
