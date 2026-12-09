// Story skeleton picker and outline editor, shared by 做簡報 and 創作室 (the AI-facing rules live in server/story.mjs).
export type Outline = { hook: string; points: string[]; closing: string; plain?: boolean }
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
