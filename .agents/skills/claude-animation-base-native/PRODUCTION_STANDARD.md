# Production quality standard (permanent)

This standard applies to every ClaudeAnimationBase film in WorkNest, not only the one where it was written. It was set
by the user on 2026-11-12 after reviewing the 「頭頂上的鳥巢」 test frames against a reference film. Follow it without being
asked again. The goal is a complete, visually rich, cinematic short film in which every shot tells part of the story at
the same professional quality — not a few beautiful frames.

Two gates are mandatory:
1. **Before production:** the user approves the complete storyboard (every shot planned with the shot sheet below) and
   one test frame that sets the visual bar. Nothing is animated before both are approved.
2. **Before a shot is done:** it passes the per-shot QC at the end of this file, compared against the approved test
   frame and its storyboard entry. A shot that falls below the bar is revised before the next shot starts.

The approved test frame is the **minimum** quality for every shot — wide, medium and close-up, important or not.

**The bar is already set.** `benchmarks/` in this skill holds eight frames from 「頭頂上的鳥巢」 (2026-11-12), the film the
user called a big success: every new film starts at least at that level. `studio.mjs new` starts every film with the
film kit (`scripts/animation/lib/`: light model, three-tone materials, chalk edges, volume, weather, forest set, cast,
props, `shotFrame()`), so the first frame already has that finish. Compare against `benchmarks/` side by side in QC.

## Starting a new film (the short path)

The user only gives a brief. Everything else is our job:

```
故事：3–5 句（誰想要什麼、遇到什麼困難、怎麼解決、結局）
長度：例如 30 秒
氣氛：溫馨／搞笑／冒險…
音樂：使用者的 Suno 歌，或本機音樂工作台
一定要有：（可省略）
```

1. Write the screenplay and storyboard ourselves from the brief with the **animation-screenwriter** skill
   (`.claude/skills/animation-screenwriter/SKILL.md`): logline, structure by length, music-timed beat sheet, setups and
   payoffs, a light/weather arc, a recurring motif, an ending that rhymes with the opening — then the camera-setup breakdown.
2. Build the place. A new location (aquarium, city, sea) gets its own environment function in the kit's style — pieces lit
   by `Lw()`, materials in three tones by night and in light, chalk edges, volume, cast shadows, depth layers — and is
   passed to `shotFrame()` as `o.world`. Reuse the light model, weather, cast and props.
3. **Gate 1 — proposal package** (one review): storyboard + breakdown summary + an eight-setup contact sheet rendered at
   full quality + one key visual. Fix the user's notes, then go on.
4. **Gate 2 — animatic** (12 fps, with the music): timing, camera and continuity.
5. Production shot by shot with our own QC (sections 1–8 and the failure list below) — the user is not asked per shot.
   Stop and ask only for a decision that changes the story.
6. **Gate 3 — the finished film.** Deliver, write the case note, clean up rebuildable files, keep `source/`.

If the user is in a hurry they may skip Gate 2; never skip our own per-shot QC.

---

## 1 · Visual art direction

- Write a one-paragraph look for the film: medium, palette, value range, line language, texture, light character.
  When the user gives a reference film or frame, match it by measurement (sample its colours, crop its lines at full
  resolution) and record the measured values in the case note.
- One visual world for the whole film. Every shot uses the same materials, line language and grading; weather and
  time of day change the light, never the art style.
- Plan a colour/light arc across the film that follows the emotional arc (e.g. warm → cold storm → warm return).
- Characters stay on model in every shot. Do not trade the project's character design for the reference's.
- No text, captions or signage unless the user asks.

## 2 · Environment construction

- Build complete places, not outlines. Every object is illustrated with **shape, volume, material and light**:
  a base tone, a shadow side away from the light, a lit side or rim toward it, a cast shadow and a contact shadow.
- Build objects from many small deliberate pieces (leaf clumps, bark plates, grass blades, twigs, stones), so light can
  fall across them; never one flat shape for a large object.
- Use materials with three tones each (shadow / mid / light), defined both in darkness and in light.
- Compose in depth: background (sky, far ranks with atmospheric haze), midground (secondary trees, bushes, structures),
  main plane, and a foreground frame. Each layer moves with its own parallax.
- Darkness is never empty: objects there are still drawn, in night tones with line work, readable but quiet.
- Each location gets details that serve the story (the mushroom the chick hides behind, the boulder Clawd climbs).
- Backgrounds are never simplified because a shot is short, fast or "less important".

## 3 · Lighting and rendering

- Light is computed per piece (a light model in world space), not laid on as a filter over a finished picture.
- Every shot names its key light: source, direction, colour, softness, and what it should draw the eye to.
- Light interacts with the world: lit tops and rims, shadows cast away from the source, warm light leaking into nearby
  dark, dust or rain catching it.
- Transitions between dark and light are soft and cinematic; avoid hard spotlight discs unless motivated.
- Painted sets hold still (no full-frame texture flicker); characters and small living things keep their boil.
- Keep the render budget visible: note ms/frame per shot and the full-film estimate before a final render.

## 4 · Character animation

- Every action has anticipation, a clear key pose, follow-through and settle; no linear moves, no twinned limbs.
- Emotion changes are acted (`emotions()`), and shown through the body, not only the face.
- Characters are physically in the place: contact shadows, cast shadows, local light colour on them, rim light from
  the key light, ground cover overlapping their feet, props touching hands and surfaces.
- Secondary characters act too (the mother bird, the chick) with their own anticipation and reactions.
- Each shot's acting must be different from the previous shot's: a new action, interaction or emotional transition.

## 5 · Cinematography and camera direction

- Plan a shot vocabulary across the film: establishing, wide, medium, close-up, insert, POV, high and low angles,
  over-the-shoulder, and motivated camera moves (crane, tilt, push, track, follow).
- No two consecutive shots share the same framing, angle and location setup. Avoid "Clawd centred, medium, same spot".
- Every camera move is motivated by story or emotion (follow the fall, reveal the height, push in on a decision).
- Compose with depth (foreground frame), leading lines and light that point at the story read.
- Character scale follows the shot type, and stays consistent with the world's scale between shots.

## 6 · Storytelling and narrative structure

- The film has want → obstacle → action → payoff, and a character arc, shown without words.
- Every shot introduces at least one meaningful development: a new action or interaction, an environmental change, a
  new camera angle or composition, a change of light or atmosphere, or a story event. A shot that only changes a
  facial expression in the same place is not allowed.
- Write the reads (what the viewer must understand, with times) and keep one read at a time.
- Set up and pay off every prop and motif; rhyme the ending with the opening.
- **Shot sheet — fill this in for every shot before building it:**
  1. What happens? 2. Purpose in the story? 3. Camera angle, framing and move? 4. Composition and depth layers?
  5. Environment details that make it interesting? 6. Key light and atmosphere? 7. Actions and movement?
  8. How it connects from the previous shot and into the next (transition)? 9. What has changed by its end?

## 7 · Shot-to-shot continuity

- Screen direction, prop positions, weather state, light direction and time of day carry across cuts.
- Every seam has an authored transition (motivated cut, cut on action, match cut, camera carry-through, wipe, iris).
- Character scale against the set stays consistent; props never pop in, float, vanish or swap sides unmotivated.
- Weather and light evolve continuously across shots (rain starts, peaks, stops; light dims, flashes, returns).

## 8 · Final quality control

Per shot (before moving on): render the key-pose sheet, motion strips, detail crops and seams, then check:
- [ ] Detail, materials, depth and lighting match the approved test frame (put them side by side).
- [ ] The shot does what its shot sheet says and changes something meaningful by its end.
- [ ] Composition and angle differ from the neighbouring shots.
- [ ] Characters are integrated (contact/cast shadows, local light, overlap with ground cover).
- [ ] Motion has anticipation and follow-through; reads are timed and don't overlap.
- [ ] No flicker, pops, floating props, text, dead stretches or placeholder backgrounds.
If any box fails, revise and re-check before the next shot.

**Failures we actually found in QC on 「頭頂上的鳥巢」 — check every shot for them:**
- [ ] A small character hidden behind a big one (the chick's hops behind Clawd's legs): draw the small actor in front.
- [ ] A story action too small to read (the worm being fed, the climb up the trunk): push in or enlarge the motion until
      the motion strip shows it changing frame to frame.
- [ ] A read that is on screen too briefly (the scared face shown 0.3 s): give each read ≥ 0.7 s before the next.
- [ ] An emotion that arrives before its cause (heart eyes before the chick was in the lid): key it after the cause.
- [ ] A prop or character that vanishes in a pose the rig can't draw (the lid only opens in front view): restage the move.
- [ ] Night and storm shots too dark for a phone: raise ambient light and character light, not the whole grade.
- [ ] Full-frame texture flicker on painted sets: background pieces use `stillSeed`, only living things boil.
- [ ] Glitch-looking effects (black smear bars on a whip pan): use a clean fast pan or real motion cues instead.
- [ ] Endings that cut off: start the iris early enough to hold on the characters before it closes.
- [ ] A parallel render that died midway: always check the frame count and duration after rendering.

Whole film (before delivery): watch the full cut at speed; compare against the storyboard shot by shot; check the light
and weather arc, music cues, ending hold, and that quality does not drop in any shot. Record findings in the case note.
