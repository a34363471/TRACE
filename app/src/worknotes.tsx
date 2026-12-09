// The part of a 作品頁 the user keeps: the prompt and the way the work was made, in the look of the storyboard preview.
// Shows only what is really recorded; anything missing can be written in here.
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { api } from './api'
import './workpage.css'

type Notes = { ok: boolean; error?: string; prompt: string; how: string; notes: { path: string; text: string }[]; board: string }
const get = (key: string) => api<Notes>('/worknote?key=' + encodeURIComponent(key))
const empty = (n: Notes) => !n.prompt && !n.how && !n.notes.length && !n.board
const notesUrl = (p: string) => `/notes/${p.split('/').map(encodeURIComponent).join('/')}`

/** A case note drawn as a page: headings, lists and paragraphs. Tables and code stay as typed. */
function Doc({ text }: { text: string }) {
  const code = (s: string) => s.split('`').map((x, i) => (i % 2 ? <code key={i}>{x}</code> : x)) // `name` shows as code, never as stray quote marks
  const bold = (s: string) => s.split('**').map((x, i) => (i % 2 ? <b key={i}>{code(x)}</b> : code(x)))
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/)
  return <div className="wp-doc">{blocks.map((block, i) => {
    if (/^\s*(\||```)/.test(block)) return <pre key={i}>{block}</pre>
    return <div key={i}>{block.split('\n').map((line, j) => {
      const h = /^#{1,6}\s+(.*)/.exec(line), li = /^\s*(?:[-*]|\d+\.)\s+(.*)/.exec(line)
      return h ? <h5 key={j}>{bold(h[1])}</h5> : li ? <li key={j}>{bold(li[1])}</li> : <p key={j}>{bold(line)}</p>
    })}</div>
  })}</div>
}

/** The one 「做法」 button that sits beside every work. It opens a full page: what TRACE recorded by itself (children),
 *  then the teaching and prompt kept for this work. */
export function HowButton({ k, share, title, children }: { k: string; share?: string; title: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    addEventListener('keydown', esc, true); return () => removeEventListener('keydown', esc, true) // capture: Esc closes this page only, not the panel behind it
  }, [open])
  return <>
    <button type="button" className="btn small how" onClick={() => setOpen(true)}>做法</button>
    {open && createPortal(<div className="how-back" onClick={() => setOpen(false)}>
      <div className="how-box" role="dialog" aria-label={`${title} 的做法`} onClick={(e) => e.stopPropagation()}>
        <header><b>{title}<small>做法教學</small></b><button type="button" className="btn small ghost" onClick={() => setOpen(false)}>關閉</button></header>
        <div className="how-body">{children}<WorkNotes k={k} share={share} /></div>
      </div>
    </div>, document.body)}
  </>
}

/** `share` is the folder's record: shown when this work has none of its own. `bare` = standing alone, with its own card. */
function WorkNotes({ k, share }: { k: string; share?: string }) {
  const [own, setOwn] = useState<Notes | null>(null)
  const [shared, setShared] = useState<Notes | null>(null)
  const [edit, setEdit] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [how, setHow] = useState('')
  const [err, setErr] = useState('')
  const load = () => get(k).then(async (r) => {
    if (!r.ok) return setErr(r.error || '讀不到紀錄。')
    setOwn(r)
    setShared(share && empty(r) ? await get(share).then((s) => (s.ok && !empty(s) ? s : null)) : null)
  }).catch(() => setErr('讀不到紀錄。'))
  useEffect(() => { setOwn(null); setEdit(false); setErr(''); load() }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!own) return <p className="hint">{err || '讀取中…'}</p>
  const show = shared || own
  const steps = show.how.split('\n').map((s) => s.trim()).filter(Boolean)
  const start = () => { setPrompt(own.prompt); setHow(own.how); setEdit(true) }
  const save = async () => {
    const r = await api('/worknote', { body: { key: k, prompt, how } })
    if (!r.ok) return setErr(r.error)
    setErr(''); setEdit(false); load()
  }
  return <div className="wp wp-own">
    {shared && <p className="wp-note">這一組共用的紀錄。</p>}
    {empty(show) && !edit && <p className="wp-note">這個作品當初沒有記下提示詞和做法。手上有的話，按下面的按鈕補上。</p>}
    {show.board && <section className="wp-section"><h4>分鏡預覽</h4><iframe className="wp-board" title="分鏡預覽" src={notesUrl(show.board)} sandbox="allow-scripts" /></section>}
    {!edit && steps.length > 0 && <section className="wp-section"><h4>做法<small>（{steps.length} 步）</small></h4>
      <ol className="wp-steps">{steps.map((s, i) => <li key={i} className="wp-step"><span className="wp-num">{i + 1}</span><div className="wp-body"><p>{s}</p></div></li>)}</ol></section>}
    {!edit && show.prompt && <section className="wp-section"><h4>提示詞</h4><div className="wp-prompt"><pre>{show.prompt}</pre></div></section>}
    {show.notes.length > 0 && <section className="wp-section"><h4>當時的製作紀錄</h4>
      {show.notes.map((n, i) => <details key={n.path} className="wp-prompt" open={i === 0 && !show.board && !steps.length}><summary>{n.path}</summary><Doc text={n.text} /></details>)}</section>}
    {edit
      ? <section className="wp-section wp-edit">
        <label>做法（一行一步）<textarea rows={6} value={how} onChange={(e) => setHow(e.target.value)} placeholder={'例如：\n先寫分鏡，給我看過\n一個鏡頭一個鏡頭畫\n配上音樂，輸出 MP4'} /></label>
        <label>提示詞<textarea rows={8} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="貼上當初用的提示詞" /></label>
        <div className="wp-actions"><button type="button" className="btn small" onClick={save}>存下來</button><button type="button" className="btn small ghost" onClick={() => setEdit(false)}>取消</button></div>
      </section>
      : <div className="wp-actions"><button type="button" className="btn small" onClick={start}>{own.prompt || own.how ? '修改提示詞和做法' : '補上提示詞和做法'}</button></div>}
    {err && <p className="err">{err}</p>}
  </div>
}
