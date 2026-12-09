// 貼圖: each set (第一彈, 第二彈…) is one cover. Open it to see its stickers. A new set is made by ticking pictures,
// which are put together in their own folder. How they were made is on the 做法 page, not on the pictures.
import { useEffect, useState } from 'react'
import { api } from './api'
import type { Archive } from './archive'
import { HowButton } from './worknotes'
import { Popup } from './popup'
import './workpage.css'

type Item = { id: string; name: string; group: string; custom?: boolean; action?: string; meaning?: string | null; mood?: string; source?: string; at: string; seed: number | null; status: 'todo' | 'running' | 'ready' | 'error'; error: string }
type Data = {
  recipe: { opening: string; reference: string; referenceOk: boolean; character: string }
  character: string
  characters: { id: string; name: string; referenceOk: boolean }[]
  items: Item[]
  run: { running: boolean; char: string; total: number; done: number; current: string; queue?: string[]; error: string }
}
const SET = /^TRACE貼圖第(.+)彈$/
const archiveUrl = (p: string) => `/archive/${p.split('/').map(encodeURIComponent).join('/')}`
const picUrl = (char: string, it: Item) => `/stickers/${char === 'trace' ? '' : char + '__'}${it.id}.png?v=${it.seed ?? 'legacy'}-${it.at}`
const nameOf = (file: string) => file.replace(/\.\w+$/, '').replace(/^\d+_/, '')

// what a meme means, for its tooltip and (for one- or two-character names like 淹、挺) a short note beside it.
// The meaning is shown only when it is written in the list; an unconfirmed one falls back to the mood, never a guess.
const shortHint = (it: Item) => ((it.meaning || it.mood || '').split(/[、，,]/).find((p) => p.trim() && p.trim() !== it.name) || '').trim().slice(0, 6)
const hintOf = (it: Item) => [it.meaning ? `意思：${it.meaning}` : '意思：未確認', it.mood && `情緒：${it.mood}`, it.action && `動作：${it.action}`, it.source && `來源：${it.source}`].filter(Boolean).join(String.fromCharCode(10))

export function StickerWorkshop() {
  const [data, setData] = useState<Data | null>(null)
  const [archive, setArchive] = useState<Archive | null>(null)
  const [view, setView] = useState('') // '' = all sets, 'new' = ticking a new one, else the folder name of a set
  const [char, setChar] = useState('trace') // which character the factory draws
  const [want, setWant] = useState<string[]>([]) // the memes chosen for this batch
  const [skip, setSkip] = useState<string[]>([]) // finished ones left out of the set
  const [mine, setMine] = useState({ name: '', action: '', mood: '', expression: '', meaning: '' })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [one, setOne] = useState('') // the sticker of the open set that is being looked at
  const [name, setName] = useState('')
  const [oneMsg, setOneMsg] = useState('')
  const load = () => api<Data>('/stickers?char=' + char).then(setData).catch(() => {})
  const loadSets = () => api<Archive>('/archive').then(setArchive).catch(() => {})
  useEffect(() => { load() }, [char]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loadSets() }, [])
  // while pictures are being made, look again every 3 seconds so the grid fills in
  useEffect(() => { if (!data?.run.running) return; const t = setInterval(load, 3000); return () => clearInterval(t) }, [data?.run.running, char]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <p className="muted">讀取中…</p>
  const { recipe, items, run } = data
  const wanted = items.filter((x) => want.includes(x.id))
  const todo = wanted.filter((x) => x.status !== 'ready')
  const picked = wanted.filter((x) => x.status === 'ready' && !skip.includes(x.id)).map((x) => x.id)
  const mineBusy = run.running && run.char !== char // another character is being drawn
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
  const toggle = (id: string) => setWant((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id])
  const toggleSkip = (id: string) => setSkip((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id])
  const addMine = async () => {
    const r = await api<{ ok: boolean; error?: string; id?: string }>('/stickers/custom', { body: mine })
    if (!r.ok) return setMsg(r.error || '沒有加進去。')
    setMine({ name: '', action: '', mood: '', expression: '', meaning: '' }); setMsg(''); await load(); setWant((w) => [...w, r.id!])
  }
  const dropMine = async (it: Item) => {
    if (!confirm(`要刪掉自己的梗「${it.name}」嗎？（已經畫好的圖也會一起刪掉）`)) return
    const r = await api('/stickers/custom/remove', { body: { id: it.id } }); setMsg(r.ok ? '' : r.error); setWant((w) => w.filter((x) => x !== it.id)); load()
  }
  const makeSet = async () => {
    setBusy(true); setMsg('整理中…')
    const r = await api<{ ok: boolean; error?: string; dir?: string; failed?: string[] }>('/stickers/pack', { body: { char, ids: picked } })
    setBusy(false)
    if (!r.ok) return setMsg(r.error || '沒有做成。')
    await loadSets()
    setWant([]); setSkip([]); setView(r.dir!.split(/[\\/]/).pop()!)
    setMsg(r.failed?.length ? `有 ${r.failed.length} 張沒放進去。` : '')
  }
  const reveal = async (p: string) => { const r = await api('/archive/reveal', { body: { path: p } }); setMsg(r.ok ? '' : r.error) }
  const exportMd = async () => {
    const r = await api<{ ok: boolean; markdown: string }>('/stickers/export?char=' + char)
    const url = URL.createObjectURL(new Blob([r.markdown], { type: 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = `TRACE貼圖配方_${recipe.character}.md`; a.click()
    URL.revokeObjectURL(url)
  }
  const recipePage = <div className="wp">
    <section className="wp-section"><h4>固定開頭（{recipe.character}）<small>每張都一樣，角色才不會跑掉</small></h4><div className="wp-prompt"><pre>{recipe.opening}</pre></div></section>
    <div className="wp-actions"><button type="button" className="btn small" onClick={exportMd}>下載完整配方（每張的提示詞）</button></div>
  </div>

  return <>
    <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      {view ? <button className="btn small ghost" onClick={() => { setView(''); setMsg('') }}>‹ 回全部</button> : <b>貼圖</b>}
      <span style={{ flex: 1 }}>{open ? <b>{open.title}</b> : view === 'new' ? <b>貼圖工廠</b> : null}</span>
      {open ? <><HowButton key={open.name} k={'dir:' + open.name} title={open.title}>{recipePage}</HowButton>
        <button className="btn small ghost" onClick={() => reveal(open.pics[0].path)}>打開資料夾</button></>
        : <HowButton key="all" k="sticker:all" title="貼圖">{recipePage}</HowButton>}
    </div>
    {msg && <p className="hint">{msg}</p>}

    {!view && <div className="covers">
      {sets.map((x) => <button type="button" key={x.name} className="cover" onClick={() => { setView(x.name); setMsg('') }}>
        <img src={archiveUrl(x.cover || x.pics[0].path)} alt="" /><b>{x.title}</b><small>{x.pics.length} 張</small></button>)}
      <button type="button" className="cover add" onClick={() => { setView('new'); setWant([]); setSkip([]); setMsg('') }}><b>＋ 進貼圖工廠</b><small>選角色、選梗，看它一張張做出來</small></button>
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
      <div className="field">1　選角色
        <div className="chips">{data.characters.map((c) => <button key={c.id} type="button" className={'chip pickable' + (c.id === char ? ' on' : '')} onClick={() => { if (c.id !== char) { setChar(c.id); setWant([]); setSkip([]); setMsg('') } }} disabled={run.running && c.id !== char}>{c.name}{c.referenceOk ? '' : '（找不到參考圖）'}</button>)}</div>
      </div>
      {!recipe.referenceOk && <p className="err">找不到參考照片，先把 {recipe.reference} 放進 我的檔案。</p>}
      <div className="field">2　選要做的梗（點一下選取，再點取消）
        <div className="row" style={{ gap: 8, alignItems: 'center', marginTop: 4 }}><small className="hint">已選 {want.length} / {items.length}</small>
          <button type="button" className="link" style={{ fontSize: 12 }} onClick={() => setWant(want.length === items.length ? [] : items.map((x) => x.id))}>{want.length === items.length ? '全部取消' : '全選'}</button></div>
        <div className="chips">{items.map((it) => <span key={it.id} className={'chip pickable' + (want.includes(it.id) ? ' on' : '')} style={{ display: 'inline-flex', gap: 4 }}>
          <button type="button" className="link" onClick={() => toggle(it.id)} aria-pressed={want.includes(it.id)} title={hintOf(it)}>{want.includes(it.id) ? '✓ ' : ''}{it.name}{it.name.length <= 2 && shortHint(it) ? <small className="muted">（{shortHint(it)}）</small> : null}{it.status === 'ready' ? <small className="chip ok" style={{ marginLeft: 4, padding: '0 6px' }}>已畫</small> : null}</button>
          {it.custom && <button type="button" className="link danger" aria-label={`刪掉 ${it.name}`} onClick={() => dropMine(it)}>×</button>}</span>)}</div>
        <small className="hint">「已畫」代表這個角色已經畫過這個梗。滑鼠停在梗上面，可以看它的意思。</small>
      </div>
      <details className="field"><summary className="link">＋ 加我自己的梗（寫一個名字和一個動作就可以）</summary>
        <div className="row wrap" style={{ gap: 8, marginTop: 6 }}>
          <input placeholder="梗的名字，例如：下班" maxLength={20} value={mine.name} onChange={(e) => setMine({ ...mine, name: e.target.value })} />
          <input placeholder="動作，例如：雙手舉高大喊" maxLength={160} value={mine.action} onChange={(e) => setMine({ ...mine, action: e.target.value })} />
          <input placeholder="表情（可以不填）" maxLength={60} value={mine.expression} onChange={(e) => setMine({ ...mine, expression: e.target.value })} />
          <input placeholder="情緒（可以不填）" maxLength={60} value={mine.mood} onChange={(e) => setMine({ ...mine, mood: e.target.value })} />
          <button type="button" className="btn small" onClick={addMine}>加進來</button></div>
        <small className="hint">不知道意思的梗不用寫意思，提示詞就不會寫（不會亂猜）。</small>
      </details>
      <div className="field">3　貼圖工廠
        <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' }}>
          {run.running ? <><span className="muted">{run.char === char ? `已完成 ${run.done} / ${run.total}，正在畫「${items.find((x) => x.id === run.current)?.name || '…'}」` : '另一個角色正在畫，請等它完成或按停止。'}</span><button className="btn small ghost" onClick={() => act('/stickers/stop', {})}>停止</button></>
            : <button className="btn" disabled={!todo.length || !recipe.referenceOk || mineBusy} onClick={() => act('/stickers/all', { char, which: 'unfinished', ids: todo.map((x) => x.id) })}>{todo.length ? `開始做（${todo.length} 張）` : wanted.length ? '選的都畫好了' : '先選幾個梗'}</button>}
          <button className="btn" disabled={!picked.length || busy || run.running} onClick={makeSet}>收成一彈（{picked.length} 張）</button>
          {!run.running && run.error && <span className="err">{run.error}</span>}
        </div>
        {!wanted.length ? <p className="hint">選了梗之後，這裡會出現每一張的進度：完成的馬上顯示，畫中的會標出來，後面的排隊。</p>
          : <div className="covers">{wanted.map((it) => {
            const queued = run.running && run.char === char && !!run.queue && run.queue.includes(it.id) && it.status !== 'ready' && it.id !== run.current
            return it.status === 'ready'
              ? <div key={it.id} style={{ display: 'grid', justifyItems: 'center', alignContent: 'start' }}>
                  <button type="button" className={'cover' + (skip.includes(it.id) ? '' : ' on')} aria-pressed={!skip.includes(it.id)} onClick={() => toggleSkip(it.id)} style={{ width: '100%' }}>
                    <img src={picUrl(char, it)} alt="" loading="lazy" /><small>{skip.includes(it.id) ? '' : '✓ '}{it.name}</small></button>
                  <button type="button" className="link" style={{ fontSize: 12 }} disabled={run.running || !recipe.referenceOk} onClick={() => act('/stickers/one', { char, id: it.id, mode: 'new' })}>重畫</button>
                </div>
              : <div key={it.id} className="cover add"><small>{it.name}</small>
                  <b style={{ fontSize: 13 }}>{it.status === 'running' || it.id === run.current ? '畫畫中…' : queued ? '排隊中' : it.status === 'error' ? '沒做成' : '還沒畫'}</b>
                  {!run.running && <button type="button" className="btn small ghost" disabled={!recipe.referenceOk} onClick={() => act('/stickers/one', { char, id: it.id, mode: 'reproduce' })}>只畫這張</button>}
                  {it.error && <small className="err">{it.error}</small>}</div>
          })}</div>}
        <small className="hint">畫好的貼圖打勾就會放進這一彈，不想放的點一下取消。每張會用一次本機生圖，一次畫一張。</small>
      </div>
    </>}
  </>
}
