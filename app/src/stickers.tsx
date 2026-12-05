// 貼圖: the 40 LINE stickers of the TRACE character. One main button makes what is still missing.
import { useEffect, useState } from 'react'
import { api } from './api'

type Item = { id: string; name: string; source: string; action: string; prompt: string; status: 'todo' | 'running' | 'ready' | 'error'; seed: number | null; stale: boolean; error: string; legacy?: boolean }
type Data = {
  recipe: { version: string; opening: string; noScene: string; reference: string; referenceOk: boolean }
  items: Item[]
  run: { running: boolean; mode: string; total: number; done: number; current: string; error: string }
}

export function StickerWorkshop() {
  const [data, setData] = useState<Data | null>(null)
  const [msg, setMsg] = useState('')
  const load = () => api<Data>('/stickers').then(setData).catch(() => {})
  useEffect(() => { load() }, [])
  // while pictures are being made, look again every 3 seconds so the grid fills in
  useEffect(() => { if (!data?.run.running) return; const t = setInterval(load, 3000); return () => clearInterval(t) }, [data?.run.running])

  if (!data) return <p className="muted">讀取中…</p>
  const { recipe, items, run } = data
  const done = items.filter((x) => x.status === 'ready').length
  const missing = items.length - done

  const makeMissing = async () => {
    const r = await api('/stickers/all', { body: { which: 'unfinished' } })
    setMsg(r.ok ? '' : r.error)
    load()
  }
  const makeOne = async (it: Item, mode: 'reproduce' | 'new') => {
    const r = await api('/stickers/one', { body: { id: it.id, mode } })
    setMsg(r.ok ? '' : r.error)
    load()
  }
  const stop = async () => { await api('/stickers/stop', { body: {} }); load() }

  return <>
    <div className="card" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <h3 style={{ margin: '0 0 4px' }}>貼圖　{done} / {items.length} 張完成</h3>
        {missing > 0
          ? <p className="muted" style={{ margin: 0 }}>還有 {missing} 張沒做。</p>
          : <p className="muted" style={{ margin: 0 }}>40 張都做好了。</p>}
        {!recipe.referenceOk && <p style={{ color: '#b04', margin: '6px 0 0' }}>找不到參考照片，先把 {recipe.reference} 放進 我的檔案／4_做好的作品／TRACE角色素材。</p>}
      </div>
      {run.running
        ? <div className="row" style={{ gap: 10, alignItems: 'center' }}>
            <span className="muted">正在做第 {Math.min(run.done + 1, run.total)} / {run.total} 張…</span>
            <button className="btn ghost" onClick={stop}>停止</button>
          </div>
        : missing > 0 && <button className="btn" disabled={!recipe.referenceOk} onClick={makeMissing}>把還沒做的做完（{missing} 張）</button>}
      {(msg || (!run.running && run.error)) && <p style={{ color: '#b04', margin: 0, width: '100%' }}>{msg || run.error}</p>}
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12 }}>
      {items.map((it) => <div key={it.id} className="card" style={{ padding: 10 }}>
        <div style={{ aspectRatio: '1 / 1', background: 'repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 50% / 16px 16px', borderRadius: 8, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
          {it.status === 'ready'
            ? <img src={`/stickers/${it.id}.png?v=${it.seed ?? 'legacy'}`} alt={`${it.id} ${it.name}`} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            : <button className="btn small" disabled={run.running || !recipe.referenceOk} onClick={() => makeOne(it, 'new')}>{it.status === 'running' ? '做中…' : '做這張'}</button>}
        </div>
        <div style={{ marginTop: 6 }}>
          <b>{it.id} {it.name}</b>
          <div className="muted" style={{ fontSize: 12 }}>{it.source}</div>
          {it.stale && <div style={{ fontSize: 12, color: '#a60' }}>配方改過了，建議重做</div>}
          {it.error && <div style={{ fontSize: 12, color: '#b04' }}>{it.error}</div>}
        </div>
        {it.status === 'ready' && <div className="row" style={{ marginTop: 6, gap: 6 }}>
          <button className="btn small ghost" disabled={run.running || !recipe.referenceOk} onClick={() => makeOne(it, 'new')}>重做這張</button>
        </div>}
        <details style={{ marginTop: 6 }}>
          <summary className="muted" style={{ fontSize: 12 }}>提示詞</summary>
          <textarea readOnly value={it.prompt} rows={4} style={{ width: '100%', fontSize: 12 }} />
        </details>
      </div>)}
    </div>

    <details style={{ marginTop: 16 }}>
      <summary className="muted">配方（一般不用看）</summary>
      <textarea readOnly value={recipe.opening} rows={5} style={{ width: '100%', marginTop: 6 }} />
    </details>
  </>
}
