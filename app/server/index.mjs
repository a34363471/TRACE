// TRACE local server: serves the app and its API on 127.0.0.1 only.
import { archiveList, serveArchive } from './archive.mjs'
import http from 'node:http'
import fs from 'node:fs'
import { pipeline } from 'node:stream' // closes the file when the player hangs up, so Windows can move or delete it
import path from 'node:path'
import crypto from 'node:crypto'
import os from 'node:os'
import { spawn as spawnProc } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import JSZip from 'jszip'
import { myDir } from './mydir.mjs'
import { ACCOUNTS_DIR, DATA_DIR, LOCAL_DIR, FILES_DIR, STEP_MODEL_KEY, all, get, getSettings, run, setSettings } from './db.mjs'
import { recipeOf } from './deck/recipe.mjs'
import { STYLES as DECK_STYLES, byId as deckStyle } from './deck/styles.mjs'
import { FAMILIES as DECK_FAMILIES } from './deck/families.mjs'
import { makeToolJobs } from './tools.mjs'
import { askOnce, CHARACTER_OPENING } from './ask.mjs'
import { makeStickers, ITEMS as STICKER_ITEMS } from './stickers.mjs'
import { makeWorkNotes } from './worknotes.mjs'
import { makeVoices } from './voices.mjs'
import { makeExporter } from './export.mjs'
import { routeIntent } from './intent.mjs'
import { LOCAL_RULES, LOCAL_SCHEMA, localFileIntent, localMkdir, readLocalReply } from './localchat.mjs'
import { makeFilmJobs, STORYBOARD as ANIM_STORYBOARD, cleanBoard as animCleanBoard, productionPrompt as animProductionPrompt, engineReady as animEngineReady } from './animation.mjs'
import { REF_OK as DECK_REF_OK } from './deck/refs.mjs'
import { installPack, packGuide, packStatus } from './packs.mjs'
import { accountStatus, accounts, detect, ledger, ollamaStatus, recoverCalls, runAI, runningTask, stopRunning, todayTokens, waitingTasks } from './providers.mjs'
import { fileReply, parseFileCommand } from './chat.mjs'
import { recycle } from './recycle.mjs'
import { FILE_PROMPT, makeFileOps } from './fileops.mjs'
import { makeDeckJobs } from './deck/job.mjs'
import { readDocx, reportFiles } from './report.mjs'
import { modelList, modelTarget } from './models.mjs'
import { makeTopicJobs } from './video/topic.mjs'
import { makeTechniques, cutOf } from './techniques.mjs'
import { makeFootageJobs, parseScript, LOOKS } from './video/footage.mjs'
import { makeEditJobs, MODES as EDIT_MODES, MUSIC_STYLES } from './video/edit.mjs'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.join(ROOT, '..', 'dist')
const PORT = Number(process.env.TRACE_PORT || 5320)
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.json': 'application/json', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.md': 'text/markdown; charset=utf-8', '.mp3': 'audio/mpeg' }
const TYPE_OF = (ext) => (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext) ? 'image' : ext === '.pdf' ? 'pdf' : ext === '.pptx' ? 'pptx' : ['.txt', '.md'].includes(ext) ? 'text' : 'other')

// ---------- helpers ----------
const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body))
}
const readBody = (req, limit = 200 * 1024 * 1024) => new Promise((ok, bad) => {
  const chunks = []; let n = 0
  req.on('data', (c) => { n += c.length; if (n > limit) { bad(new Error('檔案太大（上限 200 MB）')); req.destroy() } else chunks.push(c) })
  req.on('end', () => ok(Buffer.concat(chunks))); req.on('error', bad)
})
const json = async (req) => { const b = await readBody(req, 5 * 1024 * 1024); return b.length ? JSON.parse(b.toString('utf8')) : {} }
const today = () => new Date().toLocaleDateString('sv-SE')
const extractJSON = (t) => { const m = t.match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null }

// ---------- slide-deck direction previews (dir-1 / dir-2 / dir-3 folders the user uploads) ----------
const DECKS_DIR = path.join(DATA_DIR, 'decks')
fs.mkdirSync(DECKS_DIR, { recursive: true })
const DECK_EXT = new Set(['.html', '.htm', '.css', '.js', '.json', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.woff2', '.woff', '.ttf', '.pptx', '.pdf', '.md', '.mp3', '.mp4'])
const safeName = (n) => String(n || '').replace(/[<>:"\|?*\u0000-\u001f]/g, '').replace(/^\.+/, '').trim().slice(0, 80)
// an upload never overwrites an earlier one with the same name (every picture from 生圖 is image.png): it becomes "image (2).png"
const freeName = (dir, name) => { const ext = path.extname(name), base = name.slice(0, name.length - ext.length); let n = name; for (let i = 2; fs.existsSync(path.join(dir, n)); i++) n = `${base} (${i})${ext}`; return n }
const insideDecks = (...parts) => { const f = path.resolve(DECKS_DIR, ...parts); return f.startsWith(DECKS_DIR + path.sep) ? f : null }
const walk = (dir, depth = 0) => (depth > 4 || !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const f = path.join(dir, e.name); return e.isDirectory() ? walk(f, depth + 1) : [f]
}))
// what each page of a made deck says, read from the script TRACE wrote for it (for its 做法 page)
function deckPages(root) {
  let slides = []
  try { slides = JSON.parse(fs.readFileSync(path.join(root, 'script.json'), 'utf8')).script.slides } catch { return [] }
  const plain = (t) => String(t ?? '').replace(/[{}]/g, '').replace(/\n/g, ' ')
  return (slides || []).map((s) => ({ layout: s.layout, pace: s.pace || '', title: plain(s.title || (s.lines || []).join(' ') || s.quote || s.layout),
    text: plain(s.subtitle || s.conclusion || (s.items || []).map((x) => x.title || x.label || x).filter((x) => typeof x === 'string').join('、')), note: plain(s.note) }))
}
function deckSet(id) {
  const root = insideDecks(id)
  if (!root || !fs.existsSync(root)) return null
  const files = walk(root).map((f) => path.relative(root, f).split(path.sep).join('/'))
  const bases = [...new Set(files.map((f) => { const m = f.match(/(?:^|\/)dir-\d+\//); return m ? f.slice(0, m.index + m[0].length).replace(/^\//, '') : null }).filter(Boolean))]
  const dirs = bases.map((base) => {
    const slides = files.filter((f) => f.startsWith(base + 'slides/') && /\.html?$/i.test(f)).sort()
    return { id: base.replace(/\/$/, '').split('/').pop(), base, slides }
  }).filter((d) => d.slides.length).sort((a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4)))
  const finals = files.filter((f) => f.startsWith('final/') && /\.(html?|pptx|pdf)$/i.test(f))
  let meta = {}
  try { meta = JSON.parse(fs.readFileSync(path.join(root, 'trace-deck.json'), 'utf8')) } catch {}
  let dirInfo = []
  try { dirInfo = JSON.parse(fs.readFileSync(path.join(root, 'directions.json'), 'utf8')).directions } catch {}
  dirs.forEach((d) => { const x = dirInfo[Number(d.id.slice(4)) - 1]; if (x) Object.assign(d, { name: x.name, idea: x.idea, styleName: x.styleName, family: x.family }) })
  return { id, title: meta.title || id, pages: deckPages(root), picked: meta.picked || null, pickedAt: meta.pickedAt || null, addedAt: meta.addedAt || null, dirs, finals,
    generated: !!meta.generated, status: meta.status || 'ready', step: meta.step || null, error: meta.error || null, brief: meta.brief || null,
    warnings: [...(meta.warnings || []), ...(meta.finalWarnings || [])], missing: meta.missing || [], usage: usageFor(meta.calls || []), qa: meta.qa || null, recipe: (() => { const r = recipeOf(root); return r && { text: r.text, styleName: r.styleName, pages: r.pages, skeleton: r.skeleton } })(), cards: (meta.cards || []).map((c) => c.title),
    outline: readJ(path.join(root, 'outline.json'), null), liked: !!meta.liked, progress: meta.progress || null,
    style: dirInfo.length === 1 ? { id: dirInfo[0].style, name: dirInfo[0].styleName } : null,
    refs: (() => { const r = readJ(path.join(root, 'refs', 'refs.json'), null); return r && { photos: r.photos.length, texts: r.texts.map((x) => x.name), skipped: r.skipped } })() }
}
// tokens a deck job used, from TRACE's own call log (numbers the CLI reported)
function usageFor(ids) {
  // fresh = tokens that are not cache re-reads. Codex counts its cached prompt inside input_tokens (about 70k on every
  // call); Claude reports cache reads apart from input. Per-job limits use fresh, or one Codex call would fill them.
  const u = { calls: ids.length, input: 0, output: 0, cacheRead: 0, total: 0, fresh: 0, reported: true }
  for (const id of ids) {
    const c = get(`SELECT provider, input_tokens, output_tokens, cache_read FROM calls WHERE id=?`, id)
    if (!c || c.input_tokens == null) { u.reported = false; continue }
    u.input += c.input_tokens; u.output += c.output_tokens || 0; u.cacheRead += c.cache_read || 0
    u.fresh += (c.provider === 'codex' ? Math.max(0, c.input_tokens - (c.cache_read || 0)) : c.input_tokens) + (c.output_tokens || 0)
  }
  u.total = u.input + u.output
  return u
}
const deckJobs = makeDeckJobs({ decksDir: DECKS_DIR, runAI, usageFor: (ids) => usageFor(ids), safeName })
setTimeout(() => { recoverCalls(); deckJobs.recover(); for (const x of styleList()) if (x.status === 'running') styleMeta(x.id, { status: 'error', error: 'TRACE 重新啟動時還沒分析完，按「重試」再分析一次。' }) }, 0)
// ---------- videos (finished MP4s: imported now, generated later) ----------
const VIDEOS_DIR = path.join(DATA_DIR, 'videos')
fs.mkdirSync(VIDEOS_DIR, { recursive: true })
const insideVideos = (...parts) => { const f = path.resolve(VIDEOS_DIR, ...parts); return f.startsWith(VIDEOS_DIR + path.sep) ? f : null }
function videoList() {
  return fs.readdirSync(VIDEOS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => {
    let m = {}; try { m = JSON.parse(fs.readFileSync(path.join(VIDEOS_DIR, e.name, 'meta.json'), 'utf8')) } catch {}
    const has = (f) => fs.existsSync(path.join(VIDEOS_DIR, e.name, f))
    return has('video.mp4') && (!m.job || m.job.status === 'ready') ? { id: e.name, title: m.title || e.name, style: m.style || '', duration: m.duration ?? null, width: m.width ?? null, height: m.height ?? null,
      size: m.size ?? null, source: m.source || 'imported', note: m.note || '', addedAt: m.addedAt || null, poster: has('poster.jpg'), redo: !!m.job?.brief } : null
  }).filter(Boolean).sort((a, b) => String(b.addedAt || '').localeCompare(String(a.addedAt || '')))
}
// probe length/size and grab a poster frame with the local ffmpeg (if it is installed)
async function probeVideo(dir) {
  const run = (cmd, args) => new Promise((ok) => { const c = spawnProc(cmd, args, { windowsHide: true }); let out = ''; c.stdout.on('data', (d) => (out += d)); c.on('close', (code) => ok({ code, out })); c.on('error', () => ok({ code: -1, out: '' })) })
  const f = path.join(dir, 'video.mp4')
  const p = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', f])
  let info = {}; try { const j = JSON.parse(p.out); info = { duration: Number(j.format?.duration) || null, width: j.streams?.[0]?.width || null, height: j.streams?.[0]?.height || null } } catch {}
  await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.min(3, (info.duration || 2) / 2)), '-i', f, '-frames:v', '1', '-vf', 'scale=640:-2', path.join(dir, 'poster.jpg')])
  return info
}
// ---------- skill book: every skill on this PC, what it is for, and where it was used ----------
const PROJECT_DIR = process.env.TRACE_PROJECT_DIR || path.join(ROOT, '..', '..') // code, rules, skills and docs
const MY_DIR = myDir()
const SKILL_SOURCES = [
  { dir: path.join(PROJECT_DIR, '.agents', 'skills'), where: '專案（Claude 和 Codex 共用）', archived: false },
  { dir: path.join(os.homedir(), '.claude', 'skills'), where: '這台電腦的 Claude', archived: false },
  { dir: path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'skills'), where: '這台電腦的 Codex', archived: false },
  ...pluginSkillDirs(),
  { dir: path.join(PROJECT_DIR, 'docs', 'guild', 'archived-skills'), where: '封存（WorkNest 時期）', archived: true },
]
// skills that come inside Claude Code plugins (listed in ~/.claude/plugins/installed_plugins.json)
function pluginSkillDirs() {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', 'plugins', 'installed_plugins.json'), 'utf8'))
    return Object.entries(j.plugins || {}).flatMap(([name, list]) => (list || []).map((p) => ({ dir: path.join(p.installPath, 'skills'), where: `Claude 外掛：${name.split('@')[0]}`, archived: false })))
  } catch { return [] }
}
const ARCHIVE_DIR = path.join(MY_DIR, '4_做好的作品')
// Chinese intros the AI wrote on this computer for skills that have no built-in one (written only when the user asks)
const LOCAL_INTROS_FILE = path.join(DATA_DIR, 'skill-intros.local.json')
const localIntros = () => { try { return JSON.parse(fs.readFileSync(LOCAL_INTROS_FILE, 'utf8')) } catch { return {} } }
const SKILL_DOCS_DIR = path.join(DATA_DIR, 'skill-docs')
const stripFront = (md) => md.replace(/^---[\s\S]*?\n---\s*/, '') // drop the name/description header block
const INTROS = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'skill-intros.json'), 'utf8')) } catch { return {} } })()
// English versions of the built-in intros, shown when the interface is in English
const INTROS_EN = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'skill-intros.en.json'), 'utf8')) } catch { return {} } })()
let skillCache = null
function frontDescription(md) {
  const m = md.match(/^---\s*\n([\s\S]*?)\n---/); if (!m) return ''
  const line = m[1].split('\n').find((l) => l.startsWith('description:')) || ''
  return line.slice(12).trim().replace(/^["']|["']$/g, '')
}
function skillBook() {
  if (skillCache && Date.now() - skillCache.at < 60000) return skillCache.list
  // evidence of use: case notes, plans and learnings that name the skill
  const docs = []
  const addDocs = (dir, label) => { try { for (const f of fs.readdirSync(dir)) { const full = path.join(dir, f); if (fs.statSync(full).isDirectory()) { for (const g of fs.readdirSync(full)) if (g.endsWith('.md')) docs.push({ label: label(f), text: fs.readFileSync(path.join(full, g), 'utf8') }) } else if (f.endsWith('.md')) docs.push({ label: label(f), text: fs.readFileSync(full, 'utf8') }) } } catch {} }
  addDocs(path.join(MY_DIR, '5_製作筆記'), (f) => f) // case notes = real use; plans and rules are not counted
  const seen = new Set(), list = []
  for (const src of SKILL_SOURCES) {
    let names = []; try { names = fs.readdirSync(src.dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) } catch {}
    for (const name of names) {
      const file = path.join(src.dir, name, 'SKILL.md')
      if (seen.has(name) || !fs.existsSync(file)) continue
      seen.add(name)
      const md = fs.readFileSync(file, 'utf8')
      const used = [...new Set(docs.filter((d) => d.text.includes(name)).map((d) => d.label))].slice(0, 8)
      const local = localIntros()[name], intro = INTROS[name] || local || {}
      list.push({ name, where: src.where, folder: path.join(src.dir, name), aiIntro: !INTROS[name] && !!local, isNew: !INTROS[name] && !local && !src.archived,
        translated: fs.existsSync(path.join(SKILL_DOCS_DIR, name + '.zh-TW.md')), zh: intro.zh || name, cat: intro.cat || (src.archived ? '封存' : '其他'), what: intro.what || '', use: intro.use || [], try: intro.try || '', en: INTROS[name] ? INTROS_EN[name] || null : null,
        description: frontDescription(md), used, status: src.archived ? 'archived' : used.length ? 'used' : 'unused', hasScripts: fs.existsSync(path.join(src.dir, name, 'scripts')) })
    }
  }
  skillCache = { at: Date.now(), list }
  return list
}
// ---------- learned video styles: analysed on this PC ----------
const STYLES_DIR = path.join(DATA_DIR, 'styles')
fs.mkdirSync(STYLES_DIR, { recursive: true })
const insideStyles = (...parts) => { const f = path.resolve(STYLES_DIR, ...parts); return f.startsWith(STYLES_DIR + path.sep) ? f : null }
const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }
const styleMeta = (id, patch) => { const f = path.join(STYLES_DIR, id, 'meta.json'); const m = { ...readJ(f, {}), ...(patch || {}) }; if (patch) fs.writeFileSync(f, JSON.stringify(m, null, 2)); return m }
let styleRunning = null
const techniques = makeTechniques({ dataDir: DATA_DIR })
// a newly learned style gets the closest renderer TRACE has, chosen from what was measured, so it can be used at once;
// its own techniques then shape the script through the recipe card
const KIND_METHOD = { stage: '一句一畫面講解', promo: '節拍卡點宣傳', news: '直式資訊解說', host: '主持人卡片' }
function guessKind(st) {
  const f = st?.facts || {}, ids = (st?.techniques || []).map((t) => t.id)
  if (f.orientation !== '直式') return 'stage'
  if (!f.lines || (f.speechRatio ?? 0) < 0.25) return 'promo' // little or no talking: a beat-cut promo
  return ids.includes('title-bar') || ids.includes('pop-in') ? 'news' : 'host'
}
// styles learned before the 招式庫 existed kept only their measured numbers: rebuild the techniques those numbers
// prove (the same rules breakdown.py uses), so nothing has to be guessed or re-analysed
function techFromFacts(f = {}) {
  const t = []
  if (f.cuts && f.duration) { const avg = Math.round((f.duration / (f.cuts + 1)) * 100) / 100
    t.push({ id: 'hard-cut', name: avg < 6 ? '硬切換畫面' : '少量硬切', kind: 'visual', sure: 'measured', what: `整個畫面直接換掉，平均 ${avg} 秒一次（共 ${f.cuts} 次）。`, params: { avgShot: avg }, at: (f.cutTimes || []).slice(0, 12).map((x) => Math.round(x * 100) / 100) }) }
  if (f.charsPerSec && f.avgLine) t.push({ id: 'voice-pace', name: f.charsPerSec > 5.8 ? '快節奏口白' : '口白節奏', kind: 'sound', sure: 'measured', what: `旁白每秒約 ${f.charsPerSec} 個字，每句約 ${f.avgLine} 秒。`, params: { charsPerSec: f.charsPerSec, avgLine: f.avgLine, speechRatio: f.speechRatio }, at: [] })
  if (f.tempoGuess && !f.lines) t.push({ id: 'beat-tempo', name: '跟著拍子剪', kind: 'sound', sure: 'measured', what: `量到的節拍約 ${Math.round(f.tempoGuess)} BPM，沒有旁白，畫面跟著拍子換。`, params: { bpm: f.tempoGuess }, at: [] })
  return t
}
const absorbStyle = (id) => { try {
  const m = styleMeta(id), st = readJ(path.join(STYLES_DIR, id, 'style.json'))
  if (st && !m.kind) { const k = guessKind(st); styleMeta(id, { kind: k, method: `${m.title || id}（${KIND_METHOD[k]}底子）`, kindGuessed: true }) }
  const kind = styleMeta(id).kind || null
  const full = st ? { ...st, techniques: st.techniques?.length ? st.techniques : techFromFacts(st.facts) } : { techniques: [] }
  techniques.absorb(id, m.title || id, full, kind)
} catch { /* the style itself is fine */ } }
// start-up: built-in rules become cards, and every learned style (old ones included) is on its cut's card. This PC only, no AI.
setTimeout(() => { try { techniques.seed(); for (const e of fs.readdirSync(STYLES_DIR, { withFileTypes: true })) if (e.isDirectory()) absorbStyle(e.name) } catch { /* no styles yet */ } }, 0)
// the rhythm a cut's videos are checked against: the measured line length of the styles learned for that cut
function targetFor(kind) {
  const cut = cutOf(kind), vals = []
  try { for (const e of fs.readdirSync(STYLES_DIR, { withFileTypes: true })) { if (!e.isDirectory()) continue
    const m = styleMeta(e.name); if (!m.kind || cutOf(m.kind) !== cut) continue
    const f = readJ(path.join(STYLES_DIR, e.name, 'style.json'))?.facts; if (f?.avgLine > 0) vals.push(f.avgLine) } } catch {}
  return vals.length ? { avgLine: vals.reduce((a, b) => a + b, 0) / vals.length } : null
}
function styleList() {
  return fs.readdirSync(STYLES_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => {
    const d = path.join(STYLES_DIR, e.name), m = styleMeta(e.name), st = readJ(path.join(d, 'style.json'))
    return { id: e.name, title: m.title || e.name, status: m.status || 'ready', step: m.step || null, error: m.error || null, addedAt: m.addedAt || null,
      facts: st?.facts ? { ...st.facts, transcript: undefined, cutTimes: undefined } : null, transcript: st?.facts?.transcript || [], rhythm: st?.rhythm || [], unknown: st?.unknown || [],
      sheet: fs.existsSync(path.join(d, 'sheet.jpg')), method: m.method || null, kind: m.kind || null, demo: m.demo || null, demoVideo: m.demoVideo && fs.existsSync(insideVideos(m.demoVideo, 'video.mp4') || '') ? m.demoVideo : null, demoPoster: !!m.demoVideo && fs.existsSync(insideVideos(m.demoVideo, 'poster.jpg') || ''), fromVideo: m.fromVideo || null, techniques: st?.techniques || [], tracks: st?.tracks || null, kindGuessed: !!m.kindGuessed }
  }).sort((a, b) => String(b.addedAt || '').localeCompare(String(a.addedAt || '')))
}
function analyzeStyle(id, then) {
  styleRunning = id
  styleMeta(id, { status: 'running', step: '開始分析', error: null })
  const c = spawnProc('python', [path.join(ROOT, 'video', 'analyze_style.py'), path.join(STYLES_DIR, id)], { windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
  let err = ''
  c.stdout.on('data', (d) => { for (const l of String(d).split('\n')) if (l.startsWith('STEP ')) styleMeta(id, { step: l.slice(5).trim() }) })
  c.stderr.on('data', (d) => { err = (err + d).slice(-1500) })
  c.on('error', () => { styleRunning = null; styleMeta(id, { status: 'error', error: '這台電腦找不到 Python，沒辦法分析影片。' }) })
  c.on('close', (code) => { styleRunning = null; if (code === 0 && fs.existsSync(path.join(STYLES_DIR, id, 'style.json'))) { styleMeta(id, { status: 'ready', step: '完成' }); absorbStyle(id); then?.() } else styleMeta(id, { status: 'error', error: '分析失敗：' + (err.trim().split('\n').pop() || `代碼 ${code}`) }) })
}
// ---------- what this computer can do (so a school PC shows clearly which features work) ----------
let envCache = null
async function envCheck(force = false) {
  if (envCache && !force && Date.now() - envCache.at < 60000) return envCache.out
  const run = (cmd, args) => new Promise((ok) => { const c = spawnProc(cmd, args, { windowsHide: true }); let out = ''; c.stdout?.on('data', (d) => (out += d)); c.stderr?.on('data', (d) => (out += d)); c.on('close', (code) => ok({ ok: code === 0, out: out.trim() })); c.on('error', () => ok({ ok: false, out: '' })) })
  const nodeOk = Number(process.versions.node.split('.')[0]) >= 23 || (Number(process.versions.node.split('.')[0]) === 22 && Number(process.versions.node.split('.')[1]) >= 5)
  const ff = await run('ffmpeg', ['-version'])
  const py = await run('python', ['-c', 'import sys;print(sys.version.split()[0])'])
  const mods = py.ok ? await run('python', ['-c', "import importlib.util as u;print(','.join(m for m in ['faster_whisper','librosa','PIL'] if u.find_spec(m)))"]) : { out: '' }
  const have = new Set(mods.out.split(',').filter(Boolean))
  const gpu = await run('nvidia-smi', ['--query-gpu=name', '--format=csv,noheader'])
  const ttsDir = process.env.TRACE_TTS_DIR || 'C:/AI/tools/qwen-tts'
  const tts = fs.existsSync(path.join(ttsDir, 'venv', 'Scripts', 'python.exe')) && fs.existsSync(path.join(ttsDir, 'models'))
  const aceDir = process.env.TRACE_ACE_DIR || 'C:/AI/tools/ace-step'
  const ace = fs.existsSync(path.join(aceDir, '.venv', 'Scripts', 'python.exe')) && fs.existsSync(path.join(aceDir, 'checkpoints'))
  const { findBrowser } = await import('./deck/qa.mjs')
  const prov = await detect(force) // 重新檢查 must also look at the AI tools again, not an old answer
  const tools = [
    { id: 'node', label: 'Node.js', ok: nodeOk, detail: process.version, need: '需要 22.5 以上（內建資料庫）' },
    { id: 'claude', label: 'Claude CLI', ok: !!(prov.claude?.installed && prov.claude?.loggedIn), detail: prov.claude?.installed ? (prov.claude.loggedIn ? '已登入' : '沒有登入') : '沒有安裝' },
    { id: 'codex', label: 'Codex CLI', ok: !!(prov.codex?.installed && prov.codex?.loggedIn), detail: prov.codex?.installed ? (prov.codex.loggedIn ? '已登入' : '沒有登入') : '沒有安裝', optional: true },
    { id: 'browser', label: 'Chrome 或 Edge', ok: !!findBrowser(), detail: findBrowser() ? path.basename(findBrowser()) : '找不到' },
    { id: 'ffmpeg', label: 'ffmpeg', ok: ff.ok, detail: ff.ok ? (ff.out.split('\n')[0].match(/version (\S+)/)?.[1] || '有') : '沒有安裝' },
    { id: 'python', label: 'Python', ok: py.ok, detail: py.ok ? py.out : '沒有安裝' },
    { id: 'whisper', label: '語音辨識（faster-whisper）', ok: have.has('faster_whisper'), detail: have.has('faster_whisper') ? '有' : '沒有' },
    { id: 'gpu', label: 'NVIDIA 顯示卡', ok: gpu.ok, detail: gpu.ok ? gpu.out.split('\n')[0] : '沒有偵測到', optional: true },
    { id: 'tts', label: '你的聲音模型（Qwen3-TTS）', ok: tts, detail: tts ? ttsDir : '這台電腦沒有', optional: true },
    { id: 'ace', label: 'AI 作曲模型（ACE-Step 1.5）', ok: ace, detail: ace ? aceDir : '這台電腦沒有', optional: true },
  ]
  const t = Object.fromEntries(tools.map((x) => [x.id, x.ok]))
  const features = [
    { name: '開啟 TRACE、看成果、Skill 圖鑑', ok: t.node, why: t.node ? '' : '需要 Node.js 22.5 以上' },
    { name: '做簡報（AI 寫內容、套用風格）', ok: t.node && (t.claude || t.codex), why: t.claude || t.codex ? '' : '需要登入 Claude 或 Codex' },
    { name: '簡報逐頁檢查', ok: t.browser, why: t.browser ? '' : '需要 Chrome 或 Edge；沒有的話簡報照樣做得出來，只是不會自動檢查' },
    { name: '影片縮圖與長度', ok: t.ffmpeg, why: t.ffmpeg ? '' : '需要 ffmpeg' },
    { name: '學這支片的風格（本機分析）', ok: t.ffmpeg && t.python, why: !t.ffmpeg ? '需要 ffmpeg' : !t.python ? '需要 Python' : (!t.whisper ? '可以用，但沒有語音辨識，口白節奏會顯示「不知道」' : '') },
    { name: '用你的聲音旁白（做影片用）', ok: t.gpu && t.tts, why: t.gpu && t.tts ? '' : '需要 NVIDIA 顯示卡和家裡電腦的聲音模型，學校電腦通常沒有' },
  ]
  const out = { tools, features, at: new Date().toISOString() }
  envCache = { at: Date.now(), out }
  return out
}
const saveDeckMeta = (id, patch) => {
  const f = insideDecks(id, 'trace-deck.json'); let meta = {}
  try { meta = JSON.parse(fs.readFileSync(f, 'utf8')) } catch {}
  fs.writeFileSync(f, JSON.stringify({ ...meta, ...patch }, null, 2))
}

async function pptxText(file) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file))
  const slides = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => Number(a.match(/\d+/g).pop()) - Number(b.match(/\d+/g).pop()))
  const out = []
  for (const [i, n] of slides.entries()) {
    const xml = await zip.file(n).async('string')
    const texts = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]).filter(Boolean)
    out.push(`第 ${i + 1} 頁：${texts.join(' / ') || '（沒有文字）'}`)
  }
  return out.join('\n')
}

import { ANALYZE, APP_FACTS, APP_GUIDE, GO_KEYS, CHAT_LIMITS, CHAT_PERSONA, CREATE, PERSONA, REQUIREMENTS } from './prompts.mjs'
import { OUTLINE, PLAIN_OUTLINE, cleanOutline, extraFacts, likedCard, skeletonKey } from './story.mjs'
const ANALYZE_VERSION = crypto.createHash('sha256').update(ANALYZE.toString() + PERSONA).digest('hex').slice(0, 12) // prompt changes invalidate the cache

// ---------- routes ----------
const routes = []
const route = (method, pattern, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn })

route('GET', '/api/state', async () => ({
  settings: getSettings(), today: todayTokens(), running: runningTask(), waiting: waitingTasks(), dataDir: DATA_DIR,
  counts: (() => {
    const c = get(`SELECT (SELECT COUNT(*) FROM refs WHERE deleted=0) refs, (SELECT COUNT(*) FROM knowledge) knowledge, (SELECT COUNT(*) FROM projects) projects, (SELECT COUNT(*) FROM outputs) outputs`)
    const decks = fs.readdirSync(DECKS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(DECKS_DIR, e.name, 'final'))).length
    return { ...c, texts: c.outputs, decks, videos: videoList().length, outputs: c.outputs + decks + videoList().length, skills: skillBook().filter((x) => !x.archived).length, tools: toolJobs.list().filter((x) => x.status === 'ready').length }
  })(),
}))
route('GET', '/api/providers', async (req, p, url) => detect(url.searchParams.has('refresh')))
route('GET', '/api/local-ai', async () => ollamaStatus())
route('POST', '/api/providers/:id/login', async (req, p) => { // the CLI's own sign-in window; TRACE never sees the password
  const cmd = { claude: 'claude auth login', codex: 'codex login' }[p.id]
  if (!cmd) return { ok: false, error: '不認得的服務。' }
  fs.mkdirSync(LOCAL_DIR, { recursive: true })
  const bat = path.join(LOCAL_DIR, `login-${p.id}.cmd`)
  fs.writeFileSync(bat, `@echo off\r\nchcp 65001 >nul\r\ntitle TRACE 登入\r\necho 在這個視窗照指示登入。登入好之後關掉視窗，回到 TRACE 按「重新檢查」。\r\necho.\r\ncall ${cmd}\r\npause\r\n`, 'utf8')
  spawnProc('cmd', ['/c', 'start', '""', bat], { detached: true, stdio: 'ignore', windowsHide: false }).unref()
  return { ok: true }
})
route('PUT', '/api/settings', async (req) => setSettings(await json(req)))
route('GET', '/api/ledger', async () => ledger(300))
route('GET', '/api/today', async () => {
  const d = today()
  return {
    tokens: todayTokens(),
    byProvider: all(`SELECT provider, COUNT(*) n, COALESCE(SUM(input_tokens),0) i, COALESCE(SUM(output_tokens),0) o FROM calls WHERE substr(created_at,1,10)=? GROUP BY provider`, d),
    errors: all(`SELECT task, provider, status, error, created_at FROM calls WHERE substr(created_at,1,10)=? AND status NOT IN ('ok','cached','running') ORDER BY id DESC`, d),
    flagged: all(`SELECT task, provider, flags, created_at FROM calls WHERE substr(created_at,1,10)=? AND flags NOT IN ('[]','') ORDER BY id DESC`, d),
    outputs: all(`SELECT id, title, kind, created_at FROM outputs WHERE substr(created_at,1,10)=? ORDER BY id DESC`, d),
    refs: all(`SELECT id, name, type FROM refs WHERE substr(added_at,1,10)=? AND deleted=0`, d),
    knowledge: all(`SELECT id, title FROM knowledge WHERE substr(created_at,1,10)=?`, d),
    decks: fs.readdirSync(DECKS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => ({ id: e.name, m: readJ(path.join(DECKS_DIR, e.name, 'trace-deck.json'), {}) }))
      .filter((x) => fs.existsSync(path.join(DECKS_DIR, x.id, 'final')) && new Date(x.m.qa?.at || x.m.pickedAt || x.m.addedAt || 0).toLocaleDateString('sv-SE') === d).map((x) => ({ id: x.id, title: x.m.title || x.id })),
    videos: videoList().filter((v) => v.addedAt && new Date(v.addedAt).toLocaleDateString('sv-SE') === d).map((v) => ({ id: v.id, title: v.title })),
  }
})

// chat with TRACE: one row per message, grouped into conversations; file commands are answered locally (see chat.mjs)
const chatItems = () => [
  ...videoList().map((v) => ({ kind: 'videos', id: v.id, title: v.title })),
  ...fs.readdirSync(DECKS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => ({ kind: 'decks', id: e.name, title: readJ(path.join(DECKS_DIR, e.name, 'trace-deck.json'), {}).title || e.name })),
  ...styleList().map((x) => ({ kind: 'styles', id: x.id, title: x.method || x.ai?.name || x.title })), // the technique, never the source video's name
  ...all(`SELECT id, name title FROM refs WHERE deleted=0`).map((r) => ({ kind: 'refs', ...r })),
  ...all(`SELECT id, title FROM outputs`).map((r) => ({ kind: 'outputs', ...r })),
  ...archiveList(ARCHIVE_DIR).groups.flatMap((g) => g.files.map((x) => ({ kind: 'archive', as: x.kind === 'video' ? 'videos' : x.kind === 'doc' || x.kind === 'pdf' ? 'outputs' : 'decks', id: x.path, title: `${g.name}／${x.name}` }))),
]
// file actions on desktop / documents / downloads: planned from the AI's request, run only from the card's button
const fileOps = makeFileOps({ protectedPaths: [PROJECT_DIR, MY_DIR, path.join(ROOT, '..', '..'), DATA_DIR, LOCAL_DIR] })
const planView = (p) => p && { status: p.status, error: p.error || null, steps: (p.steps || []).map((s) => s.view), found: (p.found || []).map((x) => x.show),
  canUndo: ['done', 'partial'].includes(p.status) && (p.steps || []).slice(0, p.done).some((s) => s.op !== 'delete') }
const fileRequest = (text) => { // the AI's whole reply is the JSON request (a code fence around it is tolerated)
  const t = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
  if (!t.startsWith('{') || !t.includes('"actions"')) return null
  try { return JSON.parse(t).actions || null } catch { return null }
}
route('POST', '/api/chat/plan', async (req) => {
  const { id, action, index } = await json(req)
  const row = get(`SELECT plan FROM chat WHERE id=?`, Number(id))
  if (!row?.plan) return { ok: false, error: '找不到這張卡片。' }
  const p = JSON.parse(row.plan)
  if (action === 'reveal') {
    const item = p.found?.[Number(index)]
    if (!item || !fs.existsSync(item.full)) return { ok: false, error: '找不到，可能已經搬走了。' }
    fileOps.check(item.full)
    spawnProc('explorer.exe', [`/select,"${item.full}"`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref()
    return { ok: true }
  }
  const r = action === 'run' ? fileOps.execute(p) : action === 'undo' ? fileOps.undo(p)
    : action === 'cancel' && p.status === 'waiting' ? { plan: { ...p, status: 'cancelled' } } : { plan: p, error: '這張卡片已經處理過了。' }
  run(`UPDATE chat SET plan=? WHERE id=?`, JSON.stringify(r.plan), Number(id))
  return { ok: !r.error, error: r.error || null }
})
route('GET', '/api/chat', async (req, p, url) => {
  const conv = Number(url.searchParams.get('conv')) || get(`SELECT conv FROM chat ORDER BY id DESC LIMIT 1`)?.conv || 1
  const rows = all(`SELECT * FROM chat WHERE conv=? ORDER BY id DESC LIMIT 200`, conv).reverse()
  const live = rows.some((r) => r.items) ? new Set(chatItems().map((x) => `${x.kind}:${x.id}`)) : null
  return rows.map((r) => ({ ...r, plan: r.plan ? planView(JSON.parse(r.plan)) : null, items: r.items ? JSON.parse(r.items).map((x) => ({ ...x, gone: !live.has(`${x.kind}:${x.id}`) })) : null }))
})
route('GET', '/api/chat/convs', async () => all(`SELECT conv, MIN(created_at) started, MAX(created_at) last, (SELECT text FROM chat f WHERE f.conv=c.conv AND f.role='user' ORDER BY id LIMIT 1) title FROM chat c GROUP BY conv ORDER BY MAX(id) DESC`))
route('POST', '/api/chat', async (req) => {
  const { message, conv: wanted, test } = await json(req) // test: the settings page's 連線測試 of the main AI
  if (!message?.trim()) return { ok: false, error: '請先輸入想說的話。' }
  const conv = wanted === 'new' ? (get(`SELECT MAX(conv) n FROM chat`)?.n || 0) + 1 : Number(wanted) || get(`SELECT conv FROM chat ORDER BY id DESC LIMIT 1`)?.conv || 1
  run(`INSERT INTO chat(role, text, conv) VALUES('user', ?, ?)`, message, conv)
  // 「我想做簡報」「怎麼錄音」: answered here and the screen opens (no AI call)
  const intent = routeIntent(message)
  if (intent) {
    run(`INSERT INTO chat(role, text, conv) VALUES('trace', ?, ?)`, intent.text, conv)
    return { ok: true, text: intent.text, conv, go: intent.go, local: true }
  }
  const cmd = /桌面|下載|資料夾|我的文件|文件裡|電腦/.test(message) ? null : parseFileCommand(message)
  const local = cmd && fileReply(cmd, chatItems())
  if (local) {
    run(`INSERT INTO chat(role, text, conv, items) VALUES('trace', ?, ?, ?)`, local.text, conv, JSON.stringify(local.items))
    return { ok: true, text: local.text, conv, local: true }
  }
  const hist = all(`SELECT role, text FROM chat WHERE conv=? ORDER BY id DESC LIMIT 20`, conv).reverse().map((m) => `${m.role === 'user' ? '使用者' : 'TRACE'}：${m.text}`).join('\n')
  // chat always runs on this PC's AI (Ollama), so it keeps working when a Claude/Codex plan or free quota runs out (user's decision, 2026-12-04);
  // only the settings page's connection test (test: true) talks to the main AI. The local AI fills in a fixed form (localchat.mjs)
  const onPC = !test
  const fixed = onPC && (localFileIntent(message) || localMkdir(message)) // clear 「桌面有哪些檔案」「整理下載」 requests become the card without the model
  if (fixed) {
    const out = fileOps.plan(fixed)
    run(`INSERT INTO chat(role, text, conv, plan) VALUES('trace', ?, ?, ?)`, out.text, conv, out.plan ? JSON.stringify(out.plan) : null)
    return { ok: true, text: out.text, conv, local: true }
  }
  const rules = `${CHAT_PERSONA}\n${CHAT_LIMITS}\n${APP_FACTS}\n${APP_GUIDE}\n${FILE_PROMPT}`
  const r = onPC
    ? await runAI({ task: '聊天', provider: 'ollama', system: `${rules}\n${LOCAL_RULES}`, format: LOCAL_SCHEMA, prompt: `以下是最近的對話，請以 TRACE 的身分回覆最後一句，只輸出 JSON。\n${hist}` })
    : await runAI({ task: '聊天', prompt: `${rules}\n以下是最近的對話，請以 TRACE 的身分回覆最後一句。\n${hist}\nTRACE：` })
  let go = null, actions = null
  if (!r.ok && onPC) r.error = `聊天固定用這台電腦的本機 AI（Ollama），現在連不上：${r.error}　請到「帳號與設定 → 資源包與搬家」裝好「本機聊天包」，或把 Ollama 打開。`
  if (r.ok && onPC) ({ text: r.text, go, actions } = readLocalReply(r.text))
  else if (r.ok) { // 「<go>decks</go>」 asks the app to open that screen; only known keys, and the tag is never shown
    go = [...r.text.matchAll(/<go>\s*([\w-]+)\s*<\/go>/g)].map((m) => m[1]).find((k) => GO_KEYS.includes(k)) || null
    r.text = r.text.replace(/<go>[\s\S]*?<\/go>/g, '').trim() || '好，幫你打開了。'
  }
  if (r.ok && !onPC) actions = fileRequest(r.text)
  if (actions) {
    const out = fileOps.plan(actions)
    run(`INSERT INTO chat(role, text, call_id, conv, plan) VALUES('trace', ?, ?, ?, ?)`, out.text, r.callId, conv, out.plan ? JSON.stringify(out.plan) : null)
    return { ...r, text: out.text, conv, go }
  }
  if (r.ok) run(`INSERT INTO chat(role, text, call_id, conv) VALUES('trace', ?, ?, ?)`, r.text, r.callId, conv)
  else run(`INSERT INTO chat(role, text, conv) VALUES('trace', ?, ?)`, `（沒有回覆成功）${r.error}`, conv)
  return { ...r, conv, go }
})
route('POST', '/api/chat/reveal', async (req) => { // show one listed item in File Explorer
  const { kind, id } = await json(req)
  const item = chatItems().find((x) => x.kind === kind && x.id === String(id))
  if (!item) return { ok: false, error: '找不到，可能已經刪掉了。' }
  const ref = kind === 'refs' ? get(`SELECT stored FROM refs WHERE id=?`, id) : null
  const target = kind === 'videos' ? insideVideos(item.id, 'video.mp4') : kind === 'decks' ? path.join(DECKS_DIR, item.id) : kind === 'styles' ? insideStyles(item.id)
    : kind === 'refs' ? path.join(FILES_DIR, ref.stored) : kind === 'archive' ? path.resolve(ARCHIVE_DIR, item.id) : null
  if (!target || !fs.existsSync(target)) return { ok: false, error: '這個項目沒有可以打開的檔案。' }
  spawnProc('explorer.exe', [`/select,"${target}"`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref()
  return { ok: true }
})

// projects
route('GET', '/api/projects', async () => all(`SELECT p.*, (SELECT COUNT(*) FROM outputs o WHERE o.project_id=p.id) outputs, (SELECT COUNT(*) FROM refs r WHERE r.project_id=p.id AND r.deleted=0) refs FROM projects p ORDER BY updated_at DESC`))
route('POST', '/api/projects', async (req) => { const b = await json(req); if (!b.name?.trim()) return { ok: false, error: '請輸入專案名稱。' }; const i = run(`INSERT INTO projects(name, description) VALUES(?,?)`, b.name.trim(), b.description || ''); return { ok: true, id: Number(i.lastInsertRowid) } })
route('PUT', '/api/projects/:id', async (req, p) => { const b = await json(req); run(`UPDATE projects SET name=COALESCE(?,name), description=COALESCE(?,description), status=COALESCE(?,status), updated_at=datetime('now','localtime') WHERE id=?`, b.name ?? null, b.description ?? null, b.status ?? null, p.id); return { ok: true } })
route('DELETE', '/api/projects/:id', async (req, p) => { run(`UPDATE refs SET project_id=NULL WHERE project_id=?`, p.id); run(`UPDATE outputs SET project_id=NULL WHERE project_id=?`, p.id); run(`DELETE FROM projects WHERE id=?`, p.id); return { ok: true } })

// reference library
route('GET', '/api/refs', async () => all(`SELECT id, name, type, size, project_id, analyzed_at, added_at, analysis IS NOT NULL analyzed FROM refs WHERE deleted=0 ORDER BY id DESC`))
route('GET', '/api/refs/:id', async (req, p) => { const r = get(`SELECT * FROM refs WHERE id=?`, p.id); if (r?.analysis) r.analysis = JSON.parse(r.analysis); return r })
route('POST', '/api/refs/upload', async (req) => {
  const name = decodeURIComponent(req.headers['x-filename'] || 'file')
  const buf = await readBody(req)
  const hash = crypto.createHash('sha256').update(buf).digest('hex')
  const dup = get(`SELECT id, name, deleted FROM refs WHERE hash=?`, hash)
  if (dup && !dup.deleted) return { ok: true, duplicate: true, id: dup.id, message: `「${dup.name}」已經在參考庫裡了。` }
  const ext = path.extname(name).toLowerCase()
  const stored = hash.slice(0, 16) + ext
  fs.writeFileSync(path.join(FILES_DIR, stored), buf)
  if (dup) { run(`UPDATE refs SET deleted=0, name=?, stored=? WHERE id=?`, name, stored, dup.id); return { ok: true, id: dup.id } }
  const projectId = Number(req.headers['x-project']) || null
  const i = run(`INSERT INTO refs(name, type, stored, hash, size, project_id) VALUES(?,?,?,?,?,?)`, name, TYPE_OF(ext), stored, hash, buf.length, projectId)
  return { ok: true, id: Number(i.lastInsertRowid) }
})
route('PUT', '/api/refs/:id', async (req, p) => { const b = await json(req); run(`UPDATE refs SET project_id=? WHERE id=?`, b.project_id || null, p.id); return { ok: true } })
route('DELETE', '/api/refs/:id', async (req, p) => {
  const r = get(`SELECT stored FROM refs WHERE id=?`, p.id)
  if (r && fs.existsSync(path.join(FILES_DIR, r.stored))) await recycle(path.join(FILES_DIR, r.stored)) // the UI asks first
  run(`UPDATE refs SET deleted=1 WHERE id=?`, p.id); return { ok: true }
})
route('POST', '/api/refs/:id/analyze', async (req, p) => {
  const b = await json(req)
  if (!b.consent) return { ok: false, error: '需要你同意才會把檔案交給雲端 AI。' }
  const r = get(`SELECT * FROM refs WHERE id=?`, p.id)
  if (!r) return { ok: false, error: '找不到這個檔案。' }
  const file = path.join(FILES_DIR, r.stored)
  let prompt, readDirs = []
  if (r.type === 'image' || r.type === 'pdf') {
    prompt = ANALYZE(`請先用 Read 工具讀取這個檔案：${file}（原始檔名：${r.name}）。`, r.type === 'pdf' ? '頁碼' : '圖片區域，例如左上、中央、右下')
    readDirs = [FILES_DIR]
  } else if (r.type === 'pptx') {
    prompt = ANALYZE(`這是一份簡報「${r.name}」，以下是每一頁擷取出的文字（TRACE 目前只擷取文字，還不能看到版面圖片）：\n${(await pptxText(file)).slice(0, 20000)}`, '頁碼')
  } else if (r.type === 'text') {
    prompt = ANALYZE(`這是一份文件「${r.name}」的內容：\n${fs.readFileSync(file, 'utf8').slice(0, 20000)}`, '段落')
  } else return { ok: false, error: '這種檔案格式目前還不能分析（支援圖片、PDF、PPTX、文字）。' }
  // same file content + same AI + same model + same prompt = same answer: reuse it instead of calling the AI again
  const st = getSettings(), prov = b.provider || st.provider || 'claude'
  const model = st[`model_${prov}_analyze`] || st['model_' + prov] || ''
  const key = crypto.createHash('sha256').update([r.hash, prov, model, ANALYZE_VERSION].join('|')).digest('hex')
  const hit = !b.force && get(`SELECT * FROM analysis_cache WHERE key=?`, key)
  if (hit) {
    const info = run(`INSERT INTO calls(task, provider, model, input_tokens, output_tokens, cache_read, status, files, flags) VALUES(?,?,?,?,?,?,?,?,?)`,
      `分析參考作品：${r.name}（快取命中，沒有呼叫 AI）`, prov, hit.model || null, 0, 0, 0, 'cached', JSON.stringify([r.name]), JSON.stringify([`沿用 ${hit.created_at} 的分析`]))
    run(`UPDATE refs SET analysis=?, analyzed_at=datetime('now','localtime') WHERE id=?`, hit.analysis, p.id)
    return { ok: true, analysis: JSON.parse(hit.analysis), cached: true, cachedAt: hit.created_at, callId: Number(info.lastInsertRowid) }
  }
  const res = await runAI({ task: `分析參考作品：${r.name}`, prompt, provider: prov, step: 'analyze', readDirs, files: [r.name] })
  if (!res.ok) return res
  let analysis
  try { analysis = extractJSON(res.text) } catch { analysis = null }
  if (!analysis) analysis = { summary: res.text.slice(0, 400), observed: [], inferred: [], unknown: [{ point: 'AI 沒有照格式回答，原文放在摘要。' }], reusable: [] }
  run(`UPDATE refs SET analysis=?, analyzed_at=datetime('now','localtime') WHERE id=?`, JSON.stringify(analysis), p.id)
  const real = get(`SELECT model FROM calls WHERE id=?`, res.callId)?.model || model || null
  run(`INSERT INTO analysis_cache(key, ref_hash, provider, model, analysis, call_id) VALUES(?,?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET analysis=excluded.analysis, call_id=excluded.call_id, model=excluded.model, created_at=datetime('now','localtime')`,
    key, r.hash, prov, real, JSON.stringify(analysis), res.callId)
  return { ok: true, analysis }
})
route('POST', '/api/refs/:id/to-knowledge', async (req, p) => {
  const b = await json(req)
  const r = get(`SELECT * FROM refs WHERE id=?`, p.id)
  const a = r?.analysis ? JSON.parse(r.analysis) : null
  if (!a) return { ok: false, error: '這個檔案還沒有分析。' }
  const picks = (a.reusable || []).filter((_, i) => !b.indexes || b.indexes.includes(i))
  const obs = (a.observed || []).map((o) => `${o.point}（${o.where || ''}）`).join('\n')
  const inf = (a.inferred || []).map((o) => `${o.point}（${o.where || ''}）`).join('\n')
  const unk = (a.unknown || []).map((o) => o.point).join('\n')
  for (const k of picks) run(`INSERT INTO knowledge(title, category, rule, observed, inferred, unknown, source_ref, source_where) VALUES(?,?,?,?,?,?,?,?)`, k.title, k.category || '', k.rule || '', obs, inf, unk, r.id, r.name)
  return { ok: true, added: picks.length }
})

// knowledge atlas
route('GET', '/api/knowledge', async (req, p, url) => {
  const qy = (url.searchParams.get('q') || '').trim()
  if (!qy) return all(`SELECT k.*, r.name source_name FROM knowledge k LEFT JOIN refs r ON r.id=k.source_ref ORDER BY k.updated_at DESC`)
  const like = `%${qy}%`
  return all(`SELECT k.*, r.name source_name FROM knowledge k LEFT JOIN refs r ON r.id=k.source_ref WHERE k.title LIKE ? OR k.rule LIKE ? OR k.category LIKE ? OR k.notes LIKE ? ORDER BY k.updated_at DESC`, like, like, like, like)
})
route('POST', '/api/knowledge', async (req) => { const b = await json(req); if (!b.title?.trim()) return { ok: false, error: '請輸入標題。' }; const i = run(`INSERT INTO knowledge(title, category, rule, notes) VALUES(?,?,?,?)`, b.title.trim(), b.category || '', b.rule || '', b.notes || ''); return { ok: true, id: Number(i.lastInsertRowid) } })
route('PUT', '/api/knowledge/:id', async (req, p) => { const b = await json(req); run(`UPDATE knowledge SET title=?, category=?, rule=?, notes=?, updated_at=datetime('now','localtime') WHERE id=?`, b.title, b.category || '', b.rule || '', b.notes || '', p.id); return { ok: true } })
route('DELETE', '/api/knowledge/:id', async (req, p) => { run(`DELETE FROM knowledge WHERE id=?`, p.id); return { ok: true } })

// creation studio + outputs
route('GET', '/api/decks', async () => fs.readdirSync(DECKS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => deckSet(e.name)).filter(Boolean)
  .sort((a, b) => String(b.addedAt || '').localeCompare(String(a.addedAt || ''))))
route('POST', '/api/decks/upload', async (req) => { // one file per request; x-set = set name, x-path = path inside the set
  const set = safeName(decodeURIComponent(req.headers['x-set'] || ''))
  const rel = decodeURIComponent(req.headers['x-path'] || '').split(/[\/]+/).map(safeName).filter(Boolean)
  if (!set || !rel.length) return { ok: false, error: '缺少資料夾名稱或檔名。' }
  if (!DECK_EXT.has(path.extname(rel[rel.length - 1]).toLowerCase())) return { ok: true, skipped: true }
  const f = insideDecks(set, ...rel)
  if (!f) return { ok: false, error: '檔案路徑不正確。' }
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, await readBody(req))
  if (!fs.existsSync(insideDecks(set, 'trace-deck.json'))) saveDeckMeta(set, { title: set, addedAt: new Date().toISOString() })
  return { ok: true }
})
route('PUT', '/api/decks/:id/pick', async (req, p) => {
  const d = deckSet(decodeURIComponent(p.id)); const b = await json(req)
  if (!d) return { ok: false, error: '找不到這組簡報方向。' }
  if (!d.dirs.some((x) => x.id === b.dir)) return { ok: false, error: '這組裡沒有這個方向。' }
  if (deckJobs.active) return { ok: false, error: '另一份簡報還在做，請等它完成。' }
  saveDeckMeta(d.id, { picked: b.dir, pickedAt: new Date().toISOString() })
  return deckJobs.finish(d.id, b.dir)
})
// every style with its 5-page sample (public/deck-samples, made by scripts/make-deck-samples.mjs) and the layout family it is drawn with
route('GET', '/api/deck-styles', async () => DECK_STYLES.map((x) => ({ id: x.id, name: x.name, look: x.look, fit: x.fit, family: x.family, familyLabel: DECK_FAMILIES[x.family]?.label || x.family })))
// reference files for a new deck, sent one by one before 「開始」: kept on this PC under a temporary upload id
const DECK_UPLOADS = path.join(DATA_DIR, 'deck-uploads')
route('POST', '/api/decks/ref-file', async (req) => {
  const up = String(req.headers['x-upload'] || ''), name = safeName(path.basename(decodeURIComponent(req.headers['x-filename'] || '').replace(/\\/g, '/')))
  if (!/^[a-z0-9]{8,32}$/.test(up) || !name) return { ok: false, error: '缺少檔名。' }
  if (!DECK_REF_OK(name)) return { ok: false, error: `「${name}」不是照片、錄音、影片或文件（.docx／.txt），沒有加入。` }
  const dir = path.join(DECK_UPLOADS, up); fs.mkdirSync(dir, { recursive: true }); const file = freeName(dir, name)
  await new Promise((ok, bad) => { const w = fs.createWriteStream(path.join(dir, file)); req.pipe(w); w.on('finish', ok); w.on('error', bad) })
  return { ok: true, name: file }
})
route('POST', '/api/decks/ref-file/remove', async (req) => {
  const b = await json(req), up = String(b.upload || ''), name = safeName(path.basename(String(b.name || '')))
  if (/^[a-z0-9]{8,32}$/.test(up) && name) fs.rmSync(path.join(DECK_UPLOADS, up, name), { force: true })
  return { ok: true }
})
route('POST', '/api/decks/create', async (req) => {
  const b = await json(req)
  const topic = String(b.topic || '').trim()
  if (!topic) return { ok: false, error: '請先寫下簡報主題。' }
  const pages = Math.min(16, Math.max(6, Number(b.pages) || 10))
  const ids = (b.knowledgeIds || []).map(Number).filter(Boolean).slice(0, 8)
  if (String(b.must || '').length > MUST_MAX) return { ok: false, error: `「一定要放的內容」最多 ${MUST_MAX} 字，現在 ${String(b.must).length} 字，請刪短一點或改成參考檔案放進來。` }
  const cards = ids.length ? all(`SELECT id, title, category, rule FROM knowledge WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : []
  // 「做一樣的」: the finished deck's page order and design; or a style the user chose from the list
  const source = b.like ? insideDecks(String(b.like)) : null
  const recipe = source ? recipeOf(source) : null
  if (b.like && !recipe) return { ok: false, error: '這份沒有留下可以照做的紀錄。' }
  const like = recipe ? { from: recipe.title, layouts: recipe.layouts, direction: recipe.direction } : undefined
  // the style the user chose from the samples, or 'auto' (TRACE picks one with one AI call)
  const style = recipe ? undefined : deckStyle(b.style) ? b.style : 'auto'
  const up = /^[a-z0-9]{8,32}$/.test(String(b.upload || '')) ? path.join(DECK_UPLOADS, b.upload) : null
  return deckJobs.start({ like, style, detail: b.detail === 'talk' ? 'talk' : 'rich', topic: topic.slice(0, 80), audience: String(b.audience || '').slice(0, 80), purpose: String(b.purpose || '').slice(0, 120), pages, must: String(b.must || '').slice(0, MUST_MAX), provider: b.provider || undefined, skeleton: skeletonKey(recipe?.skeleton || b.skeleton, '簡報') }, cards, null, up && fs.existsSync(up) ? up : null)
})
route('POST', '/api/decks/:id/outline', async (req, p) => { const b = await json(req); const id = decodeURIComponent(p.id); return insideDecks(id) ? deckJobs.approve(id, b.outline, b.extra) : { ok: false, error: '找不到。' } })
// "I like this one": its storytelling becomes a knowledge card (code only, no AI call)
const saveLiked = (card, where) => {
  if (!get(`SELECT id FROM knowledge WHERE title=? AND rule=?`, card.title, card.rule)) run(`INSERT INTO knowledge(title, category, rule, source_where) VALUES(?,?,?,?)`, card.title, card.category, card.rule, where)
  return { ok: true, title: card.title }
}
route('POST', '/api/decks/:id/like', async (req, p) => {
  const id = decodeURIComponent(p.id), d = insideDecks(id) && deckSet(id)
  if (!d?.outline) return { ok: false, error: '這份沒有大綱紀錄，沒辦法存成寫法卡。' }
  saveDeckMeta(id, { liked: true })
  return saveLiked(likedCard({ title: d.title, kind: '簡報', skeleton: d.brief?.skeleton, outline: d.outline }), `TRACE 簡報：${d.title}`)
})
route('POST', '/api/outputs/:id/like', async (req, p) => {
  const o = get(`SELECT * FROM outputs WHERE id=?`, p.id)
  const outline = o?.outline && cleanOutline(JSON.parse(o.outline))
  if (!outline) return { ok: false, error: '這份沒有大綱紀錄，沒辦法存成寫法卡。' }
  return saveLiked(likedCard({ title: o.title, kind: o.kind, skeleton: o.skeleton, outline }), `TRACE 成果：${o.title}`)
})
route('POST', '/api/decks/:id/restyle', async (req, p) => { const b = await json(req); return deckJobs.restyle(decodeURIComponent(p.id), b.style) })
route('POST', '/api/decks/:id/retry', async (req, p) => { const b = await json(req); return deckJobs.retry(decodeURIComponent(p.id), ['claude', 'codex'].includes(b.provider) ? b.provider : undefined) })
// models the CLIs have actually reported in past calls (no guessed model names)
route('GET', '/api/models/seen', async () => {
  const out = {}
  for (const r of all(`SELECT DISTINCT provider, model FROM calls WHERE status='ok' AND model IS NOT NULL ORDER BY id DESC`)) for (const m of String(r.model).split(',').map((x) => x.trim()).filter(Boolean)) (out[r.provider] ||= []).includes(m) || out[r.provider].push(m)
  return out
})
route('DELETE', '/api/decks/:id', async (req, p) => { // to the Recycle Bin; the UI asks first
  const id = decodeURIComponent(p.id); const f = insideDecks(id)
  if (!f || !fs.existsSync(f)) return { ok: false, error: '找不到這組簡報方向。' }
  if (deckJobs.active === id) return { ok: false, error: '這份還在製作中，等它完成或失敗後再移除。' }
  await recycle(f)
  return { ok: true }
})
route('GET', '/api/env', async (req, p, url) => envCheck(url.searchParams.has('refresh')))
// 資源包: what to install for which feature; installing opens a visible window with fixed commands (see packs.mjs)
const packCtx = async () => { const { findBrowser } = await import('./deck/qa.mjs'); return { detect, ollamaStatus, findBrowser } }
route('GET', '/api/packs', async (req, p, url) => packStatus(await packCtx(), url.searchParams.has('refresh')))
route('POST', '/api/packs/:id/install', async (req, p) => { const b = await json(req); envCache = null; return installPack(p.id, path.join(DATA_DIR, 'packs'), { loginOnly: !!b.login }) })
route('POST', '/api/packs/:id/guide', async (req, p) => {
  const url = packGuide(p.id); if (!url) return { ok: false, error: '這個資源包沒有安裝說明。' }
  spawnProc('explorer.exe', [url], { detached: true, stdio: 'ignore' }).unref(); return { ok: true }
})
// ---------- accounts: several logins per AI service, each in its own folder ----------
route('GET', '/api/accounts', async () => {
  const st = getSettings()
  const stored = accounts()
  const list = await Promise.all(stored.map(async (a) => ({ ...a, dir: undefined, active: st['account_' + a.provider] === a.id, ...(await accountStatus(a)) })))
  // once the CLI says who signed in, that is the account's name everywhere (list and usage ledger)
  const named = stored.map((a) => { const email = list.find((x) => x.id === a.id)?.email; return email ? { ...a, label: email } : a })
  if (named.some((a, i) => a.label !== stored[i].label)) { setSettings({ accounts: JSON.stringify(named) }); for (const x of list) if (x.email) x.label = x.email }
  const prov = await detect()
  const own = {} // the login the CLI on this PC already has
  for (const id of ['claude', 'codex']) own[id] = prov[id]?.installed ? await accountStatus({ provider: id }) : null
  return { accounts: list, own, active: { claude: st.account_claude || '', codex: st.account_codex || '' } }
})
route('POST', '/api/accounts', async (req) => {
  const b = await json(req)
  if (!['claude', 'codex'].includes(b.provider)) return { ok: false, error: '不認得這個 AI 服務。' }
  const label = '還沒登入完成' // replaced by what the CLI reports after the user signs in
  const id = `${b.provider}-${Date.now().toString(36)}`, dir = path.join(ACCOUNTS_DIR, id)
  fs.mkdirSync(dir, { recursive: true })
  setSettings({ accounts: JSON.stringify([...accounts(), { id, provider: b.provider, label, dir }]) })
  return { ok: true, id }
})
route('POST', '/api/accounts/:id/login', async (req, p) => { // opens a terminal so the user signs in themselves; TRACE never sees the password
  const a = accounts().find((x) => x.id === decodeURIComponent(p.id))
  if (!a) return { ok: false, error: '找不到這個帳號。' }
  const envVar = a.provider === 'claude' ? 'CLAUDE_CONFIG_DIR' : 'CODEX_HOME'
  const cmd = a.provider === 'claude' ? 'claude auth login' : 'codex login'
  const bat = path.join(a.dir, 'login.cmd')
  fs.writeFileSync(bat, `@echo off
chcp 65001 >nul
title TRACE 登入
set ${envVar}=${a.dir}
echo 在這個視窗（或自動打開的瀏覽器）登入你的帳號。登入好之後就可以關掉這個視窗，回到 TRACE 按「重新檢查」。
echo.
${cmd}
`, 'utf8')
  spawnProc('cmd', ['/c', 'start', '""', bat], { detached: true, stdio: 'ignore', windowsHide: false }).unref()
  return { ok: true }
})
route('PUT', '/api/accounts/active', async (req) => {
  const b = await json(req)
  if (!['claude', 'codex'].includes(b.provider)) return { ok: false, error: '不認得這個 AI 服務。' }
  if (b.id && !accounts().some((a) => a.id === b.id && a.provider === b.provider)) return { ok: false, error: '找不到這個帳號。' }
  setSettings({ ['account_' + b.provider]: b.id || '' }); envCache = null
  return { ok: true }
})
route('DELETE', '/api/accounts/:id', async (req, p) => { // removes the account's own login folder (the user confirmed in the UI)
  const id = decodeURIComponent(p.id), a = accounts().find((x) => x.id === id)
  if (!a) return { ok: false, error: '找不到這個帳號。' }
  if (runningTask()) return { ok: false, error: 'AI 正在工作，等它完成再移除帳號。' }
  const dir = path.resolve(a.dir)
  if (dir.startsWith(path.resolve(ACCOUNTS_DIR) + path.sep)) fs.rmSync(dir, { recursive: true, force: true })
  const st = getSettings()
  setSettings({ accounts: JSON.stringify(accounts().filter((x) => x.id !== id)), ...(st['account_' + a.provider] === id ? { ['account_' + a.provider]: '' } : {}) })
  return { ok: true }
})
// 離開這台電腦 (someone else's PC): sign out of the AI CLIs, remove TRACE's saved logins, and PERMANENTLY delete the voice
// samples, chat and usage ledger, so nothing private stays behind (not the Recycle Bin: the next user could restore it).
// The page asks twice first. Decks, videos and other works stay; the page tells the user to delete the TRACE folder after.
route('POST', '/api/leave', async () => {
  const done = [], failed = []
  for (const [cmd, args, label] of [['claude', ['auth', 'logout'], 'Claude 登出'], ['codex', ['logout'], 'Codex 登出']]) {
    const r = await new Promise((ok) => { const c = spawnProc(cmd, args, { shell: true, windowsHide: true }); c.on('close', (code) => ok(code)); c.on('error', () => ok(-1)) })
    ;(r === 0 ? done : failed).push(label)
  }
  for (const a of accounts()) { const d = path.resolve(a.dir || ''); if (d.startsWith(path.resolve(ACCOUNTS_DIR) + path.sep)) fs.rmSync(d, { recursive: true, force: true }) }
  setSettings({ accounts: '[]', account_claude: '', account_codex: '' }); done.push('TRACE 存的登入')
  for (const d of ['voice', 'voices']) fs.rmSync(path.join(DATA_DIR, d), { recursive: true, force: true })
  done.push('聲音樣本')
  run(`DELETE FROM chat`); run(`DELETE FROM calls`); done.push('聊天紀錄', '用量帳本')
  detect(true).catch(() => {})
  return { ok: true, done, failed }
})
// closing TRACE properly: stop the AI call in progress and write it down, then exit
route('POST', '/api/shutdown', async () => {
  topicJobs.stop(); editJobs.stop(); footageJobs.stop()
  const stopped = stopRunning('TRACE 被關掉時這次呼叫還在進行，已經停止；用量不知道（CLI 沒有回報）。')
  setTimeout(() => process.exit(0), 300)
  return { ok: true, stopped }
})
// ---------- moving house: pack decks, videos, learned styles and cards into one zip, and unpack it on another computer ----------
// what 搬家 carries: decks, videos, learned styles, 小工具 works (music, pictures, voice-overs, text) and animation storyboards
const BACKUP_DIRS = () => [[DECKS_DIR, 'decks'], [VIDEOS_DIR, 'videos'], [STYLES_DIR, 'styles'], [path.join(DATA_DIR, 'tools'), 'tools'], [path.join(DATA_DIR, 'animations'), 'animations']]
const BACKUP_SKIP = /(^|\/)(source\.mp4|frames\/|a16\.wav)/ // reference videos and working frames are not needed to use a learned style
route('GET', '/api/backup/export', async (req, p, url, res) => {
  const zip = new JSZip()
  // voice samples are private (a person's voice): packed unless the user unticks it, and the page warns where to keep the zip
  for (const [dir, name] of [...BACKUP_DIRS(), ...(url.searchParams.get('voice') === '0' ? [] : [[path.join(DATA_DIR, 'voice'), 'voice'], [path.join(DATA_DIR, 'voices'), 'voices']])]) {
    for (const f of walk(dir)) {
      const rel = path.relative(dir, f).split(path.sep).join('/')
      if (BACKUP_SKIP.test(rel)) continue
      zip.file(`${name}/${rel}`, fs.readFileSync(f), { compression: /\.(mp4|jpg|png|pptx|zip)$/i.test(f) ? 'STORE' : 'DEFLATE' })
    }
  }
  // stickers (every character's pictures and sets) and the 招式庫 votes; merged file by file on import
  const stRoot = path.join(DATA_DIR, 'stickers')
  for (const f of walk(stRoot)) zip.file('stickers/' + path.relative(stRoot, f).split(path.sep).join('/'), fs.readFileSync(f), { compression: /\.png$/i.test(f) ? 'STORE' : 'DEFLATE' })
  const techFile = path.join(DATA_DIR, 'techniques.json')
  if (fs.existsSync(techFile)) zip.file('techniques.json', fs.readFileSync(techFile))
  zip.file('data.json', JSON.stringify({ version: 1, exportedAt: new Date().toISOString(),
    knowledge: all(`SELECT * FROM knowledge`), projects: all(`SELECT * FROM projects`), outputs: all(`SELECT * FROM outputs`),
    settings: Object.fromEntries(Object.entries(getSettings()).filter(([k]) => k === 'theme' || k === 'provider' || k.startsWith('model_'))) }))
  return { __raw: await zip.generateAsync({ type: 'nodebuffer' }), type: 'application/zip', name: `TRACE資料_${today()}.zip` }
})
// the local copy wins, the imported one fills what is missing; a sticker drawn on either computer stays drawn
function mergeStickerJson(name, mine, theirs) {
  const union = (a = [], b = [], key) => { const seen = new Set(a.map(key)); return [...a, ...b.filter((x) => !seen.has(key(x)))] }
  if (name === 'set.json') {
    const items = { ...(theirs.items || {}) }
    for (const [id, it] of Object.entries(mine.items || {})) if (it?.status === 'ready' || !items[id]) items[id] = it
    return { ...theirs, ...mine, items }
  }
  if (name === 'custom.json' && Array.isArray(mine) && Array.isArray(theirs)) return union(mine, theirs, (x) => `${x.char}/${x.id}`)
  if (name === 'characters.json') return { ...theirs, ...mine, names: { ...(theirs.names || {}), ...(mine.names || {}) }, imported: { ...(theirs.imported || {}), ...(mine.imported || {}) }, custom: union(mine.custom, theirs.custom, (x) => x.id) }
  return mine
}
route('POST', '/api/backup/import', async (req) => {
  let zip; try { zip = await JSZip.loadAsync(await readBody(req, 2000 * 1024 * 1024)) } catch { return { ok: false, error: '這不是 TRACE 匯出的 zip 檔。' } }
  const data = zip.file('data.json') ? JSON.parse(await zip.file('data.json').async('string')) : null
  if (!data?.version) return { ok: false, error: '這不是 TRACE 匯出的 zip 檔（缺少 data.json）。' }
  const added = { decks: 0, videos: 0, styles: 0, tools: 0, animations: 0, voice: 0, voices: 0, stickers: 0, knowledge: 0, projects: 0, outputs: 0, skipped: 0 }
  const bases = { ...Object.fromEntries(BACKUP_DIRS().map(([d, n]) => [n, d])), voice: path.join(DATA_DIR, 'voice'), voices: path.join(DATA_DIR, 'voices') }
  const tops = new Set()
  for (const name of Object.keys(zip.files)) {
    // <kind>/<folder>/<file…> or a loose file <kind>/<file> (animation storyboards, the first voice, pronunciation fixes)
    const m = name.match(/^(decks|videos|styles|tools|animations|voice|voices)\/([^/]+)(?:\/(.+))?$/); if (!m || zip.files[name].dir) continue
    const target = path.resolve(bases[m[1]], m[2], ...(m[3] ? m[3].split('/') : []))
    if (!target.startsWith(bases[m[1]] + path.sep)) continue
    const key = `${m[1]}/${m[2]}`
    if (!tops.has(key)) { tops.add(key); if (fs.existsSync(path.join(bases[m[1]], m[2]))) { added.skipped++; tops.add('skip:' + key) } else if (m[1] === 'voice' ? m[2] === 'ref.wav' : m[1] !== 'voices' || m[3]) added[m[1]]++ } // a voice counts once, not per file
    if (tops.has('skip:' + key)) continue // already here: keep the local one
    fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, await zip.files[name].async('nodebuffer'))
  }
  // stickers go file by file: a new computer writes its own empty set.json as soon as the sticker page opens,
  // so skipping whole folders (as above) would lose the user's pictures and their 「畫好了」 marks
  const stRoot = path.join(DATA_DIR, 'stickers')
  for (const name of Object.keys(zip.files)) {
    const m = name.match(/^stickers\/(.+)$/); if (!m || zip.files[name].dir) continue
    const target = path.resolve(stRoot, ...m[1].split('/')); if (!target.startsWith(stRoot + path.sep)) continue
    const buf = await zip.files[name].async('nodebuffer')
    if (!fs.existsSync(target)) { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, buf); if (/\.png$/i.test(target)) added.stickers++; continue }
    if (!/\.json$/i.test(target)) { if (/\.png$/i.test(target)) added.skipped++; continue }
    try { fs.writeFileSync(target, JSON.stringify(mergeStickerJson(path.basename(target), JSON.parse(fs.readFileSync(target, 'utf8')), JSON.parse(buf.toString('utf8'))), null, 2)) } catch { /* a broken file: keep the local one */ }
  }
  if (zip.file('techniques.json')) { try { techniques.merge(JSON.parse(await zip.file('techniques.json').async('string'))) } catch { /* keep the local library */ } }
  const projMap = {}
  for (const r of data.projects || []) {
    const hit = get(`SELECT id FROM projects WHERE name=?`, r.name)
    if (hit) { projMap[r.id] = hit.id; continue }
    projMap[r.id] = Number(run(`INSERT INTO projects(name, description, status, created_at, updated_at) VALUES(?,?,?,?,?)`, r.name, r.description, r.status, r.created_at, r.updated_at).lastInsertRowid); added.projects++
  }
  for (const r of data.knowledge || []) {
    if (get(`SELECT id FROM knowledge WHERE title=? AND rule=?`, r.title, r.rule)) continue
    run(`INSERT INTO knowledge(title, category, rule, observed, inferred, unknown, notes, source_where, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)`, r.title, r.category, r.rule, r.observed, r.inferred, r.unknown, r.notes, r.source_where, r.created_at, r.updated_at); added.knowledge++
  }
  for (const r of data.outputs || []) {
    if (get(`SELECT id FROM outputs WHERE title=? AND created_at=?`, r.title, r.created_at)) continue
    run(`INSERT INTO outputs(project_id, title, kind, brief, content, knowledge_ids, evaluation, created_at, skeleton, outline) VALUES(?,?,?,?,?,?,?,?,?,?)`, projMap[r.project_id] || null, r.title, r.kind, r.brief, r.content, r.knowledge_ids, r.evaluation, r.created_at, r.skeleton ?? null, r.outline ?? null); added.outputs++
  }
  skillCache = null
  return { ok: true, added }
})
route('GET', '/api/skills', async () => skillBook())
// AI writes Chinese intros for skills that have none (user-triggered; sends only the skills' own SKILL.md text)
const SKILL_CATS = ['設計', '文件', '影片', '角色', '3D', '工具']
route('POST', '/api/skills/intro', async (req) => {
  const b = await json(req)
  const todo = skillBook().filter((x) => x.isNew && (!b.names || b.names.includes(x.name))).slice(0, 8)
  if (!todo.length) return { ok: true, done: [] }
  const parts = todo.map((x) => { const md = fs.readFileSync(path.join(x.folder, 'SKILL.md'), 'utf8'); return `### ${x.name}（裝在：${x.where}）\n${md.slice(0, 2500)}` })
  const prompt = `下面是幾個 AI skill 的說明書（英文或中文）。請替每一個寫一份給初學者看的繁體中文介紹，只根據說明書寫，不要編造說明書沒提到的功能。
欄位：zh=中文名稱（≤10 字）、cat=分類（只能是：${SKILL_CATS.join('、')}）、what=它是做什麼的（2～3 句，白話）、use=可以拿來做的 3 件事（每件 ≤20 字）、try=一句可以直接跟 AI 說的話。
只輸出 JSON：{"skill 名稱":{"zh":"…","cat":"…","what":"…","use":["…"],"try":"…"}, …}

${parts.join('\n\n')}`
  const r = await runAI({ task: 'Skill 圖鑑：寫中文介紹', prompt, provider: b.provider, timeout: 300000 })
  if (!r.ok) return r
  let j = null; try { j = JSON.parse((r.text.match(/\{[\s\S]*\}/) || ['null'])[0]) } catch {}
  if (!j) return { ok: false, error: 'AI 給的格式不對，可以再按一次。' }
  const local = localIntros(), done = []
  for (const x of todo) {
    const v = j[x.name]; if (!v || !v.zh) continue
    local[x.name] = { zh: String(v.zh).slice(0, 20), cat: SKILL_CATS.includes(v.cat) ? v.cat : '工具', what: String(v.what || '').slice(0, 300), use: (v.use || []).slice(0, 4).map((u) => String(u).slice(0, 40)), try: String(v.try || '').slice(0, 80), by: 'AI', at: new Date().toISOString() }
    done.push(x.name)
  }
  fs.writeFileSync(LOCAL_INTROS_FILE, JSON.stringify(local, null, 2)); skillCache = null
  return { ok: true, done }
})
// full manual translated into Traditional Chinese (user-triggered, cached on this computer)
route('POST', '/api/skills/:name/translate', async (req, p) => {
  const name = decodeURIComponent(p.name), b = await json(req)
  const src = SKILL_SOURCES.find((s) => fs.existsSync(path.join(s.dir, name, 'SKILL.md')))
  if (!src || !/^[\w.-]+$/.test(name)) return { ok: false, error: '找不到這個 skill。' }
  const md = fs.readFileSync(path.join(src.dir, name, 'SKILL.md'), 'utf8').slice(0, 14000)
  const r = await runAI({ task: `Skill 圖鑑：翻譯說明書 ${name}`, prompt: `把下面這份 AI skill 說明書翻成繁體中文（台灣用語），保留 Markdown 格式。程式碼、指令、檔名、路徑、參數名稱和產品名稱（Claude Code、Codex 等）保持原文不翻。只輸出翻好的說明書。\n\n${md}`, provider: b.provider, timeout: 480000 })
  if (!r.ok) return r
  fs.mkdirSync(SKILL_DOCS_DIR, { recursive: true })
  const text = r.text.trim().replace(/^```(?:markdown|md)?\s*\n/i, '').replace(/\n```\s*$/, '') // the AI sometimes wraps the whole manual in a code fence
  fs.writeFileSync(path.join(SKILL_DOCS_DIR, name + '.zh-TW.md'), text); skillCache = null
  return { ok: true, text }
})
route('GET', '/api/models', async () => modelList())
route('POST', '/api/models/:id/open', async (req, p) => { // the user pressed 啟動 or 打開資料夾
  const { what } = await json(req)
  const target = modelTarget(p.id, what)
  if (!target) return { ok: false, error: '這台電腦找不到它。' }
  if (what === 'folder') spawnProc('explorer.exe', [`"${target}"`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref()
  else spawnProc('cmd', ['/c', 'start', '""', '/D', path.dirname(target), target], { detached: true, stdio: 'ignore', windowsHide: false }).unref()
  return { ok: true }
})
route('GET', '/api/skills/:name', async (req, p, url) => { // the full manual, to read and learn from
  const name = decodeURIComponent(p.name)
  const src = SKILL_SOURCES.find((s) => fs.existsSync(path.join(s.dir, name, 'SKILL.md')))
  if (!src || !/^[\w.-]+$/.test(name)) return { ok: false, error: '找不到這個 skill。' }
  const zhFile = path.join(SKILL_DOCS_DIR, name + '.zh-TW.md')
  if (url.searchParams.get('lang') === 'zh' && fs.existsSync(zhFile)) return { ok: true, name, lang: 'zh', text: stripFront(fs.readFileSync(zhFile, 'utf8')), truncated: false }
  const md = fs.readFileSync(path.join(src.dir, name, 'SKILL.md'), 'utf8').replace(/^---[\s\S]*?\n---\s*/, '')
  return { ok: true, name, text: md.slice(0, 15000), truncated: md.length > 15000 }
})
route('GET', '/api/videos', async () => videoList())
route('GET', '/api/archive', async () => archiveList(ARCHIVE_DIR))
// 作品頁: the prompt and the way each work was made (kept in 我的檔案/5_製作筆記)
const NOTES_DIR = path.join(MY_DIR, '5_製作筆記')
const workNotes = makeWorkNotes(NOTES_DIR)
route('GET', '/api/worknote', async (req) => workNotes.get(new URL(req.url, 'http://local').searchParams.get('key') || ''))
route('POST', '/api/worknote', async (req) => workNotes.save(await json(req)))
// 做好的作品: show in File Explorer, move to the Recycle Bin (the UI asks first), and a PDF preview of PPTX/Word made on this PC
const insideArchive = (rel) => { const f = path.resolve(ARCHIVE_DIR, ...String(rel || '').split('/')); return f.startsWith(path.resolve(ARCHIVE_DIR) + path.sep) && fs.existsSync(f) ? f : null }
route('POST', '/api/archive/reveal', async (req) => { const f = insideArchive((await json(req)).path); if (!f) return { ok: false, error: '找不到這個檔案。' }
  spawnProc('explorer.exe', [`/select,"${f}"`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref(); return { ok: true } })
// 「打開位置」 for works kept inside TRACE's own data folder (the file is selected in File Explorer)
const showInExplorer = (f) => spawnProc('explorer.exe', [`/select,"${f}"`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref()
function workFile(kind, id) {
  const one = path.basename(String(id || ''))
  if (!one || one === '.' || one === '..') return null
  if (kind === 'video') return insideVideos(one, 'video.mp4')
  if (kind === 'tool') { const m = toolJobs.list().find((x) => x.id === one); return m?.file ? toolJobs.inside(one, m.file) : null }
  if (kind === 'deck') { // the finished PPTX (else the HTML) in the deck's final folder
    const d = path.join(DECKS_DIR, one, 'final'), found = fs.existsSync(d) ? fs.readdirSync(d) : []
    const pick = found.find((x) => /\.pptx$/i.test(x)) || found.find((x) => /\.html?$/i.test(x))
    return pick ? path.join(d, pick) : null
  }
  return null
}
route('POST', '/api/reveal', async (req) => {
  const b = await json(req), f = workFile(b.kind, b.id)
  if (!f || !fs.existsSync(f)) return { ok: false, error: '找不到這個檔案。' }
  showInExplorer(f); return { ok: true }
})
// a report or text work saved as a real file in 我的檔案/4_做好的作品/文字 (never overwrites an older one)
route('POST', '/api/outputs/:id/save', async (req, p) => {
  const b = await json(req), o = get(`SELECT title, content FROM outputs WHERE id=?`, p.id)
  if (!o) return { ok: false, error: '找不到這份文字。' }
  const format = ['txt', 'docx', 'pdf'].includes(b.format) ? b.format : 'txt'
  let buf
  try { buf = await outputFile(p.id, o, format) } catch (e) { return { ok: false, error: String(e.message || e) } }
  const dir = path.join(ARCHIVE_DIR, '文字'); fs.mkdirSync(dir, { recursive: true })
  const base = (o.title || '文字').replace(/[\\/:*?"<>|\r\n]/g, '').slice(0, 60) || '文字'
  let f = path.join(dir, `${base}.${format}`)
  for (let n = 2; fs.existsSync(f); n++) f = path.join(dir, `${base}（${n}）.${format}`)
  fs.writeFileSync(f, buf)
  showInExplorer(f); return { ok: true, name: path.basename(f) }
})
route('POST', '/api/archive/recycle', async (req) => { const f = insideArchive((await json(req)).path); if (!f) return { ok: false, error: '找不到這個檔案。' }; await recycle(f); return { ok: true } })
const SOFFICE = ['C:/Program Files/LibreOffice/program/soffice.exe', 'C:/Program Files (x86)/LibreOffice/program/soffice.exe'].find((x) => fs.existsSync(x))
const PREVIEW_DIR = path.join(DATA_DIR, 'previews')
route('POST', '/api/archive/preview', async (req) => {
  const f = insideArchive((await json(req)).path); if (!f) return { ok: false, error: '找不到這個檔案。' }
  if (!SOFFICE) return { ok: false, error: '這台電腦沒有 LibreOffice，PPTX／Word 不能在 TRACE 裡預覽，請按「下載」或「打開位置」。' }
  const st = fs.statSync(f), key = crypto.createHash('sha1').update(f + st.mtimeMs).digest('hex').slice(0, 16), out = path.join(PREVIEW_DIR, key)
  if (!fs.existsSync(path.join(out, 'preview.pdf'))) {
    fs.mkdirSync(out, { recursive: true }); fs.copyFileSync(f, path.join(out, 'preview' + path.extname(f)))
    await new Promise((ok) => { const c = spawnProc(SOFFICE, ['--headless', '--convert-to', 'pdf', '--outdir', out, path.join(out, 'preview' + path.extname(f))], { windowsHide: true }); c.on('close', ok); c.on('error', ok) })
    if (!fs.existsSync(path.join(out, 'preview.pdf'))) return { ok: false, error: '轉成預覽失敗，請改按「下載」。' }
  }
  return { ok: true, url: `/archive-preview/${key}/preview.pdf` }
})
route('GET', '/api/styles', async () => styleList())
// 招式庫 (replaces the hand-written 剪輯手冊), the per-video record behind each timeline, and 這支好／不行
route('GET', '/api/techniques', async () => techniques.list())
route('GET', '/api/techniques/work/:id', async (req, p) => { const id = decodeURIComponent(p.id), f = insideVideos(id, 'meta.json'); const m = f ? readJ(f, {}) : {}; return { ok: true, work: techniques.work(id), tracks: m.tracks || null, recipe: m.job?.recipe || null } })
route('POST', '/api/techniques/feedback', async (req) => { const b = await json(req); if (!['good', 'bad'].includes(b.verdict)) return { ok: false, error: '只能選好或不好。' }; return techniques.feedback(String(b.video || ''), b.verdict, String(b.note || ''), Array.isArray(b.only) ? b.only.map(String) : null) })
route('POST', '/api/styles/upload', async (req) => { // a video to learn the editing style from
  if (styleRunning) return { ok: false, error: '另一支影片還在分析，請等它完成。' }
  const title = safeName(decodeURIComponent(req.headers['x-title'] || '')) || '參考影片'
  const buf = await readBody(req, 800 * 1024 * 1024)
  if (buf.length < 12 || buf.slice(4, 8).toString() !== 'ftyp') return { ok: false, error: '請放 MP4 影片檔。' }
  const id = `${title.slice(0, 30)}-${Date.now().toString(36)}`, dir = insideStyles(id)
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'source.mp4'), buf)
  styleMeta(id, { title, addedAt: new Date().toISOString() })
  analyzeStyle(id)
  return { ok: true, id }
})
route('POST', '/api/styles/:id/retry', async (req, p) => { const id = decodeURIComponent(p.id); if (styleRunning) return { ok: false, error: '另一支影片還在分析。' }; if (!insideStyles(id) || !fs.existsSync(insideStyles(id))) return { ok: false, error: '找不到。' }; analyzeStyle(id); return { ok: true } })
// one click on a finished video: copy it and analyse it on this PC (no AI call)
route('POST', '/api/videos/:id/learn', async (req, p) => {
  const vid = decodeURIComponent(p.id), b = await json(req)
  const v = videoList().find((x) => x.id === vid)
  if (!v) return { ok: false, error: '找不到這支影片。' }
  if (styleRunning) return { ok: false, error: '另一支影片還在分析，請等它完成。' }
  if (styleList().some((x) => x.fromVideo === vid)) return { ok: false, error: '這支影片已經在「學到的風格」裡了。' }
  const title = safeName(v.title) || '影片風格'
  const id = `${title.slice(0, 30)}-${Date.now().toString(36)}`, dir = insideStyles(id)
  fs.mkdirSync(dir, { recursive: true }); fs.copyFileSync(insideVideos(vid, 'video.mp4'), path.join(dir, 'source.mp4'))
  styleMeta(id, { title, addedAt: new Date().toISOString(), fromVideo: vid })
  analyzeStyle(id)
  return { ok: true, id }
})
route('DELETE', '/api/styles/:id', async (req, p) => {
  const id = decodeURIComponent(p.id), f = insideStyles(id)
  if (!f || !fs.existsSync(f)) return { ok: false, error: '找不到。' }
  if (styleRunning === id) return { ok: false, error: '還在分析，等它完成再移除。' }
  await recycle(f); techniques.forget(id); return { ok: true }
})
route('POST', '/api/videos/upload', async (req) => { // put a finished MP4 into the gallery
  const title = safeName(decodeURIComponent(req.headers['x-title'] || '')) || '未命名影片'
  const id = `${title.slice(0, 30)}-${Date.now().toString(36)}`
  const dir = insideVideos(id); fs.mkdirSync(dir, { recursive: true })
  const buf = await readBody(req, 500 * 1024 * 1024)
  if (buf.length < 12 || buf.slice(4, 8).toString() !== 'ftyp') { fs.rmSync(dir, { recursive: true, force: true }); return { ok: false, error: '這不是 MP4 影片檔。' } }
  fs.writeFileSync(path.join(dir, 'video.mp4'), buf)
  const info = await probeVideo(dir)
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ title, style: decodeURIComponent(req.headers['x-style'] || ''), note: decodeURIComponent(req.headers['x-note'] || ''),
    source: 'imported', size: buf.length, ...info, addedAt: new Date().toISOString() }, null, 2))
  return { ok: true, id }
})
route('DELETE', '/api/videos/:id', async (req, p) => { // to the Recycle Bin (also an unfinished topic-video job); the UI asks first
  const id = decodeURIComponent(p.id), f = insideVideos(id)
  if (!f || !fs.existsSync(f)) return { ok: false, error: '找不到這支影片。' }
  if (topicJobs.active === id || editJobs.active === id || footageJobs.active === id) return { ok: false, error: '這支還在做，先按「停止」。' }
  await recycle(f); return { ok: true }
})
// ---------- topic videos: AI writes the line-by-line script, this PC does voice, frames and MP4 ----------
const voices = makeVoices(DATA_DIR)
const TTS_DIR = process.env.TRACE_TTS_DIR || 'C:/AI/tools/qwen-tts'
const voiceProfile = (id) => voices.get(id)
const PRON_FILE = path.join(DATA_DIR, 'voices', 'pron.json') // the user's own "this word is read wrong" fixes
const voiceTools = () => ({ ttsDir: TTS_DIR, pron: PRON_FILE })
// can THIS computer speak with the user's voice? (honest reasons when not)
async function voiceReady() {
  const env = await envCheck(), t = Object.fromEntries(env.tools.map((x) => [x.id, x.ok]))
  if (!voiceProfile()) return { use: false, why: '還沒有存任何聲音' }
  if (!t.gpu || !t.tts) return { use: false, why: '這台電腦沒有 NVIDIA 顯示卡或聲音模型' }
  if (!t.python || !t.whisper) return { use: false, why: '這台電腦沒有 Python 或語音辨識（faster-whisper）' }
  return { use: true }
}
// the narration choice saved with a video job: which saved voice, so a retry later uses the same one
async function voiceFor(id, id2) {
  const ready = await voiceReady(), v = voiceProfile(voices.read(id) ? id : null)
  if (!(ready.use && v)) return ready
  // 一問一答: a second voice asks the questions, the main voice answers
  const v2 = id2 && id2 !== v.id ? voices.read(id2) : null
  return { ...ready, id: v.id, name: v.name, ...(v2 ? { dialog: true, id2: v2.id, name2: v2.name } : {}) }
}
const topicJobs = makeTopicJobs({ videosDir: VIDEOS_DIR, runAI, usageFor: (ids) => usageFor(ids), voiceProfile, voiceTools,
  hostPng: path.join(ROOT, '..', 'public', 'art', 'trace.png'), probe: probeVideo, techniques, targetFor,
  // TRACE's own sticker set (only pictures that exist): each line of a video shows the one matching its mood
  stickers: () => STICKER_ITEMS.map((x) => ({ id: x.id, mood: x.mood, file: path.join(DATA_DIR, 'stickers', 'pics', x.id + '.png') })).filter((x) => fs.existsSync(x.file)) })
setTimeout(() => topicJobs.recover(), 0)
// 小工具: music, pictures, my-voice reading, speech-to-text — all on this PC, one at a time, started only by the user's button
const toolJobs = makeToolJobs({ toolsDir: path.join(DATA_DIR, 'tools'), voiceProfile, pronFile: PRON_FILE, ttsDir: () => TTS_DIR })
const stickers = makeStickers({ dataDir: DATA_DIR, myDir: MY_DIR, toolJobs, opening: CHARACTER_OPENING })
route('GET', '/api/stickers', async (req, p, url) => stickers.list(url.searchParams.get('char') || 'trace'))
route('POST', '/api/stickers/one', async (req) => { const b = await json(req); return stickers.one(String(b.char || 'trace'), String(b.id || ''), b.mode === 'new' ? 'new' : 'reproduce') })
route('POST', '/api/stickers/all', async (req) => { const b = await json(req); return stickers.all(String(b.char || 'trace'), b.mode === 'new' ? 'new' : 'reproduce', b.which === 'all' ? 'all' : 'unfinished', Array.isArray(b.ids) ? b.ids.map(String) : null) })
route('POST', '/api/stickers/stop', async () => ({ ok: stickers.stop() }))
route('POST', '/api/stickers/item', async (req) => { const b = await json(req); return stickers.direction(String(b.id || ''), b) })
route('GET', '/api/stickers/export', async (req, p, url) => ({ ok: true, markdown: stickers.markdown(url.searchParams.get('char') || 'trace') }))
route('POST', '/api/stickers/custom', async (req) => stickers.addCustom(await json(req)))
// 貼圖工作室: characters of the user's own (a picture sent as a data URL, kept on this PC only) and stickers written in their own words
const pictureOf = (dataUrl) => {
  const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(String(dataUrl || ''))
  return m ? { ext: m[1] === 'jpeg' ? '.jpg' : '.' + m[1], buf: Buffer.from(m[2], 'base64') } : null
}
route('GET', '/api/stickers/characters', async () => stickers.characters())
route('POST', '/api/stickers/character', async (req) => {
  const b = await json(req), pic = pictureOf(b.image)
  if (b.image && !pic) return { ok: false, error: '圖片要是 PNG、JPG 或 WEBP。' }
  return stickers.addCharacter({ name: b.name, look: b.look, style: b.style, styleFrom: b.styleFrom, ...(pic || {}) })
})
route('POST', '/api/stickers/character/:id', async (req, p) => {
  const b = await json(req), pic = b.image ? pictureOf(b.image) : null
  if (b.image && !pic) return { ok: false, error: '圖片要是 PNG、JPG 或 WEBP。' }
  const { old, ...r } = stickers.updateCharacter(p.id, { name: b.name, look: b.look, style: b.style, styleFrom: b.styleFrom, ...(pic || {}) })
  if (old) await recycle(old)
  return r
})
route('POST', '/api/stickers/character/:id/remove', async (req, p) => { const { old, ...r } = stickers.removeCharacter(p.id); if (old && fs.existsSync(old)) await recycle(old); return r })
route('POST', '/api/stickers/own', async (req) => { const b = await json(req); return stickers.updateOwn(String(b.char || 'trace'), String(b.id || ''), b) })
route('POST', '/api/stickers/drop', async (req) => { const b = await json(req); const { old, ...r } = stickers.drop(String(b.char || 'trace'), String(b.id || '')); if (old) await recycle(old); return r })
route('POST', '/api/stickers/custom/remove', async (req) => stickers.removeCustom(String((await json(req)).id || '')))
// rename or cover a picture of a set; a renamed picture's old file goes to the Recycle Bin
route('POST', '/api/stickers/set', async (req) => { const { old, ...r } = stickers.setEdit(await json(req)); if (old) await recycle(old); return r })
route('POST', '/api/stickers/pack', async (req) => { const b = await json(req); return stickers.exportPack(String(b.char || 'trace'), Array.isArray(b.ids) ? b.ids.map(String) : []) })
setTimeout(() => toolJobs.recover(), 0)
const TOOL_UPLOADS = path.join(DATA_DIR, 'tool-uploads')
route('GET', '/api/tools', async () => ({ ready: toolJobs.ready(), running: toolJobs.active, jobs: toolJobs.list() }))
route('POST', '/api/tools/file', async (req) => { // a picture to change, or a recording to turn into text; kept on this PC
  const up = String(req.headers['x-upload'] || ''), name = safeName(path.basename(decodeURIComponent(req.headers['x-filename'] || '').replace(/\\/g, '/')))
  if (!/^[a-z0-9]{8,32}$/.test(up) || !name) return { ok: false, error: '缺少檔名。' }
  const dir = path.join(TOOL_UPLOADS, up); fs.mkdirSync(dir, { recursive: true }); const file = freeName(dir, name)
  await new Promise((ok, bad) => { const w = fs.createWriteStream(path.join(dir, file)); req.pipe(w); w.on('finish', ok); w.on('error', bad) })
  return { ok: true, name: file }
})
route('POST', '/api/tools/stop', async () => ({ ok: toolJobs.stop() }))
// 問答: one question in, a plain-text answer or an image / music prompt out (one AI call, started by the user)
route('POST', '/api/ask', async (req) => { const b = await json(req); return askOnce(b.question, b.purpose) })
// 「全部下載」: every picture of one picture job, packed into one zip file (only files kept inside the job's own folder).
// Served under /tools/ (a plain link cannot send the x-trace header that /api/ needs).
async function toolZip(id) {
  const m = toolJobs.list().find((x) => x.id === id)
  if (!m || m.kind !== 'image' || m.status !== 'ready') return null
  const names = [...new Set([...(m.files?.length ? m.files : [m.file]), ...(m.raw || [])])].filter(Boolean)
  const zip = new JSZip(), added = []
  for (const n of names) { const f = toolJobs.inside(id, n); if (f && fs.existsSync(f)) { zip.file(n, fs.readFileSync(f)); added.push(n) } }
  if (!added.length) return null
  return zip.generateAsync({ type: 'nodebuffer' })
}
route('POST', '/api/tools/:kind', async (req, p) => {
  const b = await json(req), kind = p.kind
  const brief = kind === 'music' ? { prompt: String(b.prompt || '').trim().slice(0, 400), seconds: Math.min(240, Math.max(5, Math.round(Number(b.seconds)) || 30)) }
    : kind === 'image' ? { prompt: String(b.prompt || '').trim().slice(0, 600), size: ['square', 'wide', 'tall'].includes(b.size) ? b.size : 'square', count: Math.max(1, Math.floor(Number(b.count)) || 1), ...(Number.isFinite(Number(b.seed)) && b.seed !== null && b.seed !== '' ? { seed: Math.floor(Number(b.seed)) } : {}) }
    : kind === 'speak' ? { text: String(b.text || '').trim().slice(0, 200), voiceId: voices.read(b.voiceId)?.id || voiceProfile()?.id, voiceName: (voiceProfile(voices.read(b.voiceId)?.id))?.name } : {}
  if ((kind === 'music' || kind === 'image') && !brief.prompt) return { ok: false, error: '請先寫一句描述。' }
  if (kind === 'speak' && brief.text.length < 2) return { ok: false, error: '請寫要唸的句子。' }
  const up = /^[a-z0-9]{8,32}$/.test(String(b.upload || '')) ? path.join(TOOL_UPLOADS, b.upload) : null
  const files = up && fs.existsSync(up) ? fs.readdirSync(up).map((n) => ({ name: n, buf: fs.readFileSync(path.join(up, n)) })) : []
  if (kind === 'transcribe' && !files.length) return { ok: false, error: '請先放一個錄音或影片檔。' }
  if (kind === 'transcribe') brief.file = files[0].name
  if (kind === 'image') brief.inputs = files.map((f) => f.name)
  const r = toolJobs.start(kind, brief, files)
  if (up) fs.rmSync(up, { recursive: true, force: true })
  return r
})
route('DELETE', '/api/tools/:id', async (req, p) => { // to the Recycle Bin; the UI asks first
  const f = toolJobs.inside(decodeURIComponent(p.id))
  if (!f || !fs.existsSync(f)) return { ok: false, error: '找不到。' }
  if (toolJobs.active === decodeURIComponent(p.id)) return { ok: false, error: '還在做，先按停止。' }
  await recycle(f); return { ok: true }
})
// 動畫片: story idea -> storyboard (1 AI call); the film itself is drawn with Claude Code + the animation skill
const ANIM_DIR = path.join(DATA_DIR, 'animations'); fs.mkdirSync(ANIM_DIR, { recursive: true })
const NEST = path.join(ARCHIVE_DIR, 'ClaudeAnimationBase_頭頂上的鳥巢', '頭頂上的鳥巢.mp4')
route('GET', '/api/animation', async () => ({
  engine: animEngineReady(), drawing: films.active, example: fs.existsSync(NEST) ? 'ClaudeAnimationBase_頭頂上的鳥巢/頭頂上的鳥巢.mp4' : null,
  boards: fs.readdirSync(ANIM_DIR).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(ANIM_DIR, f), null)).filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at))),
}))
route('POST', '/api/animation/storyboard', async (req) => {
  // any length the user types (10 s to 5 min); the default is 45 s when nothing sensible is typed
  const b = await json(req), idea = String(b.idea || '').trim().slice(0, 600), seconds = Math.min(300, Math.max(10, Math.round(Number(b.seconds)) || 45))
  if (idea.length < 4) return { ok: false, error: '請寫一句故事點子。' }
  const r = await runAI({ task: '動畫：寫劇本和分鏡', prompt: ANIM_STORYBOARD({ idea, seconds }), provider: b.provider, step: 'anim_storyboard' })
  if (!r.ok) return r
  let raw = null; try { raw = extractJSON(r.text) } catch { raw = null }
  const board = animCleanBoard(raw)
  if (!board) return { ok: false, error: 'AI 沒有給出可以用的分鏡，可以再按一次。' }
  const id = 'anim-' + Date.now().toString(36), out = { id, idea, seconds, at: new Date().toISOString(), ...board, prompt: animProductionPrompt(board) }
  fs.writeFileSync(path.join(ANIM_DIR, id + '.json'), JSON.stringify(out, null, 2))
  return { ok: true, board: out }
})
const films = makeFilmJobs({ animDir: ANIM_DIR, outDir: ARCHIVE_DIR }); setTimeout(() => films.recover(), 0)
route('POST', '/api/animation/:id/film', async (req, p) => films.start(path.basename(decodeURIComponent(p.id))))
route('POST', '/api/animation/stop', async () => ({ ok: films.stop() }))
// a finished film made before the app kept its storyboard: the user pastes the production prompt they still have,
// and it is kept as a record linked to that film (marked manual, so it shows no shots that were never written down)
route('POST', '/api/animation/attach', async (req) => {
  const b = await json(req), f = insideArchive(b.film)
  if (!f || !/\.mp4$/i.test(f)) return { ok: false, error: '找不到這支動畫片。' }
  const prompt = String(b.prompt || '').trim().slice(0, 20000)
  if (prompt.length < 20) return { ok: false, error: '請貼上製作提示詞（至少一段完整的文字）。' }
  const id = 'anim-manual-' + Date.now().toString(36)
  const out = { id, idea: '', seconds: null, at: new Date().toISOString(), title: path.basename(f).replace(/\.mp4$/i, ''), logline: '', world: '', motif: '', shots: [], prompt, manual: true, film: { status: 'ready', file: String(b.film) } }
  fs.writeFileSync(path.join(ANIM_DIR, id + '.json'), JSON.stringify(out, null, 2))
  return { ok: true, id }
})
route('DELETE', '/api/animation/:id', async (req, p) => { const f = path.join(ANIM_DIR, path.basename(decodeURIComponent(p.id)) + '.json'); if (fs.existsSync(f)) await recycle(f); return { ok: true } })
route('GET', '/api/voice', async () => {
  const v = voiceProfile()
  return { profile: v ? { id: v.id, name: v.name, text: v.text, seconds: v.seconds, at: v.at } : null, voices: voices.list(), ready: await voiceReady() }
})
route('POST', '/api/voice', async (req) => { // a recording to narrate with; kept on this PC only
  if (req.headers['x-consent'] !== '1') return { ok: false, error: '要先勾選同意：這段聲音是我本人的，或本人已同意讓 TRACE 用它唸旁白。' }
  const text = decodeURIComponent(req.headers['x-text'] || '').trim().slice(0, 300)
  if (text.length < 6) return { ok: false, error: '請把錄音裡說的話一字一字打上來（模型需要錄音＋逐字稿）。' }
  const replace = String(req.headers['x-replace'] || '')
  const name = decodeURIComponent(req.headers['x-name'] || '').trim().slice(0, 20) || voices.read(replace)?.name || '我的聲音'
  const buf = await readBody(req, 80 * 1024 * 1024)
  if (buf.length < 1000) return { ok: false, error: '沒有收到錄音檔。' }
  const id = voices.target(replace), dir = voices.dirOf(id)
  fs.mkdirSync(dir, { recursive: true })
  const src = path.join(dir, 'upload.bin'); fs.writeFileSync(src, buf)
  // the part the user kept (they cut off a bad start or end in the app); without it, the first 30 seconds
  const a = Math.max(0, Number(req.headers['x-start']) || 0), z = Number(req.headers['x-end']) || 0
  const cut = a > 0 ? ['-ss', a.toFixed(2)] : [], len = z > a ? z - a : 30
  const r = await new Promise((ok) => { const c = spawnProc('ffmpeg', ['-v', 'error', '-y', ...cut, '-i', src, '-t', String(Math.min(30, len)), '-ac', '1', '-ar', '24000', path.join(dir, 'ref.next.wav')], { windowsHide: true }); let e = ''; c.stderr.on('data', (d) => (e += d)); c.on('close', (code) => ok({ ok: code === 0, e })); c.on('error', () => ok({ ok: false, e: '這台電腦沒有 ffmpeg' })) })
  fs.rmSync(src, { force: true })
  if (!r.ok) return { ok: false, error: '讀不懂這個錄音檔：' + r.e.trim().slice(-200) }
  const seconds = Math.round((fs.statSync(path.join(dir, 'ref.next.wav')).size - 44) / 48000 * 10) / 10
  if (fs.existsSync(path.join(dir, 'ref.wav'))) await recycle(path.join(dir, 'ref.wav'))
  fs.renameSync(path.join(dir, 'ref.next.wav'), path.join(dir, 'ref.wav'))
  voices.save(id, { name, text, seconds, consent: true, at: new Date().toISOString() })
  if (req.headers['x-primary'] === '1') voices.setPrimary(id)
  return { ok: true, id, name, seconds, note: seconds < 8 ? '錄音有點短，建議 10～30 秒效果比較好。' : '' }
})
route('GET', '/api/voice/pron', async () => ({ fixes: readJ(PRON_FILE, []) }))
route('PUT', '/api/voice/pron', async (req) => {
  const b = await json(req)
  const fixes = (Array.isArray(b.fixes) ? b.fixes : []).map((x) => ({ from: String(x.from || '').trim().slice(0, 20), to: String(x.to || '').trim().slice(0, 20) })).filter((x) => x.from && x.to).slice(0, 100)
  fs.mkdirSync(path.dirname(PRON_FILE), { recursive: true }); fs.writeFileSync(PRON_FILE, JSON.stringify(fixes, null, 2))
  return { ok: true, fixes }
})
route('POST', '/api/voice/:id/primary', async (req, p) => (voices.setPrimary(p.id) ? { ok: true } : { ok: false, error: '找不到這個聲音。' }))
route('POST', '/api/voice/:id/name', async (req, p) => {
  const name = String((await json(req)).name || '').trim().slice(0, 20)
  return name && voices.rename(p.id, name) ? { ok: true } : { ok: false, error: '改名沒有成功。' }
})
route('DELETE', '/api/voice/:id', async (req, p) => { // to the Recycle Bin; the UI asks first
  if (!voices.read(p.id)) return { ok: false, error: '找不到這個聲音。' }
  await recycle(voices.dirOf(p.id)); return { ok: true }
})
route('GET', '/api/voice/:id/audio', async (req, p) => { // play back a stored recording
  const v = voices.read(p.id)
  return v ? { __raw: fs.readFileSync(v.ref), type: 'audio/wav', name: 'voice.wav' } : { ok: false, error: '找不到這個聲音。' }
})
route('GET', '/api/videos/jobs', async () => topicJobs.list())
route('POST', '/api/videos/make', async (req) => {
  const b = await json(req)
  const topic = String(b.topic || '').trim().slice(0, 120)
  if (!topic) return { ok: false, error: '請先寫影片的主題。' }
  const style = ['promo', 'news', 'host'].includes(b.style) ? b.style : 'stage'
  const seconds = Math.min(300, Math.max(10, Math.round(Number(b.seconds)) || 30)) // any length the user types
  const provider = ['claude', 'codex'].includes(b.provider) ? b.provider : getSettings().provider || 'claude'
  const voice = style !== 'promo' ? await voiceFor(b.voiceId, b.dialog ? b.voiceId2 : '') : { use: false, why: '宣傳短片不用旁白' }
  const styleId = b.styleId && insideStyles(String(b.styleId)) && fs.existsSync(insideStyles(String(b.styleId))) ? String(b.styleId) : null
  return topicJobs.start({ topic, audience: String(b.audience || '').trim().slice(0, 80), facts: String(b.facts || '').trim().slice(0, 1500), seconds, style, provider, styleId }, voice)
})
route('POST', '/api/videos/jobs/:id/retry', async (req, p) => { const b = await json(req); return topicJobs.retry(decodeURIComponent(p.id), ['claude', 'codex'].includes(b.provider) ? b.provider : undefined) })
route('POST', '/api/videos/jobs/stop', async () => ({ ok: topicJobs.stop() }))
// 成果展示「照原來的設定再做一次」: same brief and voice as the first time, as a new video (the old one stays).
// Only videos made after the settings were kept can do this; older ones say so instead of guessing.
route('POST', '/api/videos/:id/redo', async (req, p) => {
  const m = readJ(path.join(VIDEOS_DIR, path.basename(decodeURIComponent(p.id)), 'meta.json'), null)
  if (!m?.job?.brief) return { ok: false, error: '這支影片是舊版做的，沒有記下當時的設定，沒辦法照原來的設定再做一次。' }
  return topicJobs.start(m.job.brief, m.job.voice || {})
})
// 製作設定 of a made video, as Markdown: the settings TRACE recorded when it was made (what 「照原來的設定再做一次」 uses)
route('GET', '/api/videos/:id/recipe', async (req, p) => {
  const dir = path.join(VIDEOS_DIR, path.basename(decodeURIComponent(p.id)))
  const m = readJ(path.join(dir, 'meta.json'), null)
  if (!m) return { ok: false, error: '找不到這支影片的記錄。' }
  if (!m.job?.brief) return { ok: false, error: '這支影片是舊版做的或是放進來的，沒有記下當時的製作設定。' }
  const lines = [
    `# ${m.title || p.id}：製作設定`, '',
    `風格：${m.style || '（沒有記錄）'}　來源：${m.source || 'imported'}　做好的時間：${String(m.addedAt || '').slice(0, 16).replace('T', ' ') || '（沒有記錄）'}`, '',
    '## 當時的設定（TRACE 記下的原始資料）', '', '```json', JSON.stringify(m.job.brief, null, 2), '```', '',
    '## 聲音設定', '', '```json', JSON.stringify(m.job.voice || {}, null, 2), '```', '',
    '重新做：在 TRACE 的「成果展示 → 影片」按「照原來的設定再做一次」（會再用 AI 寫一次逐句稿，用量記在帳本）。', '',
  ]
  return { ok: true, markdown: lines.join('\n') }
})
// 作品頁 data for a made video: the settings it was made with, its line-by-line script and the check stills (read only)
route('GET', '/api/videos/:id/work', async (req, p) => {
  const id = path.basename(decodeURIComponent(p.id)), dir = path.join(VIDEOS_DIR, id)
  const m = readJ(path.join(dir, 'meta.json'), null)
  if (!m) return { ok: false, error: '找不到這支影片的記錄。' }
  const script = readJ(path.join(dir, 'video-script.json'), null)
  const stillDir = path.join(dir, 'stills')
  const stills = fs.existsSync(stillDir) ? fs.readdirSync(stillDir).filter((x) => x.endsWith('.jpg')).sort() : []
  return { ok: true, id, title: m.title || id, style: m.style || '', source: m.source || 'imported', addedAt: m.addedAt || '', duration: m.duration ?? null,
    brief: m.job?.brief || null, voice: m.job?.voice || null, script: script || null,
    stills: stills.map((f) => `/videos/${encodeURIComponent(id)}/stills/${encodeURIComponent(f)}`),
    // a 剪片 result: the choices it was cut with and the clips it came from (what was recorded in its job)
    edit: m.job?.kind === 'edit' ? { opts: m.job.opts || {}, clips: (m.job.clips || []).map((c) => c.name), kills: Array.isArray(m.job.kills) ? m.job.kills.length : null, calls: (m.job.calls || []).length } : null }
})
// ---------- 「照腳本做片」: footage + a written script -> promo / how-to video, no AI call ----------
const footageJobs = makeFootageJobs({ videosDir: VIDEOS_DIR, voiceProfile, voiceTools, hostPng: path.join(ROOT, '..', 'public', 'art', 'trace.png'), probe: probeVideo })
setTimeout(() => footageJobs.recover(), 0)
route('GET', '/api/footage', async () => footageJobs.list())
route('POST', '/api/footage', async (req) => {
  const b = await json(req)
  if (!LOOKS[b.look]) return { ok: false, error: '請選版型。' }
  // refused here, before anything is created: a refusal at 「開始」 used to leave a job stuck at 「放素材中…」 for good
  if (footageJobs.active) return { ok: false, error: '另一支影片還在做，請等它完成再按開始。' }
  const checked = parseScript(b.script, Number(b.files) || 0) // checked before any footage is uploaded
  if (checked.errors.length) return { ok: false, error: checked.errors.slice(0, 4).join('；') }
  const opts = { look: b.look, shape: b.shape === 'h' ? 'h' : 'v', target: Math.min(600, Math.max(0, Number(b.target) || 0)), demoire: !!b.demoire, series: String(b.series || '').trim().slice(0, 30) }
  const voice = b.voice ? await voiceFor(b.voiceId) : { use: false, why: '你選擇只上字幕' }
  return footageJobs.create(opts, String(b.title || '').trim().slice(0, 40), b.script, voice)
})
route('POST', '/api/footage/:id/file', async (req, p) => { // one file per request, streamed to disk
  const id = decodeURIComponent(p.id), dir = insideVideos(id, 'src')
  if (!dir || !fs.existsSync(dir)) return { ok: false, error: '找不到這個工作。' }
  const tmp = path.join(dir, `upload-${Date.now()}.part`)
  await new Promise((ok, bad) => { const w = fs.createWriteStream(tmp); req.pipe(w); w.on('finish', ok); w.on('error', bad); req.on('error', bad) })
  return footageJobs.addFile(id, decodeURIComponent(req.headers['x-name'] || 'clip.mp4'), tmp)
})
route('POST', '/api/footage/:id/start', async (req, p) => footageJobs.start(decodeURIComponent(p.id)))
route('POST', '/api/footage/stop', async () => ({ ok: footageJobs.stop() }))
route('GET', '/api/videos/:id/stills', async (req, p) => { const f = insideVideos(decodeURIComponent(p.id), 'stills'); return f && fs.existsSync(f) ? fs.readdirSync(f).filter((x) => x.endsWith('.jpg')).sort() : [] })
// ---------- 「幫我剪片」: the user's own footage, cut on this PC ----------
const MUST_MAX = 6000 // 「一定要放的內容」: long enough for a project's facts; the UI shows the same limit
const styleShot = (id) => { try { return JSON.parse(fs.readFileSync(path.join(STYLES_DIR, id, 'style.json'), 'utf8')).facts?.avgShot || null } catch { return null } }
const editJobs = makeEditJobs({ videosDir: VIDEOS_DIR, runAI, usageFor: (ids) => usageFor(ids), probe: probeVideo, styleShot, techniques })
setTimeout(() => editJobs.recover(), 0)
route('GET', '/api/edits', async () => editJobs.list())
route('GET', '/api/music-styles', async () => { const env = await envCheck(); const t = Object.fromEntries(env.tools.map((z) => [z.id, z.ok])); return { ai: !!(t.gpu && t.ace), styles: Object.entries(MUSIC_STYLES).map(([id, s]) => ({ id, label: s.label, bpm: s.bpm })) } })
route('POST', '/api/edits', async (req) => {
  const b = await json(req)
  if (!EDIT_MODES[b.mode]) return { ok: false, error: '請選要剪哪一種影片。' }
  const opts = { mode: b.mode, music: ['own', 'synth', 'none', 'ai'].includes(b.music) ? b.music : 'none', musicStyle: MUSIC_STYLES[b.musicStyle] ? b.musicStyle : 'game_edm', shape: ['h', 'v', 'auto'].includes(b.shape) ? b.shape : 'auto',
    fx: { zoom: b.fx?.zoom !== false, flash: b.fx?.flash !== false, shake: !!b.fx?.shake }, aiPick: b.mode === 'talk' && !!b.aiPick, captions: b.mode === 'talk' && b.captions === true,
    review: b.review !== false, style: typeof b.style === 'string' && b.style ? b.style : null, shot: 2.5, target: Number(b.target) || null,
    provider: ['claude', 'codex'].includes(b.provider) ? b.provider : getSettings().provider || 'claude' }
  if (opts.music === 'ai') { const env = await envCheck(); const t = Object.fromEntries(env.tools.map((z) => [z.id, z.ok])); if (!t.gpu || !t.ace) return { ok: false, error: '這台電腦不能做 AI 配樂：需要 NVIDIA 顯示卡和 ACE-Step（家裡電腦才有）。可以改用自己的音樂或 TRACE 合成的節奏。' } }
  return editJobs.create(opts, String(b.title || '').trim().slice(0, 40))
})
route('POST', '/api/edits/:id/file', async (req, p) => { // one clip or the music, streamed to disk (footage can be large)
  const id = decodeURIComponent(p.id), dir = insideVideos(id, 'src')
  if (!dir || !fs.existsSync(dir)) return { ok: false, error: '找不到這個剪片工作。' }
  const tmp = path.join(dir, `upload-${Date.now()}.part`)
  await new Promise((ok, bad) => { const w = fs.createWriteStream(tmp); req.pipe(w); w.on('finish', ok); w.on('error', bad); req.on('error', bad) })
  if (fs.statSync(tmp).size < 1000) { fs.rmSync(tmp, { force: true }); return { ok: false, error: '檔案是空的。' } }
  return editJobs.addFile(id, decodeURIComponent(req.headers['x-name'] || 'clip.mp4'), tmp, req.headers['x-kind'] === 'music' ? 'music' : 'clip')
})
route('POST', '/api/edits/:id/start', async (req, p) => editJobs.start(decodeURIComponent(p.id)))
route('POST', '/api/edits/:id/confirm', async (req, p) => { const b = await json(req); return editJobs.confirm(decodeURIComponent(p.id), b.kills) })
route('POST', '/api/edits/:id/retry', async (req, p) => { const b = await json(req); return editJobs.retry(decodeURIComponent(p.id), ['claude', 'codex'].includes(b.provider) ? b.provider : undefined) })
route('POST', '/api/edits/stop', async () => ({ ok: editJobs.stop() }))
// 做報告 with Word files: reading is local; only /requirements sends text to an AI, after the user agrees in the UI
const reports = reportFiles(DATA_DIR)
const outputFile = makeExporter({ reports, soffice: SOFFICE, previewDir: path.join(DATA_DIR, 'previews') })
route('POST', '/api/report/read', async (req) => {
  const name = decodeURIComponent(req.headers['x-filename'] || '')
  if (!/\.docx$/i.test(name)) return { ok: false, error: '只能讀 Word 的 .docx 檔（舊的 .doc 請先在 Word 另存成 .docx）。' }
  const buf = await readBody(req)
  const info = await readDocx(buf)
  if (!info) return { ok: false, error: '這個檔案打不開，可能不是正常的 Word 檔。' }
  const { text, ...rest } = info
  return { ok: true, id: reports.save(buf), name, chars: text.length, ...rest }
})
route('POST', '/api/report/ref', async (req) => { // 作業材料: read the text on this PC; it is only sent with the writing request
  const name = decodeURIComponent(req.headers['x-filename'] || '')
  if (!/\.(docx|txt|md)$/i.test(name)) return { ok: false, error: '參考資料目前只能放 .docx、.txt、.md（其他的請把文字貼到筆記欄）。' }
  const buf = await readBody(req)
  const text = /\.docx$/i.test(name) ? (await readDocx(buf))?.text : buf.toString('utf8')
  if (!text?.trim()) return { ok: false, error: '讀不到文字（圖片或掃描檔目前讀不到）。' }
  if (text.includes('\uFFFD')) return { ok: false, error: '這個文字檔不是 UTF-8，請用記事本另存成 UTF-8。' }
  return { ok: true, name, text: text.slice(0, 20000), cut: text.length > 20000 }
})
route('POST', '/api/report/image', async (req) => {
  const id = reports.saveImage(await readBody(req))
  return id ? { ok: true, id } : { ok: false, error: '只能放 PNG 或 JPG 圖片。' }
})
route('POST', '/api/report/requirements', async (req) => {
  const b = await json(req)
  const buf = reports.load(b.id)
  const info = buf && await readDocx(buf)
  if (!info?.text) return { ok: false, error: '讀不到這份文件的文字（如果內容是圖片或掃描檔，目前讀不到）。' }
  const r = await runAI({ task: '讀報告要求', prompt: REQUIREMENTS(info.text.slice(0, 20000)), provider: b.provider })
  if (!r.ok) return r
  let found = null; try { found = extractJSON(r.text) } catch { found = null }
  if (!found) return { ok: false, error: 'AI 沒有給出看得懂的結果，可以再按一次。' }
  return { ok: true, found, cut: info.text.length > 20000 }
})
route('POST', '/api/outline', async (req) => { // step 1 of 創作室: one AI call, the user reads and edits the result
  const b = await json(req)
  if (!b.brief?.trim()) return { ok: false, error: '請先寫下需求。' }
  const ids = (b.knowledgeIds || []).map(Number)
  const cards = ids.length ? all(`SELECT title, category, rule FROM knowledge WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : []
  const kind = b.kind || '簡報大綱'
  const r = await runAI({ task: `大綱：${kind}`, prompt: b.plain ? PLAIN_OUTLINE({ brief: b.brief }) : OUTLINE({ kind, brief: b.brief, cards, skeleton: b.skeleton }), provider: b.provider })
  if (!r.ok) return r
  let outline = null; try { outline = cleanOutline({ ...JSON.parse(r.text.match(/\{[\s\S]*\}/)[0]), plain: !!b.plain }) } catch {}
  return outline ? { ok: true, outline } : { ok: false, error: 'AI 沒有給出可以用的大綱，可以再按一次。' }
})
route('POST', '/api/create', async (req) => {
  const b = await json(req)
  if (!b.brief?.trim()) return { ok: false, error: '請先寫下需求。' }
  // answers to the outline's missing items (typed or brought back from 問答) are facts the writer may use
  const more = extraFacts(b.extra)
  if (more) b.brief = b.brief + String.fromCharCode(10, 10) + more
  const ids = (b.knowledgeIds || []).map(Number)
  const cards = ids.length ? all(`SELECT title, category, rule FROM knowledge WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : []
  const kind = b.kind || '簡報大綱'
  const r = await runAI({ task: `創作：${kind}`, prompt: CREATE(kind, b.brief, cards, { skeleton: b.skeleton, outline: cleanOutline(b.outline) }), provider: b.provider })
  if (!r.ok) return r
  const title = b.title?.trim() || b.brief.trim().slice(0, 24)
  const i = run(`INSERT INTO outputs(project_id, title, kind, brief, content, knowledge_ids, call_id, skeleton, outline) VALUES(?,?,?,?,?,?,?,?,?)`, b.projectId || null, title, kind, b.brief, r.text, JSON.stringify(ids), r.callId, skeletonKey(b.skeleton, kind), cleanOutline(b.outline) ? JSON.stringify(cleanOutline(b.outline)) : null)
  if (b.projectId) run(`UPDATE projects SET updated_at=datetime('now','localtime') WHERE id=?`, b.projectId)
  if (kind === '報告' && b.word) reports.attach(i.lastInsertRowid, b.word)
  return { ok: true, id: Number(i.lastInsertRowid) }
})
route('GET', '/api/outputs', async () => all(`SELECT o.id, o.title, o.kind, o.project_id, o.created_at, p.name project FROM outputs o LEFT JOIN projects p ON p.id=o.project_id ORDER BY o.id DESC`))
route('GET', '/api/outputs/:id', async (req, p) => { return get(`SELECT * FROM outputs WHERE id=?`, p.id) })
route('PUT', '/api/outputs/:id', async (req, p) => { const b = await json(req); run(`UPDATE outputs SET title=COALESCE(?,title), content=COALESCE(?,content) WHERE id=?`, b.title ?? null, b.content ?? null, p.id); return { ok: true } })
route('DELETE', '/api/outputs/:id', async (req, p) => {
  const o = get(`SELECT title, content FROM outputs WHERE id=?`, p.id)
  if (o) { // the text lives in the database: drop a copy of it into the Recycle Bin first
    const f = path.join(DATA_DIR, 'trash', `${String(o.title).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) || '成果'}-${Number(p.id)}.md`)
    fs.writeFileSync(f, o.content || ''); await recycle(f)
  }
  run(`DELETE FROM outputs WHERE id=?`, p.id); reports.remove(p.id); return { ok: true }
})

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  try {
    const host = (req.headers.host || '').split(':')[0]
    if (!['127.0.0.1', 'localhost'].includes(host)) return send(res, 403, { error: 'forbidden' }) // DNS-rebinding guard
    const url = new URL(req.url, `http://${req.headers.host}`)
    if (url.pathname.startsWith('/api/')) {
      // custom header => browsers must pre-flight cross-site requests, which this server never allows (CSRF guard)
      if (!req.headers['x-trace']) return send(res, 403, { error: 'forbidden' })
      for (const r of routes) {
        if (r.method !== req.method) continue
        const m = url.pathname.match(r.re)
        if (m) {
          const out = await r.fn(req, m.groups || {}, url, res)
          if (out?.__raw) { res.writeHead(200, { 'Content-Type': out.type, 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(out.name)}` }); return res.end(out.__raw) }
          return send(res, 200, out)
        }
      }
      return send(res, 404, { error: 'not found' })
    }
    if (url.pathname.startsWith('/report-shot/')) { // 作業截圖的小圖（<img> 不能帶 x-trace，所以不放在 /api 下）
      const buf = reports.loadImage(url.pathname.split('/')[2])
      return buf ? send(res, 200, buf, buf[0] === 0xff ? 'image/jpeg' : 'image/png') : send(res, 404, 'not found', 'text/plain')
    }
    if (url.pathname.startsWith('/files/')) { // stored reference files (thumbnails, previews)
      const r = get(`SELECT stored, name FROM refs WHERE id=?`, url.pathname.split('/')[2])
      const f = r && path.join(FILES_DIR, r.stored)
      if (!f || !fs.existsSync(f)) return send(res, 404, 'not found', 'text/plain')
      return send(res, 200, fs.readFileSync(f), MIME[path.extname(f).toLowerCase()] || 'application/octet-stream')
    }
    if (url.pathname.startsWith('/decks/')) { // uploaded deck previews, served sandboxed
      const parts = url.pathname.split('/').slice(2).map((x) => decodeURIComponent(x))
      const f = insideDecks(...parts)
      if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(res, 404, 'not found', 'text/plain')
      const ext = path.extname(f).toLowerCase()
      const head = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Security-Policy': 'sandbox allow-scripts' }
      if (ext === '.pptx') { head['Content-Type'] = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'; head['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(f))}` }
      let body = fs.readFileSync(f)
      // decks made before 2026-11-27 switched their animation off whenever Windows "Animation effects" is off; play them with motion
      if (ext === '.html' || ext === '.htm') body = Buffer.from(body.toString('utf8').replace('@media (prefers-reduced-motion:reduce){.slide.on .a{animation:none;opacity:1}#motif{transition:none}}', ''), 'utf8')
      res.writeHead(200, head); return res.end(body)
    }
    if (url.pathname.startsWith('/archive-preview/')) { const [k] = url.pathname.split('/').slice(2); const f = /^[a-f0-9]{16}$/.test(k) ? path.join(PREVIEW_DIR, k, 'preview.pdf') : null
      if (!f || !fs.existsSync(f)) return send(res, 404, 'not found', 'text/plain'); res.writeHead(200, { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' }); return pipeline(fs.createReadStream(f), res, () => {}) }
    if (url.pathname.startsWith('/notes/')) return serveArchive(NOTES_DIR, req, res, url) // storyboard pages shown on a 作品頁, read-only
    if (url.pathname.startsWith('/archive/')) return serveArchive(ARCHIVE_DIR, req, res, url) // finished works in 成果/, read-only
    if (url.pathname.startsWith('/models/')) { // demo images / sounds of the local AI models
      const parts = url.pathname.split('/').slice(2).map((x) => decodeURIComponent(x))
      const base = path.join(DATA_DIR, 'models'), f = path.resolve(base, ...parts)
      if (!f.startsWith(base + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(res, 404, 'not found', 'text/plain')
      const type = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.mp4': 'video/mp4' }[path.extname(f).toLowerCase()] || 'application/octet-stream'
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'max-age=3600' }); return res.end(fs.readFileSync(f))
    }
    if (url.pathname.startsWith('/style-preview/')) { // the sample picture huashu-design ships for each of its 32 styles
      const m = /^\/style-preview\/([pe])(\d\d)\.jpg$/.exec(url.pathname)
      const dir = m && path.join(ROOT, '..', '..', '.agents', 'skills', 'huashu-design', 'assets', 'style-specimens', m[1] === 'p' ? 'ppt' : 'east')
      const name = dir && fs.existsSync(dir) && fs.readdirSync(dir).find((x) => x.startsWith(m[2] + '-') && x.endsWith('.jpg'))
      if (!name) return send(res, 404, 'not found', 'text/plain')
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=3600' }); return res.end(fs.readFileSync(path.join(dir, name)))
    }
    if (url.pathname.startsWith('/stickers/')) { // 貼圖工作台 pictures (an <img> cannot send x-trace, so it is served here, like /tools/)
      const name = decodeURIComponent(url.pathname.split('/')[2] || ''), refOf = /^ref-([a-z][a-z0-9]*)$/.exec(name)
      const f = refOf ? stickers.refPath(refOf[1]) : stickers.picPath(name)
      if (!f || !fs.existsSync(f)) return send(res, 404, 'not found', 'text/plain')
      const type = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(f).toLowerCase()] || 'image/png'
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); return res.end(fs.readFileSync(f))
    }
    if (url.pathname.startsWith('/tools/')) { // results of 小工具 (music, pictures, voice, text); ?download saves it
      const [id, file] = url.pathname.split('/').slice(2).map((x) => decodeURIComponent(x))
      if (file === 'zip' && req.method === 'GET') { // 全部下載 of one picture job
        const buf = await toolZip(id)
        if (!buf) return send(res, 404, 'not found', 'text/plain')
        res.writeHead(200, { 'Content-Type': 'application/zip', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(`TRACE-${id}.zip`)}` })
        return res.end(buf)
      }
      const f = id && file ? toolJobs.inside(id, file) : null
      if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(res, 404, 'not found', 'text/plain')
      const ext = path.extname(f).toLowerCase()
      const size = fs.statSync(f).size, range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '') // ranges let the players seek (fast-forward)
      const head = { 'Content-Type': { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' }[ext] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' }
      if (url.searchParams.has('download')) head['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(`TRACE-${id}${ext}`)}`
      if (range && size) {
        const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2] || 0)), end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
        if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end() }
        res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 })
        return pipeline(fs.createReadStream(f, { start, end }), res, () => {})
      }
      res.writeHead(200, { ...head, 'Content-Length': size }); return pipeline(fs.createReadStream(f), res, () => {})
    }
    if (url.pathname.startsWith('/videos/') || url.pathname.startsWith('/styles/')) {
      const parts = url.pathname.split('/').slice(2).map((x) => decodeURIComponent(x))
      const f = url.pathname.startsWith('/styles/') ? insideStyles(...parts) : insideVideos(...parts)
      if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(res, 404, 'not found', 'text/plain')
      const type = f.endsWith('.mp4') ? 'video/mp4' : f.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream'
      const size = fs.statSync(f).size, range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '')
      const head = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' }
      if (url.searchParams.has('download')) head['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent((videoList().find((v) => v.id === parts[0])?.title || 'video') + '.mp4')}`
      if (range) {
        const start = range[1] ? Number(range[1]) : 0, end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
        res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 })
        return pipeline(fs.createReadStream(f, { start, end }), res, () => {})
      }
      res.writeHead(200, { ...head, 'Content-Length': size }); return pipeline(fs.createReadStream(f), res, () => {})
    }
    if (/^\/export-(txt|pdf)\//.test(url.pathname)) { // download an output as plain text or PDF
      const [, kind, id] = /^\/export-(txt|pdf)\/([^/]+)/.exec(url.pathname) || []
      const o = id && get(`SELECT title, content FROM outputs WHERE id=?`, id)
      if (!o) return send(res, 404, 'not found', 'text/plain')
      let buf
      try { buf = await outputFile(id, o, kind) } catch (e) { return send(res, 500, String(e.message || e), 'text/plain; charset=utf-8') }
      res.writeHead(200, { 'Content-Type': kind === 'pdf' ? 'application/pdf' : 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(`${o.title}.${kind}`)}` })
      return res.end(buf)
    }
    if (url.pathname.startsWith('/export-docx/')) { // download an output as a Word document
      const o = get(`SELECT title, content FROM outputs WHERE id=?`, url.pathname.split('/')[2])
      if (!o) return send(res, 404, 'not found', 'text/plain')
      const buf = await reports.exportDocx(url.pathname.split('/')[2], o.content, o.title)
      res.writeHead(200, { 'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(o.title + '.docx')}` })
      return res.end(buf)
    }
    if (url.pathname.startsWith('/export/')) { // download an output as Markdown
      const o = get(`SELECT title, content FROM outputs WHERE id=?`, url.pathname.split('/')[2])
      if (!o) return send(res, 404, 'not found', 'text/plain')
      res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(o.title + '.md')}` })
      return res.end(o.content)
    }
    let f = path.join(DIST, decodeURIComponent(url.pathname))
    if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html')
    if (!fs.existsSync(f)) return send(res, 503, '還沒有建置畫面，請先執行 npm run build。', 'text/plain; charset=utf-8')
    send(res, 200, fs.readFileSync(f), MIME[path.extname(f)] || 'application/octet-stream')
  } catch (e) {
    send(res, 500, { ok: false, error: String(e.message || e) })
  }
})
server.listen(PORT, '127.0.0.1', () => console.log(`[TRACE] http://127.0.0.1:${PORT}  資料：${DATA_DIR}`))
