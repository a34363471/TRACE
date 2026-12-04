// Text measuring without a browser: a conservative width estimate so HTML and PPTX get the same font size.
// CJK and full-width characters are 1em wide; Latin letters and digits are narrower.

const isWide = (c) => /[⺀-鿿豈-﫿＀-￯　-〿]/.test(c)
export function unitWidth(ch, numFont = false) {
  if (isWide(ch)) return 1
  if (ch === ' ') return 0.3
  if (/[0-9]/.test(ch)) return numFont ? 0.72 : 0.58
  if (/[+%]/.test(ch)) return 0.62
  if (/[A-Z]/.test(ch)) return 0.66
  if (/[a-z]/.test(ch)) return 0.55
  return 0.5
}
const plain = (t) => String(t).replace(/[{}]/g, '')

/** Width in px of one line of text at a size (letterSpacing in px per character). */
export function lineWidth(line, size, spacing = 0, numFont = false) {
  let u = 0
  for (const ch of plain(line)) u += unitWidth(ch, numFont)
  return u * size + spacing * plain(line).length
}

/** How many lines a paragraph needs in a box of width w (breaks anywhere for CJK, at spaces for Latin). */
function linesFor(par, size, w, spacing, numFont) {
  const text = plain(par)
  if (!text) return 1
  let lines = 1, cur = 0
  const tokens = text.match(/[⺀-鿿豈-﫿＀-￯　-〿]|[^\s⺀-鿿豈-﫿＀-￯　-〿]+|\s+/g) || []
  for (const tk of tokens) {
    const tw = lineWidth(tk, size, spacing, numFont)
    if (cur + tw > w && cur > 0) { lines++; cur = /^\s+$/.test(tk) ? 0 : tw } else cur += tw
    if (tw > w) return Infinity // a single word wider than the box: must shrink
  }
  return lines
}

/**
 * Largest size <= size (and >= min) that fits text into w x h. Returns { size, lines, overflow }.
 * nowrap: every explicit line must fit on one line.
 */
export function fit(text, { w, h, size, min = 16, lh = 1.3, spacing = 0, numFont = false, nowrap = false }) {
  const pars = String(text).split('\n')
  let s = size
  for (;;) {
    const sp = spacing * (s / size)
    let total = 0, ok = true
    for (const p of pars) {
      const n = nowrap ? (lineWidth(p, s, sp, numFont) <= w * 0.96 ? 1 : Infinity) : linesFor(p, s, w * 0.96, sp, numFont)
      if (n === Infinity) { ok = false; break }
      total += n
    }
    if (ok && total * s * lh <= h + 0.5) return { size: Math.round(s), lines: total, overflow: false }
    if (s <= min) return { size: min, lines: total, overflow: true }
    s = Math.max(min, s * 0.94)
  }
}
