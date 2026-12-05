// 貼圖工作台: the 40 LINE stickers of the TRACE character. Shows the recipe, each sticker's full prompt, its seed,
// and makes the set again with one button (the same seeds reproduce the same pictures).
import { useEffect, useState } from 'react'
import { api } from './api'

type Item = { id: string; name: string; source: string; action: string; prompt: string; status: 'todo' | 'running' | 'ready' | 'error'; seed: number | null; stale: boolean; error: string; legacy?: boolean }
type Data = {
  recipe: { version: string; size: string; pixels: number; steps: number; cutout: { tol: number; shadowTol: number }; opening: string; openingHash: string; noScene: string; reference: string; referenceOk: boolean }
  items: Item[]
  run: { running: boolean; mode: string; total: number; done: number; current: string; error: string }
}

const STATUS: Record<Item['status'], string> = { todo: '還沒做', running: '做中', ready: '完成', error: '失敗' }

export function StickerWorkshop() {
  const [data, setData] = useState<Data | null>(null)
  const [msg, setMsg] = useState('')
  const load = () => api<Data>('/stickers').then(setData).catch(() => {})
  useEffect(() => { load() }, [])
  // while a run is going, look again every 3 seconds (so the grid fills in)
  useEffect(() => { if (!data?.run.running) return; const t = setInterval(load, 3000); return () => clearInterval(t) }, [data?.run.running])

  if (!data) return <p className="muted">讀取中…</p>
  const { recipe, items, run } = data
  const done = items.filter((x) => x.status === 'ready').length
  const copy = (t: string) => { navigator.clipboard?.writeText(t); setMsg('已複製') }

  const one = async (it: Item, mode: 'reproduce' | 'new') => {
    const r = await api('/stickers/one', { body: { id: it.id, mode } })
    if (!r.ok) setMsg(r.error)
    load()
  }
  const all = async (mode: 'reproduce' | 'new', which: 'unfinished' | 'all') => {
    const r = await api('/stickers/all', { body: { mode, which } })
    setMsg(r.ok ? `開始做 ${r.total} 張，一張一張做。` : r.error)
    load()
  }
  const stop = async () => { await api('/stickers/stop', { body: {} }); load() }

  return <>
    <div className="card" style={{ marginBottom: 12 }}>
      <h3 style={{ margin: '0 0 6px' }}>貼圖工作台　{done} / {items.length} 張完成</h3>
      <p className="muted" style={{ margin: '0 0 10px' }}>
        配方 {recipe.version}・{recipe.pixels} 像素・{recipe.steps} 步・參考照片{' '}
        {recipe.referenceOk ? <b>✓ {recipe.reference}</b> : <b style={{ color: '#b04' }}>✗ 找不到 {recipe.reference}（放在 我的檔案/4_做好的作品/TRACE角色素材/）</b>}
      </p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="btn" disabled={run.running || !recipe.referenceOk} onClick={() => all('reproduce', 'unfinished')}>做還沒完成的（用原 seed）</button>
        <button className="btn ghost" disabled={run.running || !recipe.referenceOk} onClick={() => all('reproduce', 'all')}>全部重現（用原 seed）</button>
        <button className="btn ghost" disabled={run.running || !recipe.referenceOk} onClick={() => all('new', 'all')}>全部重做（換新 seed）</button>
        {run.running && <button className="btn ghost" onClick={stop}>停止</button>}
      </div>
      {run.running && <p className="muted" style={{ margin: '8px 0 0' }}>做第 {Math.min(run.done + 1, run.total)} / {run.total} 張{run.current ? `（${run.current}）` : ''}…</p>}
      {!run.running && run.error && <p style={{ color: '#b04', margin: '8px 0 0' }}>{run.error}</p>}
      {msg && <p className="muted" style={{ margin: '8px 0 0' }}>{msg}</p>}
    </div>

    <details className="card" style={{ marginBottom: 12 }}>
      <summary><b>配方（每張都用這一套）</b>　開頭 #{recipe.openingHash}</summary>
      <p className="muted">固定開頭（角色、畫風、構圖；改它會讓所有張數的配方改變，請先想清楚）</p>
      <textarea readOnly value={recipe.opening} rows={6} style={{ width: '100%' }} />
      <div className="row" style={{ gap: 8, marginTop: 6 }}>
        <button className="btn ghost small" onClick={() => copy(recipe.opening)}>複製開頭</button>
        <span className="muted">去背：容差 {recipe.cutout.tol}，陰影容差 {recipe.cutout.shadowTol}；不要場景：{recipe.noScene}</span>
      </div>
    </details>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
      {items.map((it) => {
        return <div key={it.id} className="card" style={{ padding: 10 }}>
          <div style={{ aspectRatio: '1 / 1', background: 'repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 50% / 16px 16px', borderRadius: 8, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
            {it.status === 'ready'
              ? <img src={`/stickers/${it.id}.png?v=${it.at || ''}`} alt={`${it.id} ${it.name}`} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              : <span className="muted">{STATUS[it.status]}</span>}
          </div>
          <div style={{ marginTop: 6 }}>
            <b>{it.id} {it.name}</b>
            <div className="muted" style={{ fontSize: 12 }}>來源：{it.source}</div>
            <div style={{ fontSize: 13 }}>動作：{it.action}</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              {STATUS[it.status]}{it.stale ? '・配方已變，建議重做' : ''}{it.legacy ? '・舊圖（seed 未記錄）' : ''}
              {it.seed !== null ? `・seed ${it.seed}` : ''}
            </div>
            {it.error && <div style={{ color: '#b04', fontSize: 12 }}>{it.error}</div>}
          </div>
          <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
            <button className="btn small" disabled={run.running || !recipe.referenceOk} onClick={() => one(it, 'reproduce')} title={it.seed === null ? '沒有記錄 seed，會等同重做' : '用原 seed 再做一次'}>用原 seed 重現</button>
            <button className="btn small ghost" disabled={run.running || !recipe.referenceOk} onClick={() => one(it, 'new')}>重做</button>
            <button className="btn small ghost" onClick={() => copy(it.prompt)}>複製提示詞</button>
          </div>
          <details style={{ marginTop: 6 }}>
            <summary className="muted" style={{ fontSize: 12 }}>看完整提示詞</summary>
            <textarea readOnly value={it.prompt} rows={5} style={{ width: '100%', fontSize: 12 }} />
          </details>
        </div>
      })}
    </div>
  </>
}
