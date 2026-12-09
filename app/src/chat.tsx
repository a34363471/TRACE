// Right-side chat drawer: full history by conversation, and file results with their own buttons.
// Deleting or moving happens only from a button the user presses (item card or plan card); typing or the AI alone never does it.
import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import type { PageKey } from './Scene'

export type Conv = number | 'new' | null
type Item = { kind: string; id: string; title: string; gone?: boolean }
type Step = { op: string; from: string | null; to: string | null; folder: boolean }
type Plan = { status: string; error: string | null; steps: Step[]; found: string[]; canUndo: boolean }
type Msg = { id: number; role: 'user' | 'trace'; text: string; created_at: string; conv: number; items: Item[] | null; plan: Plan | null }
type ConvInfo = { conv: number; started: string; last: string; title: string | null }

const KIND: Record<string, { label: string; page: PageKey }> = {
  videos: { label: '影片', page: 'videos' }, decks: { label: '簡報', page: 'decks' }, styles: { label: '學到的風格', page: 'videos' }, refs: { label: '參考檔', page: 'refs' },
  outputs: { label: '文字作品', page: 'outputs' }, archive: { label: '之前的成果（只能看）', page: 'outputs' },
}

// the local model sometimes writes a literal "<br>" for a line break; show it as a real line break (as text nodes, never as HTML)
const lines = (s: string) => s.split(/<br\s*\/?>|\n/i).flatMap((x, i) => (i ? [<br key={'b' + i} />, x] : [x]))

function ItemCard({ it, onOpenPage, onChanged }: { it: Item; onOpenPage: (p: PageKey) => void; onChanged: () => void }) {
  const [asking, setAsking] = useState(false)
  const [err, setErr] = useState('')
  const k = KIND[it.kind]
  const link = it.kind === 'videos' ? `/videos/${encodeURIComponent(it.id)}/video.mp4` : it.kind === 'archive' ? '/archive/' + it.id.split('/').map(encodeURIComponent).join('/') : ''
  const folder = ['videos', 'decks', 'styles', 'refs', 'archive'].includes(it.kind)
  const reveal = async () => { const r = await api('/chat/reveal', { body: { kind: it.kind, id: it.id } }); setErr(r.ok ? '' : r.error) }
  const remove = async () => {
    const r = await api(`/${it.kind}/${encodeURIComponent(it.id)}`, { method: 'DELETE' }).catch(() => null)
    setAsking(false)
    if (!r || r.ok === false) setErr(r?.error || '刪除沒有成功。'); else onChanged()
  }
  return (
    <div className={'citem' + (it.gone ? ' gone' : '')}>
      <small>{k.label}</small>
      <b data-noi18n>{it.title}</b>
      {it.gone ? <em>已經不在了</em> : asking ? (
        <div className="cacts"><span>{it.kind === 'knowledge' ? '這筆沒有檔案，刪掉後無法復原。' : '會丟到 Windows 資源回收筒。'}</span><button className="cbtn danger" onClick={remove}>確定丟到回收筒</button><button className="cbtn" onClick={() => setAsking(false)}>取消</button></div>
      ) : (
        <div className="cacts">
          {link && <a className="cbtn" href={link} target="_blank" rel="noreferrer">打開</a>}
          {folder && <button className="cbtn" onClick={reveal}>打開資料夾</button>}
          <button className="cbtn" onClick={() => onOpenPage(k.page)}>到頁面看</button>
          {it.kind !== 'archive' && <button className="cbtn danger" onClick={() => setAsking(true)}>刪除…</button>}
        </div>
      )}
      {err && <p className="err">{err}</p>}
    </div>
  )
}

const OP: Record<string, string> = { mkdir: '建立資料夾', rename: '改名', move: '搬移', delete: '刪除（進資源回收筒）', reveal: '打開位置' }
const STATUS: Record<string, string> = { done: '已完成', partial: '只完成一部分', failed: '沒有成功', cancelled: '已取消，什麼都沒動', undone: '已復原' }

// a file action the AI proposed: nothing happens until the user presses the button here
function PlanCard({ id, plan, onChanged }: { id: number; plan: Plan; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const act = async (action: string, index?: number) => {
    setBusy(true); setErr('')
    const r = await api('/chat/plan', { body: { id, action, index } }).catch(() => null)
    setBusy(false)
    if (!r || r.ok === false) setErr(r?.error || '沒有成功。')
    if (action !== 'reveal') onChanged()
  }
  if (plan.status === 'list') return (
    <>
      {plan.found.map((name, i) => (
        <div className="citem" key={name}><b data-noi18n>{name}</b><div className="cacts"><button className="cbtn" onClick={() => act('reveal', i)}>打開資料夾</button></div></div>
      ))}
      {err && <p className="err">{err}</p>}
    </>
  )
  return (
    <div className="citem">
      {plan.steps.map((s, i) => (
        <div key={i} className="cstep">
          <small>{OP[s.op]}</small>
          {s.from && <b data-noi18n>{s.from}</b>}
          {s.to && <b data-noi18n>{(s.from ? '→ ' : '') + s.to}</b>}
        </div>
      ))}
      {plan.status === 'waiting' && plan.steps.some((s) => s.folder && s.op !== 'mkdir') && <em>如果有捷徑或程式指到這個資料夾，動過之後會找不到它。</em>}
      {STATUS[plan.status] && <em>{STATUS[plan.status]}</em>}
      {plan.error && <p className="err">{plan.error}</p>}
      <div className="cacts">
        {plan.status === 'waiting' && <>
          <button className={'cbtn' + (plan.steps.some((s) => s.op === 'delete') ? ' danger' : '')} onClick={() => act('run')} disabled={busy}>{busy ? '處理中…' : '確認執行'}</button>
          <button className="cbtn" onClick={() => act('cancel')} disabled={busy}>取消</button>
        </>}
        {plan.canUndo && <button className="cbtn" onClick={() => act('undo')} disabled={busy}>復原</button>}
      </div>
      {err && <p className="err">{err}</p>}
    </div>
  )
}

export function ChatDrawer({ conv, setConv, msg, setMsg, send, sending, pending, tick, onClose, onOpenPage, onChanged }: {
  conv: Conv; setConv: (c: Conv) => void; msg: string; setMsg: (s: string) => void; send: (text?: string) => void; sending: boolean; pending: string; tick: number
  onClose: () => void; onOpenPage: (p: PageKey) => void; onChanged: () => void
}) {
  const [list, setList] = useState<Msg[]>([])
  const [convs, setConvs] = useState<ConvInfo[]>([])
  const [reload, setReload] = useState(0)
  const end = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { api<ConvInfo[]>('/chat/convs').then(setConvs).catch(() => {}) }, [tick, reload])
  useEffect(() => {
    if (conv === 'new') { setList([]); return }
    let live = true
    api<Msg[]>('/chat' + (conv ? '?conv=' + conv : '')).then((rows) => { if (!live) return; setList(rows); if (!conv && rows[0]) setConv(rows[0].conv) }).catch(() => {})
    return () => { live = false }
  }, [conv, tick, reload, setConv])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [list, pending])
  useEffect(() => { if (!sending) input.current?.focus() }, [sending])

  const changed = () => { setReload((n) => n + 1); onChanged() }
  const waiting = sending && pending && !(list.at(-1)?.role === 'user' && list.at(-1)?.text === pending)
  let day = ''
  return (
    <aside className="chatdrawer paper" aria-label="聊天紀錄">
      <header>
        <b>跟 TRACE 聊天</b>
        <button className="cbtn" onClick={() => setConv('new')} disabled={sending}>＋ 新對話</button>
        <button className="x" onClick={onClose} aria-label="關閉">✕</button>
      </header>
      {convs.length > 0 && (
        <select className="cpick" aria-label="選擇之前的對話" value={conv === 'new' ? 'new' : conv ?? ''} disabled={sending} onChange={(e) => setConv(e.target.value === 'new' ? 'new' : Number(e.target.value))}>
          {conv === 'new' && <option value="new">新對話</option>}
          {convs.map((c) => <option key={c.conv} value={c.conv} data-noi18n>{c.last.slice(5, 16).replace('-', '/')}　{(c.title || '').slice(0, 18)}</option>)}
        </select>
      )}
      <div className="clog">
        {!list.length && !waiting && <p className="chint">聊天用這台電腦裡的 AI，你打的話不會傳到雲端。動到檔案前會先請你確認。</p>}
        {list.map((m) => {
          const d = m.created_at.slice(0, 10), head = d !== day; day = d
          return (
            <div key={m.id} className="cwrap">
              {head && <div className="cday">{d}</div>}
              <div className={'cmsg ' + (m.role === 'trace' ? 'bot' : 'me')}><p data-noi18n>{lines(m.text)}</p><small>{m.created_at.slice(11, 16)}</small></div>
              {m.plan && <PlanCard id={m.id} plan={m.plan} onChanged={changed} />}
              {m.items?.map((it) => <ItemCard key={it.kind + it.id} it={it} onOpenPage={onOpenPage} onChanged={changed} />)}
            </div>
          )
        })}
        {waiting && <div className="cmsg me"><p data-noi18n>{pending}</p></div>}
        {sending && <div className="cmsg bot"><p>TRACE 正在想…</p></div>}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send() }}>
        <input ref={input} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="輸入訊息" disabled={sending} />
        <button className="send" aria-label="送出" disabled={sending}>➤</button>
      </form>
    </aside>
  )
}
