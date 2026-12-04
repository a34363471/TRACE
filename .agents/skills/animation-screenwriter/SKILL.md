---
name: animation-screenwriter
description: Professional screenwriting for WorkNest's wordless animated short films (ClaudeAnimationBase, Clawd, or any character). Use whenever the user gives a story idea, a brief, a theme, or even one sentence ("做一個海洋館的故事", "30 秒就好") for an animation, or asks for a script, screenplay, story, plot, storyboard or 劇本／分鏡／故事. Turns a few sentences into a film-grade screenplay, a music-timed beat sheet, setups and payoffs, and a shot list ready for the production tool. The user should never have to write the script themselves.
compatibility: Claude Code and Codex in WorkNest; pairs with claude-animation-base-native (production) and PRODUCTION_STANDARD.md (quality bar)
---

# 動畫短片編劇（Animation Screenwriter）

The user gives an idea; we deliver a script a film studio would accept. The user writes **at most** a short brief and
never a screenplay. Speak to the user in 繁體中文. Everything here produces input for
`.claude/skills/claude-animation-base-native/` (production) and must satisfy its `PRODUCTION_STANDARD.md`.

A worked example from the approved film is in [references/example-nest.md](references/example-nest.md). Read it before
writing your first script in a session: it shows the level expected.

## 1 · Read the brief, fill the gaps yourself

Brief fields (the user may give only the first one):

```
故事：3–5 句或一句點子    長度：預設 30 秒    氣氛：預設溫馨帶一點幽默
音樂：使用者的 Suno 歌／本機音樂工作台     一定要有：（可省略）
```

Do not interrogate the user. Choose sensible defaults, state them in one line, and write. Ask a question only when the
answer would change the whole story (e.g. two contradictory endings). If a song is given, analyse it first (length,
tempo, where the beat starts, drops, the quietest moment, the ending) — the story is timed to it.

## 2 · Find the story (before any shots)

Write these five lines first; if any is weak, fix the idea before going on.

1. **Logline** — one sentence: *[character] wants [concrete goal], but [obstacle], so [action]; [payoff].*
   The want must be visible (a nest, a fish back in its tank), not abstract ("to be happy").
2. **Why we care** — the emotional hook: who needs help, what is at stake for someone small.
3. **The character's device** — how the protagonist's body, ability or flaw becomes the story's tool. (Clawd's lid
   first frightens, then shelters, then lifts — the same feature changes meaning three times.)
4. **Theme in one image** — the picture the film ends on, which says what it was about without words.
5. **Arc** — the protagonist's emotion at start → lowest point → end. The world's light/weather follows the same arc.

## 3 · Structure by length

| Length | Shots | Shape |
|---|---|---|
| 15–20 s | 3–4 | setup → problem → solution with a twist → payoff hold |
| 30 s | 4–5 | A world + want · B problem appears · C first try fails (or a misunderstanding) · D new idea / bigger effort works · E payoff that rhymes with A |
| 45–75 s | 6–8 | add: a second, bigger failure; a lowest point with a decision; a secondary character's reaction or return of kindness |

Rules that make it feel like a film, not a sequence of illustrations:
- **Escalation and the rule of three**: obstacles get harder; at most two failures before success; the success needs a
  new idea or a sacrifice, never luck.
- **Cause → reaction**: every event gets a visible reaction, in that order, each on its own read.
- **Setups and payoffs**: every object the climax uses is shown earlier (the boulder appears in two earlier shots).
  List each setup with its shot and its payoff shot.
- **A motif that returns changed**: an object or image at the start comes back at the end with new meaning (the feather).
- **A secondary character with its own want** who reacts, helps or returns the kindness.
- **Let the small one win the last step** when there is a helper and a helped: the helped character's own action
  completes the rescue (the chick's final hop) — it is more moving than the hero doing everything.
- **Ending rhymes with opening**: same place or camera move, transformed (camera descends at the start, rises at the end).
- **Wordless**: no dialogue, captions or signs. If an idea needs a word to work, change the idea.

## 4 · Time it to the music

Make a beat sheet with seconds. Put the inciting event on the first strong beat, the lowest point on the quietest
passage, the climax payoff on the drop or the beat's return, and let the song's own ending carry the final image.
Each read gets ≥ 0.7 s on screen and no two story-critical reads overlap.

## 5 · Write the screenplay (for the user to read)

Film-script style in 繁體中文: scene headings, present-tense action lines that describe only what can be seen and heard,
camera notes only where they carry meaning. Format:

```
【A｜樹冠・午後｜0.0–7.5 秒】
金色光束穿過枝葉。巢裡，鳥媽媽把一隻蟲餵進雛鳥張大的嘴。
她抖動羽毛——一根藍色羽毛鬆開，飄落。
鏡頭沿著樹幹往下……樹下的光池裡，Clawd 正在午睡。
羽毛輕輕落在牠頭上。牠在夢裡笑了。
```

## 6 · Break it into the production format

For every shot, fill the shot sheet from `PRODUCTION_STANDARD.md` §6 and write it straight into the `SHOTLIST` format
of `scripts/animation/template/shotlist.js`: `purpose, seen, event, react, camera, compose, env, light, connect,
change, reads, keys, strips, crops, props`, plus `logline, world, palette, motif, arc, duration, bpm, offset, audio`.
Vary shot size, angle and camera move from shot to shot (establishing, low angle, POV, high angle, close-up, crane,
follow); never two consecutive shots with the same framing and spot. Then run `studio.mjs board` and fix every lint
warning. For long films also write the camera-setup breakdown (several setups per shot where the action needs them).

## 7 · Self-check before showing anything

- [ ] Silent read test: someone who sees only the images can retell the want, obstacle, action and payoff.
- [ ] Every shot changes something meaningful; none is "the same spot with a new expression".
- [ ] Every climax prop/location is set up earlier; every setup pays off.
- [ ] The protagonist's device and the motif both change meaning across the film.
- [ ] Reads are timed (≥ 0.7 s, no overlaps); key beats land on musical events.
- [ ] Story-critical props and small characters are big enough and never hidden behind the hero.
- [ ] Light/weather arc matches the emotional arc; the ending image rhymes with the opening.
- [ ] No words anywhere on screen.

## 8 · What to show the user

Gate 1 of the production standard, in one message: logline, the screenplay, the beat sheet with music cues, the
setup→payoff list, and (once rendered by production) the eight-setup contact sheet. Keep the explanation short; let the
user react. Their notes change the script before any animation.
