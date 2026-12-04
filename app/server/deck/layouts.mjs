// The 12 slide layouts. Each turns one slide of the script into a flat list of elements
// (text / rect / oval / group) in 1920x1080 px, plus where the family's motif sits on this slide.
// Both renderers (HTML and PPTX) draw from this same list, so the two outputs match.
import { fit, lineWidth } from './fit.mjs'
import { FAMILIES, baseOf } from './families.mjs'
import { RICH, BUILD_RICH, footer } from './layouts-rich.mjs'
import { SIG } from './signatures.mjs'

export const LAYOUTS = ['cover', 'statement', 'quote', 'bigNumber', 'bars', 'dots', 'twoCol', 'pillars', 'timeline', 'kpis', 'list', 'photo', ...RICH, 'closing']

const A = (k, d, t = 1.1) => ({ k, d: Math.round(d * 100) / 100, t })
const isNum = (v) => /^[+\-]?[\d,.]+$/.test(String(v).trim())

function make(ctx) {
  const { T, F, fam, warn } = ctx
  const els = []
  const add = (e) => (els.push(e), e)
  const text = (x, y, w, h, s, o = {}) => {
    if (s == null || s === '') return null
    const size = o.size || 32
    // vertical text: one character per line, so fit it as a column (w and h swapped)
    const f = o.vert ? fit(s, { w: h, h: w, size, min: o.min ?? 24, lh: o.lh || 1.3, spacing: o.spacing || 0, nowrap: true }) : fit(s, { w, h, size, min: o.min ?? Math.min(size, o.role === 'note' ? 16 : 24), lh: o.lh || 1.3, spacing: o.spacing || 0, numFont: o.font === 'num', nowrap: o.nowrap })
    if (f.overflow) warn.push(`文字放不下：「${String(s).slice(0, 18)}…」`)
    return add({ type: 'text', x, y, w, h, text: String(s), size: f.size, weight: o.weight || fam.weights.body, color: o.color || T.ink, align: o.align || 'l', valign: o.valign || 't',
      font: o.font || 'zh', spacing: o.spacing ? Math.round(o.spacing * f.size / size * 10) / 10 : 0, lh: o.lh || 1.3, grad: !!o.grad && fam.gradientTitles, count: o.count, accent: o.accent || T.accent, anim: o.anim, name: o.name, vert: !!o.vert, rot: o.rot || 0, shadow: o.shadow })
  }
  const rect = (x, y, w, h, o = {}) => add({ type: 'rect', x, y, w, h, fill: 'fill' in o ? o.fill : T.brand, fill2: o.fill2, angle: o.angle ?? 90, radius: o.radius || 0, stroke: o.stroke, sw: o.sw || 0, rot: o.rot || 0, anim: o.anim })
  const oval = (x, y, w, h, o = {}) => add({ type: 'oval', x, y, w, h, fill: o.fill ?? null, stroke: o.stroke, sw: o.sw || 0, rot: o.rot || 0, anim: o.anim })
  return { els, add, text, rect, oval }
}

// where the motif sits (stage: light, paper: ring, block: colour panel)
const GLOW = { cover: [160, -260, 1], statement: [-600, -200, 1], quote: [160, -260, 1.15], bigNumber: [160, -560, 1], bars: [160, -700, 1], dots: [160, -300, 1.1],
  twoCol: [700, -300, 1], pillars: [160, -500, 1.2], timeline: [-300, -100, 1], kpis: [160, -200, 1], list: [-500, -500, 1], photo: [-600, -200, 1], closing: [160, -260, 1.1] }
const RING = { cover: [700, 150, 520], statement: [1560, 120, 200], quote: [810, 90, 300], bigNumber: [1500, 140, 240], bars: [1580, 110, 180], dots: [1600, 100, 160],
  twoCol: [1600, 110, 160], pillars: [1640, 90, 140], timeline: [1560, 120, 200], kpis: [1620, 110, 160], list: [1700, 830, 120], photo: [110, 80, 130], closing: [860, 40, 200] }
const PANEL = { cover: [0, 0, 960, 1080], statement: [0, 0, 160, 1080], quote: [0, 0, 160, 1080], closing: [0, 0, 160, 1080], bigNumber: [0, 0, 640, 1080], bars: [0, 0, 640, 1080],
  kpis: [0, 0, 640, 1080], list: [0, 0, 640, 1080], photo: [0, 0, 160, 1080], dots: [0, 0, 1920, 300], twoCol: [0, 0, 1920, 300], pillars: [0, 0, 1920, 300], timeline: [0, 0, 1920, 300] }

// new families: swiss = small accent square, neon = a light bar in the margin, pop = a rounded sticker panel
const SCAN = { cover: [0, 800, 1920], statement: [180, 80, 640], quote: [660, 900, 600], bigNumber: [180, 1000, 900], bars: [1180, 80, 560], dots: [1100, 80, 640],
  twoCol: [960, 80, 780], pillars: [180, 1010, 1560], timeline: [180, 80, 600], kpis: [180, 1010, 820], list: [1200, 80, 540], photo: [180, 80, 560], closing: [660, 820, 600] }
function motifFor(famId, layout) {
  // report pages: the motif stays small and out of the way (top-right corner or a thin bar on top)
  if (RICH.includes(layout)) {
    if (famId === 'paper') return { kind: 'ring', x: 1770, y: 28, w: 110, h: 110 }
    if (famId === 'swiss') return { kind: 'grid', x: 1800, y: 60, w: 40, h: 40 }
    if (famId === 'neon') return { kind: 'scan', x: 1600, y: 52, w: 180, h: 6 }
    if (famId === 'pop') return { kind: 'sticker', x: 1720, y: 40, w: 140, h: 56 }
    if (famId === 'stage') return { kind: 'glow', x: 560, y: -1400, w: 1600, h: 1600 }
    return { kind: 'panel', x: 0, y: 0, w: 1920, h: 16 }
  }
  if (famId === 'swiss' && (layout === 'cover' || layout === 'closing' || layout === 'quote')) return { kind: 'grid', x: 180, y: 120, w: 72, h: 72 } // corner mark, clear of centred titles
  if (famId === 'swiss') { const [x, y, d] = RING[layout]; const s = Math.round(Math.max(40, d * 0.32)); return { kind: 'grid', x: Math.min(1920 - s - 60, x + d - s), y: Math.max(40, y), w: s, h: s } }
  if (famId === 'neon') { const [x, y, w] = SCAN[layout]; return { kind: 'scan', x, y, w, h: 6 } }
  if (famId === 'pop') { const [x, y, w, h] = PANEL[layout]; return { kind: 'sticker', x: x + 36, y: y + 36, w: Math.max(80, w - 72), h: Math.max(80, h - 72) } }
  if (famId === 'stage') { const [x, y, k] = GLOW[layout]; const s = 1600 * k; return { kind: 'glow', x: x + 800 - s / 2, y: y + 800 - s / 2, w: s, h: s } }
  if (famId === 'paper') { const [x, y, d] = RING[layout]; return { kind: 'ring', x, y, w: d, h: d, draw: layout === 'cover' || layout === 'closing' } }
  const [x, y, w, h] = PANEL[layout]; return { kind: 'panel', x, y, w, h }
}
// content box (where text goes) for the family on this layout
function box(famId, layout) {
  if (famId !== 'block') return { x: 180, y: 120, w: 1560, h: 840 }
  const [, , pw, ph] = PANEL[layout]
  if (ph === 300) return { x: 160, y: 380, w: 1600, h: 600, top: true }
  if (pw === 160) return { x: 300, y: 120, w: 1460, h: 840 }
  return { x: pw + 120, y: 120, w: 1920 - pw - 240, h: 840 }
}

export function renderSlide(s, famId, ctx) {
  let L = LAYOUTS.includes(s.layout) ? s.layout : 'statement'
  if (L !== s.layout) ctx.warn.push(`不認得版型「${s.layout}」，改用 statement`)
  if (L === 'photo' && !ctx.photos?.[s.photo]) { ctx.warn.push(`找不到照片「${s.photo || ''}」，這頁改成文字`); L = 'statement'; s = { lines: [s.title || ''], note: s.caption } }
  const m = make(ctx)
  const geo = baseOf(famId) // new families borrow the geometry of an existing one
  const C = RICH.includes(L) ? { x: 140, y: 120, w: 1640, h: 840 } : box(geo, L)
  const out = { motif: motifFor(famId, L), els: m.els }
  // the style's own signature: its cover composition, and a small mark on every other page
  const sig = SIG[ctx.style] || {}
  if (L === 'cover' && sig.cover) { sig.cover(s, m, ctx); if (sig.hideMotif !== false) out.motif = { ...out.motif, x: out.motif.x + out.motif.w / 2, y: out.motif.y + out.motif.h / 2, w: 0, h: 0 } }
  else if (RICH.includes(L)) BUILD_RICH[L](s, m, ctx)
  else BUILD[L](s, m, C, ctx, geo)
  if (L !== 'cover' && sig.deco) sig.deco(m, ctx, L)
  // report decks: deck name and page number at the bottom of every inner page
  if (ctx.footer && L !== 'cover' && L !== 'closing') footer(m, ctx, ctx.page, ctx.deckTitle)
  // the family's motion language (e.g. swiss slides in from the left) and the pace the AI chose for this slide
  const motion = FAMILIES[famId]?.motion || {}, pace = { slow: 1.35, snappy: 0.7 }[s.pace] || 1
  for (const e of m.els) if (e.anim) e.anim = { k: motion[e.anim.k] || e.anim.k, d: Math.round(e.anim.d * pace * 100) / 100, t: Math.max(0.5, Math.round(e.anim.t * (pace > 1 ? 1.15 : pace < 1 ? 0.85 : 1) * 100) / 100) }
  return out
}

// dark background? (new families reuse the stage geometry on a light background, so colours must follow the theme, not the geometry)
const dark = (T) => { const h = String(T.bg).replace('#', ''); return parseInt(h.slice(0, 2), 16) * 0.3 + parseInt(h.slice(2, 4), 16) * 0.59 + parseInt(h.slice(4, 6), 16) * 0.11 < 110 }
const NOTE_Y = 990
const note = (m, ctx, s, x, w, d, align = 'l') => m.text(x, NOTE_Y, w, 34, s, { size: 20, min: 16, role: 'note', color: ctx.T.muted, spacing: 2, align, anim: A('fade', d) })
const panelGlyph = (m, ctx, glyph, P, d, size) => m.text(P.x, P.y, P.w, P.h, glyph, { size, weight: 900, color: ctx.T.onPanel, align: 'c', valign: 'm', lh: 1, font: isNum(glyph) ? 'num' : 'zh', nowrap: true, anim: A('pop', d, 1.1) })

const BUILD = {
  cover(s, m, C, ctx, fam) {
    const { T } = ctx; const W = ctx.fam.weights
    if (fam === 'block') {
      panelGlyph(m, ctx, s.glyph || [...String(s.title)][0], { x: 0, y: 0, w: 960, h: 1080 }, 0.9, 720)
      const tt = String(s.title).length > 6 ? String(s.title).replace(/[，、：]\s*/, (p) => p.trim() + '\n') : s.title // break after the comma, not mid-word
      m.text(C.x, 300, C.w, 300, tt, { size: 120, weight: 900, lh: 1.1, anim: A('up', 1.5, 0.9) })
      m.text(C.x, 620, C.w, 60, s.subtitle, { size: 40, weight: 700, anim: A('up', 1.8, 0.9) })
      m.text(C.x, 690, C.w, 70, s.note, { size: 24, color: T.soft, anim: A('up', 2.0, 0.9) })
      ;[T.panel, T.ink, '#f2f0eb'].forEach((c, i) => m.rect(C.x + i * 60, 800, 44, 44, { fill: c, stroke: i === 2 ? '#cccccc' : null, sw: 1, anim: A('up', 2.3, 0.9) }))
      return
    }
    if (fam === 'stage' && ctx.fam.motif === 'glow') m.oval(460, -25, 1000, 1000, { stroke: T.line, sw: 2, anim: A('pop', 0.5, 2.4) }) // the stage's own ring only
    const ty = fam === 'paper' ? 740 : 330
    m.text(0, ty, 1920, fam === 'paper' ? 100 : 190, s.title, { size: fam === 'paper' ? 64 : 150, weight: W.hero, align: 'c', spacing: fam === 'paper' ? 28 : 12, grad: true, nowrap: true, anim: A(fam === 'paper' ? 'fade' : 'up', fam === 'paper' ? 2.4 : 1.0, 1.4) })
    m.text(0, fam === 'paper' ? 860 : 560, 1920, 60, s.subtitle, { size: fam === 'paper' ? 28 : 40, weight: W.light, color: T.soft, align: 'c', spacing: fam === 'paper' ? 8 : 4, nowrap: true, anim: A(fam === 'paper' ? 'fade' : 'up', fam === 'paper' ? 3.0 : 1.6) })
    note(m, ctx, s.note, 0, 1920, fam === 'paper' ? 3.4 : 2.3, 'c')
  },

  statement(s, m, C, ctx, fam) {
    const { T } = ctx; const W = ctx.fam.weights
    const lines = s.lines || [s.title]
    let y = C.y + 80
    lines.forEach((ln, i) => {
      const e = m.text(C.x, y, C.w, 135, ln, { size: 96, weight: fam === 'paper' ? 400 : W.title, color: i === 1 && fam !== 'stage' ? T.accent : T.ink, grad: i === 1, nowrap: true, anim: A('up', 0.2 + i * 0.6) })
      y += (e?.size || 96) * 1.3
    })
    let d = 0.2 + lines.length * 0.6 + 0.2
    if (s.chips?.length) {
      let x = C.x
      for (const c of s.chips) {
        const w = 104 + [...c].length * 40
        m.rect(x, 560, w, 96, { fill: fam === 'block' ? T.panel : null, radius: 48, stroke: fam === 'block' ? null : T.line, sw: 2, anim: A('up', d) })
        m.text(x, 560, w, 96, c, { size: 40, weight: 700, color: fam === 'block' ? T.onPanel : T.soft, align: 'c', valign: 'm', nowrap: true, anim: A('up', d) })
        x += w + 32; d += 0.2
      }
    }
    if (s.conclusion) {
      d += 0.3
      m.rect(C.x, 718, 900, 4, { fill: T.accent, anim: A('wipe', d) })
      m.text(C.x + 940, 668, C.w - 940, 100, s.conclusion, { size: 56, weight: 700, valign: 'm', nowrap: true, anim: A('fade', d + 0.7) })
    }
    note(m, ctx, s.note, C.x, 1200, d + 0.9)
  },

  quote(s, m, C, ctx, fam) {
    const { T } = ctx
    const lines = s.lines || [s.text]
    const x = fam === 'block' ? C.x : 0, w = fam === 'block' ? C.w : 1920
    const align = fam === 'block' ? 'l' : 'c'
    let y = s._y ?? (fam === 'paper' ? 470 : 320)
    lines.forEach((ln, i) => {
      const e = m.text(x, y, w, 150, ln, { size: 110, weight: i === lines.length - 1 ? (fam === 'paper' ? 400 : 900) : 300, color: i === lines.length - 1 && fam !== 'stage' ? T.accent : T.ink,
        grad: i === lines.length - 1, align, spacing: 6, nowrap: true, anim: A('up', 0.3 + i * 0.9, 1.4) })
      y += (e?.size || 110) * 1.55
    })
    m.text(x, 930, w, 40, s.note, { size: 20, min: 16, role: 'note', color: T.muted, align, spacing: 2, anim: A('fade', 0.3 + lines.length * 0.9 + 0.4) })
  },

  // a photo the user gave (reference files): the picture on the right, title and caption on the left
  photo(s, m, C, ctx, fam) {
    const { T } = ctx
    const p = ctx.photos[s.photo], tall = p.h > p.w * 1.1
    const pw = tall ? 640 : 1040, ph = tall ? 860 : 820, px = 1920 - 120 - pw, py = (1080 - ph) / 2
    const x = fam === 'block' ? C.x : 180, w = px - 80 - x
    m.add({ type: 'img', photo: s.photo, file: p.file, iw: p.w, ih: p.h, x: px, y: py, w: pw, h: ph, radius: fam === 'pop' ? 40 : fam === 'paper' ? 6 : 0, anim: A(fam === 'paper' ? 'fade' : 'pop', 0.2, 1.4) })
    m.text(x, 300, w, 260, s.title, { size: 64, weight: ctx.fam.weights.title, lh: 1.3, anim: A('up', 0.8) })
    m.text(x, 580, w, 220, s.caption, { size: 32, color: T.soft, lh: 1.6, anim: A('up', 1.2) })
    note(m, ctx, s.note, x, w, 1.8)
  },

  closing(s, m, C, ctx, fam) {
    const { T } = ctx
    BUILD.quote({ lines: s.lines, note: null, _y: 290 }, m, C, ctx, fam)
    const x = fam === 'block' ? C.x : 0, w = fam === 'block' ? C.w : 1920, align = fam === 'block' ? 'l' : 'c'
    m.text(x, 660, w, 60, s.thanks || '謝謝聆聽', { size: 40, color: T.soft, align, spacing: 12, anim: A('fade', 2.2) })
    m.text(x, 960, w, 80, s.sources, { size: 18, min: 16, role: 'note', color: T.muted, align, lh: 1.6, anim: A('fade', 2.6) })
  },

  bigNumber(s, m, C, ctx, fam) {
    const { T } = ctx
    if (fam === 'block') {
      panelGlyph(m, ctx, String(s.value), { x: 0, y: 0, w: 640, h: 1080 }, 0.8, 300)
      m.text(C.x, C.y, C.w, 260, s.line, { size: 84, weight: 900, lh: 1.25, anim: A('up', 1.4, 0.9) })
      m.text(C.x, C.y + 320, C.w, 60, s.unit, { size: 40, color: T.soft, anim: A('fade', 1.8) })
      note(m, ctx, s.source, C.x, C.w, 2.2)
      return
    }
    m.text(0, 120, 1920, 380, String(s.value), { size: 340, weight: 900, font: 'num', align: 'c', lh: 1.05, grad: true, nowrap: true, count: isNum(s.value) ? s.value : undefined, color: fam === 'paper' ? T.accent : T.ink, spacing: -10, anim: A('pop', 0.2, 1.2) })
    m.text(0, 520, 1920, 70, s.unit, { size: 44, color: T.soft, align: 'c', spacing: 3, anim: A('fade', 1.3) })
    m.text(0, 700, 1920, 90, s.line, { size: 56, weight: fam === 'paper' ? 400 : 700, align: 'c', anim: A('up', 2.0) })
    note(m, ctx, s.source, 0, 1840, 2.4, 'r')
  },

  bars(s, m, C, ctx, fam) {
    const { T } = ctx
    const items = s.items || []
    const max = Math.max(...items.map((i) => Number(i.value) || 0), 1)
    if (fam === 'block') {
      if (s.highlight) {
        panelGlyph(m, ctx, String(s.highlight.value), { x: 0, y: 0, w: 640, h: 800 }, 0.8, 360)
        m.text(80, 760, 480, 60, s.highlight.label, { size: 36, weight: 700, color: T.onPanel, align: 'c', anim: A('fade', 1.3) })
      }
      m.text(C.x, C.y, C.w, 260, s.conclusion, { size: 84, weight: 900, lh: 1.2, anim: A('up', 1.4, 0.9) })
      const n = items.length, gap = 48, cw = (C.w - gap * (n - 1)) / n
      const tops = [T.panel, T.ink, '#c9c6bd', '#9a968c']
      items.forEach((it, i) => {
        const x = C.x + i * (cw + gap), d = 1.9 + i * 0.2
        m.rect(x, 640, cw, 16, { fill: tops[i % tops.length], anim: A('up', d, 0.9) })
        m.text(x, 690, cw, 150, it.display || String(it.value), { size: 132, weight: 800, font: 'num', lh: 1, nowrap: true, spacing: -4, anim: A('up', d, 0.9) })
        m.text(x, 850, cw, 50, it.label, { size: 32, weight: 700, anim: A('up', d, 0.9) })
      })
      note(m, ctx, s.source, C.x, C.w, 2.6)
      return
    }
    let y0 = 590
    if (s.big) {
      m.text(0, 80, 1920, 370, String(s.big.value), { size: 340, weight: 900, font: 'num', align: 'c', lh: 1.05, grad: true, nowrap: true, count: isNum(s.big.value) ? s.big.value : undefined, color: fam === 'paper' ? T.accent : T.ink, spacing: -14, anim: A('pop', 0.2, 1.2) })
      m.text(0, 450, 1920, 60, s.big.label, { size: 44, color: T.soft, align: 'c', spacing: 3, anim: A('fade', 1.3) })
    } else y0 = 360
    const barH = fam === 'paper' ? 14 : 34
    items.forEach((it, i) => {
      const y = y0 + i * 64, d = 1.7 + i * 0.3
      m.text(300, y - 6, 200, 46, it.label, { size: 30, color: T.soft, nowrap: true, anim: A('fade', d) })
      m.rect(528, y + (34 - barH) / 2, 964 * (Number(it.value) || 0) / max, barH, { fill: i === 0 ? T.brand : (!dark(T) ? (i === 1 ? '#b7aa98' : '#d6cfc2') : (i === 1 ? '#5d6b66' : '#3c4744')), radius: barH / 2, anim: A('wipe', d + 0.1, 1.3) })
      m.text(1470, y - 6, 150, 46, it.display || String(it.value), { size: 34, weight: 700, align: 'r', nowrap: true, anim: A('fade', d + 0.8) })
    })
    const d = 1.7 + items.length * 0.3 + 0.8
    m.text(0, y0 + items.length * 64 + 70, 1920, 80, s.conclusion, { size: 56, weight: fam === 'paper' ? 400 : 700, align: 'c', spacing: 2, nowrap: true, anim: A('up', d) })
    note(m, ctx, s.source, 0, 1840, d, 'r')
  },

  dots(s, m, C, ctx, fam) {
    const { T } = ctx
    const items = s.items || []
    const max = Math.max(...items.map((i) => Number(i.value) || 0), 1)
    const per = Math.max(1, Math.ceil(max / 600)), cols = 30, dot = 10, gap = 7
    if (fam === 'block') m.text(C.x, 90, C.w, 130, s.title, { size: 56, weight: 900, color: T.onPanel, accent: T.panelAccent || T.onPanel, lh: 1.25, anim: A('fade', 0.6) })
    else m.text(C.x - 20, 120, C.w, 200, s.title, { size: 60, weight: fam === 'paper' ? 400 : 700, lh: 1.5, spacing: fam === 'paper' ? 6 : 0, anim: A('fade', 0.2, 1.4) })
    const n = items.length, fw = cols * dot + (cols - 1) * gap, slot = (1600 - 0) / n
    items.forEach((it, fi) => {
      const count = Math.round((Number(it.value) || 0) / per), rows = Math.ceil(count / cols)
      const fx = 160 + fi * slot + (slot - fw) / 2, bottom = 880
      const kids = []
      for (let i = 0; i < count; i++) {
        const rowFromBottom = Math.floor(i / cols), col = i % cols
        const top = rowFromBottom === rows - 1 // the last (top) row fills from the right
        const lastCount = count - (rows - 1) * cols
        const c = top ? cols - lastCount + col : col
        const green = s.highlight && fi === s.highlight.index && i >= count - s.highlight.count
        kids.push({ type: 'oval', x: fx + c * (dot + gap), y: bottom - (rowFromBottom + 1) * (dot + gap), w: dot, h: dot, fill: green ? T.accent : (dark(T) ? '#3c5a50' : '#cfc8ba') })
      }
      m.add({ type: 'group', children: kids, anim: A('wipeUp', 0.9 + fi * 0.35, 1.6) })
      m.text(fx, 900, fw, 50, it.label, { size: 26, color: T.soft, nowrap: true, anim: A('fade', 1.4 + fi * 0.35) })
      m.text(fx, 894, fw, 50, it.display || String(it.value), { size: 34, weight: 600, align: 'r', nowrap: true, anim: A('fade', 1.4 + fi * 0.35) })
    })
    const src = [s.source, per > 1 ? `一點＝${per}` : ''].filter(Boolean).join('；')
    note(m, ctx, src, 0, 1840, 2.6, 'r')
  },

  twoCol(s, m, C, ctx, fam) {
    const { T } = ctx
    const top = fam === 'block'
    m.text(top ? 160 : C.x, top ? 110 : 150, 1500, 100, s.title, { size: 72, weight: top ? 900 : ctx.fam.weights.title, color: top ? T.onPanel : T.ink, nowrap: true, anim: A('up', 0.2) })
    const y0 = top ? 400 : 360, cols = (s.cols || []).slice(0, 2)
    m.rect(959, y0, 2, 420, { fill: T.line, anim: A('fade', 0.6) })
    cols.forEach((col, ci) => {
      const x = ci ? 1060 : 180, d0 = 0.7 + ci * 0.4, w = 680
      let y = y0
      const t = m.text(x, y, w, 90, col.title, { size: 60, weight: 700, nowrap: true, anim: A('up', d0) }); y += (t?.size || 60) * 1.35
      if (col.sub) { m.text(x, y, w, 50, col.sub, { size: 32, color: T.muted, anim: A('fade', d0 + 0.3) }); y += 70 }
      if (col.text) m.text(x, y + 10, w, 300, col.text, { size: 32, color: T.soft, lh: 1.55, anim: A('up', d0 + 0.5) })
      ;(col.bullets || []).slice(0, 5).forEach((b, k) => {
        const yy = y + 20 + k * 70
        m.oval(x, yy + 18, 14, 14, { fill: T.accent, anim: A('fade', d0 + 0.6 + k * 0.2) })
        m.text(x + 36, yy, w - 36, 60, b, { size: 36, color: T.ink, nowrap: true, anim: A('up', d0 + 0.6 + k * 0.2) })
      })
    })
    note(m, ctx, s.note, top ? 160 : C.x, 1200, 2.7)
  },

  pillars(s, m, C, ctx, fam) {
    const { T } = ctx
    const top = fam === 'block'
    m.text(0, top ? 105 : 110, 1920, 100, s.title, { size: 72, weight: top ? 900 : ctx.fam.weights.title, color: top ? T.onPanel : T.ink, align: 'c', spacing: 4, nowrap: true, anim: A('up', 0.2) })
    const items = (s.items || []).slice(0, 4), n = items.length || 1, gap = 80, w = (1520 - gap * (n - 1)) / n
    items.forEach((it, i) => {
      const x = 200 + i * (w + gap), d = 0.8 + i * 0.4
      m.text(x, top ? 360 : 320, w, 290, it.glyph, { size: 260, weight: fam === 'paper' ? 400 : 900, color: fam === 'stage' ? T.ink : T.accent, grad: true, align: 'c', lh: 1.1, nowrap: true, anim: A('pop', d) })
      m.text(x, top ? 660 : 630, w, 70, it.title, { size: 44, weight: 700, align: 'c', nowrap: true, anim: A('up', d + 0.5) })
      m.text(x, top ? 740 : 710, w, 110, it.desc, { size: 28, color: T.soft, align: 'c', lh: 1.45, anim: A('fade', d + 0.8) })
    })
    note(m, ctx, s.note, 0, 1920, 2.8, 'c')
  },

  timeline(s, m, C, ctx, fam) {
    const { T } = ctx
    const top = fam === 'block'
    m.text(top ? 160 : 180, top ? 110 : 150, 1500, 100, s.title, { size: 72, weight: top ? 900 : ctx.fam.weights.title, color: top ? T.onPanel : T.ink, nowrap: true, anim: A('up', 0.2) })
    const steps = (s.steps || []).slice(0, 5), n = steps.length || 1, lineY = top ? 560 : 520
    m.rect(180, lineY, 1560, 4, { fill: T.accent, anim: A('wipe', 0.7, 1.8) })
    const slot = 1560 / n
    steps.forEach((st, i) => {
      const x = 180 + i * slot, d = 1.0 + i * 0.4
      m.oval(x, lineY - 16, 36, 36, { fill: T.bg, stroke: T.accent, sw: 6, anim: A('pop', d) })
      m.text(x, lineY + 70, slot - 30, 60, st.tag, { size: 40, weight: 700, font: 'num', color: T.accent, nowrap: true, anim: A('up', d) })
      m.text(x, lineY + 130, slot - 30, 70, st.title, { size: 44, weight: 700, nowrap: true, anim: A('up', d) })
      m.text(x, lineY + 210, slot - 40, 110, st.desc, { size: 28, color: T.soft, lh: 1.45, anim: A('up', d) })
    })
    note(m, ctx, s.note, top ? 160 : 180, 1200, 2.6)
  },

  kpis(s, m, C, ctx, fam) {
    const { T } = ctx
    const block = fam === 'block'
    const x0 = block ? C.x : 180, W = block ? C.w : 1560
    if (block && s.highlight) {
      panelGlyph(m, ctx, String(s.highlight.value), { x: 0, y: 0, w: 640, h: 800 }, 0.8, 260)
      m.text(80, 760, 480, 60, s.highlight.label, { size: 36, weight: 700, color: T.onPanel, align: 'c', anim: A('fade', 1.3) })
    }
    m.text(x0, 150, W, 100, s.title, { size: 72, weight: ctx.fam.weights.title, nowrap: true, anim: A('up', 0.2) })
    m.text(x0, 265, W, 50, s.warning, { size: 30, color: dark(T) ? '#ffd27a' : '#a0522d', anim: A('fade', 0.6) })
    const items = (s.items || []).slice(0, 4), n = items.length || 1, grid = block && n > 2
    const per = grid ? 2 : n, gap = grid ? 80 : 48, w = (W - gap * (per - 1)) / per
    items.forEach((it, i) => {
      const x = x0 + (i % per) * (w + gap), y = (grid ? 380 : 420) + Math.floor(i / per) * 280, d = 1.0 + i * 0.3
      m.rect(x, y, w, 2, { fill: T.line, anim: A('fade', d) })
      const v = String(it.value)
      const unitW = it.unit ? lineWidth(it.unit, 40) + 16 : 0
      const num = m.text(x, y + 30, w - unitW, 150, v, { size: 120, weight: 900, font: 'num', lh: 1.05, grad: true, nowrap: true, count: isNum(v.replace(/^\+/, '')) ? v : undefined, anim: A('up', d) })
      if (it.unit) {
        const ns = num?.size || 120, used = Math.min(w - unitW, lineWidth(v, ns, 0, true) * 1.02)
        m.text(x + used + 8, y + 30 + ns * 0.62, unitW + 20, 60, it.unit, { size: 40, weight: 700, nowrap: true, anim: A('up', d) })
      }
      m.text(x, y + 190, w, 50, it.label, { size: 32, color: T.soft, nowrap: true, anim: A('up', d) })
    })
    note(m, ctx, s.note, x0, W, 2.4)
  },

  list(s, m, C, ctx, fam) {
    const { T } = ctx
    const block = fam === 'block'
    if (block) {
      if (s.big) panelGlyph(m, ctx, String(s.big), { x: 0, y: 0, w: 640, h: 1080 }, 0.6, 200)
      m.text(C.x, 140, C.w, 90, s.title, { size: 60, weight: 900, nowrap: true, anim: A('up', 0.8) })
      m.text(C.x, 240, C.w, 140, s.lead, { size: 34, color: T.soft, lh: 1.5, anim: A('up', 1.1) })
    } else {
      if (s.big) m.text(170, 190, 820, 230, String(s.big), { size: 200, weight: 900, font: 'num', grad: true, color: fam === 'paper' ? T.accent : T.ink, nowrap: true, spacing: -8, anim: A('pop', 0.2) })
      m.text(190, 430, 780, 80, s.title, { size: 60, weight: 700, color: dark(T) ? T.soft : T.ink, nowrap: true, anim: A('fade', 0.8) })
      m.text(190, 540, 720, 200, s.lead, { size: 40, color: dark(T) ? T.ink : T.soft, lh: 1.5, anim: A('up', 1.2) })
    }
    const ix = block ? C.x : 1060, iw = block ? C.w : 680, iy = block ? 420 : 190
    ;(s.items || []).slice(0, 4).forEach((it, k) => {
      // four rows under the heading reach the source note at the bottom, so block pages pack four rows tighter
      const tight = block && (s.items || []).length > 3
      const y = iy + k * (tight ? 135 : block ? 160 : 210), d = 1.8 + k * 0.3
      m.rect(ix, y, iw, 2, { fill: T.line, anim: A('fade', d) })
      m.text(ix, y + (tight ? 16 : 28), iw, 64, it.title, { size: 48, weight: 700, nowrap: true, anim: A('up', d) })
      m.text(ix, y + (tight ? 80 : 96), iw, 44, it.desc, { size: 28, color: T.soft, nowrap: true, anim: A('up', d) })
    })
    note(m, ctx, s.source, block ? C.x : 190, 1200, 2.8)
  },
}
