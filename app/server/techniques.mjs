// 招式庫: every editing technique TRACE has seen (in a reference video it learned) or used (in a video it made),
// with where it was seen, how often it was used and what the user thought of it.
// It replaces the hand-written 剪輯手冊: the page is drawn from this file, so it grows by itself.
//
// Token rule: the AI never reads this library or past works. For one new video TRACE picks a few cards here
// (on this PC, no AI) and gives the AI only that short recipe card.
import fs from 'node:fs'
import path from 'node:path'

const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }

// what TRACE's own renderer can do (one act per line); named so the user can score them like any other technique
export const ACT_NAMES = {
  big: ['大字重點', '一句重點字放大在畫面中間'], pills: ['膠囊標籤', '2～4 個短詞一個個彈出'], cards: ['資訊卡片', '2～3 張小卡片排開'],
  steps: ['步驟條', '一步一步亮起來'], checklist: ['打勾清單', '一項一項打勾'], counter: ['數字跳動', '數字從 0 跑到目標'],
  compare: ['前後對比', '錯的做法和對的做法左右比'], typing: ['打字出現', '像在輸入框打字'], chapter: ['章節卡', '換大段落時的標題卡'],
  window: ['視窗畫面', '假的視窗框裡列出內容'], bars: ['長條圖', '2～3 根長條長出來'], end: ['收尾卡', '最後一張片名卡'],
  alert: ['警告卡', '紅框警告，標出要小心的事'], verdict: ['真假判斷', '兩個選項亮起其中一個'], timeline: ['時間軸', '時間點一個個亮起來'], toggle: ['設定開關', '設定畫面上的開關被切換'],
}
// how a learned technique turns into a writing rule the AI can follow, and whether TRACE's renderer can do it yet.
// can: true = the script can make it happen; false = TRACE still cannot draw/play it (shown on the card so the developer sees what to build next)
export const APPLY = {
  'pop-in': { can: true, rule: (p) => `每一句都換一個新的畫面動作（卡片、標籤、步驟輪流），一句大約 ${p.every || 2.5} 秒，不要連續兩句用同一種。` },
  'hard-cut': { can: true, rule: (p) => (p.avgShot > 6 ? '整支片少用章節卡，背景不要常換。' : `大約每 ${p.avgShot} 秒換一次大畫面（章節卡或大字）。`) },
  'title-bar': { can: true, rule: () => '每一段都寫 head 段落標題（最多 10 字），讓觀眾隨時知道在講什麼。' },
  'bottom-subs': { can: true, rule: () => 'zh 字幕要短，一眼看完。' },
  'voice-pace': { can: true, rule: (p) => `旁白 say 每句大約 ${Math.max(8, Math.round((p.avgLine || 2.5) * (p.charsPerSec || 5)))} 個字，口語、一句一個重點。` },
  'sfx-on-pop': { can: true, rule: () => '多用會一個個跳出的畫面動作（標籤、卡片、時間軸），每個跳出時都會有一聲輕輕的音效。' },
  'bgm-under-voice': { can: true, rule: null },
  'no-bgm': { can: true, rule: null },
  'flash': { can: false, rule: null, todo: '直式解說片還沒有白閃轉場' },
}
// 2026-12-12 (user approved): 8 cuts were really 6. Each cut has exactly one learned style (風格卡): every reference video
// learned for it, the built-in rules it was made with, the automatic checks of its videos and the user's 👍👎 all land on it.
export const CUTS = {
  stage: { label: '橫式講解', note: '橫式・有旁白', kinds: ['stage'] },
  qa: { label: '一問一答', note: '橫式・兩個聲音', kinds: ['qa'] },
  vertical: { label: '直式解說', note: '直式・有旁白', kinds: ['news', 'host'] },
  beat: { label: '節拍卡點', note: '跟著拍子剪', kinds: ['promo', 'game', 'vlog'] },
  talk: { label: '講話精華', note: '要放素材', kinds: ['talk'] },
  anim: { label: '動畫片', note: '手繪・沒有台詞', kinds: ['anim'] },
}
export const cutOf = (kind, dialog = false) => (dialog && kind === 'stage' ? 'qa' : Object.keys(CUTS).find((k) => CUTS[k].kinds.includes(kind)) || kind)
// what each cut was built with but never learned from a video: written in the code, so it is labelled 內建規則 on the card
const RULES = {
  stage: [['one-act-per-line', '一句一個畫面動作', '每唸一句，畫面就多一個動作（卡片、標籤、步驟輪流）。'], ['host-corner', '角色在角落陪講', '角色固定在左下角，講話時會跳動。']],
  qa: [['ask-answer', '一問一答輪流', '副聲音問一句，主聲音答一句，不連續三句同一個人。'], ['ask-first', '先問再答', '第一句一定是觀眾會問的問題。']],
  vertical: [['panel-grows', '中間一塊畫面慢慢長出來', '上面段落標題、中間畫面一塊塊長出來、下面字幕。'], ['host-layouts', '主持人版面切換', '主持人可以滿版、縮成卡片、或只看畫面。']],
  beat: [['bar-cuts', '跟著小節換畫面', '120 BPM，一兩個小節換一個重點。'], ['kill-on-beat', '擊殺對到鼓點', '遊戲錄影：每支素材的擊殺放在重拍上。'], ['liveliest-part', '挑最熱鬧的一段', '活動／課程素材：每支挑最熱鬧的一段，跟著節拍接起來。']],
  talk: [['cut-pauses', '剪掉停頓', '把沒講話的空檔剪掉，只留說話的段落。'], ['auto-subs', '自動字幕', '用語音辨識替講的話上字幕。']],
  anim: [['storyboard-first', '分鏡先給人看', '先寫劇本和分鏡，使用者滿意才畫。'], ['shot-by-shot', '一個鏡頭一個鏡頭畫', '用 p5.brush 手繪，每個鏡頭各自畫好再接起來。'], ['no-lines', '主角不說話', '主角沒有台詞，靠動作說故事。']],
}
// which automatic check speaks for which kind of technique
const CHECK_KIND = { captions: 'text', rhythm: 'sound', stt: 'sound', loud: 'sound', black: 'visual', freeze: 'visual' }
const KIND_LABEL = Object.fromEntries(Object.entries(CUTS).map(([k, c]) => [k, c.label]))
const VERTICAL = ['promo', 'news', 'host']

export function makeTechniques({ dataDir }) {
  const file = path.join(dataDir, 'techniques.json')
  const load = () => ({ cards: {}, works: {}, ...readJSON(file, {}) })
  const save = (db) => { fs.writeFileSync(file + '.tmp', JSON.stringify(db, null, 1)); fs.renameSync(file + '.tmp', file) }
  const now = () => new Date().toISOString()

  // Laplace-smoothed approval, so one vote does not decide everything; unknown = 0.5
  // the user's vote counts three times an automatic check
  const approval = (c) => (3 * c.good + (c.autoGood || 0) + 1) / (3 * (c.good + c.bad) + (c.autoGood || 0) + (c.autoBad || 0) + 2)
  const score = (c) => approval(c) * Math.log2(2 + c.sources.length + c.uses)

  function card(db, id, base) {
    const c = db.cards[id] || (db.cards[id] = { id, name: base.name, kind: base.kind, what: base.what, fits: [], sources: [], uses: 0, good: 0, bad: 0, notes: [], params: {}, createdAt: now() })
    c.name = base.name || c.name; c.what = base.what || c.what
    if (!c.cuts) c.cuts = []; if (c.autoGood == null) { c.autoGood = 0; c.autoBad = 0 }
    for (const k of base.cuts || []) if (!c.cuts.includes(k)) c.cuts.push(k)
    return c
  }

  return {
    /** 搬家: fold another computer's library in; counts and votes take the larger side, lists are joined */
    merge(other) {
      if (!other || typeof other !== 'object') return
      const db = load()
      for (const [id, c] of Object.entries(other.cards || {})) {
        const m = db.cards[id]
        if (!m) { db.cards[id] = c; continue }
        for (const k of ['uses', 'good', 'bad', 'autoGood', 'autoBad']) m[k] = Math.max(m[k] || 0, c[k] || 0)
        const key = (x) => JSON.stringify([x.from, x.ref, x.when])
        const seen = new Set((m.sources || []).map(key)); m.sources = [...(m.sources || []), ...(c.sources || []).filter((x) => !seen.has(key(x)))]
        const notes = new Set((m.notes || []).map((x) => JSON.stringify(x))); m.notes = [...(m.notes || []), ...(c.notes || []).filter((x) => !notes.has(JSON.stringify(x)))]
      }
      db.works = { ...(other.works || {}), ...(db.works || {}) }
      if (other.refs || db.refs) db.refs = { ...(other.refs || {}), ...(db.refs || {}) }
      save(db)
    },
    // a reference video finished learning: each measured technique becomes (or strengthens) a card
    // every learned style belongs to one cut; a style with no measured techniques (a shipped template) is still listed on its cut's card
    absorb(styleId, title, style, kind = null) {
      const db = load(), vertical = style?.facts?.orientation === '直式', cut = kind ? cutOf(kind) : null
      db.refs = db.refs || {}
      if (cut) db.refs[styleId] = { title, cut, kind, techniques: (style?.techniques || []).length, at: db.refs[styleId]?.at || now() }
      for (const t of style?.techniques || []) {
        const c = card(db, t.id, { ...t, cuts: cut ? [cut] : [] })
        c.sources = c.sources.filter((s) => s.ref !== styleId)
        c.sources.push({ from: 'style', ref: styleId, title, at: (t.at || []).slice(0, 8), params: t.params || {}, sure: t.sure, when: now() })
        c.params = t.params || c.params
        for (const f of [vertical ? '直式' : '橫式']) if (!c.fits.includes(f)) c.fits.push(f)
        c.updatedAt = now()
      }
      save(db)
      return (style?.techniques || []).length
    },
    forget(styleId) { const db = load(); for (const c of Object.values(db.cards)) c.sources = c.sources.filter((s) => s.ref !== styleId); if (db.refs) delete db.refs[styleId]; save(db) },

    // at start-up: each cut's built-in rules become cards (no AI, nothing guessed: they are what the code does)
    seed() {
      const db = load(); let added = 0
      for (const [cut, list] of Object.entries(RULES)) for (const [k, name, what] of list) {
        const id = `rule:${cut}:${k}`; if (!db.cards[id]) added++
        const c = card(db, id, { name, kind: 'rule', what, cuts: [cut] })
        if (!c.sources.some((x) => x.from === 'rule')) c.sources.push({ from: 'rule', ref: 'rule:' + cut, title: 'TRACE 內建規則', at: [], when: now() })
      }
      save(db); return added
    },

    // pick the cards for one new video; returns the short text the AI reads plus which cards it was
    recipe(kind, styleId = null) {
      const db = load(), orient = VERTICAL.includes(kind) ? '直式' : '橫式'
      const all = Object.values(db.cards)
      const cut = cutOf(kind)
      const learned = all.filter((c) => !c.id.startsWith('act:') && !c.id.startsWith('rule:') && ((c.cuts || []).includes(cut) || c.fits.includes(orient) || (styleId && c.sources.some((s) => s.ref === styleId))) && !(c.bad >= 2 && approval(c) < 0.4)) // one 👎 lowers the rank; only repeated 👎 takes a card out
        .sort((a, b) => (styleId ? (b.sources.some((s) => s.ref === styleId) - a.sources.some((s) => s.ref === styleId)) : 0) || score(b) - score(a)).slice(0, 6)
      const acts = all.filter((c) => c.id.startsWith('act:') && (c.fits.includes(kind) || (c.cuts || []).includes(cut)) && c.good + c.bad + (c.autoGood || 0) + (c.autoBad || 0) > 0)
      const liked = acts.filter((c) => approval(c) >= 0.6).sort((a, b) => score(b) - score(a)).slice(0, 4)
      const avoid = acts.filter((c) => c.bad >= 2 && approval(c) < 0.4).slice(0, 4)
      const lines = []
      const doable = learned.filter((c) => APPLY[c.id]?.rule)
      if (doable.length) {
        lines.push('照這幾條寫（從學過的影片量出來、使用者沒有否定過）：')
        for (const c of doable) lines.push(`- ${APPLY[c.id].rule(c.params || {})}`)
      }
      if (liked.length) lines.push(`使用者喜歡的畫面動作，優先用：${liked.map((c) => c.id.slice(4)).join('、')}`)
      if (avoid.length) lines.push(`使用者不喜歡的畫面動作，少用：${avoid.map((c) => c.id.slice(4)).join('、')}`)
      const text = lines.join('\n')
      return { text, ids: [...doable, ...liked].map((c) => c.id), cannot: learned.filter((c) => APPLY[c.id] && !APPLY[c.id].can).map((c) => c.id), avoid: avoid.map((c) => c.id), tokens: Math.ceil(text.length / 1.6) }
    },

    // a video was made: remember what it used (learned cards from the recipe + the renderer acts in its script)
    used(videoId, { kind, title, recipe, acts, dialog = false, extra = [] }) {
      const db = load(), cut = cutOf(kind, dialog)
      const rules = Object.keys(db.cards).filter((id) => id.startsWith(`rule:${cut}:`))
      const ids = [...new Set([...(recipe || []), ...(acts || []).map((a) => 'act:' + a), ...rules, ...extra])]
      for (const id of ids) {
        const a = id.startsWith('act:') ? ACT_NAMES[id.slice(4)] : null
        const c = card(db, id, a ? { name: a[0], kind: 'visual', what: a[1], cuts: [cut] } : { cuts: [cut] })
        c.uses += 1
        if (a && !c.fits.includes(kind)) c.fits.push(kind)
        c.updatedAt = now()
      }
      db.works[videoId] = { ...(db.works[videoId] || {}), kind, cut, title, used: ids, recipe: recipe || [], at: now() }
      save(db)
    },

    // 這支好 / 這支不行: moves the score of every card the video used; a note sticks to the cards it names
    feedback(videoId, verdict, note = '', only = null) {
      const db = load(), w = db.works[videoId]
      if (!w) return { ok: false, error: '這支影片是舊版做的，沒有記下用了哪些招，所以沒辦法回饋。' }
      const prev = w.verdict
      for (const id of only?.length ? only : w.used) {
        const c = db.cards[id]; if (!c) continue
        if (prev === 'good') c.good = Math.max(0, c.good - 1); if (prev === 'bad') c.bad = Math.max(0, c.bad - 1)
        if (verdict === 'good') c.good += 1; if (verdict === 'bad') c.bad += 1
        if (note) c.notes = [...c.notes, { at: now(), ref: videoId, text: String(note).slice(0, 200), verdict }].slice(-10)
      }
      w.verdict = verdict; w.note = note || w.note || ''; w.ratedAt = now()
      save(db)
      return { ok: true }
    },

    // the automatic check that ran inside the same job right after the video was made (this PC, no AI):
    // each check moves the cards it speaks for; a check that could not run (ok: null) moves nothing
    checked(videoId, result) {
      const db = load(), w = db.works[videoId]
      if (!w) return
      const prev = w.check
      for (const id of w.used) {
        const c = db.cards[id]; if (!c) continue
        const mine = (r) => (r?.checks || []).filter((x) => x.ok !== null && (CHECK_KIND[x.id] === c.kind || c.kind === 'rule' || !Object.values(CHECK_KIND).includes(c.kind)))
        const verdict = (r) => { const m = mine(r); return !m.length ? null : m.every((x) => x.ok) }
        const before = verdict(prev), after = verdict(result)
        if (before === true) c.autoGood = Math.max(0, c.autoGood - 1); if (before === false) c.autoBad = Math.max(0, c.autoBad - 1)
        if (after === true) c.autoGood += 1; if (after === false) c.autoBad += 1
      }
      w.check = { ...result, at: now() }
      save(db)
    },

    list() {
      const db = load()
      const cards = Object.values(db.cards).map((c) => ({ ...c, can: c.id.startsWith('act:') ? true : APPLY[c.id] ? APPLY[c.id].can : null, todo: APPLY[c.id]?.todo || null, approval: Math.round(approval(c) * 100), score: Math.round(score(c) * 100) / 100 }))
        .sort((a, b) => b.score - a.score)
      const works = Object.entries(db.works).map(([id, w]) => ({ id, ...w })).sort((a, b) => String(a.at).localeCompare(String(b.at)))
      const recipes = Object.keys(CUTS).filter((k) => k !== 'talk' && k !== 'anim' && k !== 'beat').map((k) => ({ kind: k, label: KIND_LABEL[k], ...this.recipe(CUTS[k].kinds[0] === 'qa' ? 'stage' : CUTS[k].kinds[0]) }))
      // one learned style per cut: where it came from, what checked it and what the user said, all counted from records
      const styles = Object.entries(CUTS).map(([cut, def]) => {
        const mine = works.filter((x) => (x.cut || cutOf(x.kind)) === cut)
        const checked = mine.filter((x) => x.check)
        const cutCards = cards.filter((c) => (c.cuts || []).includes(cut))
        const issues = {}
        for (const x of checked) for (const k of x.check.checks || []) if (k.ok === false) issues[k.name] = (issues[k.name] || 0) + 1
        return { cut, label: def.label, note: def.note,
          refs: Object.entries(db.refs || {}).filter(([, r]) => r.cut === cut).map(([id, r]) => ({ id, ...r })),
          rules: cutCards.filter((c) => c.id.startsWith('rule:')).length,
          measured: cutCards.filter((c) => c.sources.some((x) => x.from === 'style')).length,
          works: mine.length, good: mine.filter((x) => x.verdict === 'good').length, bad: mine.filter((x) => x.verdict === 'bad').length,
          checks: checked.length, passed: checked.filter((x) => (x.check.checks || []).every((k) => k.ok !== false)).length, issues }
      })
      return { cards, works, recipes, styles }
    },
    work(videoId) { return load().works[videoId] || null },
  }
}
