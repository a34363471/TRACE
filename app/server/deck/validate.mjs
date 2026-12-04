// Checks on what the AI returns, done by code (no tokens): structure of the script, and colour contrast of each direction.
import { LAYOUTS } from './layouts.mjs'
import { FAMILIES, baseOf } from './families.mjs'
import { byId } from './styles.mjs'

export const PLACEHOLDER = /待補|需查證|○○|〇〇|XX|ＸＸ|TBD|\?\?\?|（\s*）/
export function checkScript(raw) {
  const problems = []
  if (!raw || !Array.isArray(raw.slides)) return { script: null, problems: ['AI 沒有回傳 slides 陣列'] }
  let slides = raw.slides.filter((s) => s && typeof s === 'object')
  const unknown = slides.filter((s) => !LAYOUTS.includes(s.layout))
  if (unknown.length) problems.push(`有 ${unknown.length} 頁用了不存在的版型，已改成 statement`)
  slides = slides.map((s) => (LAYOUTS.includes(s.layout) ? s : { layout: 'statement', lines: [String(s.title || s.text || '').slice(0, 14)], note: s.note }))
  if (slides.length < 3) return { script: null, problems: [...problems, `頁數太少（${slides.length} 頁）`] }
  if (slides.length > 16) { slides = [...slides.slice(0, 15), slides[slides.length - 1]]; problems.push('頁數超過 16 頁，已截短') }
  // placeholder text would be seen by the audience: send the script back once, saying which pages
  // the message names what was found (「XX」, 「（）」…), so the AI's second try and the user both know what to fix
  const ph = slides.map((s, i) => { const m = JSON.stringify(s).match(PLACEHOLDER); return m ? `第 ${i + 1} 頁「${m[0]}」` : '' }).filter(Boolean)
  if (ph.length) return { script: null, problems: [...problems, `${ph.join('、')}是占位字，投影片上不能有；缺的資料請寫進 missing，投影片改寫成不需要那筆資料的內容`] }
  if (slides[0].layout !== 'cover') problems.push('第 1 頁不是封面')
  if (slides[slides.length - 1].layout !== 'closing') problems.push('最後一頁不是結語')
  const missing = (Array.isArray(raw.missing) ? raw.missing : []).map((x) => String(x).trim().slice(0, 30)).filter(Boolean).slice(0, 8)
  return { script: { title: String(raw.title || slides[0].title || '新簡報').slice(0, 40), slides, missing }, problems }
}

// ---- contrast (WCAG) ----
const lum = (hex) => {
  const h = hex.replace('#', '').slice(0, 6)
  const [r, g, b] = [0, 2, 4].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const mix = (a, b, k) => '#' + [0, 2, 4].map((i) => Math.round(parseInt(a.slice(1 + i, 3 + i), 16) * (1 - k) + parseInt(b.slice(1 + i, 3 + i), 16) * k).toString(16).padStart(2, '0')).join('')
const isHex = (v) => /^#[0-9a-f]{6}$/i.test(String(v || ''))

/** Keep one direction per family; fix colours that are missing or unreadable, and say what was fixed. */
export function checkDirections(raw, candidates) {
  const problems = []
  const list = Array.isArray(raw?.directions) ? raw.directions : []
  const out = []
  for (const fam of [...new Set(candidates.map((c) => c.family))]) {
    let d = list.find((x) => x?.family === fam) || {}
    const cand = candidates.filter((c) => c.family === fam)
    const style = byId(d.style)?.family === fam ? byId(d.style) : cand[0]
    if (!list.find((x) => x?.family === fam)) problems.push(`AI 沒有給 ${FAMILIES[fam].label} 方向，改用預設配色`)
    const def = FAMILIES[fam].theme
    const theme = {}
    for (const k of Object.keys(def)) theme[k] = isHex(d.theme?.[k]) ? d.theme[k] : def[k]
    const pairs = [['ink', 'bg', 4.5], ['soft', 'bg', 4.5], ['muted', 'bg', 4.5]]
    if (baseOf(fam) === 'block') pairs.push(['onPanel', 'panel', 4.5], ['panelAccent', 'panel', 3])
    for (const [fg, bg, min] of pairs) {
      if (contrast(theme[fg], theme[bg]) < min) { problems.push(`${FAMILIES[fam].label}：${fg} 和 ${bg} 對比不足，已改回預設`); theme[fg] = def[fg]; if (contrast(theme[fg], theme[bg]) < min) theme[bg] = def[bg] }
    }
    if (fam === 'stage' && lum(theme.glow) > 0.06) { theme.glow = mix(theme.glow, theme.bg, 0.55); problems.push('舞台：光暈太亮會蓋住文字，已調暗') }
    if (fam === 'stage' && lum(theme.panel) > 0.04) theme.panel = mix(theme.panel, theme.bg, 0.6)
    theme.fonts = d.theme?.fonts || {}
    out.push({ family: fam, style: style.id, styleName: style.name, name: String(d.name || style.name).slice(0, 12), idea: String(d.idea || style.look).slice(0, 40), glyph: [...String(d.glyph || '')][0] || null, theme })
  }
  return { directions: out, problems }
}
