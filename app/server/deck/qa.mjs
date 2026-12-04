// Page-by-page check of a rendered HTML deck in a real (headless) browser — no AI, no tokens.
// Finds text that does not fit its box, text that overlaps other text, text outside the slide,
// text smaller than 16px, and text whose contrast with what is behind it is too low.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const BROWSERS = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe']
export const findBrowser = () => BROWSERS.find((p) => p && fs.existsSync(p)) || null

// runs inside the page for one slide
function inspect(i) {
  const lum = (rgb) => { const [r, g, b] = rgb.map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const parse = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(',').map(Number); return { rgb: v.slice(0, 3), a: v.length > 3 ? v[3] : 1 } }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  const stage = document.getElementById('stage').getBoundingClientRect()
  const slide = document.querySelectorAll('.slide')[i]
  const stageBg = parse(getComputedStyle(document.getElementById('stage')).backgroundColor).rgb
  const issues = []
  const texts = [...slide.querySelectorAll('.t')].map((el) => {
    const inner = el.firstElementChild
    // horizontal extent from the glyphs, vertical extent from the line boxes (font outlines are taller than the line height)
    const r = document.createRange(); r.selectNodeContents(inner)
    const g = r.getBoundingClientRect(), lb = inner.getBoundingClientRect()
    const tr = { left: g.left, right: g.right, top: lb.top, bottom: lb.bottom, width: g.width, height: lb.height }
    return { el, inner, tr, text: inner.textContent.trim() }
  }).filter((t) => t.text)
  if (!texts.length) issues.push({ kind: 'empty', text: '', detail: '這一頁沒有任何文字' })
  for (const t of texts) {
    const box = t.el.getBoundingClientRect()
    const cs = getComputedStyle(t.el)
    if (t.tr.height > box.height + 3 || t.tr.width > box.width + 3)
      issues.push({ kind: 'overflow', text: t.text, detail: '文字超出它的框' })
    if (t.tr.left < stage.left - 1 || t.tr.right > stage.right + 1 || t.tr.top < stage.top - 1 || t.tr.bottom > stage.bottom + 1)
      issues.push({ kind: 'outside', text: t.text, detail: '文字跑出投影片外' })
    if (parseFloat(cs.fontSize) < 16) issues.push({ kind: 'small', text: t.text, detail: `字太小（${Math.round(parseFloat(cs.fontSize))}px）` })
    // what is behind the middle of the text: the nearest shape with a solid background, else the slide background
    const cx = (t.tr.left + t.tr.right) / 2, cy = (t.tr.top + t.tr.bottom) / 2
    const was = t.el.style.visibility; t.el.style.visibility = 'hidden'
    let bg = stageBg
    for (const under of document.elementsFromPoint(cx, cy)) {
      if (under === document.getElementById('stage')) break
      const c = parse(getComputedStyle(under).backgroundColor)
      if (c && c.a > 0.6) { bg = c.rgb; break }
    }
    t.el.style.visibility = was
    const fg = parse(cs.color)
    const big = parseFloat(cs.fontSize) >= 36
    if (fg && fg.a > 0.9 && !t.inner.querySelector('.grad')) {
      const k = ratio(fg.rgb, bg)
      if (k < (big ? 3 : 4.5)) issues.push({ kind: 'contrast', text: t.text, detail: `字和背景的對比不足（${k.toFixed(1)}:1）` })
    }
  }
  for (let a = 0; a < texts.length; a++) for (let b = a + 1; b < texts.length; b++) {
    const p = texts[a].tr, q = texts[b].tr
    const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top)
    if (w > 4 && h > 4 && w * h > 0.04 * Math.min(p.width * p.height, q.width * q.height))
      issues.push({ kind: 'overlap', text: texts[a].text, detail: `和「${texts[b].text.slice(0, 12)}」疊在一起` })
  }
  return issues
}

/** Check every slide of a rendered deck. Returns { checked, browser, slides: [{ page, issues }] }. */
export async function checkDeck(html, pages) {
  const exe = findBrowser()
  if (!exe) return { checked: false, reason: '這台電腦找不到 Chrome 或 Edge，沒有做逐頁檢查。', slides: [] }
  const file = path.join(os.tmpdir(), `trace-qa-${process.pid}-${Date.now()}.html`)
  fs.writeFileSync(file, html)
  const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-first-run', '--no-default-browser-check'] })
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 1920, height: 1080 })
    await page.goto('file:///' + file.replace(/\\/g, '/') + '?static=1', { waitUntil: 'networkidle0', timeout: 30000 }).catch(() => {})
    await page.evaluate(() => document.fonts && document.fonts.ready)
    const slides = []
    for (let i = 0; i < pages; i++) {
      await page.evaluate((k) => window.__deck.show(k), i)
      await new Promise((r) => setTimeout(r, 60))
      slides.push({ page: i + 1, issues: await page.evaluate(inspect, i) })
    }
    return { checked: true, browser: path.basename(exe), slides }
  } finally {
    await browser.close().catch(() => {})
    fs.rmSync(file, { force: true })
  }
}
