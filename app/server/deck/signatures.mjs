// Each style's own signature, studied from huashu-design's specimen sheets (assets/style-specimens/sheet-ppt.jpg and
// sheet-east.jpg): a cover composition that only this style has, and a small recurring mark on inner pages.
// Without these, styles in one family differed only in colour (the user's complaint, 2026-12-02).
// Inner-page marks stay in the margins (x < 130, x > 1790, y < 60, y > 1046) so they never touch content.
import { mix, onColor } from './layouts-rich.mjs'

const A = (k, d, t = 1.0) => ({ k, d: Math.round(d * 100) / 100, t })
const chars = (s) => [...String(s || '')]
// the title broken after a comma, or in half when it is long and has none
const lines2 = (t, max = 6) => { const s = String(t || ''); if (/[，、：]/.test(s)) return s.replace(/([，、：])\s*/, '$1\n'); const c = chars(s); return c.length > max ? c.slice(0, Math.ceil(c.length / 2)).join('') + '\n' + c.slice(Math.ceil(c.length / 2)).join('') : s }
const glyphOf = (s) => s.glyph || chars(s.title)[0] || '・'

// shared pieces
const label = (m, ctx, x, y, w, text, o = {}) => m.text(x, y, w, 34, text, { size: 20, min: 16, weight: 700, color: o.color || ctx.T.muted, spacing: 3, nowrap: true, align: o.align || 'l', anim: A('fade', o.d ?? 0.2) })
const sub = (m, ctx, x, y, w, s, o = {}) => m.text(x, y, w, 60, s.subtitle, { size: o.size || 34, weight: 400, color: o.color || ctx.T.soft, nowrap: true, align: o.align || 'l', anim: A('up', o.d ?? 1.2) })
const noteAt = (m, ctx, x, y, w, s, o = {}) => m.text(x, y, w, 34, s.note, { size: 20, min: 16, role: 'note', color: o.color || ctx.T.muted, nowrap: true, align: o.align || 'l', anim: A('fade', o.d ?? 1.8) })

export const SIG = {
  // ---------- 簡報風格 ----------
  // 新瑞士大字報: a giant title top-left, a hairline, a row of facts along the bottom
  p01: {
    cover(s, m, ctx) {
      const { T } = ctx
      label(m, ctx, 140, 90, 900, String(s.note || '').slice(0, 30))
      m.text(140, 220, 1640, 470, lines2(s.title, 7), { size: 190, weight: 900, lh: 1.05, color: T.ink, spacing: -6, anim: A('up', 0.3, 1.0) })
      m.rect(140, 760, 1640, 3, { fill: T.ink, anim: A('wipe', 1.0, 1.0) })
      sub(m, ctx, 140, 800, 1100, s, { size: 38, color: T.ink, d: 1.3 })
      m.rect(1700, 800, 80, 80, { fill: T.accent, anim: A('pop', 1.6) })
    },
    deco(m, ctx, L) { m.rect(140, 1052, 1640, 2, { fill: ctx.T.line }) },
  },
  // 黑底巨型數字劇場: one huge word in the middle, a single accent dot
  p02: {
    cover(s, m, ctx) {
      const { T } = ctx
      m.text(0, 300, 1920, 300, s.title, { size: 200, weight: 900, color: T.ink, align: 'c', nowrap: true, spacing: -4, anim: A('zoom', 0.3, 1.2) })
      m.oval(944, 640, 32, 32, { fill: T.accent, anim: A('pop', 1.2) })
      sub(m, ctx, 0, 720, 1920, s, { align: 'c', d: 1.5 })
      noteAt(m, ctx, 0, 990, 1920, s, { align: 'c' })
    },
  },
  // 單色品牌撞色: the whole slide in the brand colour, a black band with the subtitle
  p03: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(0, 0, 1920, 1080, { fill: T.panel, anim: A('fade', 0, 0.6) })
      m.text(130, 110, 1660, 600, lines2(s.title, 6), { size: 230, weight: 900, lh: 1.0, color: T.onPanel, spacing: -8, anim: A('up', 0.3, 0.9) })
      m.rect(0, 800, 1920, 280, { fill: '#111111', anim: A('wipe', 0.9, 0.8) })
      m.text(130, 840, 1300, 110, s.subtitle, { size: 60, weight: 900, color: T.panelAccent || '#ffffff', nowrap: true, anim: A('up', 1.3) })
      m.text(130, 960, 1660, 40, s.note, { size: 22, min: 16, color: '#cccccc', nowrap: true, anim: A('fade', 1.6) })
    },
    deco(m, ctx) { m.rect(0, 0, 1920, 14, { fill: ctx.T.panel }) },
  },
  // 全幅漸層宣言: a full-bleed warm gradient, a manifesto headline
  p04: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(0, 0, 1920, 1080, { fill: mix(T.bg, T.accent, 0.85), fill2: mix(T.bg, T.accent2 || T.brand, 0.35), angle: 135, anim: A('fade', 0, 0.8) })
      m.text(140, 200, 1640, 520, lines2(s.title, 7), { size: 180, weight: 900, lh: 1.02, color: '#ffffff', spacing: -4, anim: A('up', 0.4, 1.1) })
      m.text(140, 780, 1640, 70, s.subtitle, { size: 44, weight: 700, color: '#ffffff', nowrap: true, anim: A('up', 1.2) })
      m.text(140, 990, 1640, 34, s.note, { size: 20, min: 16, color: '#ffffffcc', nowrap: true, anim: A('fade', 1.6) })
    },
  },
  // 糖果色單概念舞台: one candy-coloured word, a line of code under it
  p05: {
    cover(s, m, ctx) {
      const { T } = ctx
      m.text(0, 250, 1920, 330, s.title, { size: 210, weight: 900, color: T.accent, align: 'c', nowrap: true, anim: A('pop', 0.3, 0.9) })
      m.text(0, 640, 1920, 50, `// ${s.subtitle || ''}`, { size: 32, weight: 400, font: 'num', color: T.accent2, align: 'c', nowrap: true, anim: A('fade', 1.1) })
      m.rect(760, 740, 400, 120, { fill: mix(T.bg, T.ink, 0.08), radius: 14, anim: A('up', 1.4) })
      m.text(790, 760, 340, 80, `run(${chars(s.title).length})`, { size: 30, font: 'num', color: T.brand, valign: 'm', nowrap: true, anim: A('up', 1.4) })
    },
  },
  // 玩味大膽編輯: yellow, a hand-made circle and half circle, a sticker
  p06: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(0, 0, 1920, 1080, { fill: T.panel, anim: A('fade', 0, 0.5) })
      m.text(140, 160, 1100, 520, lines2(s.title, 5), { size: 150, weight: 900, lh: 1.15, color: T.onPanel, anim: A('up', 0.3) })
      m.text(140, 720, 1050, 120, s.subtitle, { size: 36, color: T.onPanel, lh: 1.4, anim: A('up', 0.9) })
      m.oval(1300, 520, 380, 380, { fill: T.panelAccent, anim: A('bounce', 0.8) })
      m.oval(1180, 640, 300, 300, { fill: T.accent2 || '#2f6bff', anim: A('bounce', 1.0) })
      m.rect(1520, 110, 260, 170, { fill: '#ffffff', stroke: T.onPanel, sw: 4, rot: 6, anim: A('pop', 1.3) })
      m.text(1540, 130, 220, 130, String(s.note || '').slice(0, 14), { size: 24, weight: 700, color: T.onPanel, lh: 1.3, rot: 6, anim: A('pop', 1.3) })
    },
  },
  // 玩梗流行版: an orange page with a tilted paper card
  p07: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(0, 0, 1920, 1080, { fill: T.panel, anim: A('fade', 0, 0.5) })
      m.rect(170, 190, 1100, 600, { fill: '#fffaf2', rot: -3, stroke: T.onPanel, sw: 5, anim: A('bounce', 0.3) })
      m.text(240, 250, 960, 380, lines2(s.title, 6), { size: 130, weight: 900, color: T.onPanel, lh: 1.1, rot: -3, anim: A('bounce', 0.5) })
      m.text(240, 640, 960, 100, s.subtitle, { size: 34, color: T.onPanel, rot: -3, anim: A('fade', 1.0) })
      m.oval(1380, 260, 380, 380, { fill: '#fffaf2', anim: A('bounce', 1.1) })
      m.text(1380, 260, 380, 380, glyphOf(s), { size: 200, weight: 900, color: T.onPanel, align: 'c', valign: 'm', nowrap: true, anim: A('bounce', 1.2) })
      m.text(1300, 990, 480, 34, s.note, { size: 20, min: 16, color: T.onPanel, align: 'r', nowrap: true, anim: A('fade', 1.5) })
    },
  },
  // Y2K 膨脹大字: a puffy title with a hard offset shadow on a two-colour field
  p08: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(0, 0, 1920, 1080, { fill: T.bg })
      m.rect(1240, 0, 680, 1080, { fill: T.panel, anim: A('wipe', 0.1, 0.7) })
      m.oval(1340, 140, 460, 640, { fill: T.brand, anim: A('bounce', 0.5) })
      m.text(140, 220, 1400, 520, lines2(s.title, 5), { size: 190, weight: 900, lh: 1.0, color: T.accent, shadow: `10px 10px 0 ${T.ink}`, anim: A('bounce', 0.3) })
      m.rect(140, 830, 1000, 80, { fill: T.ink, radius: 40, anim: A('up', 1.0) })
      m.text(170, 830, 940, 80, s.subtitle, { size: 34, weight: 700, color: T.bg, valign: 'm', nowrap: true, anim: A('up', 1.0) })
    },
  },
  // 便當格模組: the cover is a grid of rounded tiles
  p09: {
    cover(s, m, ctx) {
      const { T } = ctx
      const tile = mix(T.bg, T.ink, 0.06)
      m.rect(140, 120, 1000, 560, { fill: T.brand, radius: 36, anim: A('pop', 0.2) })
      m.text(200, 170, 880, 460, lines2(s.title, 6), { size: 120, weight: 900, color: onColor(T.brand, T), lh: 1.1, valign: 'm', anim: A('up', 0.4) })
      m.rect(1180, 120, 600, 260, { fill: tile, radius: 36, anim: A('pop', 0.4) })
      m.text(1230, 150, 500, 200, glyphOf(s), { size: 150, weight: 900, color: T.brand, valign: 'm', nowrap: true, anim: A('pop', 0.5) })
      m.rect(1180, 420, 600, 260, { fill: tile, radius: 36, anim: A('pop', 0.6) })
      m.text(1230, 450, 500, 200, s.note, { size: 28, color: T.soft, lh: 1.45, valign: 'm', anim: A('fade', 0.8) })
      m.rect(140, 720, 1640, 220, { fill: tile, radius: 36, anim: A('pop', 0.8) })
      m.text(200, 720, 1520, 220, s.subtitle, { size: 52, weight: 700, color: T.ink, valign: 'm', nowrap: true, anim: A('up', 1.0) })
    },
  },
  // 暗色細線終端: a terminal window
  p10: {
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(140, 120, 1640, 840, { fill: mix(T.bg, T.ink, 0.04), radius: 18, stroke: T.line, sw: 2, anim: A('fade', 0.1) })
      ;[0, 1, 2].forEach((i) => m.oval(180 + i * 40, 152, 18, 18, { fill: [T.accent, T.accent2, T.muted][i], anim: A('fade', 0.2) }))
      m.text(320, 140, 1300, 40, `~/trace — ${String(s.subtitle || '').slice(0, 20)}`, { size: 22, font: 'num', color: T.muted, nowrap: true, anim: A('fade', 0.2) })
      m.text(220, 300, 1480, 330, lines2(s.title, 8) + '_', { size: 130, weight: 900, color: T.ink, lh: 1.15, anim: A('blur', 0.4) })
      m.text(220, 720, 1480, 50, `$ ${s.subtitle || ''}`, { size: 32, font: 'num', color: T.accent, nowrap: true, anim: A('fade', 1.0) })
      m.text(220, 860, 1480, 40, s.note, { size: 22, min: 16, font: 'num', color: T.muted, nowrap: true, anim: A('fade', 1.3) })
    },
  },
  // 雙字體諮詢版: serif title on the left, a dark fact box on the right
  p11: {
    cover(s, m, ctx) {
      const { T } = ctx
      label(m, ctx, 140, 110, 900, String(s.note || '').slice(0, 30))
      m.rect(140, 160, 1640, 2, { fill: T.ink, anim: A('wipe', 0.2) })
      m.text(140, 280, 980, 440, lines2(s.title, 6), { size: 120, weight: 700, color: T.ink, lh: 1.2, anim: A('up', 0.4) })
      m.rect(1220, 280, 560, 440, { fill: T.brand, anim: A('wipe', 0.8) })
      m.text(1270, 320, 460, 260, glyphOf(s), { size: 200, weight: 700, color: onColor(T.brand, T), nowrap: true, anim: A('fade', 1.1) })
      m.text(1270, 600, 460, 90, s.subtitle, { size: 28, color: onColor(T.brand, T), lh: 1.4, anim: A('fade', 1.2) })
    },
    deco(m, ctx) { m.rect(140, 60, 1640, 2, { fill: ctx.T.ink }) },
  },
  // 企業流程圖譜: a row of chevrons under the title
  p12: {
    cover(s, m, ctx) {
      const { T } = ctx
      m.text(140, 180, 1640, 260, lines2(s.title, 9), { size: 110, weight: 900, color: T.ink, lh: 1.15, anim: A('up', 0.3) })
      sub(m, ctx, 140, 470, 1640, s, { d: 0.8 })
      ;[0, 1, 2, 3].forEach((i) => {
        const x = 140 + i * 420, c = mix(T.brand, T.bg, i * 0.22)
        m.rect(x, 640, 380, 150, { fill: c, radius: 8, anim: A('slideL', 1.0 + i * 0.15) })
        m.rect(x + 330, 670, 90, 90, { fill: c, rot: 45, anim: A('slideL', 1.0 + i * 0.15) })
        m.text(x + 40, 640, 260, 150, String(i + 1).padStart(2, '0'), { size: 60, weight: 900, font: 'num', color: onColor(c, T), valign: 'm', nowrap: true, anim: A('slideL', 1.0 + i * 0.15) })
      })
      noteAt(m, ctx, 140, 990, 1640, s)
    },
  },
  // 單一母圖概念: concentric circles, the key word at the centre
  p13: {
    cover(s, m, ctx) {
      const { T } = ctx
      ;[560, 400, 240].forEach((d, i) => m.oval(1240 + (560 - d) / 2, 240 + (560 - d) / 2, d, d, { fill: i === 2 ? T.accent : null, stroke: i === 2 ? null : T.ink, sw: 3, anim: A('pop', 0.3 + i * 0.25) }))
      m.text(1240 + 160, 240 + 160, 240, 240, glyphOf(s), { size: 120, weight: 900, color: onColor(T.accent, T), align: 'c', valign: 'm', nowrap: true, anim: A('pop', 0.9) })
      m.text(140, 300, 980, 330, lines2(s.title, 6), { size: 110, weight: 900, color: T.ink, lh: 1.15, anim: A('up', 0.4) })
      m.text(140, 680, 980, 110, s.subtitle, { size: 34, color: T.soft, lh: 1.4, anim: A('up', 1.0) })
    },
  },
  // 敘事波形: a dotted wave crossing the slide with one highlighted point
  p14: {
    cover(s, m, ctx) {
      const { T } = ctx
      const kids = []
      for (let i = 0; i <= 96; i++) { const x = 140 + i * 17, y = 760 - Math.sin(i / 9) * 120 - i * 2.2; kids.push({ type: 'oval', x, y, w: 8, h: 8, fill: i > 80 ? T.accent : T.muted }) }
      m.add({ type: 'group', children: kids, anim: A('wipe', 0.6, 1.6) })
      m.oval(140 + 92 * 17 - 14, 760 - Math.sin(92 / 9) * 120 - 92 * 2.2 - 14, 36, 36, { fill: T.accent, anim: A('pop', 2.0) })
      m.text(140, 150, 1640, 260, lines2(s.title, 9), { size: 110, weight: 900, color: T.ink, lh: 1.15, anim: A('up', 0.3) })
      sub(m, ctx, 140, 430, 1640, s, { d: 0.8 })
    },
  },
  // 斷言與證據: an assertion title over a small evidence chart
  p15: {
    cover(s, m, ctx) {
      const { T } = ctx
      m.text(140, 160, 1640, 300, lines2(s.title, 10), { size: 100, weight: 700, color: T.ink, lh: 1.2, anim: A('up', 0.3) })
      m.rect(140, 520, 1640, 2, { fill: T.line, anim: A('wipe', 0.7) })
      const vals = [3, 4, 4, 5, 6, 6, 7, 9]
      vals.forEach((v, i) => m.rect(140 + i * 120, 900 - v * 38, 70, v * 38, { fill: i === vals.length - 1 ? T.accent : mix(T.bg, T.ink, 0.25), anim: A('wipeUp', 0.9 + i * 0.08) }))
      m.text(1160, 600, 620, 300, s.subtitle, { size: 34, color: T.soft, lh: 1.5, anim: A('fade', 1.4) })
      noteAt(m, ctx, 1160, 900, 620, s)
    },
  },
  // 瑞士機構極簡: three numbered columns under hairlines
  p16: {
    cover(s, m, ctx) {
      const { T } = ctx
      m.text(140, 160, 1640, 300, lines2(s.title, 9), { size: 120, weight: 900, color: T.ink, lh: 1.1, anim: A('up', 0.3) })
      ;[0, 1, 2].forEach((i) => {
        const x = 140 + i * 560
        m.rect(x, 620, 500, 3, { fill: i === 0 ? T.accent : T.ink, anim: A('wipe', 0.8 + i * 0.15) })
        m.text(x, 650, 500, 60, String(i + 1).padStart(2, '0'), { size: 40, weight: 900, font: 'num', color: i === 0 ? T.accent : T.ink, nowrap: true, anim: A('fade', 0.9 + i * 0.15) })
      })
      sub(m, ctx, 140, 760, 1640, s, { d: 1.3 })
    },
    deco(m, ctx) { m.rect(1790, 60, 20, 20, { fill: ctx.T.accent }) },
  },
  // 雜誌長文: an editorial headline, a big folio number, thin column rules
  p17: {
    cover(s, m, ctx) {
      const { T } = ctx
      label(m, ctx, 140, 100, 900, '特輯 · ' + String(s.note || '').slice(0, 20))
      m.text(140, 200, 1150, 420, lines2(s.title, 7), { size: 120, weight: 700, color: T.ink, lh: 1.25, anim: A('up', 0.3) })
      m.text(1400, 160, 380, 300, glyphOf(s), { size: 260, weight: 700, color: T.accent, align: 'r', nowrap: true, anim: A('fade', 0.7) })
      ;[0, 1, 2].forEach((i) => m.rect(140 + i * 560, 720, 2, 230, { fill: T.line, anim: A('fade', 1.0) }))
      m.text(170, 730, 500, 220, s.subtitle, { size: 30, color: T.soft, lh: 1.6, anim: A('fade', 1.2) })
    },
    deco(m, ctx, L, page) { m.text(1790, 1040, 100, 30, '—', { size: 18, color: ctx.T.muted, align: 'c', nowrap: true }) },
  },
  // 人文圓角: soft rounded cards with round illustrations
  p18: {
    cover(s, m, ctx) {
      const { T } = ctx
      m.text(140, 150, 1640, 260, lines2(s.title, 9), { size: 110, weight: 700, color: T.ink, lh: 1.2, anim: A('up', 0.3) })
      sub(m, ctx, 140, 420, 1640, s, { d: 0.7 })
      // one rounded card that carries something: the round "illustration" holds the deck's glyph, the note sits beside it
      // (three empty pastel cards looked like unfilled image placeholders, 2026-12-23 test)
      const c = mix(T.bg, T.accent, 0.25), note = String(s.note || '').trim()
      const w = note ? 1640 : 500
      m.rect(140, 560, w, 380, { fill: '#ffffff', radius: 40, stroke: T.line, sw: 2, anim: A('up', 0.9) })
      m.rect(170, 590, 440, 320, { fill: c, radius: 28, anim: A('up', 0.9) })
      const disc = mix(c, T.accent, 0.55)
      m.oval(290, 650, 200, 200, { fill: disc, anim: A('pop', 1.2) })
      m.text(290, 650, 200, 200, glyphOf(s), { size: 110, weight: 700, color: onColor(disc, T), align: 'c', valign: 'm', nowrap: true, anim: A('pop', 1.3) })
      if (note) m.text(680, 590, 1060, 320, note, { size: 40, min: 28, weight: 700, color: T.ink, lh: 1.5, valign: 'm', role: 'note', anim: A('fade', 1.4) })
    },
  },
  // 研報密集圖表: a dense bar chart with one blue bar
  p19: {
    cover(s, m, ctx) {
      const { T } = ctx
      label(m, ctx, 140, 100, 1640, String(s.note || '').slice(0, 30))
      m.text(140, 150, 1640, 220, lines2(s.title, 12), { size: 90, weight: 900, color: T.ink, lh: 1.15, anim: A('up', 0.3) })
      const vals = [4, 5, 5, 6, 5, 7, 8, 7, 9, 10, 11, 13]
      vals.forEach((v, i) => m.rect(140 + i * 100, 940 - v * 36, 64, v * 36, { fill: i === vals.length - 1 ? T.accent : mix(T.bg, T.ink, 0.22), anim: A('wipeUp', 0.6 + i * 0.05) }))
      m.text(1380, 520, 400, 400, s.subtitle, { size: 34, weight: 700, color: T.ink, lh: 1.4, valign: 'b', anim: A('fade', 1.4) })
    },
  },
  // 純文字宣言: a memo — serif text only, one red phrase
  p20: {
    cover(s, m, ctx) {
      const { T } = ctx
      const c = chars(s.title), cut = Math.max(1, Math.ceil(c.length / 2))
      m.text(160, 300, 1600, 380, c.slice(0, cut).join('') + '\n{' + c.slice(cut).join('') + '}', { size: 130, weight: 700, color: T.ink, lh: 1.3, accent: T.accent, anim: A('fade', 0.3, 1.6) })
      m.text(160, 760, 1600, 60, s.subtitle, { size: 36, color: T.soft, nowrap: true, anim: A('fade', 1.6) })
      noteAt(m, ctx, 160, 990, 1600, s)
    },
  },

  // ---------- 中文與東亞 ----------
  // 呂敬人書籍設計: an open book — a fold in the middle, a red numeral, text lines on the right page
  e01: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(959, 80, 2, 920, { fill: T.line, anim: A('fade', 0.2) })
      m.text(200, 140, 300, 300, glyphOf(s), { size: 220, weight: 700, color: T.accent, nowrap: true, anim: A('fade', 0.3) })
      m.text(200, 520, 680, 300, lines2(s.title, 6), { size: 80, weight: 700, color: T.ink, lh: 1.35, anim: A('up', 0.7) })
      m.text(200, 860, 680, 60, s.subtitle, { size: 26, color: T.soft, nowrap: true, anim: A('fade', 1.1) })
      for (let i = 0; i < 12; i++) m.rect(1060, 180 + i * 56, i % 4 === 3 ? 420 : 660, 4, { fill: mix(T.bg, T.ink, 0.18), anim: A('fade', 1.0 + i * 0.04) })
      m.rect(1660, 900, 60, 60, { fill: T.accent, anim: A('pop', 1.6) })
    },
    deco(m, ctx) { m.rect(1820, 1000, 28, 28, { fill: ctx.T.accent }) },
  },
  // 宋刻本版式: vertical title in a ruled frame, a red seal
  e02: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(160, 90, 1600, 900, { fill: null, stroke: T.ink, sw: 4, anim: A('fade', 0.1) })
      m.rect(180, 110, 1560, 860, { fill: null, stroke: T.ink, sw: 1, anim: A('fade', 0.1) })
      for (let i = 1; i < 14; i++) m.rect(180 + i * 111, 110, 1, 860, { fill: mix(T.bg, T.ink, 0.25), anim: A('fade', 0.3) })
      m.text(1500, 170, 160, 760, s.title, { size: 110, weight: 700, color: T.ink, vert: true, anim: A('fade', 0.6, 1.4) })
      m.text(1360, 200, 90, 700, s.subtitle, { size: 40, color: T.soft, vert: true, anim: A('fade', 1.2) })
      m.rect(300, 760, 150, 150, { fill: T.accent, anim: A('pop', 1.6) })
      m.text(300, 760, 150, 150, glyphOf(s), { size: 90, weight: 700, color: '#ffffff', align: 'c', valign: 'm', nowrap: true, anim: A('pop', 1.6) })
    },
    deco(m, ctx) { m.rect(40, 40, 1840, 1000, { fill: null, stroke: mix(ctx.T.bg, ctx.T.ink, 0.35), sw: 2 }) },
  },
  // 民國書衣: a book cover — frame, vertical title in a box, a red sun over hills
  e03: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(120, 70, 1680, 940, { fill: null, stroke: T.ink, sw: 3, anim: A('fade', 0.1) })
      m.rect(1180, 150, 220, 560, { fill: T.bg, stroke: T.ink, sw: 3, anim: A('fade', 0.3) })
      m.text(1210, 180, 160, 500, s.title, { size: 100, weight: 700, color: T.ink, vert: true, anim: A('fade', 0.5, 1.4) })
      m.oval(1480, 560, 170, 170, { fill: T.accent, anim: A('pop', 1.0) })
      ;[[1330, 720, 160], [1450, 680, 220], [1600, 740, 130]].forEach(([x, y, w], i) => m.rect(x, y, w, w, { fill: T.ink, rot: 45, anim: A('fade', 1.2 + i * 0.1) }))
      m.rect(120, 840, 1680, 170, { fill: T.bg, anim: A('fade', 0.1) })
      m.text(220, 200, 800, 500, s.subtitle, { size: 44, color: T.soft, lh: 1.6, anim: A('fade', 1.0) })
      noteAt(m, ctx, 220, 900, 1200, s)
    },
    deco(m, ctx) { m.rect(30, 30, 1860, 1020, { fill: null, stroke: ctx.T.ink, sw: 2 }) },
  },
  // 上海摩登裝飾藝術: a gold art-deco fan above a symmetric title
  e04: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      for (let i = 0; i < 9; i++) m.rect(950, 120, 20, 440, { fill: i % 2 ? T.accent2 : T.accent, rot: -64 + i * 16, anim: A('fade', 0.2 + i * 0.06) })
      m.rect(560, 330, 800, 260, { fill: T.bg, anim: A('fade', 0.1) })
      m.oval(860, 470, 200, 200, { fill: T.brand, anim: A('pop', 0.9) })
      m.text(0, 640, 1920, 180, s.title, { size: 130, weight: 700, color: T.accent, align: 'c', nowrap: true, spacing: 16, anim: A('up', 1.0) })
      m.rect(660, 850, 600, 3, { fill: T.accent, anim: A('wipe', 1.3) })
      sub(m, ctx, 0, 880, 1920, s, { align: 'c', color: T.ink, d: 1.4 })
    },
    deco(m, ctx) { m.rect(0, 1060, 1920, 4, { fill: ctx.T.accent }); m.rect(0, 16, 1920, 4, { fill: ctx.T.accent }) },
  },
  // 中文實驗字體海報: one character drawn huge, cut by a red bar
  e05: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.text(80, 40, 940, 1000, glyphOf(s), { size: 880, weight: 900, color: T.ink, align: 'c', valign: 'm', lh: 1, nowrap: true, anim: A('fade', 0.2, 1.2) })
      m.rect(80, 600, 900, 70, { fill: T.accent, anim: A('wipe', 0.9) })
      m.text(1100, 260, 680, 360, lines2(s.title, 5), { size: 110, weight: 900, color: T.ink, lh: 1.15, anim: A('up', 1.1) })
      m.text(1100, 660, 680, 120, s.subtitle, { size: 32, color: T.soft, lh: 1.5, anim: A('fade', 1.4) })
    },
  },
  // 香港街招夜色: neon sign boxes, vertical red sign
  e06: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(160, 120, 300, 820, { fill: T.accent, radius: 10, anim: A('blur', 0.2) })
      m.text(200, 150, 220, 760, s.title, { size: 130, weight: 900, color: '#ffffff', vert: true, align: 'c', anim: A('blur', 0.4) })
      m.rect(560, 160, 1200, 220, { fill: null, stroke: T.accent2, sw: 8, radius: 16, anim: A('blur', 0.7) })
      m.text(600, 160, 1120, 220, s.subtitle, { size: 60, weight: 900, color: T.accent2, align: 'c', valign: 'm', nowrap: true, shadow: `0 0 18px ${T.accent2}`, anim: A('blur', 0.8) })
      m.rect(560, 440, 560, 140, { fill: T.brand, radius: 10, anim: A('blur', 1.0) })
      m.text(580, 440, 520, 140, glyphOf(s) + ' · ' + glyphOf(s), { size: 60, weight: 900, color: onColor(T.brand, T), align: 'c', valign: 'm', nowrap: true, anim: A('blur', 1.0) })
      m.rect(560, 640, 1200, 300, { fill: null, stroke: T.ink, sw: 3, anim: A('fade', 1.2) })
      m.text(600, 660, 1120, 260, s.note, { size: 32, color: T.ink, lh: 1.6, anim: A('fade', 1.3) })
    },
  },
  // 節氣色譜: a strip of traditional colours along the bottom
  e07: {
    cover(s, m, ctx) {
      const { T } = ctx
      m.text(140, 220, 1640, 380, lines2(s.title, 6), { size: 140, weight: 700, color: T.ink, lh: 1.2, anim: A('up', 0.3) })
      sub(m, ctx, 140, 640, 1640, s, { d: 0.9 })
      const sw = ['#b04c33', '#d68a3c', '#e6c35c', '#9db36a', '#4f7d66', '#3f6f8e', '#5a5a8c', '#8c5a7d', '#c8a38a', '#7a6a58', '#2b2a26', '#e8ddc9']
      sw.forEach((c, i) => m.rect(140 + i * 137, 800, 120, 200, { fill: c, anim: A('wipeUp', 1.1 + i * 0.05) }))
    },
    deco(m, ctx) { ['#b04c33', '#d68a3c', '#e6c35c', '#9db36a', '#4f7d66', '#3f6f8e'].forEach((c, i) => m.rect(1790 + 0, 120 + i * 40, 18, 32, { fill: c })) },
  },
  // 杉浦康平資訊曼荼羅: concentric rings with tick marks around the key character
  e08: {
    cover(s, m, ctx) {
      const { T } = ctx
      const cx = 1300, cy = 540
      ;[820, 640, 460].forEach((d, i) => m.oval(cx - d / 2, cy - d / 2, d, d, { fill: null, stroke: i === 1 ? T.accent : T.line, sw: i === 1 ? 6 : 2, anim: A('pop', 0.2 + i * 0.2) }))
      const kids = []
      for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, r = 370; kids.push({ type: 'oval', x: cx + Math.cos(a) * r - 5, y: cy + Math.sin(a) * r - 5, w: 10, h: 10, fill: i % 12 === 0 ? T.accent2 : T.accent }) }
      m.add({ type: 'group', children: kids, anim: A('fade', 0.9, 1.4) })
      m.oval(cx - 110, cy - 110, 220, 220, { fill: T.accent2, anim: A('pop', 1.1) })
      m.text(cx - 110, cy - 110, 220, 220, glyphOf(s), { size: 110, weight: 700, color: onColor(T.accent2, T), align: 'c', valign: 'm', nowrap: true, anim: A('pop', 1.1) })
      m.text(160, 140, 180, 800, s.title, { size: 110, weight: 700, color: T.accent, vert: true, anim: A('fade', 0.5, 1.4) })
      m.text(360, 160, 90, 700, s.subtitle, { size: 34, color: T.soft, vert: true, anim: A('fade', 1.2) })
    },
  },
  // 田中一光幾何構成: a composition of circles and blocks, vertical title on the right
  e09: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(140, 120, 400, 400, { fill: T.panel, anim: A('pop', 0.2) })
      m.oval(340, 220, 400, 400, { fill: T.ink, anim: A('pop', 0.4) })
      m.rect(540, 520, 400, 400, { fill: T.panelAccent || '#e8b800', anim: A('pop', 0.6) })
      m.oval(180, 560, 280, 280, { fill: T.panel, anim: A('pop', 0.8) })
      for (let i = 0; i < 8; i++) m.rect(140 + i * 100, 960, 60, 60, { fill: T.ink, anim: A('fade', 1.0 + i * 0.04) })
      m.text(1500, 120, 220, 820, s.title, { size: 140, weight: 900, color: T.ink, vert: true, anim: A('fade', 0.9, 1.4) })
      m.text(1120, 200, 340, 700, s.subtitle, { size: 34, color: T.soft, lh: 1.7, anim: A('fade', 1.3) })
    },
    deco(m, ctx) { m.oval(1800, 1000, 40, 40, { fill: ctx.T.panel }) },
  },
  // 服部一成玩味錯位: a striped giant character with a yellow sticker headline
  e10: {
    hideMotif: true,
    cover(s, m, ctx) {
      const { T } = ctx
      for (let i = 0; i < 18; i++) m.rect(120, 140 + i * 44, 900, 22, { fill: i % 3 === 0 ? T.accent : mix(T.bg, '#3f5fb8', 0.75), anim: A('slideL', 0.1 + i * 0.03) })
      m.text(120, 100, 900, 880, glyphOf(s), { size: 760, weight: 900, color: T.bg, align: 'c', valign: 'm', lh: 1, nowrap: true, anim: A('fade', 0.8) })
      m.rect(1080, 180, 640, 300, { fill: T.panel, rot: -5, anim: A('bounce', 1.0) })
      m.text(1110, 200, 580, 260, lines2(s.title, 5), { size: 90, weight: 900, color: T.onPanel, lh: 1.15, rot: -5, valign: 'm', anim: A('bounce', 1.1) })
      m.text(1100, 600, 680, 200, s.subtitle, { size: 34, color: T.ink, lh: 1.5, anim: A('fade', 1.4) })
      m.oval(1600, 820, 120, 120, { fill: T.accent, anim: A('pop', 1.6) })
    },
  },
  // 佐藤可士和極簡符號: one symbol on a solid half — the block family cover is already this style
  e11: {},
  // 日式生活雜誌密排: a yellow-highlighted title, a map-like grid and number tiles
  e12: {
    cover(s, m, ctx) {
      const { T } = ctx
      m.rect(130, 230, 1000, 70, { fill: T.panel, anim: A('wipe', 0.3) })
      m.text(140, 130, 1100, 320, lines2(s.title, 6), { size: 110, weight: 900, color: T.ink, lh: 1.2, anim: A('up', 0.4) })
      for (let i = 0; i < 6; i++) { m.rect(140, 520 + i * 80, 960, 1, { fill: T.line }); m.rect(140 + i * 192, 520, 1, 400, { fill: T.line }) }
      const kids = [[0, 2], [1, 2], [2, 1], [3, 1], [4, 0]].map(([c, r]) => ({ type: 'rect', x: 140 + c * 192 + 80, y: 520 + r * 80 + 30, w: 192, h: 12, fill: T.accent }))
      m.add({ type: 'group', children: kids, anim: A('wipe', 0.9, 1.2) })
      ;[0, 1, 2, 3].forEach((i) => {
        const x = 1200 + (i % 2) * 300, y = 520 + Math.floor(i / 2) * 210
        m.rect(x, y, 280, 190, { fill: i === 0 ? T.panel : mix(T.bg, T.ink, 0.05), anim: A('pop', 1.1 + i * 0.1) })
      })
      m.text(1220, 540, 560, 360, s.subtitle, { size: 30, weight: 700, color: T.ink, lh: 1.5, anim: A('fade', 1.4) })
      noteAt(m, ctx, 140, 990, 1640, s)
    },
    deco(m, ctx) { m.rect(140, 30, 120, 14, { fill: ctx.T.panel }) },
  },
}
