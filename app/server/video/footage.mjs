// 「照腳本做片」: the user's own screen recordings / footage / pictures + a plain-text script -> promo or how-to video.
// No AI call at all: voice (optional), frames and MP4 are made on this PC.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderVideo, renderStills } from './render.mjs'
import { makeMusic, writeWav } from './music.mjs'
import { proc, speak } from './topic.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FPS = 30
const MIN_SPEED = 0.34 // footage is never slowed below this; after that the last frame is held
export const LOOKS = { promo: '宣傳片', howto: '操作教學' }
const TYPES = { 開場: 'hook', 畫面: 'clip', 字卡: 'card', 結尾: 'end' }
const readJSON = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }
const writeJSON = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2))
const isImage = (f) => /\.(png|jpe?g|webp)$/i.test(f)

/**
 * Script format, one block per scene:
 *   [開場] 大字第一行 / 大字第二行
 *   [畫面 1 3-12 右] 步驟標題        (素材 1，第 3～12 秒，放大右邊；後兩個可省略)
 *   [字卡] 標題 / 第一點 → 第二點
 *   [結尾] 感謝觀看
 * Every other line is one spoken sentence: 字幕 | English | 唸法 (the last two are optional, {} marks the highlight).
 */
export function parseScript(text, clipCount) {
  const scenes = [], errors = []
  String(text || '').replace(/\r/g, '').split('\n').forEach((raw, i) => {
    const line = raw.trim()
    if (!line || line.startsWith('//')) return
    const head = line.match(/^[[【［]\s*([^\]】］]+)[\]】］]\s*(.*)$/)
    if (head) {
      const [kind, ...opts] = head[1].trim().split(/\s+/)
      const type = TYPES[kind]
      if (!type) return errors.push(`第 ${i + 1} 行：不認得 [${kind}]，可以用 開場、畫面、字卡、結尾`)
      const s = { type, title: head[2].trim(), clip: null, from: null, to: null, zoom: null, lines: [] }
      if (type === 'clip') {
        for (const o of opts) {
          const range = o.match(/^(\d+(?:\.\d+)?)[-~～](\d+(?:\.\d+)?)$/)
          if (range) { s.from = Number(range[1]); s.to = Number(range[2]) } else if (/^\d+$/.test(o)) s.clip = Number(o) - 1
          else if (['左', '右', '中', '上', '下'].includes(o)) s.zoom = o
          else errors.push(`第 ${i + 1} 行：看不懂「${o}」`)
        }
        if (s.clip == null || s.clip < 0 || s.clip >= clipCount) errors.push(`第 ${i + 1} 行：要寫素材編號 1～${clipCount}`)
        if (s.from != null && s.to <= s.from) errors.push(`第 ${i + 1} 行：結束秒數要比開始大`)
      }
      return scenes.push(s)
    }
    if (!scenes.length) return errors.push(`第 ${i + 1} 行：腳本要先寫一個 [開場]、[畫面 1]、[字卡] 或 [結尾]`)
    const [zh, en, say] = line.split(/[|｜]/).map((x) => x.trim())
    scenes.at(-1).lines.push({ zh: zh.slice(0, 40), en: (en || '').slice(0, 80), say: (say || zh.replace(/[{}]/g, '')).slice(0, 60) })
  })
  if (!scenes.length) errors.push('腳本是空的')
  return { scenes, errors }
}

/** Give every scene and line its time. voiceLines (from speech) or caption reading time; spare time is shared evenly. */
export function plan(scenes, voiceLines, target) {
  let k = 0
  const items = scenes.map((s) => {
    const durs = s.lines.map((l) => (voiceLines ? voiceLines[k++] : Math.min(4.5, Math.max(1.6, l.zh.replace(/[{}]/g, '').length / 5 + 0.7))))
    const talk = durs.reduce((a, b) => a + b, 0) + Math.max(0, durs.length - 1) * 0.14
    const min = s.type === 'clip' ? (s.lines.length ? 1.2 : Math.min(4, (s.to ?? 3) - (s.from ?? 0))) : 2.4
    return { s, durs, talk, len: Math.max(min, talk + 0.55) }
  })
  const natural = items.reduce((a, x) => a + x.len, 0)
  const extra = target && target > natural ? (target - natural) / items.length : 0
  let T = 0
  const out = items.map((x) => {
    const len = x.len + extra
    let t = T + 0.3 + extra / 2
    const lines = x.s.lines.map((l, i) => { const o = { ...l, t0: +t.toFixed(3), t1: +(t + x.durs[i]).toFixed(3) }; t += x.durs[i] + 0.14; return o })
    const o = { ...x.s, a: +T.toFixed(3), b: +(T + len).toFixed(3), lines }
    T += len
    return o
  })
  return { scenes: out, duration: +T.toFixed(3), natural: +natural.toFixed(3) }
}

// ---------- audio: the picked voice lines are moved to their new places, music underneath ----------
function readWav(file) {
  const b = fs.readFileSync(file)
  let at = 12, rate = 24000
  while (at + 8 <= b.length) {
    const id = b.toString('ascii', at, at + 4), size = b.readUInt32LE(at + 4)
    if (id === 'fmt ') rate = b.readUInt32LE(at + 12)
    if (id === 'data') return { rate, data: b.subarray(at + 8, Math.min(b.length, at + 8 + size)) } // 16-bit mono, as pick.py writes it
    at += 8 + size + (size % 2)
  }
  throw new Error('讀不懂配音檔')
}
export function placeVoice(voiceFile, timing, scenes, duration, out) {
  const { rate, data } = readWav(voiceFile)
  const buf = Buffer.alloc(Math.ceil(duration * rate) * 2)
  let k = 0
  for (const s of scenes) for (const l of s.lines) {
    const src = timing[k++]
    if (src) data.copy(buf, Math.round(l.t0 * rate) * 2, Math.round(src.start * rate) * 2, Math.round(src.end * rate) * 2)
  }
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + buf.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(buf.length, 40)
  fs.writeFileSync(out, Buffer.concat([h, buf]))
}

export function makeFootageJobs({ videosDir, voiceProfile, voiceTools, hostPng, probe }) {
  const metaFile = (id) => path.join(videosDir, id, 'meta.json')
  const meta = (id) => readJSON(metaFile(id), {})
  const save = (id, patch) => { const m = meta(id); writeJSON(metaFile(id), { ...m, ...patch, job: { ...(m.job || {}), ...(patch.job || {}) } }) }
  const job = (id, patch) => save(id, { job: patch })
  let active = null, child = null, stopFlag = false

  // cut each footage scene into exactly the frames the video needs, at the speed that fits the narration
  async function frames(id, s, k) {
    const dir = path.join(videosDir, id), m = meta(id), clip = m.job.clips[s.clip], src = path.join(dir, 'src', clip.file)
    const out = path.join(dir, 'frames', `s${k}`)
    fs.mkdirSync(out, { recursive: true })
    const scale = "scale='if(gt(iw,ih),min(1920,iw),-2)':'if(gt(iw,ih),-2,min(1920,ih))'"
    const clean = m.job.opts.demoire ? ',boxblur=luma_radius=0:chroma_radius=4:chroma_power=1' : ''
    let args, speed = 1
    if (isImage(clip.file)) args = ['-i', src, '-frames:v', '1', '-vf', scale]
    else {
      const info = await proc('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src])
      const total = Number(info.out) || 0
      if (!total) throw new Error(`讀不懂素材 ${s.clip + 1}（${clip.name}）`)
      const from = Math.min(s.from ?? 0, Math.max(0, total - 0.2)), to = Math.min(s.to ?? total, total)
      const len = s.b - s.a
      speed = Math.max(MIN_SPEED, (to - from) / len)
      args = ['-ss', String(from), '-t', String(to - from), '-i', src, '-vf', `setpts=(PTS-STARTPTS)/${speed.toFixed(5)},fps=${FPS},${scale}${clean}`, '-frames:v', String(Math.ceil(len * FPS))]
    }
    const r = await proc('ffmpeg', ['-v', 'error', '-y', ...args, '-q:v', '3', path.join(out, '%05d.jpg')], { onChild: (c) => (child = c) })
    if (stopFlag) throw new Error('已停止。')
    const n = fs.readdirSync(out).length
    if (!r.ok || !n) throw new Error(`切不出素材 ${s.clip + 1} 的畫面：${r.out.slice(-200)}`)
    const size = await proc('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(out, '00001.jpg')])
    const [w, h] = size.out.split(',').map(Number)
    return { dir: `frames/s${k}`, n, w, h, speed }
  }

  async function run(id) {
    active = id; stopFlag = false
    const dir = path.join(videosDir, id)
    try {
      const m = meta(id), o = m.job.opts
      const parsed = parseScript(m.job.script, m.job.clips.length)
      if (parsed.errors.length) throw new Error(parsed.errors.join('；'))
      const lines = parsed.scenes.flatMap((s) => s.lines)
      // 1. voice
      let timing = null
      const wantVoice = meta(id).job.voice?.use && lines.length
      if (wantVoice) {
        job(id, { status: 'running', step: 'voice', error: null })
        try {
          timing = readJSON(path.join(dir, 'timing.json'))
          if (!timing) {
            const v = await speak(dir, lines.map((l) => l.say), { voiceProfile: () => voiceProfile(meta(id).job.voice?.id), voiceTools, progress: (t) => job(id, { progress: t }), stopped: () => stopFlag, onChild: (c) => (child = c) })
            timing = v.timing
            job(id, { voice: { ...meta(id).job.voice, heard: v.heard } })
          }
        } catch (e) { if (stopFlag) throw e; timing = null; job(id, { voice: { use: false, why: '配音失敗，改成只有字幕：' + String(e.message).slice(0, 200) } }) }
      }
      // 2. timeline and footage frames
      job(id, { status: 'running', step: 'cut', error: null, progress: '把素材切成畫面…' })
      const t = plan(parsed.scenes, timing ? timing.lines.map((l) => l.end - l.start) : null, o.target)
      const v = o.shape === 'v', warnings = []
      if (o.target && t.natural > o.target + 1) warnings.push(`旁白和字卡需要 ${Math.round(t.natural)} 秒，比你要的 ${o.target} 秒長`)
      // a how-to title that starts with a number ("2 選擇餐點") is step 2; several scenes may share a step
      const numbered = (s) => (o.look === 'howto' && s.type === 'clip' ? s.title.match(/^(\d{1,2})(?:[.、｜|]\s*|\s+)(.+)$/) : null)
      const steps = Math.max(0, ...t.scenes.map((s) => Number(numbered(s)?.[1] || 0)))
      const clipCount = t.scenes.filter((s) => s.type === 'clip').length
      let done = 0
      const scenes = []
      for (let k = 0; k < t.scenes.length; k++) {
        const s = t.scenes[k], x = { ...s }
        if (s.type === 'clip') {
          job(id, { progress: `切素材：第 ${++done}／${clipCount} 段` })
          const n = numbered(s)
          x.step = n ? Number(n[1]) : 0; x.steps = steps
          if (n) x.title = n[2]
          x.media = await frames(id, s, k)
          if (x.media.speed > 2.5) warnings.push(`第 ${done} 段素材比旁白長很多，快轉了 ${x.media.speed.toFixed(1)} 倍`)
          if (x.media.speed <= MIN_SPEED) warnings.push(`第 ${done} 段素材太短，放慢後最後一格停住`)
        }
        scenes.push(x)
      }
      job(id, { warnings })
      // how-to cards sit on a blurred picture from the first footage
      const first = scenes.find((s) => s.media)
      const bg = first ? `${first.media.dir}/${String(Math.ceil(first.media.n / 2)).padStart(5, '0')}.jpg` : ''
      // 3. audio
      const music = path.join(dir, 'music.wav'), audio = path.join(dir, 'audio.wav')
      const cuts = scenes.slice(1).map((s) => s.a)
      writeWav(music, makeMusic({ duration: t.duration, mode: o.look === 'promo' && v ? 'promo' : 'pad', cuts, ticks: [] }))
      if (timing) {
        placeVoice(path.join(dir, 'vo', 'voice.wav'), timing.lines, t.scenes, t.duration, path.join(dir, 'speech.wav'))
        const r = await proc('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, 'speech.wav'), '-i', music, '-filter_complex', '[1:a]volume=0.28[m];[0:a]aresample=48000[v];[v][m]amix=inputs=2:duration=longest:normalize=0[a]', '-map', '[a]', audio])
        if (!r.ok) throw new Error('混音失敗：' + r.out.slice(-200))
      } else fs.copyFileSync(music, audio)
      // 4. frames -> MP4
      job(id, { step: 'render', progress: '準備畫面…' })
      const [w, h] = v ? [1080, 1920] : [1920, 1080]
      const host = o.look === 'promo' && hostPng && fs.existsSync(hostPng) ? 'data:image/png;base64,' + fs.readFileSync(hostPng).toString('base64') : ''
      const data = JSON.stringify({ look: o.look, v, title: m.title, series: o.series || m.title, host, bg, fps: FPS, duration: t.duration, scenes }).replace(/</g, '\\u003c')
      const page = fs.readFileSync(path.join(HERE, 'footage.html'), 'utf8')
      const html = path.join(dir, 'stage.html')
      fs.writeFileSync(html, page.slice(0, page.indexOf('/*DATA*/')) + data + page.slice(page.indexOf('/*END*/') + 7))
      const part = path.join(dir, 'video.part.mp4')
      await renderVideo({ htmlFile: html, w, h, duration: t.duration, fps: FPS, audio, out: part, shouldStop: () => stopFlag,
        onProgress: (k, n) => job(id, { progress: `一格一格畫畫面：${Math.round((k / n) * 100)}%（${k}/${n} 格）` }) })
      fs.mkdirSync(path.join(dir, 'stills'), { recursive: true })
      await renderStills(html, w, h, scenes.map((s) => s.a + (s.b - s.a) * 0.7), path.join(dir, 'stills')).catch(() => {})
      fs.renameSync(part, path.join(dir, 'video.mp4'))
      const info = await probe(dir)
      const voice = meta(id).job.voice || {}
      const note = [v ? '直式' : '橫式', timing ? `旁白用「${voice.name || '我的聲音'}」的聲音（在這台電腦合成）` : `沒有旁白（${voice.why || '只有字幕'}）`, '背景音樂是 TRACE 用程式合成的', '沒有呼叫 AI（0 tokens）', ...warnings].join('・')
      save(id, { ...info, size: fs.statSync(path.join(dir, 'video.mp4')).size, note, job: { status: 'ready', step: null, progress: null, finishedAt: new Date().toISOString() } })
      // working files only; the script and the user's footage stay
      for (const f of ['frames', 'music.wav', 'speech.wav', 'audio.wav', 'script.json']) fs.rmSync(path.join(dir, f), { recursive: true, force: true })
    } catch (e) {
      fs.rmSync(path.join(dir, 'video.part.mp4'), { force: true })
      job(id, { status: 'error', error: String(e.message || e), progress: null })
    } finally { active = null; child = null }
  }

  const mine = (id) => meta(id).job?.kind === 'footage'
  return {
    get active() { return active },
    create(opts, title, script, voice) {
      const id = `照腳本-${(title || LOOKS[opts.look]).replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 20)}-${Date.now().toString(36)}`
      fs.mkdirSync(path.join(videosDir, id, 'src'), { recursive: true })
      writeJSON(metaFile(id), { title: title || LOOKS[opts.look], style: LOOKS[opts.look], source: 'generated', addedAt: new Date().toISOString(),
        job: { kind: 'footage', status: 'uploading', step: 'upload', opts, script: String(script).slice(0, 20000), voice, clips: [], progress: '放素材中…' } })
      return { ok: true, id }
    },
    addFile(id, name, tmp) {
      const m = meta(id)
      if (!mine(id) || m.job.status !== 'uploading') { fs.rmSync(tmp, { force: true }); return { ok: false, error: '找不到這個工作，或已經開始做了。' } }
      const ext = path.extname(name).toLowerCase()
      if (!/^\.(mp4|mov|m4v|webm|mkv|png|jpe?g|webp)$/.test(ext)) { fs.rmSync(tmp, { force: true }); return { ok: false, error: `不支援的素材格式：${name}` } }
      const file = `clip${String(m.job.clips.length).padStart(3, '0')}${ext}`
      fs.renameSync(tmp, path.join(videosDir, id, 'src', file))
      job(id, { clips: [...m.job.clips, { file, name: String(name).slice(0, 80) }] })
      return { ok: true }
    },
    start(id) {
      if (active) return { ok: false, error: '另一支影片還在做，請等它完成。' }
      if (!mine(id)) return { ok: false, error: '找不到這個工作。' }
      const m = meta(id), parsed = parseScript(m.job.script, m.job.clips.length)
      if (parsed.errors.length) return { ok: false, error: parsed.errors.join('；') }
      job(id, { status: 'running', step: 'cut', error: null, progress: '準備中…' })
      run(id); return { ok: true, id }
    },
    retry(id) { return this.start(id) },
    stop() { if (!active) return false; stopFlag = true; if (child) proc('taskkill', ['/PID', String(child.pid), '/T', '/F']); return true },
    list() {
      return fs.readdirSync(videosDir, { withFileTypes: true }).filter((e) => e.isDirectory())
        .map((e) => ({ id: e.name, m: meta(e.name) })).filter((x) => x.m.job?.kind === 'footage' && x.m.job.status !== 'ready')
        .map((x) => ({ id: x.id, title: x.m.title, style: x.m.style, status: x.m.job.status, step: x.m.job.step, error: x.m.job.error || null, progress: x.m.job.progress || null, voice: x.m.job.voice, clips: x.m.job.clips.length }))
        .sort((a, b) => String(b.id).localeCompare(String(a.id)))
    },
    recover() {
      for (const x of this.list()) {
        if (x.status === 'running') job(x.id, { status: 'error', error: 'TRACE 重新啟動時這支還沒做完，按「重試」再做一次。', progress: null })
        // an upload cut off halfway (window closed, or refused at 開始) has missing footage: say so instead of 「放素材中…」 forever
        else if (x.status === 'uploading') job(x.id, { status: 'error', error: '素材沒有放完。請丟到回收筒，再從「做影片」重新放一次。', progress: null })
      }
    },
  }
}
