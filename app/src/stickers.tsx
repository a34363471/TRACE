// 貼圖工作室: pick a character on the shelf and see every sticker it has. A new sticker is written in your own words
// (what the character does; the expression and the words on it are optional). Characters of your own are one picture
// and a name. Ticked stickers become a set (第一彈, 第二彈…) in 我的檔案/4_做好的作品. Pictures are drawn on this PC.
// How they were made is on the 做法 page, not on the pictures.
import { useEffect, useState } from 'react'
import { api } from './api'
import type { Archive } from './archive'
import { HowButton } from './worknotes'
import { Popup } from './popup'
import { askFor, takeBack, type StickerIdea } from './handoff'
import './workpage.css'

type Item = { id: string; name: string; caption: string; group: string; custom?: boolean; own?: boolean; legacyPic?: boolean; action?: string; expression?: string; meaning?: string | null; mood?: string
  source?: string; at: string; seed: number | null; status: 'todo' | 'running' | 'ready' | 'error'; error: string; legacy?: boolean }
export type Chara = { id: string; name: string; builtin: boolean; look: string; style: string; styleFrom?: string; referenceOk: boolean; reference: string; count: number; last: string
  pics: { id: string; name: string; caption: string; at: string; seed: number | null }[] }
type Data = {
  recipe: { opening: string; reference: string; referenceOk: boolean; character: string }
  character: string
  characters: Chara[]
  items: Item[]
  run: { running: boolean; char: string; total: number; done: number; current: string; queue?: string[]; error: string }
}
const archiveUrl = (p: string) => `/archive/${p.split('/').map(encodeURIComponent).join('/')}`
export const stickerUrl = (char: string, id: string, v: string = '') => `/stickers/${char === 'trace' ? '' : char + '__'}${id}.png${v ? '?v=' + encodeURIComponent(v) : ''}`
const picUrl = (char: string, it: Item) => stickerUrl(char, it.id, `${it.seed ?? 'legacy'}-${it.at}`)
export const faceUrl = (c: Chara) => (c.pics[0] ? stickerUrl(c.id, c.pics[0].id, c.pics[0].at) : c.referenceOk ? `/stickers/ref-${c.id}` : '')
/** an older TRACE server (not restarted after an update) sends characters without pictures: fill the gaps */
const fixChara = (c: Partial<Chara> & { id: string; name: string }): Chara => ({ builtin: c.id === 'trace' || c.id === 'black', look: '', style: 'pixel', referenceOk: !!c.referenceOk, reference: '', count: 0, last: '', ...c, pics: Array.isArray(c.pics) ? c.pics : [] })
const RESTART = 'TRACE 剛更新過，請把 TRACE 關掉再重新打開，貼圖工作室才會用新版。'
const refUrl = (id: string, v = '') => `/stickers/ref-${id}${v ? '?v=' + v : ''}`
const nameOf = (file: string) => file.replace(/\.\w+$/, '').replace(/^\d+_/, '')
const prefixOf = (c: { id: string; name: string }) => (c.id === 'trace' ? 'TRACE' : c.name.replace(/[\\/:*?"<>|.\s]/g, '') || '角色')
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const shortDate = (iso: string) => { const d = new Date(iso); return iso && !isNaN(+d) ? `${d.getMonth() + 1}/${d.getDate()}` : '' }

const EMPTY = { action: '', expression: '', caption: '', pack: '' }

const readPicture = (f: File) => new Promise<string>((ok, bad) => {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return bad(new Error('圖片要是 PNG、JPG 或 WEBP。'))
  if (f.size > 3.5 * 1024 * 1024) return bad(new Error('圖片太大了（最多 3.5 MB），請換一張小一點的。'))
  const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => bad(new Error('讀不到這張圖。')); r.readAsDataURL(f)
})

export function StickerWorkshop() {
  const [char, setCharRaw] = useState(() => { try { return localStorage.getItem('sticker:char') || 'trace' } catch { return 'trace' } })
  const setChar = (id: string) => { setCharRaw(id); try { localStorage.setItem('sticker:char', id) } catch { /* private window */ } }
  const [data, setData] = useState<Data | null>(null)
  const [archive, setArchive] = useState<Archive | null>(null)
  const [panel, setPanel] = useState<'' | 'new' | 'chara' | 'edit'>('')
  const [filter, setFilter] = useState<'all' | 'ready' | 'other'>('all')
  const [form, setForm] = useState(EMPTY)
  const [picked, setPicked] = useState<string[]>([])
  const [openItem, setOpenItem] = useState('')
  const [openSet, setOpenSet] = useState('')
  const [onePath, setOnePath] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [old, setOld] = useState(false)
  const load = () => api<Data>('/stickers?char=' + char).then((d) => {
    if (!d || !Array.isArray(d.items) || !Array.isArray(d.characters)) { setOld(true); return }
    const fresh = d.characters.every((c) => Array.isArray(c.pics))
    setOld(!fresh)
    setData({ ...d, characters: d.characters.map(fixChara) }); if (d.character !== char) setChar(d.character)
  }).catch(() => setOld(true))
  const loadSets = () => api<Archive>('/archive').then(setArchive).catch(() => {})
  useEffect(() => { load(); setPicked([]); setOpenItem(''); setOpenSet('') }, [char]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loadSets() }, [])
  // an idea brought back from 問答 (「做成貼圖」): open the drawer with it filled in; drawing still waits for 開始畫
  useEffect(() => {
    const x = takeBack<StickerIdea>('sticker')
    if (!x) return
    setForm({ ...EMPTY, action: x.action, caption: x.caption, expression: x.expression || '' }); setPanel('new')
    setMsg(`從問答帶回來的靈感：「${x.caption}」${x.meaning ? `（${x.meaning}）` : ''}，看一下沒問題就按「開始畫」。`)
  }, [])
  // while pictures are being made, look again every 3 seconds so the wall fills in
  useEffect(() => { if (!data?.run.running) return; const t = setInterval(load, 3000); return () => clearInterval(t) }, [data?.run.running, char]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return old ? <p className="err">{RESTART}</p> : <p className="muted">讀取中…</p>
  const { recipe, items, run, characters } = data
  const me = characters.find((c) => c.id === char) || characters[0]
  const runningHere = run.running && run.char === char

  const stateOf = (it: Item) => (it.status === 'ready' ? 'ready' : it.status === 'running' || (runningHere && it.id === run.current) ? 'drawing' : runningHere && run.queue?.includes(it.id) ? 'queued' : it.status === 'error' ? 'error' : 'todo')
  // the wall: everything drawn or being drawn, and stickers written for this character that are not drawn yet.
  // Built-in ideas that were never drawn stay in the 靈感包, not on the wall.
  const wall = items.filter((it) => stateOf(it) !== 'todo' || it.own).sort((a, b) => (stateOf(a) === 'ready' ? 1 : 0) - (stateOf(b) === 'ready' ? 1 : 0) || String(b.at).localeCompare(String(a.at)) || a.id.localeCompare(b.id))
  const readyN = wall.filter((it) => stateOf(it) === 'ready').length
  const shown = wall.filter((it) => filter === 'all' || (filter === 'ready' ? stateOf(it) === 'ready' : stateOf(it) !== 'ready'))
  const pack = items.filter((it) => !it.custom) // the 40 built-in ideas (2025 流行語)
  const setRe = new RegExp('^' + esc(prefixOf(me)) + '貼圖第(.+)彈$')
  const sets = (archive?.groups || []).filter((g) => setRe.test(g.name))
    .map((g) => ({ name: g.name, title: `第${setRe.exec(g.name)![1]}彈`, cover: g.cover, pics: g.files.filter((f) => f.kind === 'image').sort((a, b) => a.name.localeCompare(b.name)) }))
    .filter((x) => x.pics.length)
  const set = sets.find((x) => x.name === openSet)
  const item = items.find((x) => x.id === openItem)

  // drawing requests answer only when the picture is done: refresh once right away so 「正在畫」 shows (and polling starts)
  const act = async (path: string, body: object) => { const req = api(path, { body }); const early = setTimeout(() => { load() }, 800); const r = await req; clearTimeout(early); setMsg(r.ok ? '' : r.error); await load(); return r }
  const draw = async () => {
    if (!form.action.trim()) return setMsg('請寫他在做什麼。')
    const fromPack = form.pack ? pack.find((x) => x.id === form.pack) : null
    // an idea from the 靈感包 used as it is, and not drawn yet: draw that one (it keeps its own direction)
    if (fromPack && fromPack.status !== 'ready' && form.action === fromPack.action && form.caption === fromPack.name && form.expression === (fromPack.expression || '')) {
      setPanel(''); setForm(EMPTY); return act('/stickers/one', { char, id: fromPack.id, mode: 'reproduce' })
    }
    const r = await api<{ ok: boolean; error?: string; id?: string }>('/stickers/custom', { body: { char, action: form.action, expression: form.expression, caption: form.caption } })
    if (!r.ok) return setMsg(r.error || '沒有加進去。')
    setPanel(''); setForm(EMPTY); setFilter('all')
    await act('/stickers/one', { char, id: r.id, mode: 'new' })
  }
  const makeSet = async () => {
    setBusy(true); setMsg('整理中…')
    const r = await api<{ ok: boolean; error?: string; dir?: string; failed?: string[] }>('/stickers/pack', { body: { char, ids: picked } })
    setBusy(false)
    if (!r.ok) return setMsg(r.error || '沒有做成。')
    await loadSets(); setPicked([]); setOpenSet(r.dir!.split(/[\\/]/).pop()!)
    setMsg(r.failed?.length ? `有 ${r.failed.length} 張沒放進去。` : '收好了，在下面「收成的組」，也會出現在成果展示。')
  }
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

  const drawer = panel === 'new' ? <NewSticker me={me} form={form} setForm={setForm} pack={pack} busy={run.running} onGo={draw} onCancel={() => { setPanel(''); setForm(EMPTY) }}
      onAsk={() => askFor({ question: '現在台灣網路上和 LINE 貼圖最流行哪些說法？給我 8 個適合做成貼圖的，每個寫意思、適合的動作和表情、貼圖上的字。', purpose: 'sticker', back: { go: 'tools-sticker', label: '貼圖工作室', key: 'sticker' } })} />
    : panel === 'chara' ? <NewChara chars={characters} onCancel={() => setPanel('')} onMade={(id) => { setChar(id) }} onDone={() => { setPanel(''); load() }} />
    : panel === 'edit' ? <CharaForm edit={me} chars={characters} onCancel={() => setPanel('')} onDone={async (id, gone) => { setPanel(''); if (gone) setChar('trace'); else { setChar(id); load() } }} />
    : null

  return <div className={'sstudio' + (drawer && panel !== 'chara' ? ' with-drawer' : '')}>
    <nav className="sshelf" aria-label="角色">
      {characters.map((c) => <button key={c.id} type="button" className={'swho' + (c.id === char && panel !== 'chara' ? ' on' : '')} aria-pressed={c.id === char && panel !== 'chara'} onClick={() => { setChar(c.id); if (panel !== 'new') setPanel(''); setMsg('') }}>
        {faceUrl(c) ? <img src={faceUrl(c)} alt="" /> : <span className="noface">?</span>}<span><b>{c.name}</b><small>{c.count} 張{c.referenceOk ? '' : '・缺參考圖'}</small></span></button>)}
      <button type="button" className={'swho add' + (panel === 'chara' ? ' on' : '')} aria-pressed={panel === 'chara'} onClick={() => { setPanel('chara'); setMsg('') }}>＋ 新角色</button>
      <span style={{ flex: 1 }} />
      <span className="shelf-tools"><button type="button" className="link" onClick={() => setPanel('edit')}>{me.builtin ? '改名字' : '改名字・換參考圖'}</button><HowButton key={char} k={'sticker:' + char} title={me.name}>{recipePage}</HowButton></span>
    </nav>

    {panel !== 'chara' && <section className="sboard">
      {!me.referenceOk && <p className="err">找不到 {me.name} 的參考圖（{me.reference}），沒有參考圖就畫不出同一個角色。{me.builtin ? '把那張圖放回去就好。' : '按「改名字・換參考圖」放一張新的。'}</p>}
      {old && <p className="err">{RESTART}</p>}
      {msg && <p className="hint">{msg}</p>}
      {run.running && <div className="srun"><span>{runningHere ? `正在畫「${items.find((x) => x.id === run.current)?.caption || items.find((x) => x.id === run.current)?.name || '…'}」（${run.done} / ${run.total}）` : `正在畫 ${characters.find((c) => c.id === run.char)?.name || '另一個角色'} 的貼圖，一次只能畫一張。`}</span>
        <button type="button" className="btn small ghost" onClick={() => act('/stickers/stop', {})}>停止</button></div>}
      {!run.running && run.error && <p className="err">上一張沒畫成：{run.error}</p>}

      <div className="row wrap" style={{ gap: 6, margin: '4px 0 10px' }}>
        <b style={{ marginRight: 6 }}>{me.name}</b>
        {([['all', `全部 ${wall.length}`], ['ready', `畫好的 ${readyN}`], ['other', `還沒畫好 ${wall.length - readyN}`]] as const).map(([k, l]) => <button key={k} type="button" className={'chip pickable' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l}</button>)}
      </div>
      <div className="swall">
        <button type="button" className={'scard new' + (panel === 'new' ? ' on' : '')} disabled={!me.referenceOk} onClick={() => { setPanel('new'); setMsg('') }}><span>＋</span>做一張新貼圖</button>
        {shown.map((it) => {
          const st = stateOf(it), on = picked.includes(it.id)
          return <div key={it.id} className={'scard' + (on ? ' picked' : '') + (st !== 'ready' ? ' ' + st : '')}>
            {st === 'ready' && <button type="button" className="stick" aria-pressed={on} aria-label={on ? '取消勾選' : '勾選，等一下收成一組'} title="勾選，等一下收成一組" onClick={() => setPicked((p) => on ? p.filter((x) => x !== it.id) : [...p, it.id])}>{on ? '✓' : ''}</button>}
            <button type="button" className="sopen" onClick={() => setOpenItem(it.id)}>
              {st === 'ready' ? <img src={picUrl(char, it)} alt={it.name} loading="lazy" /> : <span className="sstate">{st === 'drawing' ? '畫畫中…' : st === 'queued' ? '排隊中' : st === 'error' ? '沒畫成' : '還沒畫'}</span>}
              <small>{it.caption || it.name}</small></button>
          </div>
        })}
      </div>
      {!wall.length && <p className="hint">{me.name} 還沒有貼圖。按「＋ 做一張新貼圖」，寫他在做什麼就可以開始。</p>}
      {picked.length > 0 && <div className="stray"><b>已勾選 {picked.length} 張</b><small className="hint">勾好想放在一起的，收成一組（像 LINE 貼圖一整組），會存到「我的檔案／4_做好的作品」。有寫字的會把字加上去。</small>
        <span style={{ flex: 1 }} /><button type="button" className="btn small ghost" onClick={() => setPicked([])}>取消勾選</button><button type="button" className="btn" disabled={busy || run.running} onClick={makeSet}>收成一組</button></div>}

      {sets.length > 0 && <>
        <h4 className="sec">收成的組<small className="hint">（{sets.length} 組・點開可以改名字、換封面）</small></h4>
        <div className="covers">{sets.map((x) => <button type="button" key={x.name} className={'cover' + (x.name === openSet ? ' on' : '')} onClick={() => setOpenSet(x.name === openSet ? '' : x.name)}>
          <img src={archiveUrl(x.cover || x.pics[0].path)} alt="" /><b>{x.title}</b><small>{x.pics.length} 張</small></button>)}</div>
        {set && <SetView set={set} reload={loadSets} onOne={setOnePath} />}
      </>}
    </section>}
    {drawer && <aside className="sdrawer" style={panel === 'chara' ? { maxWidth: 640 } : undefined}>{drawer}</aside>}

    {item && <ItemPop char={char} it={item} state={stateOf(item)} busy={run.running} onClose={() => setOpenItem('')} reload={load} setMsg={setMsg} />}
    {set && onePath && <SetPicPop set={set} path={onePath} onClose={() => setOnePath('')} reload={loadSets} setPath={setOnePath} />}
  </div>
}

function NewSticker({ me, form, setForm, pack, busy, onGo, onCancel, onAsk }: { me: Chara; form: typeof EMPTY; setForm: (f: typeof EMPTY) => void
  pack: Item[]; busy: boolean; onGo: () => void; onCancel: () => void; onAsk: () => void }) {
  return <div className="snew">
    <div className="snew-head">{me.referenceOk ? <img src={refUrl(me.id)} alt="" /> : <span className="noface">?</span>}<div><small className="hint">做一張新貼圖・畫 {me.name}</small><h4>他在做什麼？寫一句就好</h4></div>
      <button type="button" className="x" onClick={onCancel} aria-label="關掉">✕</button></div>
    <div className="ideas-grid">
      <button type="button" className="idea ask" onClick={onAsk}>🔍 問問現在流行什麼<small>（到問答查，查完直接帶回來）</small></button>
    </div>
    <label className="field">他在做什麼<input maxLength={160} value={form.action} placeholder="例如：抱著一大杯珍珠奶茶，開心地喝" onChange={(e) => setForm({ ...form, action: e.target.value })} /></label>
    <label className="field">貼圖上的字<small className="hint">（可以不寫）</small><input maxLength={20} value={form.caption} placeholder="例如：續命中" onChange={(e) => setForm({ ...form, caption: e.target.value })} /></label>
    <details className="more" open={!!form.expression}><summary className="link">再細一點（表情）</summary>
      <input maxLength={60} value={form.expression} placeholder="例如：眼睛瞇起來，很滿足" onChange={(e) => setForm({ ...form, expression: e.target.value })} /></details>
    <details className="spack"><summary className="link">📦 靈感包：2025 流行語（{pack.length} 個）</summary>
      <div className="chips">{pack.map((it) => <button key={it.id} type="button" className={'chip pickable' + (form.pack === it.id ? ' on' : '')} title={[it.meaning ? `意思：${it.meaning}` : '意思：未確認', it.action && `動作：${it.action}`].filter(Boolean).join(String.fromCharCode(10))}
        onClick={() => setForm({ action: it.action || '', expression: it.expression || '', caption: it.name, pack: it.id })}>{it.name}{it.status === 'ready' ? <small className="chip ok" style={{ marginLeft: 4, padding: '0 6px' }}>已畫</small> : null}</button>)}</div>
      <small className="hint">滑鼠停在上面可以看意思。「已畫」代表 {me.name} 畫過了，再選會多畫一張新的。</small></details>
    <button type="button" className="btn big" disabled={busy || !form.action.trim() || !me.referenceOk} onClick={onGo}>開始畫</button>
    <p className="hint">{busy ? '現在有一張正在畫，畫完才能開始下一張。' : '在這台電腦上畫，不用 AI 額度。一張大約幾十秒；第一次要多等一分鐘（會跳出 ComfyUI 的黑色視窗，畫圖時不要關）。'}</p>
  </div>
}

/** pick ONE style for a character: draw like one of the characters already made (so a realistic picture becomes our look), or keep the picture's own look */
const styleValue = (c?: Chara) => (c?.style === 'from' && c.styleFrom ? 'from:' + c.styleFrom : c?.style === 'own' ? 'own' : 'from:trace')
const styleBody = (v: string) => (v === 'own' ? { style: 'own' } : { style: 'from', styleFrom: v.slice(5) })
function StylePicker({ chars, value, onChange }: { chars: Chara[]; value: string; onChange: (v: string) => void }) {
  return <div className="field">畫風照誰的畫<small className="hint">（選一個。圖是真人或寫實角色時，選一個我們做過的，他就會被畫成那個風格）</small>
    <div className="chips">
      {chars.filter((c) => c.referenceOk).map((c) => <button key={c.id} type="button" className={'chip pickable' + (value === 'from:' + c.id ? ' on' : '')} aria-pressed={value === 'from:' + c.id} onClick={() => onChange('from:' + c.id)}>
        {faceUrl(c) && <img src={faceUrl(c)} alt="" style={{ width: 20, height: 20, objectFit: 'cover', borderRadius: 4, marginRight: 6, verticalAlign: 'middle' }} />}{c.name}</button>)}
      <button type="button" className={'chip pickable' + (value === 'own' ? ' on' : '')} aria-pressed={value === 'own'} onClick={() => onChange('own')}>照參考圖原本的畫風</button></div></div>
}

/** a new character in three steps: a picture, a name, then one sticker drawn to see whether it looks right */
function NewChara({ chars, onCancel, onMade, onDone }: { chars: Chara[]; onCancel: () => void; onMade: (id: string) => void; onDone: () => void }) {
  const [step, setStep] = useState(1)
  const [image, setImage] = useState('')
  const [name, setName] = useState('')
  const [look, setLook] = useState('')
  const [style, setStyle] = useState('from:trace')
  const [action, setAction] = useState('')
  const [caption, setCaption] = useState('')
  const [err, setErr] = useState('')
  const [made, setMade] = useState<{ id: string; sid: string } | null>(null)
  const [pic, setPic] = useState<{ status: string; at: string; seed: number | null; error: string } | null>(null)
  const pick = async (f?: File) => { if (!f) return; try { setImage(await readPicture(f)); setErr(''); setStep(2) } catch (e) { setErr((e as Error).message) } }
  // step 3: look at the test picture until it is drawn
  useEffect(() => {
    if (!made) return
    const t = setInterval(async () => {
      const d = await api<Data>('/stickers?char=' + made.id).catch(() => null)
      const it = d?.items.find((x) => x.id === made.sid)
      if (it) setPic({ status: it.status, at: it.at, seed: it.seed, error: it.error })
      if (it && (it.status === 'ready' || it.status === 'error')) clearInterval(t)
    }, 3000)
    return () => clearInterval(t)
  }, [made])
  const create = async () => {
    setErr('')
    const r = await api<{ ok: boolean; error?: string; id?: string }>('/stickers/character', { body: { name, look, ...styleBody(style), image } })
    if (!r.ok) return setErr(r.error || '沒有建成。')
    onMade(r.id!)
    const c = await api<{ ok: boolean; error?: string; id?: string }>('/stickers/custom', { body: { char: r.id, action, caption } })
    if (c.ok) { const d = await api('/stickers/one', { body: { char: r.id, id: c.id, mode: 'new' } }); if (!d.ok) setErr(d.error) }
    setMade({ id: r.id!, sid: c.id || '' }); setStep(3)
  }
  const dots = <div className="wsteps">{['放一張圖', '名字和動作', '試畫一張'].map((l, i) => <span key={l} className={step === i + 1 ? 'on' : step > i + 1 ? 'done' : ''}>{i + 1} {l}</span>)}</div>
  return <div className="snew">
    <div className="snew-head"><div><small className="hint">新增角色</small><h4>{step === 1 ? '放一張他的圖' : step === 2 ? '取名字，寫他在做什麼' : '先畫一張看看像不像'}</h4></div><button type="button" className="x" onClick={step === 3 ? onDone : onCancel} aria-label="關掉">✕</button></div>
    {dots}
    {step === 1 && <label className="sdrop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}>
      <span className="noface big">＋</span><b>把角色的圖拖進來，或點這裡選</b>
      <small className="hint">一張全身、清楚、背景單純的圖最好（PNG、JPG、WEBP）。只存在這台電腦，不會上傳。</small>
      <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} /></label>}
    {step === 2 && <>
      <img className="wpic" src={image} alt="參考圖" />
      <label className="field">角色名字<input autoFocus maxLength={20} value={name} placeholder="例如：小黑、我家的貓、社團吉祥物" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && name.trim() && action.trim()) create() }} /></label>
      <label className="field">他在做什麼<input maxLength={160} value={action} placeholder="例如：抱著一大杯珍珠奶茶，開心地喝" onChange={(e) => setAction(e.target.value)} /></label>
      <label className="field">貼圖上的字<small className="hint">（可以不寫）</small><input maxLength={20} value={caption} placeholder="例如：續命中" onChange={(e) => setCaption(e.target.value)} /></label>
      <StylePicker chars={chars} value={style} onChange={setStyle} />
      <details className="more"><summary className="link">進階（可以不填）</summary>
        <label className="field">長相重點<textarea rows={2} maxLength={200} value={look} placeholder="例如：黑色短髮，米白色連帽外套，深藍長褲" onChange={(e) => setLook(e.target.value)} /></label></details>
      <div className="row"><button type="button" className="btn big" disabled={!name.trim() || !action.trim()} onClick={create}>建立，開始畫</button><button type="button" className="link" onClick={() => setStep(1)}>換一張圖</button></div>
    </>}
    {step === 3 && made && <>
      {pic?.status === 'ready' ? <img className="wpic" src={stickerUrl(made.id, made.sid, `${pic.seed}-${pic.at}`)} alt={caption || action} />
        : <div className="wpic sstate">{pic?.status === 'error' ? '沒畫成' : '畫畫中…'}</div>}
      {pic?.status === 'ready' ? <><p>像不像？</p><div className="row"><button type="button" className="btn" onClick={onDone}>像，開始做貼圖</button>
        <button type="button" className="btn ghost" onClick={async () => { await api('/stickers/drop', { body: { char: made.id, id: made.sid } }); setMade(null); setPic(null); setStep(1); setImage('') }}>不像，換一張圖</button></div>
        <small className="hint">不像的話，換一張更清楚、背景更單純的圖，或在「進階」寫長相重點。</small></>
        : pic?.status === 'error' ? <><p className="err">{pic.error}</p><button type="button" className="btn ghost" onClick={onDone}>先關掉，之後再畫</button></>
        : <p className="hint">角色建好了！正在畫第一張貼圖，大約幾十秒。可以先關掉，畫好會出現在貼圖牆。</p>}
    </>}
    {err && <p className="err">{err}</p>}
  </div>
}

/** a new character (no edit) or changing one (edit): name, and for one of your own the picture, style and looks */
function CharaForm({ edit, chars, onCancel, onDone }: { edit?: Chara; chars: Chara[]; onCancel: () => void; onDone: (id: string, gone?: boolean) => void }) {
  const own = !edit || !edit.builtin
  const [name, setName] = useState(edit?.name || '')
  const [look, setLook] = useState(edit?.look || '')
  const [style, setStyle] = useState(styleValue(edit))
  const [image, setImage] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const pick = async (f?: File) => { if (!f) return; try { setImage(await readPicture(f)); setErr('') } catch (e) { setErr((e as Error).message) } }
  const save = async () => {
    setBusy(true)
    const body = own ? { name, look, ...styleBody(style), ...(image ? { image } : {}) } : { name }
    const r = await api<{ ok: boolean; error?: string; id?: string }>(edit ? `/stickers/character/${edit.id}` : '/stickers/character', { body })
    setBusy(false)
    if (!r.ok) return setErr(r.error || '沒有存成。')
    onDone(edit ? edit.id : r.id!)
  }
  const remove = async () => {
    if (!edit || !confirm(`要刪掉角色「${edit.name}」嗎？\n他的參考圖和 ${edit.count} 張貼圖會一起丟到資源回收筒（清空回收筒前都找得回來）。已經收成一組的不會動。`)) return
    const r = await api(`/stickers/character/${edit.id}/remove`, { body: {} })
    if (!r.ok) return setErr(r.error)
    onDone(edit.id, true)
  }
  const preview = image || (edit && edit.referenceOk ? refUrl(edit.id, String(Date.now()).slice(0, 8)) : '')
  return <div className="snew">
    <div className="snew-form">
      <h4 className="sec" style={{ marginTop: 0 }}>{edit ? `改「${edit.name}」` : '新增角色'}</h4>
      <label className="field">角色名字<input maxLength={20} value={name} placeholder="例如：小黑、我家的貓、社團吉祥物" onChange={(e) => setName(e.target.value)} /></label>
      {own && <>
        <StylePicker chars={chars.filter((c) => c.id !== edit?.id)} value={style} onChange={setStyle} />
        <label className="field">長相重點<small className="hint">（可以不寫；寫了比較不容易畫錯）</small>
          <textarea rows={2} maxLength={200} value={look} placeholder="例如：黑色短髮，米白色連帽外套，深藍長褲，白色小球鞋" onChange={(e) => setLook(e.target.value)} /></label>
      </>}
      {!own && <p className="hint">內建角色可以改名字；參考圖和畫法是固定的。</p>}
      {err && <p className="err">{err}</p>}
      <div className="row"><button type="button" className="btn" disabled={busy || !name.trim() || (!edit && !image)} onClick={save}>{edit ? '儲存' : '建立角色'}</button>
        <button type="button" className="btn ghost" onClick={onCancel}>取消</button>
        {edit && own && <button type="button" className="link danger" onClick={remove}>刪掉這個角色</button>}</div>
      {!edit && <p className="hint">參考圖只存在這台電腦，不會上傳。建好之後先畫你寫的那一張，像就留著，不像就換一張參考圖。</p>}
    </div>
    {own && <label className="snew-side sdrop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}>
      {preview ? <img src={preview} alt="參考圖" /> : <span className="noface big">＋</span>}
      <b>{preview ? '換一張圖' : '把角色的圖拖進來，或點這裡選'}</b>
      <small className="hint">一張全身、清楚、背景單純的圖最好（PNG、JPG、WEBP）。</small>
      <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </label>}
  </div>
}

function ItemPop({ char, it, state, busy, onClose, reload, setMsg }: { char: string; it: Item; state: string; busy: boolean; onClose: () => void; reload: () => Promise<void> | void; setMsg: (s: string) => void }) {
  const [f, setF] = useState({ action: it.action || '', expression: it.expression || '', caption: it.caption })
  const [err, setErr] = useState('')
  const changed = f.action !== (it.action || '') || f.expression !== (it.expression || '') || f.caption !== it.caption
  const save = async () => {
    const r = await api('/stickers/own', { body: { char, id: it.id, ...(it.custom ? f : { caption: f.caption }) } })
    if (!r.ok) return setErr(r.error); setErr(''); await reload()
  }
  const redraw = async () => {
    if (changed) await save()
    const r = await api('/stickers/one', { body: { char, id: it.id, mode: 'new' } }); setMsg(r.ok ? '' : r.error); await reload(); onClose()
  }
  const drop = async () => {
    if (!confirm(`要把「${it.caption || it.name}」丟掉嗎？畫好的圖會丟到資源回收筒（清空回收筒前都找得回來）。已經收成一組的不會動。`)) return
    const r = await api('/stickers/drop', { body: { char, id: it.id } }); if (!r.ok) return setErr(r.error); await reload(); onClose()
  }
  return <Popup title={it.caption || it.name} onClose={onClose}>
    {state === 'ready' ? <img className="pop-pic" src={picUrl(char, it)} alt={it.name} /> : <p className="hint">{state === 'drawing' ? '正在畫…' : state === 'queued' ? '排隊中，等前面的畫完。' : state === 'error' ? `上次沒畫成：${it.error}` : '還沒畫。'}</p>}
    {it.custom ? <>
      <label className="field">他在做什麼<textarea rows={2} maxLength={160} value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })} /></label>
      <label className="field">表情<small className="hint">（可以不寫）</small><input maxLength={60} value={f.expression} onChange={(e) => setF({ ...f, expression: e.target.value })} /></label>
    </> : <p className="hint">動作：{it.action}{it.expression ? `；表情：${it.expression}` : ''}（來自靈感包「2025 流行語」）</p>}
    <label className="field">貼圖上的字<small className="hint">（收成一組時加上去；空白就不加字）</small><input maxLength={20} value={f.caption} onChange={(e) => setF({ ...f, caption: e.target.value })} /></label>
    {it.legacyPic && <p className="hint">這張是以前畫的舊圖，當時沒有記下動作。想重畫，先在上面寫他在做什麼。</p>}
    {err && <p className="err">{err}</p>}
    <div className="row wrap">
      <button type="button" className="btn small" disabled={!changed} onClick={save}>儲存修改</button>
      <button type="button" className="btn small ghost" disabled={busy || (it.legacyPic && f.action === it.action) || !f.action.trim()} onClick={redraw}>{state === 'ready' ? '再畫一次' : '畫這張'}</button>
      {state === 'ready' && <a className="btn small ghost" href={picUrl(char, it)} download={`${it.caption || it.name}.png`}>下載（沒加字）</a>}
      <button type="button" className="link danger" onClick={drop}>丟掉</button>
    </div>
    {state === 'ready' && <p className="hint">「再畫一次」會換掉現在這張。改了字不用重畫，收成一組時才會加上去。</p>}
  </Popup>
}

type Set = { name: string; title: string; cover?: string; pics: { path: string; name: string }[] }
function SetView({ set, reload, onOne }: { set: Set; reload: () => void; onOne: (p: string) => void }) {
  const [msg, setMsg] = useState('')
  const reveal = async () => { const r = await api('/archive/reveal', { body: { path: set.pics[0].path } }); setMsg(r.ok ? '' : r.error) }
  return <div className="sset">
    <div className="row"><b>{set.title}</b><small className="hint">點一張可以改名字、設成封面或丟掉。</small><span style={{ flex: 1 }} />
      <button type="button" className="btn small ghost" onClick={reveal}>打開資料夾</button><button type="button" className="btn small ghost" onClick={reload}>重新整理</button></div>
    {msg && <p className="err">{msg}</p>}
    <div className="covers">{set.pics.map((f) => <button type="button" key={f.path} className="cover" onClick={() => onOne(f.path)}>
      <img src={archiveUrl(f.path)} alt={nameOf(f.name)} loading="lazy" />{f.path === (set.cover || set.pics[0].path) && <span className="badge">封面</span>}<small>{nameOf(f.name)}</small></button>)}</div>
  </div>
}

function SetPicPop({ set, path, onClose, reload, setPath }: { set: Set; path: string; onClose: () => void; reload: () => Promise<void> | void; setPath: (p: string) => void }) {
  const shown = set.pics.find((f) => f.path === path)
  const [name, setName] = useState(shown ? nameOf(shown.name) : '')
  const [msg, setMsg] = useState('')
  if (!shown) return null
  const isCover = shown.path === (set.cover || set.pics[0].path)
  const edit = async (action: 'cover' | 'rename', anyway = false): Promise<void> => {
    setMsg(action === 'rename' ? '換字中…' : '')
    const r = await api<{ ok: boolean; error?: string; path?: string; redrawn?: boolean }>('/stickers/set', { body: { path, action, name, anyway } })
    if (r.redrawn && confirm(`${r.error}\n要照改嗎？`)) return edit(action, true)
    if (!r.ok) return setMsg(r.error || '沒有改成。')
    await reload(); setPath(r.path!); setMsg(action === 'cover' ? '設成封面了。' : '名字改好了。')
  }
  const remove = async () => {
    if (!confirm(`要把「${name}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return
    const r = await api('/archive/recycle', { body: { path } })
    if (!r.ok) return setMsg(r.error)
    onClose(); await reload()
  }
  return <Popup title={nameOf(shown.name)} onClose={onClose}>
    <img className="pop-pic" src={archiveUrl(shown.path)} alt={nameOf(shown.name)} />
    <div className="row"><input type="text" aria-label="貼圖名字" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      <button type="button" className="btn small" disabled={!name.trim() || name.trim() === nameOf(shown.name)} onClick={() => edit('rename')}>改名字</button></div>
    <div className="row"><button type="button" className="btn small" disabled={isCover} onClick={() => edit('cover')}>{isCover ? '現在的封面' : '設成封面'}</button>
      <a className="btn small ghost" href={archiveUrl(shown.path) + '?download'}>下載</a>
      <button type="button" className="link danger" onClick={remove}>丟到回收筒</button></div>
    {msg && <p className="hint">{msg}</p>}
  </Popup>
}

/** 成果展示 → 貼圖: every character's stickers (one stacked cover each), opened in place. */
export function StickerShowcase({ toStudio }: { toStudio: () => void }) {
  const [list, setList] = useState<Chara[] | null>(null)
  const [open, setOpen] = useState('')
  const [old, setOld] = useState(false)
  useEffect(() => { api<Chara[]>('/stickers/characters').then((d) => { if (Array.isArray(d)) setList(d.map(fixChara)); else { setOld(true); setList([]) } }).catch(() => { setOld(true); setList([]) }) }, [])
  if (!list) return <p className="hint">讀取中…</p>
  if (old) return <p className="err">{RESTART}</p>
  const withPics = list.filter((c) => c.count)
  const c = withPics.find((x) => x.id === open)
  return <>
    <h4 className="sec">按角色<small className="hint">（點開看這個角色的全部貼圖）</small></h4>
    {!withPics.length ? <p className="hint">還沒有畫好的貼圖。<button className="link" onClick={toStudio}>去貼圖工作室 →</button></p>
      : <div className="ssets">{withPics.map((x) => <button key={x.id} type="button" className={'sstack' + (x.id === open ? ' on' : '')} onClick={() => setOpen(x.id === open ? '' : x.id)}>
          <span className="pile">{x.pics.slice(0, 3).reverse().map((p) => <img key={p.id} src={stickerUrl(x.id, p.id, p.at)} alt="" loading="lazy" />)}</span>
          <b>{x.name}</b><small className="hint">{x.count} 張{x.last ? `・最近 ${shortDate(x.last)}` : ''}</small></button>)}</div>}
    {c && <div className="sset">
      <div className="row"><b>{c.name} 的貼圖</b><small className="hint">（{c.count} 張，還沒加字的原圖）</small><span style={{ flex: 1 }} /><HowButton k={'sticker:' + c.id} title={c.name} /><button type="button" className="btn small ghost" onClick={toStudio}>到貼圖工作室打開</button></div>
      <div className="swall">{c.pics.map((p) => <a key={p.id} className="scard" href={stickerUrl(c.id, p.id, p.at)} download={`${p.caption || p.name}.png`} title="下載這張"><span className="sopen"><img src={stickerUrl(c.id, p.id, p.at)} alt={p.name} loading="lazy" /><small>{p.caption || p.name}</small></span></a>)}</div>
    </div>}
  </>
}
