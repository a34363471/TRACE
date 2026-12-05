// 成果展示: each kind of work gets its own scene (decks keep the TV cards in pages.tsx) — a DJ desk for music, a cinema
// for videos and animation films, a gallery wall for pictures, a recording booth for voice. Drawn with CSS/SVG on this
// PC; every control does something real and every item can be shown in File Explorer.
// Rule for every work that keeps its prompt: the prompt is shown (and can be copied). 「再做一次」 is only offered when the
// finished file is gone, so nothing is spent on a work that still exists.
import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { archiveSrc } from './anim'
import type { AnimInfo, Board } from './anim'
import { FilmWork, ImageWork, MusicWork, SpeakWork, WorkToggle } from './workpage'
import type { Archive } from './archive'
import './scenes.css'

export type ToolWork = { id: string; kind: 'music' | 'image' | 'speak' | 'transcribe'; status: string; file?: string; files?: string[]; raw?: string[]; seeds?: number[]; text?: string; at: string; seconds?: number; heard?: string | null; match?: number | null; missing?: boolean
  brief: { prompt?: string; seconds?: number; text?: string; file?: string; voiceId?: string; voiceName?: string; size?: string; count?: number; seed?: number; inputs?: string[] } }

export function Reveal({ kind, id, say }: { kind: 'tool' | 'video' | 'deck' | 'output'; id: string | number; say?: (t: string) => void }) {
  const open = async () => {
    const r = await api('/reveal', { body: { kind, id: String(id) } })
    if (!r.ok) return alert(r.error)
    say?.('在檔案總管打開了～')
  }
  return <button type="button" className="btn small ghost" onClick={open}>打開位置</button>
}

/** 丟回收筒: asks first; the file can be brought back from the Windows Recycle Bin until it is emptied. */
export function Trash({ name, path, done }: { name: string; path: string; done: () => void }) {
  const go = async () => {
    if (!confirm(`要把「${name.slice(0, 40)}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return
    // a playing song or video keeps the file open and Windows will not move it: stop the players first, put them back if it fails
    const media = [...document.querySelectorAll<HTMLMediaElement>('audio, video')].filter((m) => m.getAttribute('src'))
    const srcs = media.map((m) => { const src = m.getAttribute('src')!; m.pause(); m.removeAttribute('src'); m.load(); return src })
    const r = await api(path, { method: 'DELETE' })
    if (r && r.ok === false) { media.forEach((m, i) => m.setAttribute('src', srcs[i])); return alert(r.error) }
    done()
  }
  return <button type="button" className="link danger" onClick={go}>丟回收筒</button>
}

const file = (j: ToolWork, dl = false) => `/tools/${encodeURIComponent(j.id)}/${j.file}${dl ? '?download' : ''}`
const when = (at: string) => new Date(at).toLocaleDateString('zh-TW')
const nameOf = (j: ToolWork) => j.brief.prompt || j.brief.text || j.brief.file || '作品'
const clock = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00')

/** The prompt a work was made from, printed in full on a card (no copy button: it can be selected by hand). */
export function PromptBox({ label, text }: { label: string; text: string }) {
  return <details style={{ width: '100%', textAlign: 'left', marginTop: 6 }}>
    <summary className="link">{label}</summary>
    <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: 'var(--card, #0a0f1c)', borderRadius: 10, padding: '10px 12px', fontSize: 13, lineHeight: 1.7, userSelect: 'text', maxHeight: 360, overflow: 'auto', marginTop: 6 }}>{text}</pre>
  </details>
}

/** 「再做一次」, only for a finished work whose file is gone (for example deleted in File Explorer). The old record stays;
 *  the new one is saved as another work. Shown only in that case. */
function Again({ j, say, reload }: { j: ToolWork; say: (t: string) => void; reload: () => void }) {
  const b = j.brief
  if (j.kind === 'transcribe' || (j.kind === 'image' && b.inputs?.length)) return null
  const body = j.kind === 'music' ? { prompt: b.prompt, seconds: b.seconds } : j.kind === 'image' ? { prompt: b.prompt, size: b.size, count: b.count, seed: b.seed } : { text: b.text, voiceId: b.voiceId }
  const run = async () => {
    if (!confirm(`「${nameOf(j).slice(0, 30)}」的檔案已經不在了（可能在檔案總管刪掉）。\n要照原來的設定再做一次嗎？\n\n做好的是新的一份，這份紀錄會保留。`)) return
    const r = await api('/tools/' + j.kind, { body })
    if (!r.ok) return alert(r.error)
    say('又開始做了，做好會出現在這裡～'); reload()
  }
  return <button type="button" className="btn small" onClick={run}>檔案不見了，再做一次</button>
}

/** A spoken line with a typo can be corrected here and said again. The new one is saved as another work; the old stays. */
function SpeakEditor({ j, say, reload }: { j: ToolWork; say: (t: string) => void; reload: () => void }) {
  const [draft, setDraft] = useState(j.brief.text || '')
  useEffect(() => { setDraft(j.brief.text || '') }, [j.id, j.brief.text])
  const text = draft.trim()
  const again = async () => {
    if (text.length < 2) return alert('請寫要唸的句子。')
    if (!confirm(`用改好的字「${text.slice(0, 30)}」再唸一次嗎？\n\n・用當時的聲音（那支聲音若已刪掉，就用目前的聲音）。\n・做好的是新的一份，這份會保留。`)) return
    const r = await api('/tools/speak', { body: { text, voiceId: j.brief.voiceId } })
    if (!r.ok) return alert(r.error)
    say('又開始唸了，唸好會出現在這裡～'); reload()
  }
  return <div style={{ width: '100%', textAlign: 'left' }}>
    <label style={{ fontSize: 13 }}>想改錯字？直接改下面的字，再按「用改好的字再唸一次」
      <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={200} style={{ width: '100%', fontSize: 14, marginTop: 4 }} />
    </label>
    <div style={{ marginTop: 4 }}><button type="button" className="btn small" disabled={!text || text === (j.brief.text || '')} onClick={again}>用改好的字再唸一次</button></div>
  </div>
}

/** One audio element with its state, for scenes that draw their own controls. Picking another item starts it. */
function usePlayer(src: string | undefined) {
  const ref = useRef<HTMLAudioElement>(null)
  const [on, setOn] = useState(false)
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(0)
  const wanted = useRef(false)
  useEffect(() => {
    setT(0); setDur(0); setOn(false)
    if (wanted.current) ref.current?.play().catch(() => {})
    wanted.current = false
  }, [src])
  const toggle = () => { const a = ref.current; if (!a) return; if (a.paused) a.play().catch(() => {}); else a.pause() }
  const seek = (v: number) => { if (ref.current) { ref.current.currentTime = v; setT(v) } }
  const audio = <audio ref={ref} src={src} preload="metadata" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)}
    onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} />
  return { ref, audio, on, t, dur, toggle, seek, playNext: () => { wanted.current = true } }
}

function Transport({ p, label, bare }: { p: ReturnType<typeof usePlayer>; label: string; bare?: boolean }) {
  return <div className="transport">
    {!bare && <button type="button" className="playbtn" onClick={p.toggle} aria-label={p.on ? '暫停' : '播放'}>{p.on ? '❚❚' : '▶'}</button>}
    <input type="range" min={0} max={p.dur || 1} step={0.1} value={p.t} onChange={(e) => p.seek(Number(e.target.value))} aria-label={label} />
    <span>{clock(p.t)} / {clock(p.dur)}</span>
  </div>
}

function DJ({ list, say, reload }: { list: ToolWork[]; say: (t: string) => void; reload: () => void }) {
  const [id, setId] = useState(list[0].id)
  const [vol, setVol] = useState(0.8)
  const now = list.find((j) => j.id === id) || list[0]
  const p = usePlayer(file(now))
  useEffect(() => { if (p.ref.current) p.ref.current.volume = vol }, [vol, now.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (j: ToolWork) => { if (j.id === now.id) return p.toggle(); p.playNext(); setId(j.id) }
  const deck = <div className={'turntable' + (p.on ? ' on' : '')} aria-hidden="true"><i className="disc" /><i className="arm" /></div>
  return <div className="scene-wrap">
    <div className="dj">
      <svg className="phones" viewBox="0 0 120 64" aria-hidden="true"><path d="M18 46C18 -4 102 -4 102 46" /><rect x="8" y="34" width="20" height="28" rx="9" /><rect x="92" y="34" width="20" height="28" rx="9" /></svg>
      <div className="booth">
        {deck}
        <div className="mixer">
          <button type="button" className="playbtn big" onClick={p.toggle} aria-label={p.on ? '暫停' : '播放'}>{p.on ? '❚❚' : '▶'}</button>
          <label>音量<input type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => setVol(Number(e.target.value))} /></label>
        </div>
        {deck}
      </div>
      <Transport p={p} label="播放進度" bare />
      {p.audio}
    </div>
    <div className="nowcard">
      <b>{nameOf(now)}</b><small className="hint">{when(now.at)}{now.brief.seconds ? `・${now.brief.seconds} 秒` : ''}</small>
      <div className="row"><a className="btn small ghost" href={file(now, true)}>下載</a><Reveal kind="tool" id={now.id} say={say} /><Trash name={nameOf(now)} path={`/tools/${encodeURIComponent(now.id)}`} done={reload} /></div>
      <WorkToggle key={now.id} label="打開作品頁（設計與提示詞）"><MusicWork j={now} /></WorkToggle>
    </div>
    <div className="shelf" role="list">{list.map((j) => <button type="button" role="listitem" key={j.id} className={'sleeve' + (j.id === now.id ? ' on' : '')} aria-pressed={j.id === now.id} onClick={() => pick(j)}>
      <i aria-hidden="true" /><span>{nameOf(j)}</span></button>)}</div>
  </div>
}

function Booth({ list, say, reload }: { list: ToolWork[]; say: (t: string) => void; reload: () => void }) {
  const voices = list.filter((j) => j.kind === 'speak'), notes = list.filter((j) => j.kind === 'transcribe')
  const [id, setId] = useState(voices[0]?.id)
  const now = voices.find((j) => j.id === id) || voices[0]
  const p = usePlayer(now ? file(now) : undefined)
  const pick = (j: ToolWork) => { if (j.id === now.id) return p.toggle(); p.playNext(); setId(j.id) }
  return <div className="scene-wrap">
    {now && <>
      <div className="studio">
        <span className={'onair' + (p.on ? ' lit' : '')}>ON AIR</span>
        <svg className="mic" viewBox="0 0 80 120" aria-hidden="true"><rect x="22" y="6" width="36" height="62" rx="18" /><path d="M24 24h32M24 36h32M24 48h32" /><path d="M10 48c0 42 60 42 60 0M40 80v28M20 110h40" /></svg>
        <p>{now.brief.text}</p>
        <Transport p={p} label="播放進度" />
        {p.audio}
      </div>
      <div className="nowcard">
        <small className="hint">{when(now.at)}{now.brief.voiceName ? `・用「${now.brief.voiceName}」的聲音` : ''}</small>
        <SpeakEditor key={now.id} j={now} say={say} reload={reload} />
        <div className="row"><a className="btn small ghost" href={file(now, true)}>下載</a><Reveal kind="tool" id={now.id} say={say} /><Trash name={nameOf(now)} path={`/tools/${encodeURIComponent(now.id)}`} done={reload} /></div>
        <WorkToggle key={now.id} label="打開作品頁（設計與提示詞）"><SpeakWork j={now} /></WorkToggle>
      </div>
      <div className="cassettes" role="list">{voices.map((j) => <button type="button" role="listitem" key={j.id} className={'cassette' + (j.id === now.id ? ' on' : '')} aria-pressed={j.id === now.id} onClick={() => pick(j)}>
        <i aria-hidden="true" /><span>{nameOf(j)}</span></button>)}</div>
    </>}
    {notes.length > 0 && <><h4 className="sec">轉好的文字</h4><div className="works">{notes.map((j) => <section key={j.id} className="gcard work note">
      <b>{j.brief.file || '文字'}</b><small className="hint">{when(j.at)}</small><p className="clip">{j.text}</p>
      <div className="row"><a className="btn small ghost" href={file(j, true)}>下載</a><Reveal kind="tool" id={j.id} say={say} /><Trash name={nameOf(j)} path={`/tools/${encodeURIComponent(j.id)}`} done={reload} /></div>
    </section>)}</div></>}
  </div>
}

export function ToolGallery({ jobs, kinds, empty, onMake, say, reload }: { jobs: ToolWork[] | null; kinds: ToolWork['kind'][]; empty: string; onMake: () => void; say: (t: string) => void; reload: () => void }) {
  if (!jobs) return <p className="hint">讀取中…</p>
  const mine = jobs.filter((j) => kinds.includes(j.kind) && j.status === 'ready')
  const list = mine.filter((j) => j.file && !j.missing)
  const gone = mine.filter((j) => j.missing)
  // a work whose file is gone keeps its record: its prompt can still be read, and it can be made again
  const goneBlock = gone.length ? <>
    <h4 className="sec">檔案不見了的（紀錄還在）<small>（{gone.length}）</small></h4>
    <div className="works">{gone.map((j) => <section key={j.id} className="gcard work">
      <b>{nameOf(j)}</b><small className="hint">{when(j.at)}・檔案不見了</small>
      {(j.kind === 'speak' ? j.brief.text : j.brief.prompt) && <PromptBox label="看當時的提示詞" text={(j.kind === 'speak' ? j.brief.text : j.brief.prompt) || ''} />}
      <div className="row"><Again j={j} say={say} reload={reload} /><Trash name={nameOf(j)} path={`/tools/${encodeURIComponent(j.id)}`} done={reload} /></div>
    </section>)}</div>
  </> : null
  if (!list.length) return <>{!gone.length && <p className="hint">{empty} <button className="link" onClick={onMake}>去小工具做 →</button></p>}{goneBlock}</>
  if (kinds[0] === 'image') return <>
    <Cinema key={list.length} list={list.map((j) => ({ key: j.id, title: nameOf(j), src: file(j), poster: file(j), image: true, info: when(j.at),
      actions: <><a className="btn small ghost" href={file(j, true)}>下載</a><Reveal kind="tool" id={j.id} say={say} /><Trash name={nameOf(j)} path={`/tools/${encodeURIComponent(j.id)}`} done={reload} /></>,
      see: { label: '打開作品頁（設計與提示詞）', body: <ImageWork j={j} /> } }))} />
    {goneBlock}
  </>
  const Scene = kinds[0] === 'music' ? DJ : Booth
  return <>
    <Scene key={list.length} list={list} say={say} reload={reload} />
    {goneBlock}
  </>
}

export type Reel = { key: string; title: string; src: string; poster?: string; actions: React.ReactNode; info?: string; note?: string; image?: boolean
  /** a panel that shows the original design or prompt; it opens from a button under the actions */
  see?: { label: string; body: React.ReactNode } }

/** A screen between the house's own curtains; the strip underneath chooses what is on. */
export function Cinema({ list }: { list: Reel[] }) {
  const [key, setKey] = useState(list[0].key)
  const [seeing, setSeeing] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const wanted = useRef(false)
  const now = list.find((r) => r.key === key) || list[0]
  useEffect(() => { if (wanted.current) video.current?.play().catch(() => {}); wanted.current = false }, [now.key])
  useEffect(() => { setSeeing(false) }, [now.key])
  const pick = (r: Reel) => { wanted.current = true; setKey(r.key) }
  return <div className="scene-wrap">
    <div className="cinema">
      <div className="bigscreen">{now.image ? <img key={now.key} src={now.src} alt={now.title} /> : <video key={now.key} ref={video} controls preload="metadata" poster={now.poster} src={now.src} />}</div>
      <i className="drape l" aria-hidden="true" /><i className="drape r" aria-hidden="true" />
      <i className="seats" aria-hidden="true" />
    </div>
    <div className="nowcard">
      <b>{now.title}</b>{now.info && <small className="hint">{now.info}</small>}{now.note && <p className="hint">{now.note}</p>}
      <div className="row">{now.actions}</div>
      {now.see && <>
        <div className="row"><button type="button" className="btn small" onClick={() => setSeeing(!seeing)}>{seeing ? '收起' : now.see.label}</button></div>
        {seeing && <div style={{ width: '100%', textAlign: 'left' }}>{now.see.body}</div>}
      </>}
    </div>
    {list.length > 1 && <div className="posters" role="list">{list.map((r) => <button type="button" role="listitem" key={r.key} className={'poster' + (r.key === now.key ? ' on' : '')} aria-pressed={r.key === now.key} onClick={() => pick(r)}>
      {r.image ? <img src={r.src} alt="" loading="lazy" /> : r.poster ? <img src={r.poster} alt="" loading="lazy" /> : <video src={r.src + '#t=1'} preload="metadata" muted tabIndex={-1} />}<span>{r.title}</span></button>)}</div>}
  </div>
}

// animation films are saved as 我的檔案/4_做好的作品/動畫_<title>/<title>.mp4 (older ones: ClaudeAnimationBase_<title>)
export const films = (a: Archive | null) => (a?.groups || []).filter((g) => /^(動畫|ClaudeAnimationBase)/.test(g.name)).flatMap((g) => g.files.filter((f) => f.kind === 'video'))

/** For a film made before the app kept its storyboard: paste the production prompt that is still at hand. */
function PasteRecord({ film, onSaved }: { film: string; onSaved: () => void }) {
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const save = async () => {
    const r = await api('/animation/attach', { body: { film, prompt: text } })
    if (!r.ok) return setErr(r.error)
    onSaved()
  }
  return <div>
    <p className="hint">這部是舊的，當初沒有記下分鏡和提示詞。你手上還有的話（例如聊天紀錄或筆記），貼在下面。存好之後會跟這部片連在一起，以後都看得到。</p>
    <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder="在這裡貼上製作提示詞…" style={{ width: '100%', fontSize: 13 }} />
    <div className="row" style={{ marginTop: 4 }}><button type="button" className="btn small" disabled={text.trim().length < 20} onClick={save}>存下來</button>{err && <span className="err">{err}</span>}</div>
  </div>
}

export function FilmGallery({ data, empty, reload }: { data: Archive | null; empty?: string; reload: () => void }) {
  const [err, setErr] = useState('')
  // the storyboard each film was made from: its idea and production prompt are what makes it reproducible
  const [boards, setBoards] = useState<Board[]>([])
  const loadBoards = () => { api<AnimInfo>('/animation').then((d) => setBoards(d.boards)).catch(() => {}) }
  useEffect(() => { loadBoards() }, [])
  if (!data) return <p className="hint">讀取中…</p>
  const list = films(data)
  if (!list.length) return empty ? <p className="hint">{empty}</p> : null
  const boardOf = (f: { path: string; name: string }) => boards.find((b) => b.film?.file === f.path) || boards.find((b) => b.title === f.name.replace(/\.mp4$/i, ''))
  const reveal = async (p: string) => { const r = await api('/archive/reveal', { body: { path: p } }); setErr(r.ok ? '' : r.error) }
  const recycle = async (p: string, name: string) => {
    if (!confirm(`要把「${name}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return
    const v = document.querySelector<HTMLVideoElement>('.bigscreen video'), src = v?.getAttribute('src')
    if (v && src) { v.pause(); v.removeAttribute('src'); v.load() }
    const r = await api('/archive/recycle', { body: { path: p } }); setErr(r.ok ? '' : r.error)
    if (r.ok) reload(); else if (v && src) v.setAttribute('src', src)
  }
  return <>
    {err && <p className="err">{err}</p>}
    <Cinema list={list.map((f) => {
      const b = boardOf(f)
      return { key: f.path, title: f.name.replace(/\.mp4$/i, ''), src: archiveSrc(f.path),
        note: b ? undefined : '舊的：當初沒有記下分鏡和提示詞。可以按下面「補上製作提示詞」，把手上的提示詞貼進來。',
        actions: <><a className="btn small ghost" href={archiveSrc(f.path) + '?download'}>下載 MP4</a><button type="button" className="btn small ghost" onClick={() => reveal(f.path)}>打開位置</button><button type="button" className="link danger" onClick={() => recycle(f.path, f.name)}>丟回收筒</button></>,
        see: b ? { label: '打開作品頁（設計與提示詞）', body: <FilmWork b={b} /> } : { label: '補上製作提示詞', body: <PasteRecord film={f.path} onSaved={loadBoards} /> } }
    })} />
  </>
}

/** The same films, listed under 做影片 as well. */
export function MyFilms() {
  const [data, setData] = useState<Archive | null>(null)
  const load = () => api<Archive>('/archive').then(setData).catch(() => {})
  useEffect(() => { load() }, [])
  if (!films(data).length) return null
  return <><h4 className="sec">做好的動畫片<small>（{films(data).length}）</small></h4><FilmGallery data={data} reload={load} /></>
}
