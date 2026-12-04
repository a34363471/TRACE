---
name: tutorial-editing-style
description: Edit or render a vertical tutorial, explainer or promo short in the beat-locked "pixel promo" style studied from 我的檔案/1_放參考影片/SPRITFY.mp4 (120 BPM bar-grid cuts, per-character headline reveals, white-flash and pixel-square wipe transitions, one feature per 2-bar section, pills, counters, compare slider, checklist ticks, logo-slam end card). Use when the user asks for a 教學影片／知識型短片／宣傳短片 in this style, to cut material to the beat, or to apply "the SPRITFY editing style" to any topic. Includes a local renderer (Pillow + numpy + ffmpeg) driven by a JSON storyboard.
---

# Tutorial Editing Style Skill

Source studied: `我的檔案/1_放參考影片/SPRITFY.mp4`（2026-12-01 已丟回收筒，只留紀錄）. The full time-coded analysis is in `我的檔案/5_製作筆記/SPRITFY教學影片分析/分析報告.md`; the timestamps below point into the original video.
This skill holds editing rules only. It is independent of what the video is about. For the character method, see `spritfy-character`.

## 1. Rhythm rules (the core)

| Rule | Value | Evidence |
|---|---|---|
| Tempo | ~120 BPM; 1 beat = 0.5 s, 1 bar = 2 s | librosa measured 117.2 BPM; beats every ~0.50 s |
| Section length | **One message per section, 2 bars (4 s)**; the opening hook and the second section are 1 bar each | S1 0–2, S2 2–4, then 4–8, 8–12, 12–16, 16–20, 20–24, 24–28 |
| Big transitions | Exactly on bar lines that are multiples of 4 s (plus 2.0 s) | Cuts at 2.0 / 4.0 / 8.0 / 12.0 / 16.0 / 20.0 / 24.0 / 28.0 |
| Small changes | On every beat (0.5 s) inside a section: swap the item, tick a box, move a highlight | S4 action swaps at 8.53, 9.03 … 11.53 |
| Energy curve | Quiet intro (−26～−31 dB) → drop at 2.0 (−16 dB) → **one breakdown** in the middle (−21 dB, 12–16) → full again → pause on the end card (29.0, −29 dB) → fade out | RMS every 0.5 s |
| Information density | One headline, plus at most one subtitle, plus one visual demonstration on screen at a time; no narration | The whole video |

## 2. Text

- **Headline**: top of the frame (about 7% from the top), centred, bold geometric sans, white.
  - Second line is **larger and in a pink → purple gradient**, or purple (0.00–1.75, 4.25).
  - Entrance: **each character fades in and rises** (~0.03–0.05 s stagger, ~0.18 s fade). The second line starts ~0.25 s after the first.
- **Subtitle**: small grey text that **types in** (2.50–3.00, 8.25). Use it for a "how / format" line, e.g. `3D model → pixel sprite`.
- **Pills**: rounded capsules, **alternating purple and pink**, for action names, selected states, formats and tags (8.03–11.87, 22.25–22.75).
- **Counter**: top right, `01/08`, when the section steps through a list (8.03–11.87).
- **Giant number**: when the message is a value (16.07–20.00: 32px / 64px / 128px). Highlight the selected pill below it.
- Fonts: the original font is unknown. For Chinese use 微軟正黑體 Bold (`msjhbd.ttc`) or Noto Sans TC; one family only.

## 3. Transitions (alternate them)

1. **White flash**:
   - The cut happens on the flash frame. Peak 0.7–0.85 white, decaying in ~0.1–0.3 s.
   - Use it for energy hits: the drop (2.03), a new chapter (8.03, 20.03) and the end card (28.03, strongest).
   - A softer flash can mark a value change (17.33).
2. **Pixel-square diagonal wipe**:
   - Purple squares grow from bottom-left to top-right until they cover the frame (~0.13 s), then shrink the same way to reveal the next section (~0.13 s).
   - Used at 3.87–4.07, 11.87–12.13, 15.87–16.13 and 23.87–24.13.
   - This is the "brand" transition; reuse it for any pixel or tech theme.
3. Just before each big transition, the outgoing scene **dims for ~0.1 s**.
4. Inside a section, beat swaps get a 1–2 frame brightness blip (S4).

## 4. Showing an operation clearly

- **Before/after slider** (4.07–7.97): a rounded card with labels (left tag grey, right tag purple). The handle jumps on strong beats (4.50, 6.50, 7.50).
- **Scan-line conversion** (0.43–1.75): a line sweeps top to bottom; above the line is the "after" state, with coloured pixel debris along the line.
- **Mock editor window** with Mac-style traffic lights. Show one cell per ~0.25 s, then Before → After at the end (12.07–15.87). This is the breakdown section: music drops here so the viewer can follow detail.
- **Sheet filling** row by row, then a pink box **hops between items** in time with the music (20.2–23.87).
- **Real screen recording** in a browser frame:
  - pink **click ripple** (24.50)
  - **push-in** zoom to the important panel, with a tag pill (25.75)
  - **checklist** ticking one item per half beat (25.00 / 25.25 / 25.50)
- **Stagger**: when several things appear, pop them in 0.03–0.05 s apart with a slight overshoot (2.07–2.30).

## 5. Look

- **Background**: near-black navy (`#07070F`), soft blurred purple and magenta nebula blobs, small twinkling square stars drifting slowly. Keep it identical across sections so cuts feel continuous.
- **End card**: switches to saturated purple.
  - The pixel logo **slams in** (scaled ~2.2 → 1 in 0.25 s) with a sparkle burst.
  - Then three examples, the URL, a one-line CTA, and a white pill button, each ~0.25–0.5 s apart (28.03–29.75).
- **Accent colours**: purple `#7C5CFF`, pink `#FF3FA4`. Everything else is white or grey.

## 6. Sound

- No voice-over. Music carries the pacing. The track is unknown; do not name a source.
- Sound effects heard or inferred (mark them as inferred):
  - a whoosh plus impact into each big transition (1.98–2.0)
  - a swoosh on slider moves (4.45–4.53, 6.45–6.52)
  - a sparkle on the logo (28.08)
- Ticks on pill, check and item pops are our addition; they are quiet.
- Music sits around −16 dB RMS; the breakdown section is ~5 dB lower.

## 7. How to make a new video in this style

1. Write the **message list**: one hook, then one feature per section, 5–7 sections, and an end card with the CTA. Each section gets a headline (≤ 12 Chinese characters), an optional second line, and one visual.
2. Map each section to a section type: `hook_scan`, `grid`, `compare`, `carousel`, `big_number`, `checklist`, `end`. Put the calm section (`"energy": "soft"`) in the middle.
3. Collect real material. Never present unbuilt features as working; mark concept material, e.g. "概念示範".
4. Write `storyboard.json` (see `examples/storyboard_trace_test.json`; its image paths are relative to the JSON file, and the test images live in `C:/AI/work/editstyle_test/img`) and preview it:
   ```
   python .agents/skills/tutorial-editing-style/scripts/render_promo.py storyboard.json preview.png --preview
   ```
5. Render:
   ```
   python .agents/skills/tutorial-editing-style/scripts/render_promo.py storyboard.json out.mp4
   ```
   - The music is a synthesised 120 BPM placeholder bed. Use `"music": "track.wav"` for a real, licensed track at 120 BPM with its drop on 2.0 s.
6. **Verify like the original was analysed**:
   - frame differences: cuts on bar lines
   - brightness peaks: flashes
   - librosa tempo and RMS: about −16 dB, with the breakdown lower
   - a 4 fps contact sheet: every section readable
   
   Report what was checked.

## 8. Known limits of the renderer

- Picture only uses still images, with pop, bob and zoom. Animated sprites or real screen recordings need extra frames or a video section type, which is not built yet.
- The music is basic synthesis and is not comparable to a produced track. Sound-effect timing is right, but the timbre is simple.
- These details are approximations, not measured from the original: exact easing curves, the font, and the size of the squares in the pixel wipe.
