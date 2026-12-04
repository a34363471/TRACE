// Interface language switch (繁體中文 / English; more languages = one more JSON in src/i18n).
// The interface is written in Chinese; in another language every text node and the placeholder / title / aria-label / alt
// attributes are looked up in the dictionary (numbers become {n} and are put back), and new nodes are translated as React
// adds them. Content the user or the AI made (titles, scripts, reports) is left as it is.
import { useSyncExternalStore } from 'react'
import en from './i18n/en.json'

export type Lang = 'zh-TW' | 'en'
const DICTS: Record<string, Record<string, string>> = { en }
export const LANGS: { id: Lang; label: string }[] = [{ id: 'zh-TW', label: '中' }, { id: 'en', label: 'EN' }]
const CJK = /[㐀-鿿]/
const NUM = /\d+(?:[.,]\d+)*/g
const norm = (t: string) => t.replace(NUM, '{n}').replace(/\s+/g, ' ').trim()

let lang: Lang = (() => { try { return (localStorage.getItem('trace-lang') as Lang) || 'zh-TW' } catch { return 'zh-TW' } })()
const subs = new Set<() => void>()
export const getLang = () => lang
export const useLang = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), getLang)

/** Translate one interface string (returns it unchanged when there is no translation). */
export function t(text: string): string {
  const d = DICTS[lang]
  if (!d || !text || !CJK.test(text)) return text
  const lead = text.match(/^\s*/)![0], tail = text.match(/\s*$/)![0]
  const v = d[norm(text)]
  if (v != null) {
    const nums = text.match(NUM) || []
    let i = 0
    const out = v.replace(/\{n\}/g, () => nums[i++] ?? '')
    return (/^[,.;:)!?]/.test(out) ? '' : lead) + out + tail // "37 , not used" -> "37, not used"
  }
  const emoji = text.match(/^(\s*\p{Extended_Pictographic}️?\s*)(.+)$/su) // "🎨 設計"
  if (emoji && CJK.test(emoji[2])) { const r = t(emoji[2]); if (r !== emoji[2]) return emoji[1] + r }
  const p = pattern(text.trim(), d)
  if (p != null) return lead + p + tail
  return joined(text, d)
}

// Lines built with ${...} (a title, a count, a name): the dictionary key has {n} there. When the exact line is unknown, match
// it against those keys with {n} as "anything", keep what filled each {n} (translating it too if it is interface text).
let patterns: { re: RegExp; to: string }[] | null = null
let patternsFor: Record<string, string> | null = null
function pattern(text: string, d: Record<string, string>): string | null {
  if (patternsFor !== d) {
    patternsFor = d
    patterns = Object.keys(d).filter((k) => k.includes('{n}') && (k.replace(/\{n\}/g, '').match(/[㐀-鿿]/g) || []).length >= 2)
      .sort((a, b) => b.replace(/\{n\}/g, '').length - a.replace(/\{n\}/g, '').length)
      .map((k) => ({ re: new RegExp('^' + k.split('{n}').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*')).join('(.+?)') + '$', 's'), to: d[k] }))
  }
  const flat = text.replace(/\s+/g, ' ')
  for (const { re, to } of patterns!) {
    const m = flat.match(re); if (!m) continue
    let i = 1
    return to.replace(/\{n\}/g, () => t(m[i++] ?? ''))
  }
  return null
}

// Text the code builds from pieces ("書櫃：Skill 圖鑑", "3 個方向・已選 方向 1", "已登入·ChatGPT 帳號"): when the whole line has no
// translation, translate each piece between the joining marks and join them with the target language's punctuation.
const SEP = /(：|・|·|（|）|，|、|；|「|」)/
const SEP_OUT: Record<string, string> = { '：': ': ', '・': ' · ', '·': ' · ', '（': ' (', '）': ')', '，': ', ', '、': ', ', '；': '; ', '「': ' "', '」': '"' }
function joined(text: string, d: Record<string, string>): string {
  const parts = text.split(SEP)
  if (parts.length < 2) return text
  let changed = false, sentence = false
  const out = parts.map((p, i) => {
    if (i % 2) return SEP_OUT[p] ?? p
    const s = p.trim()
    if (!s || !CJK.test(s)) return s
    const v = t(s)
    if (v !== s) changed = true
    else if ((s.match(/[㐀-鿿]/g) || []).length >= 10) sentence = true // an untranslated sentence: this is content, leave the line whole
    return v
  }).join('').replace(/\s{2,}/g, ' ').replace(/^[\s·,:]+/, (m) => (m.includes('·') ? '· ' : '')).trim()
  void d
  return changed && !sentence ? out : text
}

// ---- DOM layer ----
const original = new WeakMap<Node, string>()
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt']
const originalAttr = new WeakMap<Element, Record<string, string>>()
const skip = (n: Node) => !!(n.parentElement && n.parentElement.closest('[data-noi18n],script,style,textarea,code,.manual,.doc'))

function doText(n: Text) {
  if (skip(n)) return
  const cur = n.nodeValue || ''
  const known = original.get(n)
  const src = known != null && cur === t(known) ? known : cur // React may have put new Chinese text in this node
  if (!CJK.test(src)) return
  const out = t(src)
  if (out !== src) { original.set(n, src); if (cur !== out) n.nodeValue = out }
}
function doEl(el: Element) {
  if (el.closest('[data-noi18n]')) return
  for (const a of ATTRS) {
    const v = el.getAttribute(a); if (!v || !CJK.test(v)) continue
    const out = t(v); if (out === v) continue
    const o = originalAttr.get(el) || {}; o[a] = v; originalAttr.set(el, o); el.setAttribute(a, out)
  }
}
function walk(root: Node) {
  if (root.nodeType === 3) return doText(root as Text)
  if (root.nodeType !== 1) return
  doEl(root as Element)
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = it.nextNode(); n; n = it.nextNode()) n.nodeType === 3 ? doText(n as Text) : doEl(n as Element)
}
function restore(root: Node) {
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = it.nextNode(); n; n = it.nextNode()) {
    if (n.nodeType === 3) { const o = original.get(n); if (o != null) { n.nodeValue = o; original.delete(n) } }
    else { const o = originalAttr.get(n as Element); if (o) { for (const [a, v] of Object.entries(o)) (n as Element).setAttribute(a, v); originalAttr.delete(n as Element) } }
  }
}

let observer: MutationObserver | null = null
const native = { confirm: window.confirm.bind(window), alert: window.alert.bind(window), prompt: window.prompt.bind(window) }
function start() {
  walk(document.body)
  observer = new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') doText(m.target as Text); else if (m.type === 'attributes') doEl(m.target as Element); else m.addedNodes.forEach(walk) } })
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
  // browser dialogs are not in the page
  window.confirm = (m?: string) => native.confirm(t(String(m ?? '')))
  window.alert = (m?: string) => native.alert(t(String(m ?? '')))
  window.prompt = (m?: string, d?: string) => native.prompt(t(String(m ?? '')), d)
}
function stop() { observer?.disconnect(); observer = null; Object.assign(window, native); restore(document.body) }

export function setLang(l: Lang) {
  if (l === lang && (l === 'zh-TW' || observer)) return
  lang = l
  try { localStorage.setItem('trace-lang', l) } catch { /* private window */ }
  document.documentElement.lang = l
  if (l === 'zh-TW') stop(); else { stop(); start() }
  subs.forEach((f) => f())
}
export function initLang() { document.documentElement.lang = lang; if (lang !== 'zh-TW') start() }
