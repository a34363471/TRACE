// 「幫我剪片」: the user's own footage -> (this PC) analysis -> cut plan -> ffmpeg MP4.
// game: hand-trimmed kill clips; the kill moment (strongest sound hit, checked by the user) lands on a music downbeat,
//       with a short flash / zoom punch only at that frame. No slow motion: without frame interpolation it looks choppy,
//       and guessed slow motion in the middle of a fight was what made earlier tries feel wrong.
// vlog: the liveliest part of each clip, cut on the beat.
// talk: silences and filler removed, captions burned in; optionally the AI reads ONLY the transcript text to pick key parts.
import fs from 'node:fs'
import path from 'node:path'
import { autoCheck } from './autocheck.mjs'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { makeMusic, writeWav } from './music.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const readJSON = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }
const writeJSON = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2))
const extractJSON = (t) => { const m = String(t || '').match(/\{[\s\S]*\}/); if (!m) return null; try { return JSON.parse(m[0]) } catch { return null } }
export const MODES = { talk: '講話／螢幕錄影', game: '遊戲擊殺卡點', vlog: '生活片配音樂' }
const FILLER = /^[\s，。、,.!?！？]*(嗯|呃|啊|欸|ㄜ|那個|就是|然後)+[\s，。、,.!?！？]*$/
export const EDIT_BUDGET = 20000
// AI music styles (ACE-Step 1.5, made on this PC). Captions are in English because the model understands them best.
// Every caption asks for a steady kick on the beat: without it the model often leaves whole sections without drums, and cuts have nothing to land on.
export const MUSIC_STYLES = {
  game_edm: { label: '遊戲卡點・電子', caption: 'aggressive electronic game montage, four-on-the-floor kick drum on every beat, punchy steady drums throughout, hard-hitting drums, heavy sub bass drops, sidechain synths, energetic', bpm: 128 },
  game_phonk: { label: '遊戲卡點・Phonk', caption: 'drift phonk, hard kick on every beat, steady driving drums throughout, cowbell melody, distorted 808 bass, memphis vocal chops, dark and hype', bpm: 140 },
  tutorial: { label: '教學片・輕快', caption: 'light upbeat corporate background, steady soft kick and claps on the beat throughout, ukulele, friendly, positive, simple', bpm: 110 },
  promo: { label: '宣傳片・未來感', caption: 'futuristic tech product launch, steady four-on-the-floor kick throughout, pulsing synth arpeggios, cinematic build, clean modern', bpm: 120 },
  lofi: { label: '生活 vlog・Lofi', caption: 'chill lofi hip hop, steady boom bap beat throughout, warm piano chords, vinyl crackle, relaxed boom bap drums', bpm: 85 },
  chiptune: { label: '可愛・像素 8-bit', caption: 'cute chiptune 8-bit, steady chiptune kick on every beat, bouncy square wave melody, playful, happy video game', bpm: 132 },
}
const hasBeats = (o) => o.music === 'own' || o.music === 'ai'

function proc(cmd, args, { cwd, onLine = () => {}, onChild = () => {}, timeout = 3600000 } = {}) {
  return new Promise((ok) => {
    const c = spawn(cmd, args, { cwd, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
    onChild(c)
    let out = '', buf = ''
    const take = (d) => { out += d; buf += d; let k; while ((k = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, k).trim()); buf = buf.slice(k + 1) } }
    c.stdout?.on('data', take); c.stderr?.on('data', (d) => (out += d))
    const timer = setTimeout(() => { try { spawn('taskkill', ['/PID', String(c.pid), '/T', '/F'], { windowsHide: true }) } catch {} }, timeout)
    c.on('close', (code) => { clearTimeout(timer); ok({ ok: code === 0, out: out.trim() }) })
    c.on('error', (e) => { clearTimeout(timer); ok({ ok: false, out: String(e.message) }) })
  })
}

// ---------- cut plans: each segment = { clip, from, to, fx: { kill?: seconds into the segment }, captions?: [{ t0, t1, text }] } ----------
function beatGrid(opts, analysis, total) {
  if (hasBeats(opts) && analysis.music?.beats?.length) { const m = analysis.music; return { beats: m.beats, strong: m.strong?.length ? m.strong : m.beats, downbeats: m.downbeats.length ? m.downbeats : m.strong?.length ? m.strong : m.beats } }
  const step = 0.5, beats = [], downbeats = [] // synthesised music / no music: a 120 BPM grid
  for (let t = 0; t < total + 60; t += step) { beats.push(+t.toFixed(3)); if (Math.round(t / step) % 4 === 0) downbeats.push(+t.toFixed(3)) }
  return { beats, strong: beats, downbeats }
}

// kills: [{ clip, t }] in playing order. Kills in the same clip less than 2.2 s apart stay together as one segment.
export function planGame(analysis, opts, kills) {
  const clips = analysis.clips, segs = []
  const { beats, strong, downbeats } = beatGrid(opts, analysis, clips.reduce((a, c) => a + c.duration, 0) + 30)
  let T = opts.music === 'none' ? 0 : (downbeats[0] ?? 0) // start on the first strong beat
  const groups = []
  for (const k of [...kills].sort((a, b) => a.clip - b.clip || a.t - b.t)) {
    const g = groups.at(-1)
    if (g && g.clip === k.clip && k.t - g.ts.at(-1) < 2.2) g.ts.push(k.t); else groups.push({ clip: k.clip, ts: [k.t] })
  }
  groups.forEach((g, n) => {
    const c = clips[g.clip], k = Math.min(Math.max(0, g.ts[0]), c.duration), kl = g.ts.at(-1)
    const prev = groups[n - 1], next = groups[n + 1]
    // how much lead-in this kill can have: back to the clip start, the previous kill's segment, at most 2.5 s
    const headMin = Math.max(0, k - 2.5, prev && prev.clip === g.clip ? prev.ts.at(-1) + 0.6 : 0)
    const head = k - headMin
    let hit, from
    if (opts.music === 'none') { from = headMin; hit = T + head }
    else {
      const ok = (b) => b - T >= Math.min(0.35, head) && b - T <= head
      hit = downbeats.find(ok) ?? strong.find(ok) ?? beats.find(ok) ?? T + Math.min(head, 0.35) // a bar start with a kick, else any kick, else any beat
      from = k - (hit - T)
    }
    // after the last kill of the group: keep the reaction, end on a beat, without running into the next kill
    const limit = Math.min(c.duration, next && next.clip === g.clip ? next.ts[0] - 0.8 : c.duration)
    const remain = Math.max(0.2, limit - kl), wantTail = Math.min(remain, 1.2)
    const lastHit = hit + (kl - k)
    let endT = opts.music === 'none' ? lastHit + wantTail : (beats.filter((b) => b > lastHit + 0.4 && b - lastHit <= wantTail).at(-1) ?? lastHit + Math.min(remain, 0.5))
    segs.push({ clip: g.clip, from: +from.toFixed(3), to: +(from + (endT - T)).toFixed(3), at: +T.toFixed(3), fx: { kills: g.ts.map((t) => +(hit - T + (t - k)).toFixed(3)) } })
    T = endT
  })
  return { segs, total: T, start: segs[0]?.at ?? 0 }
}

// two shots "look the same" when their tiny pictures differ by less than this (0-255 grey levels on average)
const SAME_LOOK = 7
export function pickVlogClips(clips) {
  const same = (a, b) => a?.length && a.length === b?.length && a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length < SAME_LOOK
  const keep = []
  clips.forEach((c, i) => { if (!keep.some((k) => same(c.look, clips[k].look))) keep.push(i) })
  // never cut a short film down to one or two shots: bring back the earliest dropped ones
  for (let i = 0; i < clips.length && keep.length < Math.min(3, clips.length); i++) if (!keep.includes(i)) keep.push(i)
  return keep.sort((a, b) => a - b)
}
const RHYTHM = [1.3, 0.8, 0.8, 1.1, 0.8] // long opening, then short and longer shots in turn

export function planVlog(analysis, opts) {
  const { beats } = beatGrid(opts, analysis, analysis.clips.length * 4)
  const segs = []
  let T = hasBeats(opts) ? (analysis.music?.downbeats?.[0] ?? 0) : 0
  const shot = opts.shot || 2.5
  const keep = pickVlogClips(analysis.clips)
  keep.forEach((i, n) => {
    const c = analysis.clips[i]
    const [w0, w1] = c.window || [0, Math.min(c.duration, shot)]
    const want = Math.min(w1 - w0, shot * RHYTHM[n % RHYTHM.length])
    const end = opts.music === 'none' ? T + want : (beats.filter((b) => b > T + 0.9 && b - T <= want + 0.25).at(-1) ?? T + want)
    segs.push({ clip: i, from: w0, to: +(w0 + (end - T)).toFixed(3), at: +T.toFixed(3), fx: { drift: true } })
    T = end
  })
  return { segs, total: T, start: segs[0]?.at ?? 0, xfade: segs.length > 1 ? 0.4 : 0, dropped: analysis.clips.length - keep.length }
}


export function planTalk(analysis, opts, keep) {
  const segs = []; let T = 0; let n = 0
  analysis.clips.forEach((c, i) => {
    const sp = (c.speech || []).map((s) => ({ ...s, idx: n++ })).filter((s) => !FILLER.test(s.text) && (!keep || keep.has(s.idx)))
    if (!sp.length && !(c.speech || []).length) { segs.push({ clip: i, from: 0, to: c.duration, at: T, captions: [] }); T += c.duration; return } // no speech found: keep the clip
    // keep speech with a little air, merge short gaps
    const parts = []
    for (const s of sp) {
      const a = Math.max(0, s.start - 0.12), b = Math.min(c.duration, s.end + 0.2), last = parts.at(-1)
      if (last && a - last.to < 0.4) { last.to = b; last.lines.push(s) } else parts.push({ from: a, to: b, lines: [s] })
    }
    for (const p of parts) {
      const captions = p.lines.map((s) => ({ t0: +(T + Math.max(0, s.start - p.from)).toFixed(2), t1: +(T + Math.min(p.to, s.end + 0.15) - p.from).toFixed(2), text: s.text }))
      segs.push({ clip: i, from: +p.from.toFixed(3), to: +p.to.toFixed(3), at: +T.toFixed(3), captions })
      T += p.to - p.from
    }
  })
  return { segs, total: T, start: 0 }
}

// ---------- rendering ----------
const assTime = (t) => { const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = (t % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${s}` }
function writeASS(file, caps, W, H) {
  const size = Math.round(Math.min(W, H) * 0.062)
  const wrap = (t) => { // two lines at most, broken near the middle, never inside an English word or number
    const tidy = (x) => x.trim().replace(/^[，、。；：]+|[，、。；：]+$/g, '').trim() // no punctuation hanging at a line's edge
    const s = tidy(t.replace(/\s+/g, ' ').replace(/,(?!\d)|[﹐﹑]/g, '，')), a = [...s], max = W > H ? 20 : 12
    if (a.length <= max) return s
    const word = /[A-Za-z0-9]/, ok = (i) => i > 0 && i < a.length && !(word.test(a[i - 1]) && word.test(a[i]))
    const m = Math.ceil(a.length / 2), after = (i) => ok(i) && /[，、。！？；：]/.test(a[i - 1])
    let best = m
    for (let d = 0; d < a.length; d++) { if (ok(m + d)) { best = m + d; break } if (ok(m - d)) { best = m - d; break } }
    for (let d = 0; d <= a.length / 4; d++) { if (after(m + d)) { best = m + d; break } if (after(m - d)) { best = m - d; break } }
    return tidy(a.slice(0, best).join('')) + '\\N' + tidy(a.slice(best).join(''))
  }
  const lines = caps.filter((c) => c.t1 > c.t0).map((c) => `Dialogue: 0,${assTime(c.t0)},${assTime(c.t1)},Cap,,0,0,0,,${wrap(c.text).replace(/[{}]/g, '')}`)
  fs.writeFileSync(file, `﻿[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Cap,Microsoft JhengHei,${size},&H00FFFFFF,&H00FFFFFF,&H00101010,&H64000000,1,0,0,0,100,100,1,0,1,${Math.round(size * 0.09)},2,2,60,60,${Math.round(H * 0.07)},1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${lines.join('\n')}\n`)
}

// the opening title of a life video, faded in and out over the first shot
function writeTitle(file, title, secs, W, H) {
  const size = Math.round(Math.min(W, H) * 0.085), a = [...title.replace(/[{}\\]/g, '').trim()].slice(0, 24), max = W > H ? 18 : 10
  const text = a.length > max ? a.slice(0, Math.ceil(a.length / 2)).join('') + '\\N' + a.slice(Math.ceil(a.length / 2)).join('') : a.join('')
  fs.writeFileSync(file, `\ufeff[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: T,Microsoft JhengHei,${size},&H00FFFFFF,&H00FFFFFF,&H00202020,&H64000000,1,0,0,0,100,100,2,0,1,${Math.round(size * 0.07)},3,5,60,60,60,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,${assTime(0)},${assTime(secs)},T,,0,0,0,,{\\fad(350,350)}${text}\n`)
}

function segFilter(seg, c, W, H, fps, fx, tail = false) {
  // fit the clip into the frame; a mismatched shape gets a blurred copy behind it instead of black bars
  const fit = `scale=${W}:${H}:force_original_aspect_ratio=decrease,setsar=1`
  const cover = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=30:2,eq=brightness=-0.12`
  let v = `[0:v]fps=${fps},split=2[bg][fg];[bg]${cover}[b];[fg]${fit}[f];[b][f]overlay=(W-w)/2:(H-h)/2`
  const Ks = (seg.fx?.kills || []).map((k) => +(k - 0.25 / fps).toFixed(4)) // a quarter frame early, so the hit frame itself is lit
  const pulse = (v, rate, amp) => Ks.map((K) => `${amp}*exp(-(${v}-${K})*${rate})*gte(${v}\\,${K})`).join('+')
  if (Ks.length && fx.zoom) v += `,zoompan=z='1+min(0.12\\,${pulse('it', 9, 0.09)})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${fps}`
  else if (seg.fx?.drift) v += `,zoompan=z='1+0.05*it/${Math.max(0.5, seg.to - seg.from).toFixed(2)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${fps}`
  if (Ks.length && fx.flash) v += `,eq=brightness='min(0.45\\,${pulse('t', 14, 0.42)})':eval=frame`
  if (Ks.length && fx.shake) v += `,crop=w=iw*0.96:h=ih*0.96:x='(iw-ow)/2+14*sin(t*95)*min(1\\,${pulse('t', 9, 1)})':y='(ih-oh)/2+10*cos(t*80)*min(1\\,${pulse('t', 9, 1)})',scale=${W}:${H}`
  if (tail) v += ',tpad=stop_mode=clone:stop_duration=1' // hold the last frame if the footage ends before the transition does
  v += ',format=yuv420p[v]'
  const a = c.hasAudio ? `[0:a]aresample=48000,aformat=channel_layouts=stereo${tail ? ',apad' : ''}[a]` : `anullsrc=r=48000:cl=stereo,atrim=0:${(seg.to - seg.from + (tail ? 1 : 0)).toFixed(3)}[a]`
  return `${v};${a}`
}

// what the user checks before a game edit: one row per kill
function reviewList(analysis) {
  return analysis.clips.flatMap((c, i) => (c.kills?.length
    ? c.kills.map((k, n) => ({ clip: i, n, file: c.file, name: c.name, duration: c.duration, t: k.t, thumb: `thumbs/k${String(i).padStart(2, '0')}_${String(n).padStart(3, '0')}.jpg`, use: true, guess: null }))
    : [{ clip: i, n: 0, file: c.file, name: c.name, duration: c.duration, t: c.peak, thumb: `thumbs/${String(i).padStart(2, '0')}.jpg`, use: true,
      guess: c.peakGuess || (c.duration > 10 ? '這段很長但沒找到擊殺圖示，先用最響的那一下' : null) }]))
}

const hasTitle = (m) => m.job.opts.mode === 'vlog' && !!m.title && m.title !== MODES.vlog

export function makeEditJobs({ videosDir, runAI, usageFor, probe, styleShot, techniques = null, aceDir = () => process.env.TRACE_ACE_DIR || 'C:/AI/tools/ace-step' }) {
  const metaFile = (id) => path.join(videosDir, id, 'meta.json')
  const meta = (id) => readJSON(metaFile(id), {})
  const save = (id, patch) => { const m = meta(id); writeJSON(metaFile(id), { ...m, ...patch, job: { ...(m.job || {}), ...(patch.job || {}) } }) }
  const job = (id, patch) => save(id, { job: patch })
  let active = null, child = null, stopFlag = false

  async function analyse(id) {
    const dir = path.join(videosDir, id), m = meta(id), o = m.job.opts
    writeJSON(path.join(dir, 'edit.json'), { mode: o.mode, clips: m.job.clips, music: o.music === 'own' ? m.job.musicFile : null, shot: o.shot })
    job(id, { step: 'analyze', progress: '準備分析…' })
    const r = await proc('python', [path.join(HERE, 'analyze_edit.py'), dir], { onChild: (c) => (child = c), onLine: (l) => { if (l.startsWith('STEP ')) job(id, { progress: l.slice(5) }) } })
    if (stopFlag) throw new Error('已停止。')
    if (!r.ok || !fs.existsSync(path.join(dir, 'analysis.json'))) throw new Error('分析素材失敗：' + r.out.slice(-300))
  }

  // length of the finished cut, roughly: AI music is made a little longer, then the cut follows its real beats
  function estimateLength(analysis, o, id) {
    if (o.mode === 'game') return (meta(id).job.kills || reviewList(analysis).filter((r) => r.use)).length * 2.6 + 6
    if (o.mode === 'vlog') return analysis.clips.length * (o.shot || 2.5) + 6
    return analysis.clips.reduce((a, c) => a + ((c.speech || []).reduce((x, s) => x + (s.end - s.start) + 0.35, 0) || c.duration), 0) + 6
  }
  async function makeAiMusic(id, analysis, o) {
    const dir = path.join(videosDir, id), st = MUSIC_STYLES[o.musicStyle] || MUSIC_STYLES.game_edm
    const duration = Math.min(240, Math.max(15, Math.round(estimateLength(analysis, o, id))))
    job(id, { step: 'music', progress: `AI 正在作曲：「${st.label}」${duration} 秒（在這台電腦）…` })
    const spec = { name: 'music', caption: o.musicCaption || st.caption, bpm: st.bpm, duration }
    const py = path.join(aceDir(), '.venv', 'Scripts', 'python.exe')
    const r = await proc(py, [path.join(HERE, '..', 'music', 'ace_gen.py'), path.join(dir, 'src'), JSON.stringify(spec)], { onChild: (c) => (child = c), env: { TRACE_ACE_DIR: aceDir() } })
    if (stopFlag) throw new Error('已停止。')
    if (!r.ok || !fs.existsSync(path.join(dir, 'src', 'music.wav'))) throw new Error('AI 配樂失敗：' + r.out.slice(-300))
    job(id, { musicFile: 'music.wav', progress: '找 AI 配樂的拍點…' })
    writeJSON(path.join(dir, 'edit.json'), { ...readJSON(path.join(dir, 'edit.json'), {}), music: 'music.wav' })
    const b = await proc('python', [path.join(HERE, 'analyze_edit.py'), dir, 'music'], { onChild: (c) => (child = c) })
    if (!b.ok) throw new Error('找配樂拍點失敗：' + b.out.slice(-300))
  }

  async function aiPick(id, analysis) {
    const m = meta(id), o = m.job.opts
    let n = 0; const lines = []
    analysis.clips.forEach((c) => (c.speech || []).forEach((s) => lines.push(`${n++}. [${(s.end - s.start).toFixed(1)}s] ${s.text}`)))
    if (!lines.length) return null
    const prompt = `下面是一段講話影片的逐字稿（每行一句，前面是編號和長度）。請挑出要保留的句子，剪成一支${o.target ? `大約 ${o.target} 秒的` : '精簡、'}好懂的影片：去掉重複、講錯重講、離題和太囉嗦的句子，保留完整的意思和順序，不要改寫句子。開頭優先保留最能讓人想看下去的那句，結尾保留有收束、能呼應開頭的句子。另外取一個影片標題（最多 16 字）。\n只輸出 JSON：{"title":"…","keep":[0,1,3]}\n\n${lines.join('\n')}`
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (usageFor(meta(id).job.calls || []).fresh >= EDIT_BUDGET) throw new Error(`這支影片的 AI 用量達到上限 ${EDIT_BUDGET.toLocaleString()} tokens，先停下來。`)
      const r = await runAI({ task: '剪片：從逐字稿挑重點', prompt, provider: o.provider, step: 'video_script', timeout: 300000 })
      if (r.callId) job(id, { calls: [...(meta(id).job.calls || []), r.callId] })
      if (!r.ok) throw new Error(r.error)
      const j = extractJSON(r.text)
      if (j && Array.isArray(j.keep) && j.keep.length) return { title: String(j.title || '').slice(0, 20), keep: new Set(j.keep.map(Number).filter((x) => x >= 0 && x < n)) }
    }
    throw new Error('AI 兩次都沒有給出可以用的結果，可以按「重試」或取消「讓 AI 挑重點」。')
  }

  async function render(id, plan, analysis) {
    const dir = path.join(videosDir, id), m = meta(id), o = m.job.opts
    const first = analysis.clips[0], vertical = o.shape === 'v' || (o.shape !== 'h' && first.height > first.width)
    const W = vertical ? 1080 : 1920, H = vertical ? 1920 : 1080
    const fps = o.mode === 'game' && analysis.clips.some((c) => c.fps >= 50) ? 60 : 30
    const fx = { zoom: o.fx?.zoom !== false, flash: o.fx?.flash !== false, shake: !!o.fx?.shake }
    const work = path.join(dir, 'work'); fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true })
    const list = []
    // every segment starts and ends on a whole frame of the FINAL timeline, so joining them never drifts
    const start0 = plan.start || 0, F = (t) => Math.round((t - start0) * fps)
    for (let i = 0; i < plan.segs.length; i++) {
      if (stopFlag) throw new Error('已停止。')
      const p0 = plan.segs[i], c = analysis.clips[p0.clip], out = path.join(work, `seg${String(i).padStart(3, '0')}.mp4`)
      const a0 = F(p0.at), a1 = F(p0.at + (p0.to - p0.from))
      // with a cross-fade, every shot but the last runs a little longer so the next one can fade in over it
      const extra = plan.xfade && i < plan.segs.length - 1 ? Math.round(plan.xfade * fps) : 0
      const frames = Math.max(1, a1 - a0) + extra
      const s = { ...p0, to: p0.from + frames / fps, fx: p0.fx?.kills ? { ...p0.fx, kills: p0.fx.kills.map((k) => (F(p0.at + k) - a0) / fps) } : p0.fx }
      job(id, { progress: `剪第 ${i + 1}／${plan.segs.length} 段` })
      const r = await proc('ffmpeg', ['-v', 'error', '-y', '-ss', String(s.from), '-i', path.join(dir, 'src', c.file),
        '-filter_complex', segFilter(s, c, W, H, fps, fx, !!plan.xfade), '-map', '[v]', '-map', '[a]', '-frames:v', String(frames), '-t', String((frames / fps).toFixed(4)),
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-bf', '0', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', out] /* no B-frames: their start offset shifted joined video one frame late */, { onChild: (x) => (child = x) })
      if (!r.ok) throw new Error(`剪第 ${i + 1} 段失敗：` + r.out.slice(-300))
      list.push(`file '${path.basename(out)}'`)
    }
    fs.writeFileSync(path.join(work, 'list.txt'), list.join('\n'))
    job(id, { progress: '接起來、配音樂、上字幕…' })
    let join = ['-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy']
    if (plan.xfade) {
      const d = Math.round(plan.xfade * fps) / fps, chain = []
      for (let i = 1; i < plan.segs.length; i++) {
        const v = i === 1 ? '[0:v]' : `[v${i - 1}]`, a = i === 1 ? '[0:a]' : `[a${i - 1}]`
        chain.push(`${v}[${i}:v]xfade=transition=fade:duration=${d}:offset=${(F(plan.segs[i].at) / fps).toFixed(4)}[v${i}]`, `${a}[${i}:a]acrossfade=d=${d}[a${i}]`)
      }
      join = [...plan.segs.flatMap((_, i) => ['-i', `seg${String(i).padStart(3, '0')}.mp4`]), '-filter_complex', chain.join(';'),
        '-map', `[v${plan.segs.length - 1}]`, '-map', `[a${plan.segs.length - 1}]`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'aac', '-b:a', '192k']
    }
    const r1 = await proc('ffmpeg', ['-v', 'error', '-y', ...join, 'body.mp4'], { cwd: work, onChild: (x) => (child = x) })
    if (!r1.ok) throw new Error('接起來失敗：' + r1.out.slice(-300))
    const start = plan.start || 0, total = plan.total - start // length of the video; the music is played from `start`
    let music = null
    if (hasBeats(o) && m.job.musicFile) music = path.join(dir, 'src', m.job.musicFile)
    if (o.music === 'synth') { music = path.join(work, 'music.wav'); writeWav(music, makeMusic({ duration: total + 0.6, mode: o.mode === 'talk' ? 'pad' : o.mode === 'vlog' ? 'vlog' : 'promo', cuts: o.mode === 'talk' ? [] : plan.segs.slice(1).map((s) => s.at - start) })) }
    const caps = plan.segs.flatMap((s) => s.captions || [])
    // life video: the first line the user typed becomes the opening title (no words typed = no title)
    let vf = caps.length && o.captions === true ? (writeASS(path.join(work, 'captions.ass'), caps, W, H), 'subtitles=captions.ass') : null
    if (hasTitle(m)) { writeTitle(path.join(work, 'title.ass'), m.title, Math.min(2.8, plan.segs[0].to - plan.segs[0].from), W, H); vf = 'subtitles=title.ass' }
    const srcGain = o.mode === 'talk' ? 1 : music ? 0.55 : 1, musGain = o.mode === 'talk' ? 0.12 : 1
    const args = ['-v', 'error', '-y', '-i', 'body.mp4', ...(music ? ['-i', music] : [])]
    const af = music ? `[0:a]asetpts=PTS-STARTPTS,volume=${srcGain}[a0];[1:a]atrim=${start.toFixed(3)}:${(start + total).toFixed(3)},asetpts=PTS-STARTPTS,afade=t=out:st=${Math.max(0, total - 1.2).toFixed(3)}:d=1.2,volume=${musGain}[a1];[a0][a1]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.75:level=false[a]` : '[0:a]asetpts=PTS-STARTPTS,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.75:level=false[a]'
    args.push('-filter_complex', `[0:v]setpts=PTS-STARTPTS${vf ? ',' + vf : ''}[v];` + af, '-map', '[v]', '-map', '[a]')
    args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '../video.part.mp4')
    const r2 = await proc('ffmpeg', args, { cwd: work, onChild: (x) => (child = x) })
    if (!r2.ok) throw new Error('合成失敗：' + r2.out.slice(-300))
    return { W, H, fps }
  }

  async function run(id, phase = 'analyze') {
    active = id; stopFlag = false
    const dir = path.join(videosDir, id)
    try {
      job(id, { status: 'running', error: null })
      if (!fs.existsSync(path.join(dir, 'analysis.json'))) await analyse(id)
      const analysis = readJSON(path.join(dir, 'analysis.json'))
      const o = meta(id).job.opts
      // game: stop and let the user check each kill moment before cutting
      if (o.mode === 'game' && o.review !== false && !meta(id).job.kills) {
        job(id, { status: 'review', step: 'review', progress: null, review: reviewList(analysis) })
        return
      }
      if (o.music === 'ai' && !meta(id).job.musicFile) await makeAiMusic(id, analysis, o)
      const analysis2 = o.music === 'ai' ? readJSON(path.join(dir, 'analysis.json')) : analysis
      let plan, title = meta(id).title
      if (o.mode === 'game') plan = planGame(analysis2, o, meta(id).job.kills || reviewList(analysis2).filter((r) => r.use).map((r) => ({ clip: r.clip, t: r.t })))
      else if (o.mode === 'vlog') plan = planVlog(analysis2, o)
      else {
        let keep = null
        if (o.aiPick) {
          job(id, { step: 'ai', progress: 'AI 正在讀逐字稿挑重點（只送文字）…' })
          if (!fs.existsSync(path.join(dir, 'pick.json'))) { const p = await aiPick(id, analysis2); writeJSON(path.join(dir, 'pick.json'), p ? { title: p.title, keep: [...p.keep] } : { keep: null }) }
          const p = readJSON(path.join(dir, 'pick.json'))
          if (p?.keep) keep = new Set(p.keep); if (p?.title) title = p.title
        }
        plan = planTalk(analysis2, o, keep)
      }
      if (!plan.segs.length || plan.total < 0.5) throw new Error('沒有可以剪的片段（素材太短，或沒有找到說話的地方）。')
      writeJSON(path.join(dir, 'plan.json'), plan)
      job(id, { step: 'render', progress: '開始剪…' })
      const out = await render(id, plan, analysis2)
      fs.renameSync(path.join(dir, 'video.part.mp4'), path.join(dir, 'video.mp4'))
      const info = await probe(dir)
      const musicNote = o.music === 'ai' ? `AI 配樂「${MUSIC_STYLES[o.musicStyle]?.label || '自訂'}」（ACE-Step，在這台電腦生成）` : o.music === 'own' ? '配你放的音樂（拍點在這台電腦找的）' : o.music === 'synth' ? '背景音樂是 TRACE 用程式合成的' : '只有素材原本的聲音'
      const modeNote = o.mode === 'game' ? `${(meta(id).job.kills || []).length} 個擊殺，每段第一個擊殺對在重拍上${out.fps === 60 ? '・60fps' : ''}・沒有慢動作` : o.mode === 'vlog' ? `${analysis2.clips.length} 段素材用了 ${plan.segs.length} 段${plan.dropped ? `（拿掉 ${plan.dropped} 段幾乎一樣的畫面）` : ''}・長短鏡頭交錯・柔和轉場${hasTitle(meta(id)) ? '・開頭標題' : ''}` : `剪掉安靜和贅字${o.aiPick ? '・AI 只讀了逐字稿文字挑重點' : ''}${o.captions === true ? '・字幕是語音辨識的，可能有錯字' : '・沒有加字幕'}`
      // automatic check on this PC, inside this same job (no AI)
      job(id, { step: 'check', progress: '自動檢查成品（黑畫面、畫面停太久、音量）…' })
      let check = null
      try { check = await autoCheck({ video: path.join(dir, 'video.mp4'), duration: info.duration || plan.total }) } catch (e) { check = { checks: [], passed: 0, ran: 0, error: String(e.message || e) } }
      try {
        const extra = o.mode === 'game' ? ['rule:beat:kill-on-beat'] : o.mode === 'vlog' ? ['rule:beat:liveliest-part'] : []
        techniques?.used(id, { kind: o.mode, title, recipe: [], acts: [], extra })
        techniques?.checked(id, check)
      } catch { /* the video is still fine */ }
      save(id, { ...info, title, size: fs.statSync(path.join(dir, 'video.mp4')).size, note: `幫我剪片・${modeNote}・${musicNote}`, check, job: { status: 'ready', step: null, progress: null, finishedAt: new Date().toISOString() } })
      fs.rmSync(path.join(dir, 'work'), { recursive: true, force: true })
    } catch (e) {
      fs.rmSync(path.join(dir, 'video.part.mp4'), { force: true })
      job(id, { status: 'error', error: String(e.message || e), progress: null })
    } finally { active = null; child = null }
  }

  return {
    get active() { return active },
    create(opts, title) {
      if (active) return { ok: false, error: '另一支影片還在剪，請等它完成。' }
      const id = `剪片-${(title || MODES[opts.mode]).replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 20)}-${Date.now().toString(36)}`
      fs.mkdirSync(path.join(videosDir, id, 'src'), { recursive: true })
      if (opts.style) opts.shot = styleShot(opts.style) || opts.shot
      writeJSON(metaFile(id), { title: title || MODES[opts.mode], style: MODES[opts.mode], source: 'edited', addedAt: new Date().toISOString(),
        job: { kind: 'edit', status: 'uploading', step: 'upload', opts, clips: [], calls: [], progress: '等你放素材…' } })
      return { ok: true, id }
    },
    addFile(id, name, tmp, kind) { // tmp: the uploaded file, already streamed to disk
      const m = meta(id); if (!m.job || m.job.kind !== 'edit') { fs.rmSync(tmp, { force: true }); return { ok: false, error: '找不到這個剪片工作。' } }
      if (m.job.status !== 'uploading') { fs.rmSync(tmp, { force: true }); return { ok: false, error: '已經開始剪了，不能再加素材。' } }
      const ext = (path.extname(name) || (kind === 'music' ? '.mp3' : '.mp4')).toLowerCase().replace(/[^.a-z0-9]/g, '')
      const file = kind === 'music' ? 'music' + ext : `clip${String(m.job.clips.length).padStart(3, '0')}${ext}`
      fs.renameSync(tmp, path.join(videosDir, id, 'src', file))
      if (kind === 'music') job(id, { musicFile: file })
      else job(id, { clips: [...m.job.clips, { file, name: String(name).slice(0, 80) }] })
      return { ok: true }
    },
    start(id) {
      if (active) return { ok: false, error: '另一支影片還在剪，請等它完成。' }
      const m = meta(id); if (!m.job?.clips?.length) return { ok: false, error: '還沒有放素材。' }
      if (m.job.opts.music === 'own' && !m.job.musicFile) return { ok: false, error: '選了「用我的音樂」，但還沒有放音樂檔。' }
      run(id); return { ok: true }
    },
    confirm(id, kills) {
      if (active) return { ok: false, error: '另一支影片還在剪，請等它完成。' }
      const m = meta(id); if (m.job?.status !== 'review') return { ok: false, error: '這支現在不需要確認。' }
      const chosen = (Array.isArray(kills) ? kills : []).filter((k) => k && k.use !== false && m.job.review.some((r) => r.clip === Number(k.clip)))
        .map((k) => { const r = m.job.review.find((x) => x.clip === Number(k.clip)); const t = Number(k.t); return { clip: Number(k.clip), t: Number.isFinite(t) ? Math.min(Math.max(0, t), r.duration) : 0 } })
      if (!chosen.length) return { ok: false, error: '至少要留一個擊殺。' }
      job(id, { kills: chosen })
      run(id); return { ok: true }
    },
    retry(id, provider) {
      if (active) return { ok: false, error: '另一支影片還在剪，請等它完成。' }
      const m = meta(id); if (!m.job) return { ok: false, error: '找不到這個工作。' }
      if (provider) job(id, { opts: { ...m.job.opts, provider } })
      run(id); return { ok: true }
    },
    stop() { if (!active) return false; stopFlag = true; if (child) try { spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true }) } catch {} return true },
    list() {
      return fs.readdirSync(videosDir, { withFileTypes: true }).filter((e) => e.isDirectory())
        .map((e) => ({ id: e.name, m: meta(e.name) })).filter((x) => x.m.job?.kind === 'edit' && x.m.job.status !== 'ready')
        .map((x) => ({ id: x.id, title: x.m.title, style: x.m.style, status: x.m.job.status, step: x.m.job.step, error: x.m.job.error || null, progress: x.m.job.progress || null,
          opts: x.m.job.opts, clips: x.m.job.clips.length, music: !!x.m.job.musicFile, review: x.m.job.review || null, usage: usageFor(x.m.job.calls || []) }))
        .sort((a, b) => String(b.id).localeCompare(String(a.id)))
    },
    recover() { for (const x of this.list()) if (x.status === 'running') job(x.id, { status: 'error', error: 'TRACE 重新啟動時這支還沒剪完，按「重試」會接著做。', progress: null }) },
  }
}
