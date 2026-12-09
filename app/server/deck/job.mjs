// Deck job: (code) reference files -> (AI) outline -> user reads and edits it -> (AI) content script -> the style the user chose (code; or AI picks one
// when the user left it to TRACE) -> (code) HTML + PPTX, checked page by page. Decks made before 2026-12 still have three directions to pick from.
// Every step saves its result in the job folder, so a retry continues from the step that failed instead of starting over.
import fs from 'node:fs'
import path from 'node:path'
import { CONTENT, DIRECTIONS, FIX } from './prompts.mjs'
import { checkDeck } from './qa.mjs'
import { OUTLINE, cleanOutline, extraFacts } from '../story.mjs'
import { pickCandidates, byId, directionFor, STYLES } from './styles.mjs'
import { processRefs, refsBrief } from './refs.mjs'
import { checkScript, checkDirections } from './validate.mjs'
import { layoutDeck } from './index.mjs'
import { renderHTML } from './render-html.mjs'
import { renderPPTX } from './render-pptx.mjs'

export const JOB_BUDGET = 80000 // new tokens per deck (input + output reported by the CLI, cache re-reads not counted); stop and ask beyond this
const DATA_LAYOUTS = ['bars', 'dots', 'bigNumber', 'kpis']
const MAX_FIX_ROUNDS = 2 // each failing page is sent back to the AI at most twice
const FIXABLE = new Set(['overflow', 'overlap', 'outside', 'small', 'empty']) // text problems the AI can fix by rewriting; colour problems are not
const readJSON = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }
const writeJSON = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2))
const extractJSON = (t) => { const m = String(t || '').match(/\{[\s\S]*\}/); if (!m) return null; try { return JSON.parse(m[0]) } catch { return null } }

export function makeDeckJobs({ decksDir, runAI, usageFor, safeName }) {
  const metaFile = (id) => path.join(decksDir, id, 'trace-deck.json')
  const meta = (id) => readJSON(metaFile(id), {})
  const save = (id, patch) => writeJSON(metaFile(id), { ...meta(id), ...patch })
  const ledgerFile = path.join(decksDir, 'ledger.json') // styles shown recently, newest first
  let active = null

  // a step = one AI call, retried at most once when the answer is unusable (the retry says what was wrong)
  async function aiStep(id, task, prompt, parse, step) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const used = usageFor(meta(id).calls || []).fresh
      if (used >= JOB_BUDGET) throw new Error(`這份簡報已經用了 ${used.toLocaleString()} tokens，達到每份上限 ${JOB_BUDGET.toLocaleString()}。TRACE 先停下來，不再呼叫 AI。`)
      const r = await runAI({ task, prompt: attempt === 1 ? prompt : prompt + `\n\n（上一次的輸出無法使用：${parse.lastError}。請只輸出符合格式的 JSON。）`, provider: meta(id).brief.provider, step, timeout: 480000,
        onWait: (t) => save(id, { progress: t }) }) // 「排隊中：在等前一件…」 on the card while another AI job runs
      if (r.callId) save(id, { calls: [...(meta(id).calls || []), r.callId] })
      if (!r.ok) throw new Error(r.error)
      const out = parse(extractJSON(r.text))
      if (out) return out
      // keep the refused answer next to the job, so "why did it fail" can be checked later instead of guessed
      try { fs.writeFileSync(path.join(decksDir, id, `rejected-${step || task}-${attempt}.txt`), `${parse.lastError}\n\n${r.text}`) } catch {}
    }
    throw new Error(`AI 兩次都沒有給出可以用的結果（${parse.lastError}）。可以按「重試」，或換一個 AI 服務。`)
  }

  async function renderPreviews(id) {
    const { script } = readJSON(path.join(decksDir, id, 'script.json'))
    const { directions } = readJSON(path.join(decksDir, id, 'directions.json'))
    const rep = Math.max(1, script.slides.findIndex((s) => DATA_LAYOUTS.includes(s.layout)))
    const warnings = []
    directions.forEach((d, i) => {
      const deck = deckFor(script, d, id)
      const { slides, ctx, warnings: w } = layoutDeck(deck)
      warnings.push(...w.map((x) => `方向 ${i + 1}：${x}`))
      if (i === 0) script.slides.forEach((s, k) => { if (s.layout === 'kpis' && (s.items || []).some((it) => !/\d/.test(String(it.value)))) warnings.push(`第 ${k + 1} 頁：KPI 沒有數字`) })
      const dir = path.join(decksDir, id, `dir-${i + 1}`, 'slides')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, '01-cover.html'), renderHTML(deck, [slides[0]], ctx, { embed: true }))
      fs.writeFileSync(path.join(dir, '02-page.html'), renderHTML(deck, [slides[rep]], ctx, { embed: true }))
    })
    return warnings
  }

  const refsOf = (id) => readJSON(path.join(decksDir, id, 'refs', 'refs.json'))
  const photosOf = (id) => Object.fromEntries((refsOf(id)?.photos || []).map((p) => [p.id, { file: path.join(decksDir, id, 'refs', p.file), w: p.w, h: p.h }]))
  // the brief with the reference files' text added to what the user typed (facts the AI may use)
  const briefWithRefs = (id) => { const b = meta(id).brief, r = refsBrief(refsOf(id)); return r ? { ...b, must: [b.must?.trim(), r].filter(Boolean).join('\n\n') } : b }
  const deckFor = (script, d, id) => ({
    title: script.title, family: d.family, style: d.style, theme: d.theme, photos: id ? photosOf(id) : {},
    slides: script.slides.map((s, k) => (k === 0 && s.layout === 'cover' && d.glyph ? { ...s, glyph: d.glyph } : s)),
  })

  async function run(id) {
    active = id
    const dir = path.join(decksDir, id)
    let build = false // 「做一樣的」 already has its design, so the full deck is built straight away
    try {
      const m = meta(id)
      // 0. outline: stop here until the user has read (and maybe edited) it
      const outlineFile = path.join(dir, 'outline.json')
      // reference files (optional): read on this PC before anything goes to the AI
      if (fs.existsSync(path.join(dir, 'refs', 'src')) && !refsOf(id)) {
        save(id, { status: 'running', step: 'refs', error: null })
        const r = await processRefs(dir, (t) => save(id, { progress: t }))
        save(id, { progress: null, refsSkipped: r.skipped })
      }
      if (!fs.existsSync(path.join(dir, 'script.json'))) {
        if (!fs.existsSync(outlineFile)) {
          save(id, { status: 'running', step: 'outline', error: null })
          const b = briefWithRefs(id)
          const brief = `主題：${b.topic}\n給誰看：${b.audience || '（未指定）'}\n目的：${b.purpose || '（未指定）'}\n頁數：正好 ${b.pages || 10} 頁（使用者指定的；points 不含封面和結語，正好 ${(b.pages || 10) - 2} 個）\n使用者提供的內容與數據（只有這些是事實）：${b.must?.trim() || '（沒有提供）'}`
          const parse = (raw) => cleanOutline(raw) || ((parse.lastError = '缺少 hook、points 或 closing'), null)
          parse.lastError = '格式不對'
          writeJSON(outlineFile, await aiStep(id, '簡報：寫大綱', OUTLINE({ kind: '簡報', brief, cards: m.cards || [], skeleton: b.skeleton }), parse, 'deck_outline'))
        }
        if (!meta(id).outlineOk) { save(id, { status: 'outline', step: 'outline', error: null }); return }
      }
      // 1. content script (shared by all three directions)
      if (!fs.existsSync(path.join(dir, 'script.json'))) {
        save(id, { status: 'running', step: 'content', error: null })
        const parse = (raw) => { const r = checkScript(raw); if (!r.script) { parse.lastError = r.problems.join('、') || '格式不對'; return null } return r }
        parse.lastError = '格式不對'
        const r = await aiStep(id, '簡報：寫內容劇本', CONTENT(briefWithRefs(id), m.cards || [], readJSON(outlineFile), recentLayouts(id)), parse, 'deck_content')
        writeJSON(path.join(dir, 'script.json'), r)
        save(id, { title: r.script.title })
      }
      // 2. the design. A style the user chose: its own colours, no AI call. 「讓 TRACE 挑」: one AI call picks a style and colours it.
      const like = meta(id).brief.like
      const style = meta(id).brief.style
      if (like && !fs.existsSync(path.join(dir, 'directions.json'))) writeJSON(path.join(dir, 'directions.json'), { directions: [like.direction], problems: [] })
      if (!fs.existsSync(path.join(dir, 'directions.json')) && style) {
        const { script } = readJSON(path.join(dir, 'script.json'))
        const cover = script.slides.find((s) => s.layout === 'cover')
        if (style !== 'auto' && byId(style)) writeJSON(path.join(dir, 'directions.json'), { directions: [directionFor(style, cover?.glyph || null)], problems: [] })
        else {
          save(id, { status: 'running', step: 'directions', error: null })
          const outline = script.slides.map((s) => s.title || s.lines?.join('') || s.conclusion || '').filter(Boolean).slice(0, 8).join('／').slice(0, 300)
          const parse = (raw) => {
            const d = Array.isArray(raw?.directions) ? raw.directions[0] : null
            const st = byId(d?.style)
            if (!st) { parse.lastError = '沒有從風格庫挑一個 style'; return null }
            return checkDirections({ directions: [{ ...d, family: st.family }] }, [st])
          }
          parse.lastError = '格式不對'
          writeJSON(path.join(dir, 'directions.json'), await aiStep(id, '簡報：挑風格', DIRECTIONS(script.title, outline, STYLES, true), parse, 'deck_directions'))
        }
        save(id, { picked: 'dir-1', pickedAt: new Date().toISOString() }); build = true
      }
      if (!fs.existsSync(path.join(dir, 'directions.json'))) { // decks started before 2026-12 (three directions to pick from)
        save(id, { status: 'running', step: 'directions', error: null })
        const { script } = readJSON(path.join(dir, 'script.json'))
        const cands = meta(id).candidates?.map(byId).filter(Boolean) || pickCandidates(readJSON(ledgerFile, []))
        save(id, { candidates: cands.map((c) => c.id) })
        const outline = script.slides.map((s) => s.title || s.lines?.join('') || s.conclusion || '').filter(Boolean).slice(0, 8).join('／').slice(0, 300)
        const parse = (raw) => (raw?.directions ? checkDirections(raw, cands) : ((parse.lastError = '沒有 directions'), null))
        parse.lastError = '格式不對'
        const r = await aiStep(id, '簡報：設計三個方向', DIRECTIONS(script.title, outline, cands), parse, 'deck_directions')
        writeJSON(path.join(dir, 'directions.json'), r)
        writeJSON(ledgerFile, [...r.directions.map((d) => d.style), ...readJSON(ledgerFile, [])].slice(0, 30))
      }
      const miss = readJSON(path.join(dir, 'script.json'))?.script?.missing || []
      if (build) save(id, { missing: miss }) // one style: straight to the finished deck (after finally below)
      else { // 3. previews of the three directions (code only)
        save(id, { status: 'running', step: 'previews' })
        const warnings = await renderPreviews(id)
        save(id, { status: 'ready', step: 'ready', warnings, missing: miss, readyAt: new Date().toISOString() })
        if (like) { save(id, { picked: 'dir-1', pickedAt: new Date().toISOString() }); build = true }
      }
    } catch (e) {
      build = false
      save(id, { status: 'error', error: String(e.message || e) })
    } finally { active = null }
    if (build) await finalize(id, 'dir-1')
  }

  // the page orders of the last few decks, so a new one is not built in the same order again
  function recentLayouts(self) {
    return fs.readdirSync(decksDir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== self)
      .map((e) => ({ at: meta(e.name).addedAt || '', l: readJSON(path.join(decksDir, e.name, 'script.json'))?.script?.slides?.map((s) => s.layout) }))
      .filter((x) => x.l).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3).map((x) => x.l.join(' → '))
  }

  // render -> page check -> (AI) rewrite only the failing pages -> check again; stops when clean, after 2 fix rounds, or when a fix does not help
  async function finalize(id, dirId) {
    active = id
    const dir = path.join(decksDir, id)
    try {
      save(id, { status: 'running', step: 'final', error: null, qa: null })
      let s = readJSON(path.join(dir, 'script.json'))
      const dirn = readJSON(path.join(dir, 'directions.json')).directions[Number(dirId.replace('dir-', '')) - 1]
      const fixedPages = new Set(), rounds = []
      let best = null, reason = ''
      for (let round = 0; ; round++) {
        const deck = deckFor(s.script, dirn, id)
        const L = layoutDeck(deck)
        const html = renderHTML(deck, L.slides, L.ctx)
        save(id, { step: 'check' })
        const qa = await checkDeck(html, L.slides.length)
        const issues = qa.checked ? qa.slides.flatMap((x) => x.issues.map((i) => ({ page: x.page, ...i }))) : []
        const fixable = issues.filter((i) => FIXABLE.has(i.kind))
        rounds.push({ round, issues: qa.checked ? issues.length : null })
        if (!best || issues.length < best.issues.length) best = { s: structuredClone(s), deck, L, html, issues, qa }
        else { reason = '修正後問題沒有變少，停止修正，保留問題最少的版本。'; break }
        if (!qa.checked) { reason = qa.reason; break }
        if (!fixable.length) { reason = issues.length ? '剩下的問題不是改文字能解決的，需要調整設計。' : ''; break }
        if (round >= MAX_FIX_ROUNDS) { reason = `已經修正 ${MAX_FIX_ROUNDS} 輪，剩下的問題留給你決定。`; break }
        save(id, { step: 'fix' })
        const pages = [...new Set(fixable.map((i) => i.page))]
        const items = pages.map((p) => ({ page: p, slide: s.script.slides[p - 1], issues: fixable.filter((i) => i.page === p) }))
        const parse = (raw) => {
          const out = (Array.isArray(raw?.slides) ? raw.slides : []).map((it) => ({ p: Number(it?.page), slide: it?.slide }))
            .filter((f) => pages.includes(f.p) && f.slide && f.slide.layout === s.script.slides[f.p - 1].layout)
          if (!out.length) { parse.lastError = '沒有可以用的修正頁'; return null }
          return out
        }
        parse.lastError = '格式不對'
        const fixes = await aiStep(id, `簡報：修正第 ${pages.join('、')} 頁`, FIX(items), parse, 'deck_fix')
        writeJSON(path.join(dir, `script.before-fix-${round + 1}.json`), s)
        s = structuredClone(s)
        for (const f of fixes) { s.script.slides[f.p - 1] = f.slide; fixedPages.add(f.p) }
        writeJSON(path.join(dir, 'script.json'), s)
      }
      // write the version with the fewest problems
      writeJSON(path.join(dir, 'script.json'), best.s)
      const final = path.join(dir, 'final'); fs.rmSync(final, { recursive: true, force: true }); fs.mkdirSync(final)
      const name = safeName(best.s.script.title) || 'deck'
      fs.writeFileSync(path.join(final, name + '.html'), best.html)
      fs.writeFileSync(path.join(final, name + '.pptx'), await renderPPTX(best.deck, best.L.slides, best.L.ctx))
      // photos the user gave on purpose but the AI left out: say so instead of dropping them silently
      const usedPhotos = new Set(best.s.script.slides.filter((x) => x.layout === 'photo').map((x) => x.photo))
      const unused = (refsOf(id)?.photos || []).filter((x) => !usedPhotos.has(x.id)).map((x) => x.name)
      save(id, { status: 'ready', step: 'ready', finalWarnings: [...best.L.warnings, ...(unused.length ? [`有 ${unused.length} 張參考照片沒有放進簡報：${unused.join('、')}`] : [])],
        qa: { checked: best.qa.checked, browser: best.qa.browser || null, pages: best.L.slides.length, rounds, fixedPages: [...fixedPages].sort((a, b) => a - b), remaining: best.issues, note: reason, at: new Date().toISOString() } })
    } catch (e) {
      save(id, { status: 'error', error: String(e.message || e) })
    } finally { active = null }
  }

  return {
    get active() { return active },
    start(brief, cards = [], candidates = null, refsFrom = null) {
      if (active) return { ok: false, error: '另一份簡報還在做，請等它完成。' }
      const id = `${safeName(brief.topic).slice(0, 30)}-${Date.now().toString(36)}`
      fs.mkdirSync(path.join(decksDir, id), { recursive: true })
      if (refsFrom) { fs.mkdirSync(path.join(decksDir, id, 'refs'), { recursive: true }); fs.renameSync(refsFrom, path.join(decksDir, id, 'refs', 'src')) }
      writeJSON(metaFile(id), { title: brief.topic, generated: true, brief, cards, ...(candidates ? { candidates } : {}), calls: [], status: 'running', step: 'outline', addedAt: new Date().toISOString() })
      run(id)
      return { ok: true, id }
    },
    /** The user read the outline (possibly edited): keep it and write the full deck. */
    approve(id, outline, extra = []) {
      if (active) return { ok: false, error: '另一份簡報還在做，請等它完成。' }
      if (meta(id).status !== 'outline') return { ok: false, error: '這份目前沒有等你確認的大綱。' }
      const o = cleanOutline(outline)
      if (!o) return { ok: false, error: '大綱要有開場、至少兩個重點和收尾。' }
      writeJSON(path.join(decksDir, id, 'outline.json'), o)
      // what the user filled in for the missing items becomes part of 「一定要放的內容」, so the content step uses it as fact
      const more = extraFacts(extra), b = meta(id).brief || {}
      save(id, { outlineOk: true, status: 'running', step: 'content', ...(more ? { brief: { ...b, must: [b.must?.trim(), more].filter(Boolean).join('\n\n') } } : {}) })
      run(id)
      return { ok: true }
    },
    retry(id, provider) {
      if (active) return { ok: false, error: '另一份簡報還在做，請等它完成。' }
      if (!meta(id).generated) return { ok: false, error: '這份不是 TRACE 產生的。' }
      if (provider) save(id, { brief: { ...meta(id).brief, provider } })
      run(id); return { ok: true }
    },
    /** Same content in another style: a style from the list is applied by code (no AI call) and the deck is rebuilt. */
    restyle(id, styleId) {
      const dir = path.join(decksDir, id)
      if (active) return { ok: false, error: '另一份簡報還在做，請等它完成。' }
      if (!fs.existsSync(path.join(dir, 'script.json'))) return { ok: false, error: '這份不是 TRACE 產生的，不能換風格。' }
      if (styleId && byId(styleId)) {
        const cover = readJSON(path.join(dir, 'script.json')).script.slides.find((s) => s.layout === 'cover')
        writeJSON(path.join(dir, 'directions.json'), { directions: [directionFor(styleId, cover?.glyph || null)], problems: [] })
        save(id, { picked: 'dir-1', pickedAt: new Date().toISOString(), brief: { ...meta(id).brief, style: styleId, like: null } })
        finalize(id, 'dir-1')
        return { ok: true }
      }
      fs.rmSync(path.join(dir, 'directions.json'), { force: true })
      save(id, { brief: { ...meta(id).brief, like: null }, candidates: null, picked: null, pickedAt: null, status: 'running', step: 'directions', error: null })
      run(id); return { ok: true }
    },
    /** After the user picks: build the whole deck in that direction, check every page, fix only failing pages. */
    finish(id, dirId) {
      const dir = path.join(decksDir, id)
      if (!fs.existsSync(path.join(dir, 'script.json')) || !fs.existsSync(path.join(dir, 'directions.json'))) return { ok: true, building: false } // uploaded sets have no script
      if (active) return { ok: false, error: '另一份簡報還在做，請等它完成。' }
      finalize(id, dirId)
      return { ok: true, building: true }
    },
    /** Server restarted while a job was running: mark it so the user can retry from the saved step. */
    recover() {
      for (const e of fs.readdirSync(decksDir, { withFileTypes: true })) {
        if (!e.isDirectory()) continue
        const m = meta(e.name)
        if (m.status === 'running') save(e.name, { status: 'error', error: 'TRACE 重新啟動時這份還沒做完。按「重試」會從中斷的那一步接著做。' })
      }
    },
  }
}
