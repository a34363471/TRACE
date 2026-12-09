// Story skeleton picker and outline editor, shared by 做簡報 and 創作室 (the AI-facing rules live in server/story.mjs).
import { useState } from 'react'
import { answersOf, askFor, saveAnswers, type Back } from './handoff'
export type Outline = { hook: string; points: string[]; closing: string; plain?: boolean; missing?: string[] }
export const SKELETONS: [string, string][] = [['pitch', '提案說服'], ['teach', '教學說明'], ['report', '匯報成果'], ['story', '故事／短片'], ['social', '社群貼文']]
const BY_KIND: Record<string, string> = { 簡報: 'teach', 簡報大綱: 'teach', 報告: 'report', 影片腳本: 'story', 社群貼文: 'social' }
const WORDS: [string, RegExp][] = [['teach', /教學|教會|說明|步驟|怎麼做|入門|課程/], ['report', /匯報|報告成果|成果|檢討|進度|總結|結案/],
  ['pitch', /提案|說服|募資|採用|爭取|企劃/], ['story', /故事|短片|劇情|動畫/], ['social', /貼文|社群|IG|臉書|限動/]]

/** The skeleton chosen by code from what the user wrote (no AI call). */
export const guessSkeleton = (kind: string, text: string) => (kind === '社群貼文' ? 'social' : WORDS.find(([, re]) => re.test(text))?.[0] || BY_KIND[kind] || 'report')
/** Liked-writing cards of the same skeleton: pre-ticked next time, and the user can untick them. */
export const likedFor = (cards: { id: number; category?: string }[], key: string) => {
  const label = SKELETONS.find(([k]) => k === key)?.[1]
  return cards.filter((c) => c.category === `敘事／${label}`).map((c) => c.id).slice(0, 3)
}

export function SkeletonPick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <label className="field">故事骨架 <small>（依用途自動選，可以改）</small>
    <select value={value} onChange={(e) => onChange(e.target.value)}>{SKELETONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></label>
}

// points are edited as one text box, one line per point: the simplest way to add, remove and reorder
export function OutlineEditor({ value, onChange }: { value: Outline; onChange: (v: Outline) => void }) {
  return <div className="outline">
    {!value.plain && <label className="field">開場鉤子<input value={value.hook} onChange={(e) => onChange({ ...value, hook: e.target.value })} /></label>}
    <label className="field">{value.plain ? '每一題要寫什麼' : '每段重點'} <small>（一行一個，可以改、刪、換順序）</small>
      <textarea rows={Math.min(14, value.points.length + 1)} value={value.points.join('\n')} onChange={(e) => onChange({ ...value, points: e.target.value.split('\n') })} /></label>
    {!value.plain && <label className="field">收尾呼應<input value={value.closing} onChange={(e) => onChange({ ...value, closing: e.target.value })} /></label>}
  </div>
}
export const outlineReady = (o: Outline) => o.plain ? o.points.some((p) => p.trim()) : !!o.hook.trim() && !!o.closing.trim() && o.points.filter((p) => p.trim()).length >= 2

/** The outline said what it still needs from the user. Each item can be typed in, looked up in 問答 (one call, started
 *  by the user there; the answer comes back here) or left empty (the full text then writes around it, no made-up data).
 *  Answers are kept per store key, so going to 問答 and back keeps them. */
export function MissingAsk({ items, store, back, topic }: { items: string[]; store: string; back: Back; topic: string }) {
  const [a, setA] = useState<Record<string, string>>(() => answersOf(store))
  const set = (q: string, v: string) => { const next = { ...a, [q]: v }; setA(next); saveAnswers(store, next) }
  if (!items.length) return null
  const filled = items.filter((q) => a[q]?.trim()).length
  return <div className="missing-ask">
    <b>寫全文之前，TRACE 還想知道這些</b><small className="hint">（{filled} / {items.length} 個填好了・都可以不填）</small>
    <p className="hint">填了就會寫進去；不填，TRACE 會改寫成不需要這筆資料的說法，不會自己編。要查的可以按「去問答查」，查完會帶回來這裡。</p>
    {items.map((q) => <div key={q} className="missing-row">
      <label className="field">{q}<textarea rows={a[q]?.includes(String.fromCharCode(10)) ? 3 : 1} value={a[q] || ''} onChange={(e) => set(q, e.target.value)} placeholder="直接寫，或按右邊去問答查" /></label>
      <button type="button" className="btn small ghost" onClick={() => askFor({ question: `${topic ? `「${topic}」需要的資料：` : ''}${q}能上網查到的，請給我可以直接引用的資料，附來源和日期；如果這是只有我自己知道的事（例如我的測試回饋、我做的東西），請告訴我要寫哪幾點，給我一個可以直接填的範本。`, purpose: 'fill', back, field: q })}>🔍 去問答查</button>
    </div>)}
  </div>
}
/** the filled answers, ready to send with the approval */
export const missingExtra = (items: string[] | undefined, store: string) => { const a = answersOf(store); return (items || []).map((q) => ({ q, a: a[q] || '' })).filter((x) => x.a.trim()) }
