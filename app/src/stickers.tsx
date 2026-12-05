// 貼圖: the 40 LINE stickers of the TRACE character. One main button makes what is still missing;
// each card can make or redo its own picture, show the prompt to copy, and change its meme direction.
import { useEffect, useState } from 'react'
import { api } from './api'

type Item = {
  id: string; name: string; source: string
  meaning: string | null; meaningOk: boolean; mood: string; action: string; expression: string; edited: boolean
  prompt: string; status: 'todo' | 'running' | 'ready' | 'error'; seed: number | null; stale: boolean; legacy: boolean; error: string
}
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
  const stop = async () => { await api('/stickers/stop', { body: {} }); load() }
  const exportMd = async () => {
    const r = await api<{ ok: boolean; markdown: string }>('/stickers/export')
    const url = URL.createObjectURL(new Blob([r.markdown], { type: 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = 'TRACE貼圖配方.md'; a.click()
    URL.revokeObjectURL(url)
  }

  return <>
    <div className="card" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <h3 style={{ margin: '0 0 4px' }}>貼圖　{done} / {items.length} 張完成</h3>
        {missing > 0
          ? <p className="muted" style={{ margin: 0 }}>還有 {missing} 張沒做。做的時候，有記錄 seed 的張用原 seed，沒有記錄的用新 seed。</p>
          : <p className="muted" style={{ margin: 0 }}>40 張都做好了。想換某一張，到那張卡片上改方向再按「重做這張」。</p>}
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
      {items.map((it) => <StickerCard key={it.id} it={it} busy={run.running} ok={recipe.referenceOk} onChanged={load} onMsg={setMsg} />)}
    </div>

    <details style={{ marginTop: 16 }}>
      <summary className="muted">配方與匯出（可以自己照著做、或拿去別處量產）</summary>
      <p className="muted" style={{ fontSize: 13, margin: '8px 0' }}>
        配方 = 固定開頭（每張都一樣，保持角色不變）＋ 每張自己的梗方向（梗的意思、情緒、動作、表情）＋ 固定結尾。
        每張的提示詞和 seed 都記在 DATA_DIR／stickers／set.json。下面的 Markdown 檔把全部內容寫成一份說明。
      </p>
      <textarea readOnly value={recipe.opening} rows={5} style={{ width: '100%' }} />
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn ghost" onClick={exportMd}>下載配方說明（Markdown）</button>
      </div>
    </details>
  </>
}

function StickerCard({ it, busy, ok, onChanged, onMsg }: { it: Item; busy: boolean; ok: boolean; onChanged: () => void; onMsg: (s: string) => void }) {
  const [draft, setDraft] = useState({ meaning: it.meaning ?? '', mood: it.mood, action: it.action, expression: it.expression })
  const [copied, setCopied] = useState(false)
  useEffect(() => { setDraft({ meaning: it.meaning ?? '', mood: it.mood, action: it.action, expression: it.expression }) }, [it.meaning, it.mood, it.action, it.expression])

  // 'reproduce' = use this sticker's saved seed (new one if none); 'new' = redo with a new seed
  const make = async (mode: 'reproduce' | 'new') => {
    const r = await api('/stickers/one', { body: { id: it.id, mode } })
    onMsg(r.ok ? '' : r.error)
    onChanged()
  }
  const saveDirection = async (reset: boolean) => {
    const r = await api('/stickers/item', { body: reset ? { id: it.id, reset: true } : { id: it.id, ...draft } })
    onMsg(r.ok ? '' : r.error)
    onChanged()
  }
  const copy = async () => {
    await navigator.clipboard.writeText(it.prompt)
    setCopied(true); setTimeout(() => setCopied(false), 1500)
  }
  const dirty = draft.meaning !== (it.meaning ?? '') || draft.mood !== it.mood || draft.action !== it.action || draft.expression !== it.expression

  return <div className="card" style={{ padding: 10 }}>
    <div style={{ aspectRatio: '1 / 1', background: 'repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 50% / 16px 16px', borderRadius: 8, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
      {it.status === 'ready'
        ? <img src={`/stickers/${it.id}.png?v=${it.seed ?? 'legacy'}-${it.at}`} alt={`${it.id} ${it.name}`} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        : <button className="btn small" disabled={busy || !ok} onClick={() => make('reproduce')}>{it.status === 'running' ? '做中…' : '做這張'}</button>}
    </div>
    <div style={{ marginTop: 6 }}>
      <b>{it.id} {it.name}</b>
      <div className="muted" style={{ fontSize: 12 }}>{it.source}</div>
      <div style={{ fontSize: 12, marginTop: 2 }}>
        {it.meaningOk ? <>梗的意思：{it.meaning}</> : <span style={{ color: '#a60' }}>梗的意思：未確認（只照情緒、動作、表情畫）</span>}
      </div>
      {it.legacy && <div style={{ fontSize: 12, color: '#a60' }}>舊圖：做圖時沒記下提示詞和 seed，不能照原樣重現</div>}
      {it.stale && <div style={{ fontSize: 12, color: '#a60' }}>方向改過了，這張還是舊的，要按「重做這張」</div>}
      {it.error && <div style={{ fontSize: 12, color: '#b04' }}>{it.error}</div>}
    </div>
    {it.status === 'ready' && <div className="row" style={{ marginTop: 6, gap: 6 }}>
      <button className="btn small ghost" disabled={busy || !ok} onClick={() => make('new')}>重做這張</button>
    </div>}

    <details style={{ marginTop: 6 }}>
      <summary className="muted" style={{ fontSize: 12 }}>提示詞</summary>
      <textarea readOnly value={it.prompt} rows={5} style={{ width: '100%', fontSize: 12 }} />
      <button className="btn small ghost" onClick={copy} style={{ marginTop: 4 }}>{copied ? '已複製' : '複製提示詞'}</button>
    </details>

    <details style={{ marginTop: 6 }}>
      <summary className="muted" style={{ fontSize: 12 }}>改這張的梗方向{it.edited ? '（已改過）' : ''}</summary>
      <div style={{ display: 'grid', gap: 4, marginTop: 6 }}>
        <label style={{ fontSize: 12 }}>梗的意思（留空 = 未確認）
          <textarea value={draft.meaning} rows={2} onChange={(e) => setDraft({ ...draft, meaning: e.target.value })} style={{ width: '100%', fontSize: 12 }} />
        </label>
        <label style={{ fontSize: 12 }}>情緒
          <input value={draft.mood} onChange={(e) => setDraft({ ...draft, mood: e.target.value })} style={{ width: '100%', fontSize: 12 }} />
        </label>
        <label style={{ fontSize: 12 }}>動作
          <input value={draft.action} onChange={(e) => setDraft({ ...draft, action: e.target.value })} style={{ width: '100%', fontSize: 12 }} />
        </label>
        <label style={{ fontSize: 12 }}>表情
          <input value={draft.expression} onChange={(e) => setDraft({ ...draft, expression: e.target.value })} style={{ width: '100%', fontSize: 12 }} />
        </label>
      </div>
      <div className="row" style={{ marginTop: 6, gap: 6 }}>
        <button className="btn small" disabled={!dirty} onClick={() => saveDirection(false)}>存下來</button>
        {it.edited && <button className="btn small ghost" onClick={() => saveDirection(true)}>恢復預設</button>}
      </div>
    </details>
  </div>
}
