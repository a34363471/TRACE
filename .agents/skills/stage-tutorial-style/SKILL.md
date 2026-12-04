---
name: stage-tutorial-style
description: Make or edit a horizontal voice-over tutorial / explainer video in the "stage" style studied from 我的檔案/1_放參考影片/claude in chroom.mp4 — a dark stage with a perspective grid floor, a host character fixed bottom-left, bilingual captions with a highlighted keyword, and one visual action per spoken line (about every 1.2 s), with chapter cards every 40–60 s. Use when the user asks for a 教學影片／說明影片／產品介紹片 in this style, wants the "Claude in Chrome" editing rhythm, or wants voice-over to drive the edit. Includes a local pipeline: voice clone (Qwen3-TTS) → best-take pick by speech recognition → deterministic HTML stage → frame render → MP4. Not for beat-locked music promos (use tutorial-editing-style).
---

# Stage Tutorial Style

Source studied: `我的檔案/1_放參考影片/claude in chroom.mp4` (3:59, 1280×720; recycled 2026-12-01, only the notes remain). Full time-coded breakdown, numbers and key frames: `我的檔案/5_製作筆記/影片風格_ClaudeInChrome教學/風格拆解.md` and `關鍵畫面.jpg`. Worked example (TRACE 20-second demo): `我的檔案/5_製作筆記/影片風格_ClaudeInChrome教學/demo/`, output `我的檔案/4_做好的作品/2026-11-26_TRACE做簡報20秒示範/`.

What to learn from the source is the structure and rhythm. Do **not** copy its host avatar, channel name, logo, end card, copy, or its lime colour. Use the user's own character (TRACE: `C:/dev/TRACE/app/public/art/trace.png`) and a palette from the topic.

## 1. Rhythm (the core, measured)
- The voice-over drives everything. In the source, 195 caption lines in 239 s: **one line ≈ 1.2 s**, speech ≈ 10.7 Chinese chars/s, voice almost continuous, loudness flat.
- **Every line gets exactly one new visual action** on the stage: a card pops in, a number counts, an item lights up, a box gets a tick, a cursor clicks. A line with no action is a bug; a line longer than ~2.5 s needs a second action at 45–70 % of the line.
- Lists light up **one item at a time**, timed to the words (fractions of the line's duration), never all at once.
- Every 40–60 s, a **chapter card** resets attention: circle outline expands from the centre, two lines of big text drop in (the second line in the accent colour), then the chapter chip top-left changes.
- Key sentences become **big centred text** with everything else faded.
- Almost no hard cuts (18 in 4 minutes in the source): elements enter and leave on one continuous stage.

## 2. Stage and layout (fixed every frame)
- Background near-black with a soft glow at top centre; a **perspective grid floor** on the lower half (CSS `rotateX(72deg)` on a gridded plane; drift it slowly so the stage feels alive).
- Host character bottom-left. Since 2026-12-04 it is a small still circle (no breathing or bounce: over 5 minutes that read as camera shake to the user).
- Top-left: series name + chapter chip (accent pill). Top-right: app/channel icon.
- Captions bottom-centre: Chinese bold ~50 px with **one keyword in the highlight colour** (mark with `{}` in the script), English ~25 px under it.
- Content area: the band between the top bar and the captions, centred; keep clear of the host.

## 3. Components and motion
Pills, glowing outline cards, numbered step boxes (inactive grey → active accent glow → done ✓), counters (×1 ×2 ×3), progress tiles that tick one by one, an input field with typewriter text, real screenshots of the product inside cards, before/after pairs (red dashed ✕ → green solid ✓), document tiles, big end title.
Motion vocabulary: `pop` (scale 0.6→1 with overshoot, ~0.38 s), `up` (rise 50 px + fade), `drop` (from above with overshoot, for chapter text), `fade`; exits fade + shrink 8 % in ~0.28 s. Ease out, never linear.

## 4. Pipeline (all local, nothing uploaded)
**Step 0, always: show the user a technique table first.** One HTML page: what was fixed since last time, a moving demo of the key technique, a technique legend, a chapter × technique matrix (at least 3 techniques per chapter, including the real-element cut-out zoom), and 3 storyboard frames per chapter built from real screenshots. Template: `我的檔案/5_製作筆記/TRACE_五分鐘介紹片_v2/分鏡預覽.html`. Check it with Playwright + Edge screenshots, then wait for a clear yes before recording or rendering. The user asked for this before every video (2026-12-04).
Keep motion steady: no constant host bobbing, no ffmpeg `zoompan` (it rounds to whole pixels and jitters); move and zoom with CSS transforms in the stage. Captions are centred on the full frame, with no trailing 。.

Copy `template/` to a new working folder, then:
1. **Script** `script.json`: `lines[]` with `say` (what the voice reads), `zh` (caption, keyword in `{}`), `en`. Keep each line ≤ ~14 Chinese characters. The voice reference (`voice.ref`, `voice.refText`) must be a recording the user gave and agreed to use.
2. **Voice** `scripts/tts.py <dir> 3 [line indexes]` with `C:/AI/tools/qwen-tts/venv/Scripts/python.exe` (Qwen3-TTS 1.7B voice clone on the GPU). Then `python scripts/pick.py <dir>`: picks the take speech recognition hears closest to the script, trims silence, writes `vo/voice.wav` and `timing.json` (start/end of each line). **Do not speed the voice up** — time-stretching made words unclear (配色 heard as 黑石, 頁 as 躍).
3. **Stage** `stage.html`: one `render(t)` function sets every element from the time `t` and `timing.json` (`s(i)`, `e(i)`, `d(i)` = start/end/length of line i). No CSS animations or timers, so every frame is reproducible. Write one block per line in §1's rule.
4. **Render** `python scripts/render.py <dir> <out.mp4> 30` (Playwright with Edge → JPEG frames → ffmpeg H.264 + AAC, loudness normalised to −16 LUFS). `--stills=1.0,2.4,...` renders single frames for checking first.

## 5. Checks before showing the user
- Stills across the whole timeline: every line has a visible action; nothing overlaps the host or captions.
- Speech recognition on the **final** file's audio matches the script (homophones like 頁/夜 are fine; real mis-hearings mean re-take or re-word: e.g. 輸入 was heard as 虛錄 → wrote 填上).
- No black frames; silence only at the very end; loudness about −16 LUFS.
- Anything shown as a real product result must be real (real screenshots, real numbers); label staged or test material on screen.
- Say what nobody has checked by ear yet.
