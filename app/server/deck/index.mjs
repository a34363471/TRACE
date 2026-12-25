// Deck renderer: one script (JSON) -> one HTML deck + one PPTX, drawn from the same element list.
//
// Script shape:
// { title, family: 'stage'|'block'|'paper'|'swiss'|'neon'|'pop', theme?: { bg, ink, soft, muted, accent, accent2, brand, line, glow, panel, onPanel, fonts? },
//   slides: [{ layout: one of LAYOUTS, ...fields for that layout }] }
// Text may mark an accent with {braces}.
import fs from 'node:fs'
import { resolveTheme, FAMILIES } from './families.mjs'
import { LAYOUTS, renderSlide } from './layouts.mjs'
import { RICH } from './layouts-rich.mjs'
import { renderHTML } from './render-html.mjs'
import { renderPPTX } from './render-pptx.mjs'

export { LAYOUTS }
export { FAMILIES } from './families.mjs'

// 目錄 page numbers come from the deck itself, not from the AI's guess. Item N goes to the first page (after the
// previous item's) whose section tag names it (「問題」 for 「問題與原因」), else whose tag starts with N, else whose title
// matches; otherwise the number is left out. When every item is found in order, each page's tag number is rewritten
// to the 目錄 section it falls in, so the tags and the 目錄 can never disagree (the AI once tagged 7 sections for 6 items).
const tagNum = /^\s*0?(\d{1,2})(?![0-9])\s*/
const tagName = (t) => String(t || '').trim().replace(tagNum, '').trim()
export function numberAgenda(slides) {
  const ai = slides.findIndex((s) => s.layout === 'agenda')
  if (ai < 0) return slides
  const ag = slides[ai]
  let from = ai + 1
  // one item for every page that follows (the AI's own numbers say so too): the list is simply the pages in order
  const one = (ag.items || []).length > 1 && ag.items.length === slides.length - from && ag.items.every((it, i) => Number(it.page) === from + i + 1)
  const pages = one ? ag.items.map((_, i) => from + i) : (ag.items || []).map((it, i) => {
    const title = String(it.title || '').trim()
    const after = (test) => { for (let k = from; k < slides.length; k++) if (test(slides[k])) return k; return -1 }
    let k = after((x) => { const nm = tagName(x.tag); return nm.length >= 2 && title.length >= 2 && (title.startsWith(nm.slice(0, 2)) || nm.startsWith(title.slice(0, 2))) })
    if (k < 0) k = after((x) => { const m = String(x.tag || '').match(tagNum); return !!m && Number(m[1]) === i + 1 })
    if (k < 0) k = after((x) => !!title && String(x.title || '').includes(title.slice(0, 4)))
    // nothing matched (e.g. 「回到那一杯」 for a closing page titled differently): keep the page the AI gave, when it is still ahead
    if (k < 0 && Number.isInteger(Number(it.page)) && Number(it.page) - 1 >= from && Number(it.page) <= slides.length) k = Number(it.page) - 1
    if (k >= 0) from = k + 1
    return k
  })
  const items = (ag.items || []).map((it, i) => ({ ...it, page: pages[i] >= 0 ? pages[i] + 1 : undefined, n: String(i + 1).padStart(2, '0') }))
  const inOrder = pages.length > 0 && pages.every((k, i) => k >= 0 && (i === 0 || k > pages[i - 1]))
  return slides.map((s, k) => {
    if (k === ai) return { ...ag, items }
    if (!inOrder || k < pages[0] || !tagNum.test(String(s.tag || ''))) return s
    let sec = 0; while (sec + 1 < pages.length && pages[sec + 1] <= k) sec++
    return { ...s, tag: String(sec + 1).padStart(2, '0') + ' ' + tagName(s.tag) }
  })
}

export function layoutDeck(deck) {
  const { fam, T, F } = resolveTheme(deck.family, deck.theme)
  const warn = []
  // photos from the reference files: { photo1: { file (absolute path), w, h } }; embedded as data in the HTML
  const photos = deck.photos || {}
  const photoData = Object.fromEntries(Object.entries(photos).filter(([, p]) => fs.existsSync(p.file)).map(([k, p]) => [k, 'data:image/jpeg;base64,' + fs.readFileSync(p.file).toString('base64')]))
  const ctx = { fam, T, F, warn, photos: Object.fromEntries(Object.entries(photos).filter(([k]) => photoData[k])), photoData }
  // page numbers on inner pages when the deck has report pages (tables, Gantt, …) or asks for them
  ctx.footer = deck.footer ?? (deck.slides || []).some((s) => RICH.includes(s.layout))
  ctx.deckTitle = deck.title
  ctx.style = deck.style || null // signature cover and page marks (signatures.mjs)
  const slides = numberAgenda(deck.slides || []).map((s, i) => {
    ctx.page = i + 1
    const before = warn.length
    const out = renderSlide(s, deck.family in FAMILIES ? deck.family : 'stage', ctx)
    for (let k = before; k < warn.length; k++) warn[k] = `第 ${i + 1} 頁：${warn[k]}`
    return out
  })
  return { slides, ctx, warnings: warn }
}

export async function renderDeck(deck) {
  const { slides, ctx, warnings } = layoutDeck(deck)
  const html = renderHTML(deck, slides, ctx)
  const pptx = await renderPPTX(deck, slides, ctx)
  return { html, pptx, warnings, pages: slides.length }
}
