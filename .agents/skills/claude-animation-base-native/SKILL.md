---
name: claude-animation-base-native
description: Use whenever creating, editing, continuing, or reviewing a program-rendered cartoon, hand-drawn, or character animation in WorkNest, especially ClaudeAnimationBase, Clawd, p5.js, or p5.brush work. Enforce the original p5.brush renderer, storyboard-first direction, shot-by-shot animation, prop continuity, rendered-frame review, and clean delivery. Trigger even if the user only says “make a cute animation” or requests a short video; do not substitute still-image slides, OpenCV, Pillow, SVG, or another renderer for the native animation.
compatibility: Claude Code, Codex, and WorkNest AI employees routed through project instructions
---

# Claude Animation Base 原生動畫製作

Use this skill for character animation made with ClaudeAnimationBase. The renderer is a hand-drawn p5.js and p5.brush animation toolkit; the production method depends on direction, staged acting, continuity, and frame-by-frame inspection.

**The story comes first:** when the user gives an idea or brief, write the script with the `animation-screenwriter` skill (`.claude/skills/animation-screenwriter/SKILL.md`); the user never has to write a screenplay.

**Mandatory:** read and follow [PRODUCTION_STANDARD.md](PRODUCTION_STANDARD.md) for every film. It sets the permanent quality bar (every shot at the level of the approved test frame), the shot sheet each shot must fill in, the eight-part checklist, and two approval gates: the user approves the full storyboard plus one test frame before any production, and every shot passes QC before the next one starts.

## Before production

0. **Always show a technique table first (user request, 2026-12-05).** One HTML page: what was fixed since last time, a moving demo of the key technique, a technique legend, a scene × technique matrix (vary techniques; never one move for the whole film), and storyboard frames per scene. Template: `我的檔案/5_製作筆記/TRACE_五分鐘介紹片_v2/分鏡預覽.html`. Check it with Playwright + Edge screenshots and wait for a clear yes. Keep motion steady: no constant bobbing of a character or camera, no ffmpeg `zoompan` (it rounds to whole pixels and jitters); move and zoom with fractional transforms. Captions, if any, centre on the full frame with no trailing 。, and every change is checked on full-size stills.
1. Read the applicable WorkNest `AGENTS.md` or `CLAUDE.md` and the concise case note at `我的檔案/5_製作筆記/Codex桌面圖示宣傳片/成果.md`. Read any case note for the same character, story, or renderer that applies to the request.
2. The official ClaudeAnimationBase install lives at `%LOCALAPPDATA%\WorkNest\ClaudeAnimationBase` (clone of `https://github.com/JohnHeibel/ClaudeAnimationBase`, dependencies installed, outside OneDrive). Confirm its repository identity and working-tree status (`git status` should be clean). Preserve this clean original; make project-specific edits in an isolated work copy under `%LOCALAPPDATA%\WorkNest\ClaudeAnimationBase_work\<case-name>\` and delete that copy after delivery. Do not silently modify the clean install. If it is missing, re-clone it there and run `npm ci`.
3. Read that copy's `ANIMATION_GUIDE.md` in full enough to apply the painting, acting, timing, transition, build, and review rules. Inspect relevant character sheets such as `docs/emotions.jpg` and `docs/views.jpg`. Keep requested characters on-model.
4. Confirm the actual renderer and local tools. Use the project's original p5.js + p5.brush renderer for every drawn shot. If the source, Chrome/WebGL renderer, or required dependencies are unavailable, report the concrete blocker and stop; do not silently replace it with still images, OpenCV, Pillow, SVG/canvas drawing, or another animation engine.
5. Keep the production local by default. Do not call remote image/video/audio services or add music, voice, APIs, or external assets unless the user requested them.

## Production template (`scripts/animation/studio.mjs`)

Run every case through the template so the shot list, checks, delivery, and case note stay consistent. Run from the WorkNest root:

| step | command | what it does |
|---|---|---|
| start | `node scripts/animation/studio.mjs new <case> --title=片名` | work copy in `ClaudeAnimationBase_work\<case>` (engine linked, demo removed, the film kit from `scripts/animation/lib/` loaded, template `shotlist.js` + `scene.js` already at the approved quality) |
| story | edit `src/scenes/shotlist.js`, then `… board <case>` | lint + `STORYBOARD.md` generated from the shot list; show it to the user for approval |
| build | edit `src/scenes/scene.js`, one `S.<id>` function per shot | shot times come from `shotlist.js`; never repeat them in the scene |
| look | `… check <case> [--shot=A] [--only=shots,strips,crops,seams,overview]` | renders overview, per-shot key-pose sheets, strips, crops, and every seam into `out/check/`; open and inspect every image |
| raw | `… render <case> -- --stills=1.2` | any other `render.mjs` call |
| deliver | `… final <case> [--audio=path.wav]` | parallel frames → MP4 → ffprobe verification → `我的檔案/4_做好的作品/<case>/<title>.mp4` → auto section of `我的檔案/5_製作筆記/<case>/成果.md` |
| finish | `… clean <case> --yes` | deletes the work copy only (the engine's `node_modules` link is removed safely) |

`shotlist.js` is the single source of truth: title, logline, world, palette, motif, emotion arc, duration, bpm, and per shot `start`, `trans`, `event`, `reads`, `keys`, `strips`, `crops`, `props`, plus the final `out` transition. `lint` (also run by `board`, `check`, `final`) blocks overlapping or out-of-range reads, missing events or transitions, `Math.random`, and 3D; it warns on short reads, props without a payoff, lettering, plain p5 shapes, and leftover template placeholders. Lint passing does not replace looking at the images. Add the human QA findings under 「審片與修正」 in the case note; `final` rewrites only the marked auto section.

## Direct the story before coding

Create a concise storyboard before writing scene code. For an existing approved story, continue from its current board; do not add new beats without showing the changed board first.

Include:

- One-sentence logline with **want → obstacle → action → payoff**.
- World, one coherent palette, lighting, and recurring visual motif.
- Character's emotional arc from opening through ending.
- Ordered shots with time range, framing/camera, event, acting, transition, and the viewer's timed reads.
- Key poses for each important action: anticipation, contact or failure, follow-through, reaction, and hold.
- Every story-critical prop's entrance, position, path, contact point, occlusion risk, payoff visibility, and exit.

Make a silent read test: if the user wants the story to work without narration, the images and actions alone must clearly communicate the character's goal, obstacle, response, and payoff. Do not rely on captions or dialogue to repair unclear staging. Give each read enough screen time; do not overlap two critical visual reads.

For Clawd, keep its block body, terracotta palette, dark ink outline, four short legs, small side arms, and facial features consistent. Use model-sheet expressions and views when relevant. Change expression through intentional keys in the performance, not random face swaps.

## Build one shot at a time

1. Set the video duration and tempo in `src/scenes/shotlist.js` (the template's `config.js` reads them from there) and write the shots in `src/scenes/scene.js`. Keep the shared engine files untouched unless a specific engine bug requires a separately reviewed fix.
2. Use `shots([...])` and the guide's pure time-based helpers. Each shot must paint its complete frame; repeated frames must be deterministic. Use native `paint`, brushes, and p5.brush texture/linework for drawn elements. Keep the art flat 2D, the line boil intentional, and the palette/style consistent across cuts.
3. Implement the first shot's key poses and read before extending the scene. Render its contact sheet and motion strip; correct silhouette, eye line, anticipation, arcs, weight, contacts, timing, and transitions. Then proceed to the next shot.
4. Use readable staging. Make the character and critical props large enough to recognize on a phone-sized preview. Keep props attached to the correct hand, face, surface, or trajectory; draw foreground contacts in the correct layer. Never let a prop pop in, float, disappear behind the character at the payoff, or change sides without a motivated move.
5. Every shot seam needs an authored transition. Use `brushWipe`, iris, cut-on-action, or another transition allowed by the original guide; do not merely cut a set of static pictures together. Use the brush transition in screen space where the guide requires it.

## Inspect and revise before encoding

Use the original `render.mjs` for sheets, strips, crops, stills, and frames. Inspect the images themselves; successful code execution alone is not a visual review.

- Contact sheet: opening, middle, ending, shot boundaries, and each key pose.
- Motion strips: every action, turn, prop contact, anticipation, impact, follow-through, and transition.
- Detail crops: faces, hand/prop contacts, feet on ground, and any payoff carried by a small object.
- Complete cut: watch it at normal speed when playback is available. Also inspect a time-coded overview spanning the full duration. Compare the opening, shot seams, action, and ending against the storyboard.
- Revise and re-render any missing, occluded, floating, incoherent, or too-fast story-critical action. Repeat the relevant visual checks after changes.

Check for readable character scale and silhouette, emotional continuity, prop positions, camera continuity, varied pacing, a clear ending hold, no unintended text, no accidental blank frames, and no dead stretches. A deliberately held pose may breathe; it must still support the story.

## Encode and deliver

- Render animation frames with ClaudeAnimationBase first. Use FFmpeg only to encode the rendered frame sequence to MP4, or to mix/mux audio when audio was requested. FFmpeg is not the animation renderer.
- Verify final duration, resolution, frame rate, codec, frame count, and audio presence against the request using media metadata tools. Review the encoded MP4's representative frames and the complete cut.
- Put only the finished, viewable deliverable(s) in `我的檔案/4_做好的作品/<case-name>/`. Do not put source footage, code workspaces, dependencies, duplicate renders, or process reports there.
- Keep one concise `我的檔案/5_製作筆記/<case-name>/成果.md` with the story/shot outline, exact renderer and key tool versions, actual render/encode settings, QA performed and findings, and any limitations. Record what was actually used; never claim GPU rendering, voice, music, or effects without evidence.
- Delete the rebuildable temporary work copy, dependency tree, and intermediate frames after successful delivery. Preserve the official source installation and any user-supplied original media.
- Report the final path and whether the output contains audio. If native rendering or a required inspection was blocked, state exactly what succeeded and what remains unverified.

## Verified on this machine

2026-11-11: the official 11-second demo rendered natively with `node render.mjs --clip` from the permanent install: Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`, NVIDIA RTX 5070 Ti, about 0.5 s per frame (2 min 18 s for 264 frames at 1920×1080, 24 fps). Watercolour fills are affordable here; no `--soft-gl` needed. Through the template, `final` with 4 workers ran about 180 ms per frame, and the full `check` set for a 4-second, 2-shot film took about 45 s.

## Test case from this project

A 10-second native p5.brush test render (its video was removed on 2026-11-16 to keep the results folder clean) demonstrated: Clawd misses a butterfly, waits, lets it land, gets tickled into a sneeze, and the butterfly settles on its head. Its case note is `我的檔案/5_製作筆記/ClaudeAnimationBase_10秒原生流程測試/成果.md`. Treat it as a workflow example, not a fixed story or palette to copy.
