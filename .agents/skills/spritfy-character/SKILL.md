---
name: spritfy-character
description: Plan, make or change TRACE's pixel sprite character using the SPRITFY method (a rigged 3D model rendered into pixel sprites with fixed directions, sizes and hand-drawn eyes). Use when the user asks to add an action to the TRACE character (walk, turn, sit, stand, type, drink milk tea, watch TV), make sprite sheets, keep the pixel look identical across frames, or mentions SPRITFY. Every SPRITFY fact here carries its timestamp in 我的檔案/1_放參考影片/SPRITFY.mp4; things the video does not show are marked as not taught.
---

# SPRITFY Character Skill

Source studied: `我的檔案/1_放參考影片/SPRITFY.mp4` (32.13 s, 720×1280, 30 fps, music only, no narration).
Full timeline: `我的檔案/5_製作筆記/SPRITFY教學影片分析/分析報告.md`.

The video is a **32-second promo, not a step-by-step tutorial**. Record only what it shows. When the user asks how SPRITFY does something the video does not show, say "the video does not teach this" and offer TRACE's own method from section 3, labelled as ours.

## 1. What the video shows (observed, with timestamps)

| Feature | Timestamp | What the frames show |
|---|---|---|
| 3D character → pixel character | 0.43–1.75 | A scan line sweeps top to bottom; everything above the line has become pixel art |
| One click, many animations | 2.03–3.87 | Six sprites of the same character, each playing a different action |
| Input formats | 25.00 | Checklist: "3D models: GLB · GLTF · VOX" |
| Before/after | 4.07–7.97 | Comparison slider: left "3D", right "PIXEL · 128px" |
| 250+ built-in animations | 8.03–11.87 | Sword attack, Dance, Run, Punch, Spellcast, Sword combo, Backflip |
| 4 or 8 directions | 8.03 caption, 11.53 | Caption "4 or 8 directions · weapons"; a 4×2 grid of the same pose in 8 directions |
| Weapons | 8.03, 10.53, 11.03 | A sword is held and swung in sword attack, sword combo and backflip |
| Draw the eyes yourself | 12.07–15.87 | A pixel grid editor ("Draw the eye"); pixels are filled one by one; Before → After at 15.47 |
| Resolution 32 / 64 / 128 px | 16.07–20.00 | The same pose at 32px (16.07), 64px (17.33), 128px (18.70) |
| Sprite sheet export | 20.03–23.87 | Frames laid out in rows on a transparent checkerboard; formats PNG, GIF, APNG, ZIP (22.25–22.75); "Straight into your game engine" |
| Runs in the browser | 24.07–27.97 | Site `spritfy.xyz/en/pixel`; "No install."; a 3D view panel; "Pick the motion, angle and size" |

### Not taught in the video (do not invent)

- Skeleton or rig creation, bone names, joints or IK
- Layers, or splitting the character into parts
- Animation curves, timing or frame-rate settings; frames per action
- The pixelation method: palette, outline, dithering or lighting
- Camera angle values, how props or weapons are attached, how the eyes layer is stored
- Price, licence, and whether models are uploaded to a server

Each item is **unknown**. To learn them, read SPRITFY's own documentation, with the user's permission to browse.

## 2. The idea worth keeping

**Animate in 3D, output in pixels.**

- Every frame comes from the same 3D model, so the character's shape, colours and proportions never drift between frames or directions. Drawing each frame with AI cannot guarantee this.
- Eyes are the first detail lost at low resolution, so SPRITFY lets you draw them by hand (12.07–15.87).
- One size per sheet (16.07–20.00) and a fixed set of directions (11.53) keep everything on the same pixel grid.

## 3. TRACE's own pipeline (our method, inspired by the video)

The steps below are not shown in the video. Free local tools are preferred.

1. **Lock the design.** Start from the approved 2D character: front, side and back turnaround. Do not change the design without the user's yes.
2. **Make a 3D chibi model** that matches the turnaround.
   - Options: model it in Blender, or use image-to-3D (Hunyuan3D, TRELLIS) and clean it up in Blender.
   - Low poly is fine, because pixelation hides detail.
3. **Rig and animate.**
   - Rig it humanoid: Blender Rigify, or Mixamo if the user has an Adobe account.
   - Actions TRACE needs, each a separate clip:
     - `idle`
     - `walk` and `turn` (in 8 directions)
     - `sit_down`, `sit_idle`, `stand_up`
     - `type` (sitting)
     - `pick_up_cup`, `drink`, `put_down_cup`
     - `watch_tv` (sitting, small head and breath motion)
     - `wave`
4. **Attach props to bones.**
   - The milk tea cup and the controller are separate meshes parented to the hand bone.
   - Hide or show them per clip: the cup appears at the start of `pick_up_cup` and disappears after `put_down_cup`.
   - Export the hand's 2D position per frame as an anchor, so the 3D room can place effects such as steam.
5. **Render to pixels.**
   - Use an orthographic camera at the TRACE room's fixed isometric pitch, rotated in 45° steps for 8 directions.
   - Render small, at the target size (64 px tall is recommended for the room; offer 32/64/128 as SPRITFY does).
   - No anti-aliasing. Upscale only by whole numbers with nearest neighbour.
   - Quantise to a **fixed palette** taken from the 2D design.
   - Add a 1 px dark outline.
   - Same light direction in every frame.
6. **Eyes layer.**
   - Draw the eyes by hand, once per direction, for each expression (open, closed, happy ^ ^, blink).
   - Paste them at a head-bone anchor every frame. This keeps the face identical to the 2D design. (Same idea as 12.07–15.87.)
7. **Pack.**
   - One sprite sheet per clip and direction (PNG; GIF or APNG for previews).
   - Add a JSON file with:
     - frame size
     - fps
     - loop or once
     - foot anchor (where the feet touch the floor)
     - hand anchor
     - head anchor
     - prop visibility per frame
8. **Check before handing over** (acceptance):
   - Put frames side by side. The palette, outline, head size and eye pixels must match the approved design. No colours outside the palette.
   - Play every clip at real speed. Feet must not slide while walking. Sit, stand and type must line up with the furniture use points.
   - Show the user a GIF of each clip and get a yes before it goes into TRACE.

## 4. Using sprites inside the 3D room

- Draw the character as a camera-facing sprite in the Three.js room. Choose one of the 8 direction sheets from the angle between the camera and the character's heading.
- Each piece of furniture has a **use point**: position, facing, and which clip to play there. The character walks there on the room's path graph, turns to face the right way, then plays the clip.

| Furniture | Clips |
|---|---|
| Desk | `sit_down` → `type` loop → `stand_up` |
| Sofa | `sit_down` → `sit_idle` / `watch_tv` / `drink` |
| Fridge | `pick_up_cup` |

- Draw order: sprites use depth testing, so sofa arms and desks can cover the legs. Where that fails, split the furniture into front and back parts.
- State comes from real TRACE tasks only. A demo button must be labelled as a demo.

## 5. Adding a new action (checklist)

1. Name the clip and the furniture use point it belongs to.
2. Add or reuse the 3D animation. Attach any prop to a bone.
3. Render all needed directions at the project's size with the fixed palette, and paste the eyes layer.
4. Update the JSON metadata.
5. Run the checks in step 8 and show the user a GIF.
6. Never redraw the base character to fit a new action. Change the animation instead.
