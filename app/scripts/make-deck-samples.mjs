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
  title: '一間小屋，做完作品',
  slides: [
    { layout: 'cover', title: '一間小屋，做完作品', subtitle: 'TRACE 專題成果發表', note: '風格樣張・內容和數字都是示意', glyph: '創' },
    { layout: 'statement', lines: ['做一份簡報', '要開{三個}不同的工具'], chips: ['簡報', '報告', '影片'], conclusion: '工具很多，做法卻沒留下來', note: '示意情境，不是調查結果', pace: 'slow' },
    { layout: 'bars', highlight: { value: '71%', label: '想要一站完成' }, items: [{ label: '常用 AI 做作業', value: 62, display: '62%' }, { label: '想要一站完成', value: 71, display: '71%' }, { label: '會留下做法', value: 18, display: '18%' }], conclusion: '想省事的人多，{留下做法}的很少', source: '示意數字，不是真實調查' },
    { layout: 'pillars', title: '小屋怎麼運作', items: [{ glyph: '輸', title: '輸入需求', desc: '主題、對象、目標\n一次寫清楚' }, { glyph: '綱', title: '先看大綱', desc: '同意之後\n才寫全文' }, { glyph: '學', title: '越用越準', desc: '好壞回饋\n記進招式庫' }], note: '示意流程', pace: 'snappy' },
    { layout: 'closing', lines: ['下一份作品', '{從小屋開始}'], thanks: '謝謝聆聽', sources: '本簡報數據皆為示意' },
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
      const d = directionFor(st.id, '創')
      const deck = { title: `${script.title}（${st.name}）`, family: d.family, style: st.id, theme: d.theme, slides: script.slides.map((s, k) => (k === 0 ? { ...s, glyph: '創' } : s)) }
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
