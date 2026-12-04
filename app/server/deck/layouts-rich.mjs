// Report layouts: the information-dense pages a 專題 / 專案計畫 deck needs (learned from the user's
// 校園創意市集專案計畫 deck, 2026-12-02): every page has a small section tag and a title that states the conclusion,
// then a real table, a Gantt chart, a hierarchy (WBS) tree, info cards or a contents list. They draw with the
// family's colours and motion like every other layout, so a report deck still looks like the style the user chose.
// All sizes are 1920×1080 px. Body text never goes below 20 px (the page check flags < 16 px).

const A = (k, d, t = 1.0) => ({ k, d: Math.round(d * 100) / 100, t })
export const RICH = ['agenda', 'table', 'gantt', 'tree', 'cards']
export const X0 = 140, X1 = 1780, W = X1 - X0 // the content area of a report page

// ---- colour helpers (contrast-safe text on any fill) ----
const rgb = (h) => { const x = String(h).replace('#', ''); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)) }
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)) }
const lum = (h) => { const [r, g, b] = rgb(h).map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
export const onColor = (bg, T) => [T.ink, T.bg, '#ffffff', '#111111'].sort((p, q) => ratio(q, bg) - ratio(p, bg))[0]
// a fill strong enough to carry text: the brand colour, or the accent when the brand is too close to the background
const pick = (T) => (ratio(T.brand, T.bg) >= 2 ? T.brand : ratio(T.accent, T.bg) >= 2 ? T.accent : T.ink)
// the fill is nudged darker (or lighter) until small text on it reaches 4.5:1
const strong = (T) => {
  let f = pick(T)
  for (let i = 0; i < 8 && ratio(onColor(f, T), f) < 4.6; i++) f = mix(f, lum(onColor(f, T)) > 0.5 ? '#000000' : '#ffffff', 0.12)
  return f
}
// a coloured text that stays readable on the page background (big text needs 3:1)
const strongText = (T, min = 3) => [T.brand, T.accent, T.accent2, T.ink].find((c) => c && ratio(c, T.bg) >= min) || T.ink

/** Section tag (「01 專案背景」) + a one-sentence title; returns the y where content starts. */
export function head(m, ctx, s, d = 0.1) {
  const { T } = ctx
  let y = 70
  if (s.tag) {
    const tw = Math.min(520, 56 + [...String(s.tag)].length * 26)
    const fill = strong(T)
    m.rect(X0, y, tw, 46, { fill, radius: 23, anim: A('fade', d) })
    m.text(X0, y, tw, 46, s.tag, { size: 22, weight: 700, color: onColor(fill, T), align: 'c', valign: 'm', nowrap: true, anim: A('fade', d) })
    y += 64
  }
  m.text(X0, y, 1540, 80, s.title, { size: 54, min: 36, weight: ctx.fam.weights.title, lh: 1.2, nowrap: true, anim: A('up', d + 0.15, 0.9) })
  return y + 108
}
const foot = (m, ctx, s, d) => s.source || s.note ? m.text(X0, 990, W, 34, s.source || s.note, { size: 20, min: 16, role: 'note', color: ctx.T.muted, nowrap: true, anim: A('fade', d) }) : null

export const BUILD_RICH = {
  // 目錄: numbered sections with their page numbers
  agenda(s, m, ctx) {
    const { T } = ctx
    const y0 = head(m, ctx, { ...s, title: s.title || '目錄' })
    const items = (s.items || []).slice(0, 8), n = items.length || 1
    const two = n > 5, per = two ? Math.ceil(n / 2) : n, colW = two ? (W - 80) / 2 : W, rowH = Math.min(120, (900 - y0) / per)
    items.forEach((it, i) => {
      const col = two ? Math.floor(i / per) : 0, row = two ? i % per : i
      const x = X0 + col * (colW + 80), y = y0 + row * rowH, d = 0.5 + i * 0.12
      m.text(x, y, 110, rowH - 20, String(i + 1).padStart(2, '0'), { size: 56, weight: 900, font: 'num', color: strongText(T), valign: 'm', nowrap: true, anim: A('up', d) })
      m.text(x + 130, y, colW - 260, rowH - 20, it.title, { size: 40, min: 28, weight: 700, valign: 'm', nowrap: true, anim: A('up', d) })
      if (it.page) m.text(x + colW - 120, y, 120, rowH - 20, String(it.page), { size: 32, font: 'num', color: T.muted, align: 'r', valign: 'm', nowrap: true, anim: A('fade', d + 0.2) })
      m.rect(x, y + rowH - 12, colW, 2, { fill: T.line, anim: A('wipe', d) })
    })
  },

  // a real table: header row in the strong colour, zebra rows, an optional highlighted row
  table(s, m, ctx) {
    const { T } = ctx
    const y0 = head(m, ctx, s)
    const cols = (s.columns || []).slice(0, 7), rows = (s.rows || []).slice(0, 12).map((r) => cols.map((_, i) => String(r?.[i] ?? '')))
    if (!cols.length) return
    // column widths follow the longest text in each column (CJK ≈ 1 em, latin ≈ 0.55 em)
    const len = (t) => [...String(t)].reduce((a, c) => a + (/[\x00-\x7f]/.test(c) ? 0.55 : 1), 0)
    const want = cols.map((c, i) => Math.max(len(c), ...rows.map((r) => len(r[i])), 2))
    const total = want.reduce((a, b) => a + b, 0), widths = want.map((w) => (w / total) * W)
    const bottom = s.conclusion ? 900 : 960, rowH = Math.max(44, Math.min(78, (bottom - y0) / (rows.length + 1)))
    const size = rowH >= 64 ? 28 : rowH >= 54 ? 24 : 21
    const hf = strong(T), hc = onColor(hf, T), zebra = mix(T.bg, T.ink, 0.05), hi = mix(T.bg, T.accent, 0.16)
    let x = X0
    cols.forEach((c, i) => {
      m.rect(x, y0, widths[i], rowH, { fill: hf, anim: A('fade', 0.4) })
      m.text(x + 14, y0, widths[i] - 28, rowH, c, { size, min: 18, weight: 700, color: hc, valign: 'm', nowrap: true, anim: A('fade', 0.4) })
      x += widths[i]
    })
    rows.forEach((r, ri) => {
      const y = y0 + (ri + 1) * rowH, d = 0.6 + ri * 0.06, mark = s.highlight === ri + 1
      m.rect(X0, y, W, rowH, { fill: mark ? hi : ri % 2 ? zebra : T.bg, anim: A('fade', d) })
      let cx = X0
      r.forEach((cell, ci) => {
        m.text(cx + 14, y, widths[ci] - 28, rowH, cell, { size, min: 18, weight: ci === 0 || mark ? 700 : 400, color: T.ink, valign: 'm', nowrap: true, anim: A('fade', d) })
        cx += widths[ci]
      })
      m.rect(X0, y + rowH - 1, W, 1, { fill: T.line, anim: A('fade', d) })
    })
    if (s.conclusion) m.text(X0, 920, W, 56, s.conclusion, { size: 32, weight: 700, color: strongText(T, 4.6), nowrap: true, anim: A('up', 0.9 + rows.length * 0.06) })
    foot(m, ctx, s, 1.2 + rows.length * 0.06)
  },

  // Gantt chart: one row per task (name, owner, bar from start to end), milestones as dots on the last row
  gantt(s, m, ctx) {
    const { T } = ctx
    const y0 = head(m, ctx, s)
    const md = (v) => { const [a, b] = String(v || '').split(/[/.-]/).map(Number); return a && b ? Date.UTC(2000, a - 1, b) : null }
    const tasks = (s.tasks || []).slice(0, 10).filter((t) => md(t.start) != null && md(t.end) != null)
    const miles = (s.milestones || []).slice(0, 6).filter((x) => md(x.date) != null)
    if (!tasks.length) return
    const t0 = Math.min(...tasks.map((t) => md(t.start)), ...miles.map((x) => md(x.date))), t1 = Math.max(...tasks.map((t) => md(t.end)), ...miles.map((x) => md(x.date)))
    const day = 86400000, span = Math.max(day, t1 - t0 + day)
    const nameW = 420, ownW = 150, cx0 = X0 + nameW + ownW + 20, cw = X1 - cx0
    const rows = tasks.length + (miles.length ? 1 : 0), rowH = Math.max(46, Math.min(70, (950 - y0 - 50 - (miles.length ? 40 : 0)) / rows)), size = rowH >= 60 ? 26 : 22 // milestone labels hang below their row: keep room above the legend
    const xAt = (ms) => cx0 + ((ms - t0) / span) * cw
    // month ticks along the top
    const top = y0
    for (let d = new Date(t0); d.getTime() <= t1; d = new Date(Date.UTC(2000, d.getUTCMonth() + 1, 1))) {
      const x = xAt(Math.max(t0, d.getTime()))
      m.rect(x, top + 40, 1, rows * rowH + 10, { fill: T.line, anim: A('fade', 0.4) })
      m.text(x + 8, top, 120, 36, `${d.getUTCMonth() + 1} 月`, { size: 22, color: T.muted, nowrap: true, anim: A('fade', 0.4) })
    }
    const strongC = strong(T), soft = mix(T.bg, T.ink, 0.28)
    tasks.forEach((t, i) => {
      const y = top + 50 + i * rowH, d = 0.6 + i * 0.12
      if (i % 2) m.rect(X0, y, W, rowH, { fill: mix(T.bg, T.ink, 0.04), anim: A('fade', d) })
      m.text(X0 + 10, y, nameW - 20, rowH, t.name, { size, min: 18, weight: 700, valign: 'm', nowrap: true, anim: A('fade', d) })
      m.text(X0 + nameW, y, ownW, rowH, t.owner, { size: size - 2, min: 18, color: T.soft, valign: 'm', nowrap: true, anim: A('fade', d) })
      const x = xAt(md(t.start)), w = Math.max(10, xAt(md(t.end) + day) - x)
      m.rect(x, y + rowH * 0.22, w, rowH * 0.56, { fill: t.critical ? strongC : soft, radius: 6, anim: A('wipe', d + 0.1, 0.8) })
    })
    if (miles.length) {
      const y = top + 50 + tasks.length * rowH
      m.text(X0 + 10, y, nameW, rowH, '里程碑', { size, weight: 700, color: strongText(T, 4.6), valign: 'm', nowrap: true, anim: A('fade', 1.6) })
      miles.forEach((ms, i) => {
        const x = xAt(md(ms.date)), d = 1.7 + i * 0.12
        m.oval(x - 11, y + rowH / 2 - 11, 22, 22, { fill: strongText(T), anim: A('pop', d) })
        m.text(x - 90, y + rowH / 2 + 14, 180, 32, ms.label, { size: 20, min: 16, color: T.soft, align: 'c', nowrap: true, anim: A('fade', d) })
      })
    }
    // legend: only the kinds of bar this chart actually shows
    const keys = [tasks.some((t) => t.critical) && [strongC, '要徑（不能延誤）'], tasks.some((t) => !t.critical) && [soft, tasks.some((t) => t.critical) ? '有緩衝的工作' : '工作期間']].filter(Boolean)
    keys.forEach(([fill, label], i) => {
      m.rect(cx0 - 20 + i * 300, 958, 26, 16, { fill, radius: 4, anim: A('fade', 2.2) })
      m.text(cx0 + 14 + i * 300, 950, 240, 32, label, { size: 20, color: T.soft, nowrap: true, anim: A('fade', 2.2) })
    })
    foot(m, ctx, { ...s, source: s.source || s.note ? (s.source || s.note) : null }, 2.4)
  },

  // hierarchy (WBS, organisation, system parts): a root box, then 2–5 branches with up to 5 items each
  tree(s, m, ctx) {
    const { T } = ctx
    const y0 = head(m, ctx, s)
    const br = (s.branches || []).slice(0, 5), n = br.length || 1
    const fill = strong(T), on = onColor(fill, T)
    const rw = Math.min(760, 120 + [...String(s.root || '')].length * 34)
    m.rect(960 - rw / 2, y0, rw, 72, { fill: T.ink, radius: 12, anim: A('pop', 0.4) })
    m.text(960 - rw / 2, y0, rw, 72, s.root, { size: 32, weight: 700, color: onColor(T.ink, T), align: 'c', valign: 'm', nowrap: true, anim: A('pop', 0.4) })
    const gap = 28, bw = (W - gap * (n - 1)) / n, by = y0 + 130
    m.rect(960, y0 + 72, 3, 30, { fill: T.line, anim: A('fade', 0.6) })
    if (n > 1) m.rect(X0 + bw / 2, y0 + 101, W - bw, 3, { fill: T.line, anim: A('wipe', 0.6) })
    const maxItems = Math.max(1, ...br.map((b) => (b.items || []).length)), ih = Math.max(52, Math.min(92, (960 - by - 90) / Math.min(5, maxItems) - 14))
    br.forEach((b, i) => {
      const x = X0 + i * (bw + gap), d = 0.8 + i * 0.15
      m.rect(x + bw / 2 - 1, y0 + 102, 3, 28, { fill: T.line, anim: A('fade', d) })
      m.rect(x, by, bw, 70, { fill, radius: 10, anim: A('up', d) })
      m.text(x + 12, by, bw - 24, 70, b.title, { size: 28, min: 20, weight: 700, color: on, align: 'c', valign: 'm', nowrap: true, anim: A('up', d) })
      ;(b.items || []).slice(0, 5).forEach((it, k) => {
        const y = by + 90 + k * (ih + 14)
        m.rect(x, y, bw, ih, { fill: mix(T.bg, T.ink, 0.04), radius: 8, stroke: T.line, sw: 2, anim: A('up', d + 0.15 + k * 0.08) })
        m.text(x + 16, y + 6, bw - 32, ih - 12, it, { size: 24, min: 18, color: T.ink, valign: 'm', lh: 1.25, anim: A('up', d + 0.15 + k * 0.08) })
      })
    })
    foot(m, ctx, s, 2)
  },

  // 2–4 information cards (背景 / 動機 / 目的 …), each with a one-character mark, a heading and a short paragraph
  cards(s, m, ctx) {
    const { T } = ctx
    const y0 = head(m, ctx, s)
    const items = (s.items || []).slice(0, 4), n = items.length || 1, gap = 36
    const cw = (W - gap * (n - 1)) / n, ch = Math.min(560, (s.conclusion ? 860 : 950) - y0)
    const fill = strong(T)
    items.forEach((it, i) => {
      const x = X0 + i * (cw + gap), d = 0.5 + i * 0.2
      m.rect(x, y0, cw, ch, { fill: mix(T.bg, T.ink, 0.045), radius: 20, stroke: T.line, sw: 2, anim: A('up', d) })
      m.oval(x + 36, y0 + 36, 84, 84, { fill, anim: A('pop', d + 0.1) })
      m.text(x + 36, y0 + 36, 84, 84, it.glyph || String(i + 1), { size: 40, weight: 900, color: onColor(fill, T), align: 'c', valign: 'm', nowrap: true, anim: A('pop', d + 0.1) })
      m.text(x + 36, y0 + 150, cw - 72, 70, it.title, { size: 38, min: 26, weight: 700, nowrap: true, anim: A('up', d + 0.2) })
      m.text(x + 36, y0 + 236, cw - 72, ch - 260, it.text, { size: n > 3 ? 28 : 32, min: 20, color: T.soft, lh: 1.55, anim: A('fade', d + 0.35) })
    })
    if (s.conclusion) {
      const cy = y0 + ch + 60
      m.rect(X0, cy + 6, 10, 48, { fill: strong(T), anim: A('fade', 0.6 + n * 0.2 + 0.3) })
      m.text(X0 + 34, cy, W - 34, 60, s.conclusion, { size: 40, weight: 700, color: T.ink, nowrap: true, anim: A('up', 0.6 + n * 0.2 + 0.3) })
    }
    foot(m, ctx, s, 1.6 + n * 0.2)
  },
}

/** Page number and deck name at the bottom of report pages. */
// on the right: several layouts have a colour panel on the left that reaches the bottom
export function footer(m, ctx, page, title) {
  const { T } = ctx
  m.text(X1 - 760, 1036, 760, 30, `${title}　${page}`, { size: 16, min: 16, role: 'note', color: T.muted, align: 'r', nowrap: true })
}
