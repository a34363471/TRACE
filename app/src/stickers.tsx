// 貼圖: each set (第一彈, 第二彈…) is one cover. Open it to see its stickers. A new set is made by ticking pictures,
// which are put together in their own folder. How they were made is on the 做法 page, not on the pictures.
import { useEffect, useState } from 'react'
import { api } from './api'
import type { Archive } from './archive'
import { HowButton } from './worknotes'
import './workpage.css'

type Item = { id: string; name: string; at: string; seed: number | null; status: 'todo' | 'running' | 'ready' | 'error'; error: string }
type Data = {
  recipe: { opening: string; reference: string; referenceOk: boolean }
  items: Item[]
  run: { running: boolean; total: number; done: number; error: string }
}
const SET = /^TRACE貼圖第(.+)彈$/
const archiveUrl = (p: string) => `/archive/${p.split('/').map(encodeURIComponent).join('/')}`
const picUrl = (it: Item) => `/stickers/${it.id}.png?v=${it.seed ?? 'legacy'}-${it.at}`
const nameOf = (file: string) => file.replace(/\.\w+$/, '').replace(/^\d+_/, '')

export function StickerWorkshop() {
  const [data, setData] = useState<Data | null>(null)
  const [archive, setArchive] = useState<Archive | null>(null)
  const [view, setView] = useState('') // '' = all sets, 'new' = ticking a new one, else the folder name of a set
  const [picked, setPicked] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => api<Data>('/stickers').then(setData).catch(() => {})
  const loadSets = () => api<Archive>('/archive').then(setArchive).catch(() => {})
  useEffect(() => { load(); loadSets() }, [])
  // while pictures are being made, look again every 3 seconds so the grid fills in
  useEffect(() => { if (!data?.run.running) return; const t = setInterval(load, 3000); return () => clearInterval(t) }, [data?.run.running])

  if (!data) return <p className="muted">讀取中…</p>
  const { recipe, items, run } = data
  const missing = items.filter((x) => x.status !== 'ready').length
  const sets = (archive?.groups || []).filter((g) => SET.test(g.name))
    .map((g) => ({ name: g.name, title: `第${SET.exec(g.name)![1]}彈`, pics: g.files.filter((f) => f.kind === 'image').sort((a, b) => a.name.localeCompare(b.name)) }))
    .filter((x) => x.pics.length).sort((a, b) => a.pics[0].path.localeCompare(b.pics[0].path, 'zh-Hant'))
  const open = sets.find((x) => x.name === view)

  const act = async (path: string, body: object) => { const r = await api(path, { body }); setMsg(r.ok ? '' : r.error); load() }
  const toggle = (id: string) => setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id])
  const makeSet = async () => {
    setBusy(true); setMsg('整理中…')
    const r = await api<{ ok: boolean; error?: string; dir?: string; failed?: string[] }>('/stickers/pack', { body: { ids: picked } })
    setBusy(false)
    if (!r.ok) return setMsg(r.error || '沒有做成。')
    await loadSets()
    setPicked([]); setView(r.dir!.split(/[\\/]/).pop()!)
    setMsg(r.failed?.length ? `有 ${r.failed.length} 張沒放進去。` : '')
  }
  const reveal = async (p: string) => { const r = await api('/archive/reveal', { body: { path: p } }); setMsg(r.ok ? '' : r.error) }
  const exportMd = async () => {
    const r = await api<{ ok: boolean; markdown: string }>('/stickers/export')
    const url = URL.createObjectURL(new Blob([r.markdown], { type: 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = 'TRACE貼圖配方.md'; a.click()
    URL.revokeObjectURL(url)
  }
  const recipePage = <div className="wp">
    <section className="wp-section"><h4>固定開頭<small>每張都一樣，角色才不會跑掉</small></h4><div className="wp-prompt"><pre>{recipe.opening}</pre></div></section>
    <div className="wp-actions"><button type="button" className="btn small" onClick={exportMd}>下載完整配方（每張的提示詞）</button></div>
  </div>

  return <>
    <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      {view ? <button className="btn small ghost" onClick={() => { setView(''); setMsg('') }}>‹ 回全部</button> : <b>貼圖</b>}
      <span style={{ flex: 1 }}>{open ? <b>{open.title}</b> : view === 'new' ? <b>勾選要放在一起的貼圖</b> : null}</span>
      {open ? <><HowButton key={open.name} k={'dir:' + open.name} title={open.title}>{recipePage}</HowButton>
        <button className="btn small ghost" onClick={() => reveal(open.pics[0].path)}>打開資料夾</button></>
        : <HowButton key="all" k="sticker:all" title="貼圖">{recipePage}</HowButton>}
    </div>
    {msg && <p className="hint">{msg}</p>}

    {!view && <div className="covers">
      {sets.map((x) => <button type="button" key={x.name} className="cover" onClick={() => { setView(x.name); setMsg('') }}>
        <img src={archiveUrl(x.pics[0].path)} alt="" /><b>{x.title}</b><small>{x.pics.length} 張</small></button>)}
      <button type="button" className="cover add" onClick={() => { setView('new'); setPicked([]); setMsg('') }}><b>＋ 做新的一彈</b><small>勾幾張，就整理成一組</small></button>
    </div>}

    {open && <div className="covers">{open.pics.map((f) => <a key={f.path} className="cover" href={archiveUrl(f.path) + '?download'} title="按一下下載">
      <img src={archiveUrl(f.path)} alt={nameOf(f.name)} loading="lazy" /><small>{nameOf(f.name)}</small></a>)}</div>}

    {view === 'new' && <>
      {!recipe.referenceOk && <p className="err">找不到參考照片，先把 {recipe.reference} 放進 我的檔案／4_做好的作品／TRACE角色素材。</p>}
      <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn" disabled={!picked.length || busy} onClick={makeSet}>做成一彈（已選 {picked.length} 張）</button>
        {run.running ? <><span className="muted">正在畫第 {Math.min(run.done + 1, run.total)} / {run.total} 張…</span><button className="btn small ghost" onClick={() => act('/stickers/stop', {})}>停止</button></>
          : missing > 0 && <button className="btn small ghost" disabled={!recipe.referenceOk} onClick={() => act('/stickers/all', { which: 'unfinished' })}>把還沒畫的畫完（{missing} 張）</button>}
        {!run.running && run.error && <span className="err">{run.error}</span>}
      </div>
      <div className="covers">{items.map((it) => it.status === 'ready'
        ? <div key={it.id} style={{ display: 'grid', justifyItems: 'center', alignContent: 'start' }}>
            <button type="button" className={'cover' + (picked.includes(it.id) ? ' on' : '')} aria-pressed={picked.includes(it.id)} onClick={() => toggle(it.id)} style={{ width: '100%' }}>
              <img src={picUrl(it)} alt="" loading="lazy" /><small>{picked.includes(it.id) ? '✓ ' : ''}{it.name}</small></button>
            <button type="button" className="link" style={{ fontSize: 12 }} disabled={run.running || !recipe.referenceOk} onClick={() => act('/stickers/one', { id: it.id, mode: 'new' })}>重畫</button>
          </div>
        : <div key={it.id} className="cover add"><small>{it.name}</small>
            <button type="button" className="btn small" disabled={run.running || !recipe.referenceOk} onClick={() => act('/stickers/one', { id: it.id, mode: 'reproduce' })}>{it.status === 'running' ? '畫畫中…' : '畫這張'}</button>
            {it.error && <small className="err">{it.error}</small>}</div>)}</div>
    </>}
  </>
}
