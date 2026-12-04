---
title: "The local AI (Ollama) only drives the chat, and only by filling a fixed form; clear file requests skip the model"
author: a34363471
date: 2026-12-02
branch: main
cost: { minutes: 1, tokens: 2512 }
id: l-b8ec88fc
scope: repo
status: active
src: agent
touches:
  - app/server/providers.mjs
  - app/server/index.mjs
  - app/src/pages.tsx
---

## Decided
- 2026-12-03 the user turned down a "no subscription" paste-and-layout mode for decks and reports; without a subscription only the 小工具 (already local) are expected to work.
- The user wanted to try a local model on the rule "Claude writes the flow in advance, the small model just follows it", and to remove it cleanly if it is not good enough.
- Ollama 0.40.19 (MIT, winget) + qwen3.5:4b (3.3 GB) were installed. `ollama` is a provider in the adapter layer but not in the sign-in list; it is offered only for the chat ("聊天用的 AI" in settings). Decks, reports, scripts and animation stay on Claude/Codex.
- The chat on the local model uses Ollama structured output (a JSON schema): `open` can only be a known screen key, `files` only TRACE's 8 file ops. Its words go through a simplified-to-traditional table that only holds characters Taiwan never uses.
- Clear requests ("桌面有哪些檔案", "整理下載", "在桌面建一個叫「X」的資料夾") become the file card without asking the model.

## Tried and ruled out
- Giving a 4B model the normal chat prompt and letting it write `<go>key</go>` tags and file JSON as Claude does: in a 12-message test it wrote broken tags (`<go>.outputs-videos</go>`, `<go>find …</go>`), slipped into simplified characters, made up today's AI usage, and once said "我已經幫你建立好了資料夾" while sending no action.
- A generic simplified/traditional table: some simplified-looking characters are correct traditional too (里, 后, 余, 范, 准, 冲, 脏), so they are left out on purpose.

## Watch out
- If the model sends no file action but its reply says the job is done, the reply is replaced by an honest one (nothing happens without a card).
- The first-ever load took 82 s (read from disk); later reloads take about 3 s and each reply 0.3–0.6 s. The model holds about 3–4 GB of GPU memory for 5 minutes after the last chat, which can compete with ComfyUI or ACE-Step.

In the code: app/server/localchat.mjs (schema, rules, table, fixed file rules), runOllama and ollamaStatus in app/server/providers.mjs, the chat route in app/server/index.mjs (onPC), ChatAI in app/src/pages.tsx, tests in app/tests/localchat.mjs.
