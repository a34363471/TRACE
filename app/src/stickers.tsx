// 貼圖: each set (第一彈, 第二彈…) is one cover. Open it to see its stickers. A new set is made by ticking pictures,
// which are put together in their own folder. How they were made is on the 做法 page, not on the pictures.
import { useEffect, useState } from 'react'
import { api } from './api'
import type { Archive } from './archive'
import { HowButton } from './worknotes'
import { Popup } from './popup'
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
  const [one, setOne] = useState('') // the sticker of the open set that is being looked at
  const [name, setName] = useState('')
  const [oneMsg, setOneMsg] = useState('')
  const load = () => api<Data>('/stickers').then(setData).catch(() => {})
  const loadSets = () => api<Archive>('/archive').then(setArchive).catch(() => {})
  useEffect(() => { load(); loadSets() }, [])
  // while pictures are being made, look again every 3 seconds so the grid fills in
  useEffect(() => { if (!data?.run.running) return; const t = setInterval(load, 3000); return () => clearInterval(t) }, [data?.run.running])

  if (!data) return <p className="muted">讀取中…</p>
  const { recipe, items, run } = data
  const missing = items.filter((x) => x.status !== 'ready').length
  const sets = (archive?.groups || []).filter((g) => SET.test(g.name))
    .map((g) => ({ name: g.name, title: `第${SET.exec(g.name)![1]}彈`, cover: g.cover, pics: g.files.filter((f) => f.kind === 'image').sort((a, b) => a.name.localeCompare(b.name)) }))
    .filter((x) => x.pics.length).sort((a, b) => a.pics[0].path.localeCompare(b.pics[0].path, 'zh-Hant'))
  const open = sets.find((x) => x.name === view)

  const shown = open?.pics.find((f) => f.path === one)
  const look = (p: string) => { setOne(p); setName(nameOf(p.split('/').pop()!)); setOneMsg('') }
  const edit = async (action: 'cover' | 'rename', anyway = false): Promise<void> => {
    setOneMsg(action === 'rename' ? '換字中…' : '')
    const r = await api<{ ok: boolean; error?: string; path?: string; redrawn?: boolean }>('/stickers/set', { body: { path: one, action, name, anyway } })
    if (r.redrawn && confirm(`${r.error}\n要照改嗎？`)) return edit(action, true)
    if (!r.ok) return setOneMsg(r.error || '沒有改成。')
    await loadSets()
    setOne(r.path!); setOneMsg(action === 'cover' ? '設成封面了。' : '名字改好了。')
  }
  const remove = async () => {
    if (!confirm(`要把「${name}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return
    const r = await api('/archive/recycle', { body: { path: one } })
    if (!r.ok) return setOneMsg(r.error)
    if (open!.pics.length === 1) setView('')
    setOne(''); await loadSets()
  }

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
        <img src={archiveUrl(x.cover || x.pics[0].path)} alt="" /><b>{x.title}</b><small>{x.pics.length} 張</small></button>)}
      <button type="button" className="cover add" onClick={() => { setView('new'); setPicked([]); setMsg('') }}><b>＋ 做新的一彈</b><small>勾幾張，就整理成一組</small></button>
    </div>}

    {open && <>
      <p className="hint">點一張貼圖，可以改名字、設成封面或刪除。</p>
      <div className="covers">{open.pics.map((f) => <button type="button" key={f.path} className="cover" onClick={() => look(f.path)}>
        <img src={archiveUrl(f.path)} alt={nameOf(f.name)} loading="lazy" />{f.path === (open.cover || open.pics[0].path) && <span className="badge">封面</span>}<small>{nameOf(f.name)}</small></button>)}</div>
    </>}
    {shown && <Popup title={nameOf(shown.name)} onClose={() => setOne('')}>
      <img className="pop-pic" src={archiveUrl(shown.path)} alt={nameOf(shown.name)} />
      <div className="row"><input type="text" aria-label="貼圖名字" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        <button type="button" className="btn small" disabled={!name.trim() || name.trim() === nameOf(shown.name)} onClick={() => edit('rename')}>改名字</button></div>
      <div className="row"><button type="button" className="btn small" disabled={shown.path === (open!.cover || open!.pics[0].path)} onClick={() => edit('cover')}>{shown.path === (open!.cover || open!.pics[0].path) ? '現在的封面' : '設成封面'}</button>
        <a className="btn small ghost" href={archiveUrl(shown.path) + '?download'}>下載</a>
        <button type="button" className="link danger" onClick={remove}>丟到回收筒</button></div>
      {oneMsg && <p className="hint">{oneMsg}</p>}
    </Popup>}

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
