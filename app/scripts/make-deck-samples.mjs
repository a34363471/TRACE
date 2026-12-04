// Renders the same 5-page sample deck in every deck style (no AI, no tokens), so the user can see each style
// before choosing one. Output: public/deck-samples/<style id>.html (the real player) and <style id>.jpg (cover picture).
// Run after changing styles, families or layouts:  node scripts/make-deck-samples.mjs
// Every page is checked in a real browser (text fits, no overlap, contrast); the run fails if a page has a problem.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { STYLES, directionFor } from '../server/deck/styles.mjs'
import { layoutDeck } from '../server/deck/index.mjs'
import { renderHTML } from '../server/deck/render-html.mjs'
import { checkDeck, findBrowser } from '../server/deck/qa.mjs'
import { checkScript } from '../server/deck/validate.mjs'
import { REPORT } from './report-sample.mjs'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'deck-samples')

// one fixed story: a student proposal, every number marked as an example. Talk pages and report pages together,
// so a sample shows what a whole deck in that style looks like (10 pages).
const TALK = {
  title: '二手書，再讀一次',
  slides: [
    { layout: 'cover', title: '二手書，再讀一次', subtitle: '校園二手書交換平台提案', note: '風格樣張・內容和數字都是示意', glyph: '書' },
    { layout: 'statement', lines: ['每學期買的課本', '{一半}只翻過三次'], chips: ['課本', '筆記', '考古題'], conclusion: '書沒有壞，只是沒人接手', note: '示意情境，不是調查結果', pace: 'slow' },
    { layout: 'bars', highlight: { value: '71%', label: '想買二手' }, items: [{ label: '想賣舊書', value: 62, display: '62%' }, { label: '想買二手', value: 71, display: '71%' }, { label: '知道管道', value: 18, display: '18%' }], conclusion: '想交換的人多，{管道}卻很少', source: '示意數字，不是真實調查' },
    { layout: 'pillars', title: '平台怎麼運作', items: [{ glyph: '拍', title: '拍照上架', desc: '拍封面、填課名\n30 秒完成' }, { glyph: '配', title: '同課配對', desc: '依課號找到\n下學期要用的人' }, { glyph: '取', title: '櫃台面交', desc: '圖書館代收\n不用約時間' }], note: '示意流程', pace: 'snappy' },
    { layout: 'closing', lines: ['下一個讀它的人', '{就在隔壁班}'], thanks: '謝謝聆聽', sources: '本簡報數據皆為示意' },
  ],
}
const [cover, statement, bars, pillars, closing] = TALK.slides
export const SAMPLE = { title: TALK.title, slides: [cover, REPORT.agenda, statement, bars, REPORT.cards, REPORT.table, REPORT.gantt, REPORT.tree, pillars, closing] }

async function main() {
  const { script, problems } = checkScript(SAMPLE)
  if (!script || problems.length) throw new Error('樣張劇本不合格：' + problems.join('、'))
  fs.mkdirSync(OUT, { recursive: true })
  const exe = findBrowser()
  if (!exe) throw new Error('找不到 Chrome 或 Edge，不能拍封面圖。')
  const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-first-run', '--no-default-browser-check'] })
  const bad = []
  const index = []
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 0.4 }) // a 768×432 picture
    for (const st of STYLES) {
      const d = directionFor(st.id, '書')
      const deck = { title: `${script.title}（${st.name}）`, family: d.family, style: st.id, theme: d.theme, slides: script.slides.map((s, k) => (k === 0 ? { ...s, glyph: '書' } : s)) }
      const L = layoutDeck(deck)
      const html = renderHTML(deck, L.slides, L.ctx)
      const qa = await checkDeck(html, L.slides.length)
      const issues = [...L.warnings, ...qa.slides.flatMap((x) => x.issues.map((i) => `第 ${x.page} 頁 ${i.kind}：${i.text.slice(0, 16)} ${i.detail}`))]
      if (issues.length) bad.push(`${st.id} ${st.name}：${issues.join('；')}`)
      const file = path.join(OUT, st.id + '.html')
      fs.writeFileSync(file, html)
      await page.goto('file:///' + file.replace(/\\/g, '/') + '?static=1&slide=1', { waitUntil: 'networkidle0', timeout: 30000 }).catch(() => {})
      await page.evaluate(() => document.fonts && document.fonts.ready)
      await new Promise((r) => setTimeout(r, 300))
      const shot = await page.screenshot({ type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width: 1920, height: 1080 } })
      fs.writeFileSync(path.join(OUT, st.id + '.jpg'), shot)
      index.push({ id: st.id, family: st.family, pages: L.slides.length, issues: issues.length })
      console.log(issues.length ? '✗' : '✓', st.id, st.name)
    }
  } finally { await browser.close().catch(() => {}) }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1))
  if (bad.length) { console.error('\n有問題的樣張：\n' + bad.join('\n')); process.exitCode = 1 }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1) })
