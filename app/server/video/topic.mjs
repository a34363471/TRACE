// Topic video job: topic -> (AI, 1 call) line-by-line script with one visual action per line -> (this PC) voice or caption timing
// -> (this PC) frames drawn by stage.html -> MP4 in the gallery. Each step saves its result, so a retry continues where it stopped.
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { buildStage, renderVideo, renderStills } from './render.mjs'
import { makeMusic, writeWav } from './music.mjs'
import { autoCheck } from './autocheck.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const VIDEO_BUDGET = 30000 // tokens per video (one script call, retried once at most)
// the character's sticker set: each spoken line picks a mood, the renderer shows the sticker with that mood
// (2026-12-12: every video used to show the same one picture in the same corner)
let MOODS = [], STICKERS = []
export function setStickers(list) { STICKERS = list.filter((x) => x.file); MOODS = [...new Set(STICKERS.flatMap((x) => x.mood.split('、')))] }
function pickStickers(beats) {
  if (!STICKERS.length) return { pics: {}, beats }
  const used = {}, pics = {}
  let prev = '', corner = 0
  const out = beats.map((b, i) => {
    const end = b.act?.type === 'end'
    const want = b.mood ? STICKERS.filter((x) => x.mood.split('、').some((w) => b.mood.includes(w) || w.includes(b.mood))) : []
    const pool = (want.length ? want : STICKERS).filter((x) => x.id !== prev)
    const pick = pool.sort((a, c) => (used[a.id] || 0) - (used[c.id] || 0) || (a.id < c.id ? -1 : 1))[want.length ? 0 : (i * 7) % Math.max(1, pool.length)]
    used[pick.id] = (used[pick.id] || 0) + 1; prev = pick.id; pics[pick.id] = pick.file
    // pose: big statements pop out, every fourth ordinary line peeks in from the edge, the end card shows two
    const pose = end ? 'duo' : b.act?.type === 'big' ? 'pop' : (++corner % 4 === 0 ? 'peek' : 'corner')
    return { ...b, pic: pick.id, pose }
  })
  const endB = out.find((b) => b.pose === 'duo')
  if (endB) { const two = STICKERS.find((x) => x.id !== endB.pic && /開心|得意|有力|溫暖/.test(x.mood)) || STICKERS.find((x) => x.id !== endB.pic); if (two) { endB.pic2 = two.id; pics[two.id] = two.file } }
  return { pics, beats: out }
}
export const STYLES = { stage: '舞台教學片', promo: '像素宣傳短片', news: '直式資訊解說', host: '主持人卡片' }
const VERTICAL = ['promo', 'news', 'host']
const ACTS = ['big', 'pills', 'cards', 'steps', 'checklist', 'counter', 'compare', 'typing', 'chapter', 'window', 'bars', 'alert', 'verdict', 'timeline', 'toggle', 'end']
const ACCENTS = { 金色: '#f4c95d', 天空藍: '#8fd3ff', 粉紅: '#ff8fc8', 薄荷綠: '#7ee0b5', 紫色: '#b79cff', 橘色: '#ff9e5e' }
const readJSON = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }
const writeJSON = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2))
const extractJSON = (t) => { const m = String(t || '').match(/\{[\s\S]*\}/); if (!m) return null; try { return JSON.parse(m[0]) } catch { return null } }
const PLAIN = (t) => String(t ?? '').replace(/[{}]/g, '')
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)

/** How many lines (stage) or sections (promo) fit the length. Speech ≈ 1.7 s a line; captions alone need longer to read. */
export function beatCount(style, seconds, voice) {
  if (style === 'promo') return Math.max(5, Math.round(seconds / 3.4))
  return Math.max(6, Math.round(seconds / 3)) // measured: a spoken line ≈ 2.9 s (5.4 chars/s); captions alone ≈ 2.8 s
}

// what TRACE really does, given to the AI when the topic is about TRACE so it does not invent features
const TRACE_FACTS = `TRACE 的真實功能（主題提到 TRACE 時，只能照這些寫，不可以編造其他功能）：
- 一人工作室：一個人用 TRACE 做簡報、報告、影片、配樂、貼圖；AI 用使用者自己的 Claude 或 Codex 帳號，每次呼叫都記在用量帳本。
- 做報告：作業、書面報告（也能寫社群貼文、影片腳本）。AI 先給大綱和「還想知道這些」（照題目問缺的資料，可以按「去問答查」），使用者同意才寫全文；可以匯出 Word。
- 做簡報：填主題 → AI 寫內容並設計三個方向 → 挑一個 → HTML（有動畫）＋ PPTX，逐頁檢查，有問題的頁只修那一頁。
- 做影片（一個入口，6 種剪法，每種剪法一張「學到的風格」）：橫式講解、一問一答（兩個聲音）、直式解說（角色照每句情緒換貼圖）、節拍卡點（沒素材做宣傳片；有素材剪遊戲擊殺或活動）、講話精華（剪掉停頓、上字幕）、動畫片（先看分鏡再一個鏡頭一個鏡頭畫）。
- 學影片的風格：丟一支喜歡的影片，在這台電腦量剪接、節奏、字幕、音效（不叫 AI、不上傳），併進同一種剪法的風格卡。
- 招式庫：每支影片做完會在這台電腦自動檢查（黑畫面、音量、字幕、旁白對不對、節奏），分數加到用到的招上；使用者按 👍👎 算三倍。
- 小工具（都在這台電腦跑）：問答（Claude 可以上網查今天的時事）、AI 配樂、生圖・改圖、貼圖工作室、錄我的聲音（用語音模型唸任何一段話）、語音轉文字。
- 其他：成果展示、今日總結、聊天（角色會幫你打開對的功能）、白天／夜晚切換、中英文介面切換、背景音樂、資源包與搬家。TRACE 不會自己在背景呼叫 AI。`

export function SCRIPT_PROMPT(brief, n, voice) {
  const dialog = !!voice?.dialog && brief.style !== 'promo'
  const promo = brief.style === 'promo', vert = brief.style === 'news' || brief.style === 'host'
  return `你是短影音編劇。請替下面的主題寫一支${promo ? `直式、跟著 120 BPM 節拍剪的宣傳短片（約 ${brief.seconds} 秒，沒有旁白，只有大標題和畫面）` : `${brief.style === 'news' ? '直式資訊解說短片' : brief.style === 'host' ? '直式、由主持人角色帶著講的短片（先給成果，再教怎麼做，結尾只給一個動作）' : '橫式教學片'}（約 ${brief.seconds} 秒，${voice ? '有旁白，一句一句唸' : '沒有旁白，只有字幕'}）`}的逐${promo ? '段' : '句'}稿。

主題：${brief.topic}
${brief.audience ? `給誰看：${brief.audience}\n` : ''}${/trace/i.test(brief.topic + ' ' + (brief.facts || '')) ? TRACE_FACTS + String.fromCharCode(10) : ''}${brief.facts ? `使用者提供、可以使用的事實和數字：\n${brief.facts}\n` : '使用者沒有提供任何數字。\n'}
規則：
1. 一共 ${n} ${promo ? '段' : '句'}（可以多或少 1）。第一${promo ? '段' : '句'}要抓住注意力；最後一${promo ? '段' : '句'}用 end 收尾。
2. 每一${promo ? '段' : '句'}都有剛好一個畫面動作 act（從下面挑），而且要和這句話的意思一致。不要連續兩${promo ? '段' : '句'}用同一種 act。
3. zh：畫面上的${promo ? '大標題，最多 12 個字' : '中文字幕，最多 16 個字'}，用 {} 標出一個重點詞，例如「只要{三步}」。
4. ${promo ? 'en：標題下面的一行小字（中文或英文都可以，最多 20 個字）。bars：這段幾小節，1 或 2（1 小節 = 2 秒）。' : `say：旁白要唸的句子，8～14 個字（和 zh 意思一樣，不要有 {}、不要有表情符號；英文縮寫照常寫）。en：英文翻譯，短。`}
5. 不可以編造數字、統計、引用或品牌說法。counter 只能用「使用者提供」的數字，並把來源寫在 source；使用者沒提供數字就不要用 counter。
6. ${promo ? '' : '大約每 40～60 秒放一句 chapter（章節卡）；30 秒的片可以只在開頭後放一次。'}文字要口語、短、有節奏，用繁體中文。
${vert ? '另外：可以在 3～5 句加 "tag"：一個貼在畫面上方的短標籤（最多 8 字，例如「AI agent」「12/10 上線」）。\n' : ''}${vert ? '另外：每一句可以加 "head"（段落標題，最多 10 個字，用 {} 標重點）；同一段的下一句不用重寫，大約 2～3 句換一個。\n' : ''}${brief.style === 'host' ? '另外：主持人要佔滿畫面時用 big；只看成果畫面時，那一句加 "full": true。\n' : ''}7. accent：從「${Object.keys(ACCENTS).join('、')}」挑一個最適合主題的顏色。
${!promo && MOODS.length ? `另外：每一句加 "mood"：從「${MOODS.join('、')}」挑一個最符合這句語氣的情緒（畫面上的角色會換成那個表情），相鄰兩句盡量不要一樣。\n` : ''}${dialog ? '8. 這是一問一答的影片：有旁白的每一句都要加 "who"，"ask" 是觀眾（使用者）會問的問題，"answer" 是設計這個工具的人的回答。第一句一定是 ask；ask 和 answer 大致輪流，每個 ask 後面接一個 answer，不要連續三句都是同一個人。ask 要像真的會問的話（例如「這個要怎麼開始？」），answer 只回答有依據的內容。\n' : ''}

act 可以用的種類（欄位照寫）：
- {"type":"big","text":"重點句，可以用 {}","sub":"一行補充（可省略）"}
- {"type":"pills","items":["2～4 個短詞"]}
- {"type":"cards","items":[{"title":"最多 8 字","sub":"最多 14 字"}]}（2～3 張）
- {"type":"steps","items":["2～4 個步驟，每個最多 8 字"]}
- {"type":"checklist","items":["2～5 項，每項最多 14 字"]}
- {"type":"counter","to":600,"prefix":"","suffix":" 家","label":"說明","source":"來源"}
- {"type":"compare","bad":"以前／錯的做法（最多 14 字）","good":"現在／對的做法（最多 14 字）"}
- {"type":"typing","label":"欄位名稱","text":"打字出現的內容（最多 16 字）"}
- {"type":"chapter","text":"章節小字","text2":"章節大字（最多 6 字）"}
- {"type":"window","label":"視窗名稱（最多 14 字）","items":["2～4 行畫面上的內容，每行最多 12 字"]}
- {"type":"bars","items":[{"label":"最多 6 字","value":10}],"unit":"單位","source":"來源"}（2～3 根，只能用使用者提供的數字）
- {"type":"alert","text":"要小心的重點（最多 12 字）","sub":"補一句（最多 16 字）"}（風險、警告、權限太大這類）
- {"type":"verdict","options":["真的","沒證據"],"pick":0}（兩個選項亮起其中一個：判斷是不是、對不對）
- {"type":"timeline","items":[{"when":"10 月","what":"最多 8 字"}]}（2～4 個時間點，只能用主題或使用者提供的時間）
- {"type":"toggle","label":"設定名稱（最多 12 字）","from":"開","to":"關"}（教觀眾去改一個設定）
- {"type":"end","title":"片名或一句收尾（最多 12 字）","sub":"一行小字"}

只輸出 JSON，不要其他文字：
{"title":"影片名稱（最多 16 字）","accent":"金色","${promo ? 'sections' : 'lines'}":[{${promo ? '"zh":"…","en":"…","bars":2' : '"say":"…","zh":"…","en":"…"' + (MOODS.length ? ',"mood":"…"' : '') + (dialog ? ',"who":"ask"' : '')},"act":{…}}]}`
}

/** Clean the AI's script into beats. Returns { script } or { problems }. */
export function checkVideoScript(raw, style) {
  const problems = []
  const list = raw && (style === 'promo' ? raw.sections || raw.lines : raw.lines || raw.sections)
  if (!Array.isArray(list) || list.length < 3) return { problems: ['沒有逐句稿'] }
  const beats = list.slice(0, 60).map((b, i) => {
    const a = b.act && typeof b.act === 'object' ? { ...b.act } : { type: 'big' }
    if (!ACTS.includes(a.type)) { problems.push(`第 ${i + 1} 句的畫面動作「${a.type}」不認得，改成大字`); a.type = 'big' }
    const items = Array.isArray(a.items) ? a.items.slice(0, 5) : []
    const act = { type: a.type }
    if (a.type === 'big') Object.assign(act, { text: str(a.text || b.zh, 30), sub: str(a.sub, 30) })
    if (a.type === 'window') Object.assign(act, { label: str(a.label, 18), items: items.slice(0, 4).map((x) => str(x, 16)).filter(Boolean) })
    if (a.type === 'bars') Object.assign(act, { unit: str(a.unit, 6), source: str(a.source, 30), items: items.slice(0, 3).map((x) => ({ label: str(x?.label, 8), value: Number(x?.value) || 0 })).filter((x) => x.label && x.value > 0) })
    if (['pills', 'steps', 'checklist'].includes(a.type)) act.items = items.map((x) => str(typeof x === 'string' ? x : x?.title, 18)).filter(Boolean)
    if (a.type === 'cards') act.items = items.slice(0, 3).map((x) => (typeof x === 'string' ? { title: str(x, 12) } : { title: str(x?.title, 12), sub: str(x?.sub, 20) })).filter((x) => x.title)
    if (a.type === 'counter') Object.assign(act, { to: Number(String(a.to).replace(/[^\d.]/g, '')) || 0, prefix: str(a.prefix, 4), suffix: str(a.suffix, 10), label: str(a.label, 20), source: str(a.source, 30) })
    if (a.type === 'compare') Object.assign(act, { bad: str(a.bad, 20), good: str(a.good, 20) })
    if (a.type === 'typing') Object.assign(act, { label: str(a.label, 12), text: str(a.text, 20) })
    if (a.type === 'chapter') Object.assign(act, { text: str(a.text, 12), text2: str(a.text2, 8) })
    if (a.type === 'end') Object.assign(act, { title: str(a.title, 18), sub: str(a.sub, 30) })
    if (a.type === 'alert') Object.assign(act, { text: str(a.text || b.zh, 16), sub: str(a.sub, 20) })
    if (a.type === 'verdict') { const o = (Array.isArray(a.options) ? a.options : []).map((x) => str(x, 6)).filter(Boolean).slice(0, 2); Object.assign(act, o.length === 2 ? { options: o, pick: Number(a.pick) === 1 ? 1 : 0 } : { type: 'big', text: str(b.zh, 30) }) }
    if (a.type === 'timeline') act.items = items.slice(0, 4).map((x) => ({ when: str(x?.when, 8), what: str(x?.what, 10) })).filter((x) => x.when && x.what)
    if (a.type === 'toggle') Object.assign(act, { label: str(a.label, 14), from: str(a.from, 4) || '開', to: str(a.to, 4) || '關' })
    if (act.items && act.items.length < 2) { act.type = 'big'; act.text = str(b.zh, 30); delete act.items }
    if (act.type === 'counter' && !act.to) { act.type = 'big'; act.text = str(b.zh, 30) }
    const zh = str(b.zh, style === 'promo' ? 16 : 22) || str(act.text || act.title, 16)
    return { zh, say: style === 'promo' ? '' : str(b.say || PLAIN(zh), 40), en: str(b.en, 70), bars: style === 'promo' ? (Number(b.bars) === 1 ? 1 : 2) : undefined, head: str(b.head, 16) || undefined, full: b.full === true || undefined, who: b.who === 'ask' ? 'ask' : b.who === 'answer' ? 'answer' : undefined, mood: str(b.mood, 8) || undefined, tag: str(b.tag, 10) || undefined, act }
  }).filter((b) => b.zh)
  if (beats.length < 3) return { problems: ['逐句稿太短'] }
  if (beats.at(-1).act.type !== 'end') beats.push({ zh: str(raw.title, 16) || 'THE END', say: '', en: '', bars: 2, act: { type: 'end', title: str(raw.title, 18), sub: '' } })
  return { script: { title: PLAIN(str(raw.title, 20)) || PLAIN(beats[0].zh), accent: ACCENTS[raw.accent] || ACCENTS.金色, beats }, problems }
}

export function proc(cmd, args, { cwd, env = {}, timeout = 1200000, onChild = () => {} } = {}) {
  return new Promise((ok) => {
    const c = spawn(cmd, args, { cwd, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8', ...env } })
    onChild(c)
    let out = ''; c.stdout?.on('data', (d) => (out += d)); c.stderr?.on('data', (d) => (out += d))
    const timer = setTimeout(() => { try { spawn('taskkill', ['/PID', String(c.pid), '/T', '/F'], { windowsHide: true }) } catch {} }, timeout)
    c.on('close', (code) => { clearTimeout(timer); ok({ ok: code === 0, out: out.trim() }) })
    c.on('error', (e) => { clearTimeout(timer); ok({ ok: false, out: String(e.message) }) })
  })
}

// the user's own voice, cloned on this PC (Qwen3-TTS), the clearest take of each line picked by speech recognition.
// Writes <dir>/vo/voice.wav and <dir>/timing.json.
export async function speak(dir, says, { voiceProfile, voiceProfile2, whos, voiceTools, progress, stopped, onChild }) {
  const vp = voiceProfile()
  if (!vp) throw new Error('選的聲音找不到了（可能已丟到資源回收筒）。')
  const vp2 = whos && voiceProfile2 ? voiceProfile2() : null // the second voice of a question-and-answer video
  if (whos && voiceProfile2 && !vp2) throw new Error('選的第二個聲音找不到了（可能已丟到資源回收筒）。')
  fs.mkdirSync(path.join(dir, 'vo'), { recursive: true })
  // tts.py / pick.py read script.json in the folder
  writeJSON(path.join(dir, 'script.json'), { voice: { ref: vp.ref, refText: vp.text }, ...(vp2 ? { voice2: { ref: vp2.ref, refText: vp2.text } } : {}), lines: says.map((say, i) => ({ say, ...(vp2 && whos[i] === 'ask' ? { who: 'b' } : {}) })) })
  const py = path.join(voiceTools().ttsDir, 'venv', 'Scripts', 'python.exe')
  const opts = { onChild, env: { TRACE_TTS_DIR: voiceTools().ttsDir }, timeout: 300000 + says.length * 90000 } // long scripts take long
  await proc('python', [path.join(HERE, 'say.py'), dir, voiceTools().pron || ''], opts)
  if (stopped()) throw new Error('已停止。')
  progress(`用你的聲音唸稿（${says.length} 句，每句唸 3 次，挑最清楚的）…`)
  // this step takes minutes: count the takes on disk so the card shows it is still moving (2026-12-23 test: 10 min with no change)
  const takes = () => { try { return fs.readdirSync(path.join(dir, 'vo')).filter((f) => /^line\d+_v\d+\.wav$/.test(f)).length } catch { return 0 } }
  const tick = setInterval(() => progress(`用你的聲音唸稿：已唸 ${Math.min(takes(), says.length * 3)}／${says.length * 3} 次（${says.length} 句，每句唸 3 次，挑最清楚的；第一次要先載入聲音模型）…`), 5000)
  const a = await proc(py, [path.join(HERE, 'tts.py'), dir, '3'], opts).finally(() => clearInterval(tick))
  if (stopped()) throw new Error('已停止。')
  if (!a.ok) throw new Error('聲音模型失敗：' + a.out.slice(-300))
  progress('用語音辨識挑最清楚的一次…')
  const p = await proc('python', [path.join(HERE, 'pick.py'), dir], opts)
  if (!p.ok) throw new Error('挑選配音失敗：' + p.out.slice(-300))
  let timing = readJSON(path.join(dir, 'timing.json'))
  // lines speech recognition still finds unclear get 3 more takes, then the clearest of all 6 is kept
  const low = timing.lines.map((l, i) => (l.match < 0.85 ? i : -1)).filter((i) => i >= 0)
  if (low.length && !stopped()) {
    progress(`有 ${low.length} 句聽起來不太清楚，再唸 3 次…`)
    const b = await proc(py, [path.join(HERE, 'tts.py'), dir, '3', low.join(','), '3'], opts)
    if (stopped()) throw new Error('已停止。')
    if (b.ok) {
      progress('重新挑最清楚的一次…')
      if ((await proc('python', [path.join(HERE, 'pick.py'), dir], opts)).ok) timing = readJSON(path.join(dir, 'timing.json'))
    }
  }
  for (const f of fs.readdirSync(path.join(dir, 'vo'))) if (/^line\d+_v\d+\.wav$/.test(f)) fs.rmSync(path.join(dir, 'vo', f)) // takes are not needed any more
  return { timing, heard: timing.lines.map((x) => ({ match: x.match, heard: x.heard })) }
}

export function makeTopicJobs({ videosDir, runAI, usageFor, voiceProfile, voiceTools, hostPng, probe, techniques = null, targetFor = () => null, stickers = () => [] }) {
  const metaFile = (id) => path.join(videosDir, id, 'meta.json')
  const meta = (id) => readJSON(metaFile(id), {})
  const save = (id, patch) => { const m = meta(id); writeJSON(metaFile(id), { ...m, ...patch, job: { ...(m.job || {}), ...(patch.job || {}) } }) }
  const job = (id, patch) => save(id, { job: patch })
  let active = null, child = null, stopFlag = false

  async function writeScript(id) {
    const m = meta(id), b = m.job.brief
    const n = beatCount(b.style, b.seconds, m.job.voice?.use)
    const parse = (raw) => { const r = checkVideoScript(raw, b.style); if (!r.script) { parse.lastError = r.problems.join('、'); return null } return r }
    parse.lastError = '格式不對'
    // the recipe card: a few techniques picked on this PC from the 招式庫 (the AI never reads the library itself)
    const rc = techniques ? techniques.recipe(b.style, b.styleId || null) : { text: '', ids: [], tokens: 0 }
    job(id, { recipe: { ids: rc.ids, avoid: rc.avoid || [], tokens: rc.tokens, text: rc.text } })
    const prompt = SCRIPT_PROMPT(b, n, m.job.voice?.use) + (rc.text ? `\n\n補充（TRACE 的招式庫挑出來的，寫稿時照著做；仍然只輸出 JSON）：\n${rc.text}` : '')
    for (let attempt = 1; attempt <= 2; attempt++) {
      const used = usageFor(meta(id).job.calls || []).fresh
      if (used >= VIDEO_BUDGET) throw new Error(`這支影片已經用了 ${used.toLocaleString()} tokens，達到每支上限 ${VIDEO_BUDGET.toLocaleString()}，TRACE 先停下來。`)
      const r = await runAI({ task: '影片：寫逐句稿', prompt: attempt === 1 ? prompt : prompt + `\n\n（上一次的輸出無法使用：${parse.lastError}。請只輸出符合格式的 JSON。）`, provider: b.provider, step: 'video_script', timeout: 300000 })
      if (r.callId) job(id, { calls: [...(meta(id).job.calls || []), r.callId] })
      if (!r.ok) throw new Error(r.error)
      const out = parse(extractJSON(r.text))
      if (out) return out
    }
    throw new Error(`AI 兩次都沒有給出可以用的逐句稿（${parse.lastError}）。可以按「重試」，或換一個 AI 服務。`)
  }

  async function makeVoice(id, script) {
    const spoken = script.beats.filter((x) => x.say), dlg = !!meta(id).job.voice?.dialog && !!meta(id).job.voice?.id2
    return speak(path.join(videosDir, id), spoken.map((x) => x.say),
      { voiceProfile: () => voiceProfile(meta(id).job.voice?.id), voiceProfile2: dlg ? () => voiceProfile(meta(id).job.voice?.id2) : null, whos: dlg ? spoken.map((x) => x.who) : null, voiceTools, progress: (p) => job(id, { step: 'voice', progress: p }), stopped: () => stopFlag, onChild: (c) => (child = c) })
  }

  function timeline(id, script) {
    const m = meta(id), b = m.job.brief, dir = path.join(videosDir, id)
    const promo = b.style === 'promo'
    let beats, duration, audio = null, cuts = [], ticks = [], under = null
    if (promo) {
      let t = 0
      beats = script.beats.map((x) => { const d = x.bars * 2, o = { ...x, t0: t, t1: t + d }; t += d; return o })
      duration = t + 0.5
      cuts = beats.slice(1).map((x) => x.t0)
      for (const x of beats) { const n = (x.act.items || []).length; for (let k = 0; k < n; k++) ticks.push(x.t0 + Math.round(((0.06 + (n <= 1 ? 0 : (k / (n - 1)) * 0.62)) * (x.t1 - x.t0)) / 0.25) * 0.25) }
    } else if (m.job.voice?.use && fs.existsSync(path.join(dir, 'timing.json'))) {
      const tm = readJSON(path.join(dir, 'timing.json')); let k = 0
      let prev = 0.5
      beats = script.beats.map((x) => { const l = x.say ? tm.lines[k++] : null; const o = l ? { ...x, t0: l.start, t1: l.end, voice: true } : { ...x, t0: prev + 0.2, t1: prev + 2.4 }; prev = o.t1; return o })
      const last = beats.at(-1); if (last.act.type === 'end') last.t1 = Math.max(last.t1, last.t0 + 2.2)
      duration = Math.max(tm.duration, last.t1 + 0.6); audio = path.join(dir, 'vo', 'voice.wav')
      // a quiet pad and a soft pop on each element entrance under the voice (the voice stays the loudest)
      for (const x of beats) { ticks.push(x.t0); const n = (x.act.items || []).length; for (let k = 1; k < n; k++) ticks.push(x.t0 + (0.06 + (k / (n - 1)) * 0.62) * (x.t1 - x.t0)) }
      under = path.join(dir, 'music.wav'); writeWav(under, makeMusic({ duration, mode: 'under', ticks }))
    } else { // captions only: enough time to read each line
      let t = 0.5
      beats = script.beats.map((x) => { const d = Math.min(4.5, Math.max(1.8, PLAIN(x.zh).length / 5 + 0.7)) + (x.act.type === 'end' ? 1 : 0); const o = { ...x, t0: t, t1: t + d }; t += d + 0.15; return o })
      duration = t + 1.2
    }
    if (!audio) { audio = path.join(dir, 'music.wav'); writeWav(audio, makeMusic({ duration, mode: promo ? 'promo' : 'pad', cuts, ticks })) }
    return { beats, duration, audio, under }
  }

  async function run(id) {
    active = id; stopFlag = false
    try { setStickers(stickers()) } catch { setStickers([]) }
    const dir = path.join(videosDir, id)
    try {
      const m = meta(id), b = m.job.brief
      // 1. script (the only AI call)
      if (!fs.existsSync(path.join(dir, 'video-script.json'))) {
        job(id, { status: 'running', step: 'script', error: null, progress: 'AI 正在寫逐句稿…' })
        const r = await writeScript(id)
        writeJSON(path.join(dir, 'video-script.json'), r.script)
        save(id, { title: r.script.title, job: { warnings: r.problems } })
      }
      const script = readJSON(path.join(dir, 'video-script.json'))
      // 2. voice (stage style, when this PC can and the user set up their voice)
      if (b.style !== 'promo' && meta(id).job.voice?.use && !fs.existsSync(path.join(dir, 'timing.json'))) {
        job(id, { status: 'running', error: null })
        try { const v = await makeVoice(id, script); job(id, { voice: { ...meta(id).job.voice, heard: v.heard } }) }
        catch (e) { if (stopFlag) throw e; job(id, { voice: { use: false, why: '配音失敗，改成只有字幕：' + String(e.message).slice(0, 200) } }) }
      }
      // 3. frames -> MP4
      job(id, { status: 'running', step: 'render', error: null, progress: '準備畫面…' })
      const promo = b.style === 'promo', tall = VERTICAL.includes(b.style), w = tall ? 1080 : 1920, h = tall ? 1920 : 1080
      const tl = timeline(id, script), { beats, duration } = tl
      let audio = tl.audio
      if (tl.under) { // mix: voice at full level, music + pops about 15 dB below it
        const mixed = path.join(dir, 'mix.wav')
        const ok = await new Promise((res) => { const c = spawn('ffmpeg', ['-v', 'error', '-y', '-i', tl.audio, '-i', tl.under, '-filter_complex', '[1]volume=0.3[b];[0][b]amix=inputs=2:duration=longest:normalize=0', mixed], { windowsHide: true }); c.on('close', (code) => res(code === 0)); c.on('error', () => res(false)) })
        if (ok) audio = mixed
      }
      const html = path.join(dir, 'stage.html')
      const stk = promo ? { pics: {}, beats } : pickStickers(beats)
      fs.writeFileSync(html, buildStage({ skin: b.style, w, h, title: script.title, series: 'TRACE 小教室', duration, accent: script.accent, beats: stk.beats }, hostPng, stk.pics))
      const part = path.join(dir, 'video.part.mp4')
      await renderVideo({ htmlFile: html, w, h, duration, fps: 30, audio, out: part, shouldStop: () => stopFlag,
        onProgress: (k, n) => job(id, { progress: `一格一格畫畫面：${Math.round((k / n) * 100)}%（${k}/${n} 格）` }) })
      // a few stills along the timeline for checking
      fs.mkdirSync(path.join(dir, 'stills'), { recursive: true })
      const stills = await renderStills(html, w, h, beats.map((x) => x.t0 + (x.t1 - x.t0) * 0.8), path.join(dir, 'stills')).catch(() => null)
      fs.renameSync(part, path.join(dir, 'video.mp4'))
      // 4. automatic check on this PC, inside this same job (no AI): black frames, freezes, loudness, voice vs script, captions, rhythm
      job(id, { step: 'check', progress: '自動檢查成品（黑畫面、音量、字幕、旁白、節奏）…' })
      let check = null
      try {
        const tm = meta(id).job.voice?.use ? readJSON(path.join(dir, 'timing.json'), null) : null
        check = await autoCheck({ video: path.join(dir, 'video.mp4'), duration, captions: stills?.captions?.length ? stills.captions : null, lines: tm?.lines || null, target: targetFor(b.style) })
      } catch (e) { check = { checks: [], passed: 0, ran: 0, error: String(e.message || e) } }
      const info = await probe(dir)
      const v = meta(id).job.voice || {}
      const note = [promo ? '直式・跟著 120 BPM 節拍剪' : b.style === 'news' ? '直式資訊解說' : b.style === 'host' ? '直式・主持人卡片' : '橫式教學片',
        promo ? '背景音樂是 TRACE 用程式合成的' : v.use ? `旁白用「${v.name || '我的聲音'}」的聲音（在這台電腦合成）` : `沒有旁白（${v.why || '只有字幕'}），背景音樂是 TRACE 用程式合成的`,
        'AI 只寫了逐句稿，畫面是 TRACE 用程式畫的'].join('・')
      // keep the settings (brief, voice) so 成果展示 can make the same video again; older videos have none and cannot be repeated
      // what this video used, for its timeline and for 這支好／不行 feedback
      const tracks = { duration, cuts: beats.slice(1).map((x) => +x.t0.toFixed(2)), acts: beats.map((x) => ({ t: +x.t0.toFixed(2), end: +x.t1.toFixed(2), type: x.act.type })),
        voice: beats.filter((x) => x.voice).map((x) => [+x.t0.toFixed(2), +x.t1.toFixed(2)]), subs: beats.filter((x) => x.zh).map((x) => +x.t0.toFixed(2)),
        bgm: promo || !v.use ? 'TRACE 合成的配樂' : tl.under ? 'TRACE 合成的輕音樂（在旁白底下）' : null }
      try {
        techniques?.used(id, { kind: b.style, title: script.title, recipe: meta(id).job.recipe?.ids || [], acts: beats.map((x) => x.act.type), dialog: !!v.dialog && !!v.id2 })
        if (check) techniques?.checked(id, check)
      } catch { /* the video is still fine */ }
      save(id, { ...info, size: fs.statSync(path.join(dir, 'video.mp4')).size, note, tracks, check, job: { status: 'ready', step: null, progress: null, finishedAt: new Date().toISOString(), brief: b, voice: v } })
      for (const f of ['music.wav', 'mix.wav', 'script.json']) fs.rmSync(path.join(dir, f), { force: true })
    } catch (e) {
      fs.rmSync(path.join(dir, 'video.part.mp4'), { force: true })
      job(id, { status: 'error', error: String(e.message || e), progress: null })
    } finally { active = null; child = null }
  }

  return {
    get active() { return active },
    start(brief, voice) {
      if (active) return { ok: false, error: '另一支影片還在做，請等它完成。' }
      const id = `${(brief.topic || '影片').replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 20)}-${Date.now().toString(36)}`
      fs.mkdirSync(path.join(videosDir, id), { recursive: true })
      writeJSON(metaFile(id), { title: brief.topic, style: voice?.dialog && voice?.id2 ? '一問一答' : STYLES[brief.style], source: 'generated', addedAt: new Date().toISOString(),
        job: { status: 'running', step: 'script', brief, voice, calls: [], progress: '準備中…' } })
      run(id); return { ok: true, id }
    },
    retry(id, provider) {
      if (active) return { ok: false, error: '另一支影片還在做，請等它完成。' }
      const m = meta(id); if (!m.job) return { ok: false, error: '找不到這個工作。' }
      if (provider) job(id, { brief: { ...m.job.brief, provider } })
      run(id); return { ok: true }
    },
    stop() { if (!active) return false; stopFlag = true; if (child) try { spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true }) } catch {} return true },
    list() {
      return fs.readdirSync(videosDir, { withFileTypes: true }).filter((e) => e.isDirectory())
        .map((e) => ({ id: e.name, m: meta(e.name) })).filter((x) => x.m.job && !x.m.job.kind && x.m.job.status !== 'ready') // shown here until the finished video is fully saved
        .map((x) => ({ id: x.id, title: x.m.title, style: x.m.style, ...x.m.job, brief: x.m.job.brief, usage: usageFor(x.m.job.calls || []), calls: undefined }))
        .sort((a, b) => String(b.id).localeCompare(String(a.id)))
    },
    recover() { for (const x of this.list()) if (x.status === 'running') job(x.id, { status: 'error', error: 'TRACE 重新啟動時這支還沒做完，按「重試」會從中斷的那一步接著做。', progress: null }) },
  }
}
