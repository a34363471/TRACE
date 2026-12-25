// Deck renderer checks (no server, no AI): one script -> HTML + PPTX in all three families.
// Run: node tests/deck.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import JSZip from 'jszip'
import { renderDeck, LAYOUTS, numberAgenda } from '../server/deck/index.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const deck = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'starbucks.deck.json'), 'utf8'))
const results = []
const ok = (name, cond, extra = '') => results.push([cond ? 'PASS' : 'FAIL', name, extra])

for (const family of ['stage', 'block', 'paper']) {
  const r = await renderDeck({ ...deck, family, theme: deck.themes[family] })
  ok(`[${family}] 12 pages`, r.pages === 12)
  ok(`[${family}] no text overflow`, r.warnings.length === 0, r.warnings.join(' | '))
  ok(`[${family}] html has 12 slides`, (r.html.match(/<section class="slide"/g) || []).length === 12)
  ok(`[${family}] html has no broken style quotes`, !/style="[^"]*"Noto/.test(r.html))
  const zip = await JSZip.loadAsync(r.pptx)
  const slides = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
  ok(`[${family}] pptx has 12 slides`, slides.length === 12)
  let anim = 0, morph = 0, motif = 0
  for (const n of slides) { const x = await zip.file(n).async('string'); if (x.includes('<p:timing>')) anim++; if (x.includes('p159:morph')) morph++; if (x.includes('name="!!motif"')) motif++ }
  ok(`[${family}] every slide animated`, anim === 12)
  ok(`[${family}] every slide has Morph + fallback`, morph === 12)
  ok(`[${family}] motif named for Morph on every slide`, motif === 12)
}
// every layout renders without throwing, in every family, with minimal content
for (const family of ['stage', 'block', 'paper']) {
  for (const layout of LAYOUTS) {
    let threw = null
    try { await renderDeck({ title: 't', family, slides: [{ layout, title: '標題', lines: ['一', '二'], value: '12', items: [{ label: 'a', value: 1, title: 'x', desc: 'y', glyph: '字' }], cols: [{ title: 'a' }, { title: 'b' }], steps: [{ tag: 'Q1', title: 'a', desc: 'b' }] }] }) } catch (e) { threw = e.message }
    ok(`[${family}] layout ${layout} renders`, !threw, threw || '')
  }
}
// 目錄 page numbers and section tags come from the deck, even when the AI numbered its tags differently (2026-12-03)
{
  const items = ['問題與原因', '小屋與架構', '功能展示', '開發時程與限制'].map((title) => ({ title, page: 99 }))
  const tags = [null, '目錄', '01 問題', '02 原因與做法', '03 小屋與架構', '04 功能展示', '04 功能展示', '07 開發時程', null]
  const out = numberAgenda(tags.map((tag, i) => (i === 1 ? { layout: 'agenda', tag, items } : { layout: 'cards', tag, title: 'p' + i })))
  ok('目錄 pages follow the section tags, not the AI numbers', out[1].items.map((x) => x.page).join() === '3,5,6,8', out[1].items.map((x) => x.page).join())
  ok('section tags renumbered to match the 目錄', out.map((x) => x.tag || '').join('|') === '|目錄|01 問題|01 原因與做法|02 小屋與架構|03 功能展示|03 功能展示|04 開發時程|', out.map((x) => x.tag || '').join('|'))
  const plain = numberAgenda([{ layout: 'agenda', items: [{ title: '甲' }, { title: '乙' }] }, { tag: '01 開場' }, { tag: '02 結論' }])
  ok('目錄 falls back to tag numbers', plain[0].items.map((x) => x.page).join() === '2,3' && plain[2].tag === '02 結論')
  // 2026-12-23: 「回到那一杯」 matched no page (the closing page has no tag and another title) and lost its page number
  const close = numberAgenda([{ layout: 'cover' }, { layout: 'agenda', items: [{ title: '為什麼', page: 3 }, { title: '回到那一杯', page: 4 }] }, { tag: '01 為什麼', title: 'x' }, { layout: 'closing', title: '那杯又淡又澀的奶茶' }])
  ok('目錄 keeps the AI page when no page matches', close[1].items.map((x) => x.page).join() === '3,4', close[1].items.map((x) => x.page).join())
  const each = numberAgenda([{ layout: 'agenda', items: [{ title: '開場問題', page: 2 }, { title: '請人要多少', page: 3 }, { title: '用 AI 要多少', page: 4 }] }, { layout: 'statement' }, { tag: '01 人事行情' }, { tag: '02 卡住點' }])
  ok('目錄 one item per page keeps the pages in order', JSON.stringify(each[0].items.map((x) => x.page)) === '[2,3,4]' && each[2].tag === '02 人事行情' && each[3].tag === '03 卡住點')
  const wild = numberAgenda([{ layout: 'agenda', items: [{ title: '甲', page: 99 }] }, { title: '乙' }])
  ok('目錄 drops an AI page that does not exist', wild[0].items[0].page === undefined)
}
for (const [s, n, e] of results) console.log(s, n, e)
const failed = results.filter((r) => r[0] === 'FAIL').length
console.log(`\n${results.length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
