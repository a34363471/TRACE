// 貼圖: the 40 LINE stickers of the TRACE character. One main button makes what is still missing;
// each card can make or redo its own picture, show the prompt to copy, and change its meme direction.
import { useEffect, useState } from 'react'
import { api } from './api'
import { WorkPage } from './workpage'

type Item = {
  id: string; name: string; source: string; group: string; at: string
  meaning: string | null; meaningOk: boolean; mood: string; action: string; expression: string; edited: boolean
  prompt: string; madePrompt: string; status: 'todo' | 'running' | 'ready' | 'error'; seed: number | null; stale: boolean; legacy: boolean; error: string
}
type Data = {
  recipe: { version: string; opening: string; noScene: string; reference: string; referenceOk: boolean }
  items: Item[]
  run: { running: boolean; mode: string; total: number; done: number; current: string; error: string }
}

export function StickerWorkshop() {
  const [data, setData] = useState<Data | null>(null)
  const [msg, setMsg] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const [group, setGroup] = useState('全部')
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
  // 貼圖包: pick any finished stickers (a pack is not fixed at 40) and export them with the meme name on each
  const readyIds = items.filter((x) => x.status === 'ready').map((x) => x.id)
  const chosen = readyIds.filter((id) => picked.includes(id))
  const toggle = (id: string) => setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id])
  const exportPack = async () => {
    const r = await api<{ ok: boolean; error?: string; made?: string[]; skipped?: string[]; failed?: string[]; dir?: string }>('/stickers/pack', { body: { ids: chosen } })
    if (!r.ok) return setMsg(r.error || '沒有輸出。')
    setMsg(`輸出了 ${r.made?.length ?? 0} 張到 ${r.dir}${r.failed?.length ? `（${r.failed.length} 張失敗）` : ''}`)
  }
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

    <div className="row" style={{ marginBottom: 10, gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <span className="muted">貼圖包：已選 {chosen.length} 張（不一定要 40 張）</span>
      <button className="btn small ghost" disabled={!readyIds.length} onClick={() => setPicked(readyIds)}>全選已做好的</button>
      <button className="btn small ghost" disabled={!chosen.length} onClick={() => setPicked([])}>全部取消</button>
      <button className="btn small" disabled={!chosen.length} onClick={exportPack}>輸出選取的貼圖（{chosen.length} 張）</button>
      <span className="muted" style={{ fontSize: 12 }}>輸出到 我的檔案／4_做好的作品／TRACE貼圖第一彈，每張下方加上梗名。</span>
    </div>
    <div className="row" style={{ marginBottom: 10, gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
      <span className="muted">分類：</span>
      {['全部', ...Array.from(new Set(items.map((x) => x.group)))].map((g) => <button key={g} className={'btn small' + (group === g ? '' : ' ghost')} onClick={() => setGroup(g)}>
        {g}{g === '全部' ? `（${items.length}）` : `（${items.filter((x) => x.group === g).length}）`}</button>)}
    </div>
    {openId && items.find((x) => x.id === openId) && <StickerWork it={items.find((x) => x.id === openId)!} />}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12 }}>
      {items.filter((it) => group === '全部' || it.group === group).map((it) => <StickerCard key={it.id} it={it} busy={run.running} ok={recipe.referenceOk} onChanged={load} onMsg={setMsg} picked={picked.includes(it.id)} onPick={() => toggle(it.id)} onOpen={() => setOpenId(openId === it.id ? null : it.id)} />)}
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

/** A sticker's own work page: its meme meaning, its three parts, the prompt it was drawn with and its seed. */
function StickerWork({ it }: { it: Item }) {
  return <WorkPage
    title={`${it.id} ${it.name}`}
    chips={[`分類：${it.group}`, it.source, it.status === 'ready' ? '已做好' : '還沒做', it.legacy ? '舊圖' : '']}
    media={it.status === 'ready' ? <img src={`/stickers/${it.id}.png?v=${it.seed ?? 'legacy'}-${it.at}`} alt={`${it.id} ${it.name}`} /> : undefined}
    note={it.legacy ? '舊圖：做的時候沒有記下提示詞和 seed，不能照原樣重現。' : undefined}
    steps={[
      { key: 'm', no: '1', title: '梗的意思', text: it.meaningOk ? it.meaning ?? '' : '未確認（只照情緒、動作、表情畫，不寫成事實）' },
      { key: 'd', no: '2', title: '情緒、動作、表情', text: `情緒：${it.mood}　動作：${it.action}　表情：${it.expression}` },
      { key: 'p', no: '3', title: '畫成貼圖', text: it.legacy ? '舊圖，當時的做法沒有記下。' : it.madePrompt ? '照當時記下的提示詞和 seed 畫的。' : '還沒有做過。', tags: [it.seed != null ? `seed ${it.seed}` : 'seed 沒有記錄'] },
    ]}
    prompts={[{ label: it.madePrompt ? '當初做這張用的提示詞' : '目前的提示詞', note: it.madePrompt ? undefined : '這是現在的設定，舊圖當初用的不一定是這個。', text: it.madePrompt || it.prompt }]}
    facts={[['來源', it.source], ['分類', it.group], ['梗的意思', it.meaningOk ? it.meaning ?? '' : '未確認'], ['情緒', it.mood], ['動作', it.action], ['表情', it.expression]]}
  />
}

function StickerCard({ it, busy, ok, onChanged, onMsg, picked, onPick, onOpen }: { it: Item; busy: boolean; ok: boolean; onChanged: () => void; onMsg: (s: string) => void; picked: boolean; onPick: () => void; onOpen: () => void }) {
  const [draft, setDraft] = useState({ meaning: it.meaning ?? '', mood: it.mood, action: it.action, expression: it.expression })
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
  const dirty = draft.meaning !== (it.meaning ?? '') || draft.mood !== it.mood || draft.action !== it.action || draft.expression !== it.expression

  return <div className="card" style={{ padding: 10 }}>
    <div style={{ aspectRatio: '1 / 1', background: 'repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 50% / 16px 16px', borderRadius: 8, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
      {it.status === 'ready'
        ? <img src={`/stickers/${it.id}.png?v=${it.seed ?? 'legacy'}-${it.at}`} alt={`${it.id} ${it.name}`} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        : <button className="btn small" disabled={busy || !ok} onClick={() => make('reproduce')}>{it.status === 'running' ? '做中…' : '做這張'}</button>}
    </div>
    {it.status === 'ready' && <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, marginTop: 6 }}>
      <input type="checkbox" checked={picked} onChange={onPick} /> 放進貼圖包
    </label>}
    <div style={{ marginTop: 6 }}>
      <b>{it.id} {it.name}</b>
      <div className="muted" style={{ fontSize: 12 }}>分類：{it.group}・來源：{it.source}</div>
      <div style={{ fontSize: 12, marginTop: 2 }}>
        {it.meaningOk ? <>梗的意思：{it.meaning}</> : <span style={{ color: '#a60' }}>梗的意思：未確認（只照情緒、動作、表情畫）</span>}
      </div>
      {it.legacy && <div style={{ fontSize: 12, color: '#a60' }}>舊圖：做圖時沒記下提示詞和 seed，不能照原樣重現</div>}
      {it.stale && <div style={{ fontSize: 12, color: '#a60' }}>方向改過了，這張還是舊的，要按「重做這張」</div>}
      {it.error && <div style={{ fontSize: 12, color: '#b04' }}>{it.error}</div>}
    </div>
    {it.status === 'ready' && <div className="row" style={{ marginTop: 6, gap: 6 }}>
      <button className="btn small ghost" disabled={busy || !ok} onClick={() => make('new')}>重做這張</button>
      <button className="btn small ghost" onClick={onOpen}>作品頁</button>
    </div>}

    <details style={{ marginTop: 6 }}>
      <summary className="muted" style={{ fontSize: 12 }}>{it.madePrompt ? '當初做這張用的提示詞' : '目前的提示詞（這張是舊圖，當初的沒有記下）'}</summary>
      <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 12, lineHeight: 1.6, margin: '6px 0 0', maxHeight: 220, overflow: 'auto', userSelect: 'text' }}>{it.madePrompt || it.prompt}</pre>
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
