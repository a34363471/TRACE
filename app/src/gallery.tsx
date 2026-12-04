// 成果展示: each kind of work gets its own scene (decks keep the TV cards in pages.tsx) — a DJ desk for music, a cinema
// for videos and animation films, a gallery wall for pictures, a recording booth for voice. Drawn with CSS/SVG on this
// PC; every control does something real and every item can be shown in File Explorer.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from './api'
import { archiveSrc } from './anim'
import type { Archive } from './archive'
import './scenes.css'

export type ToolWork = { id: string; kind: 'music' | 'image' | 'speak' | 'transcribe'; status: string; file?: string; text?: string; at: string; heard?: string | null; brief: { prompt?: string; seconds?: number; text?: string; file?: string; voiceName?: string } }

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
    </div>
    <div className="shelf" role="list">{list.map((j) => <button type="button" role="listitem" key={j.id} className={'sleeve' + (j.id === now.id ? ' on' : '')} aria-pressed={j.id === now.id} onClick={() => pick(j)}>
      <i aria-hidden="true" /><span>{nameOf(j)}</span></button>)}</div>
  </div>
}

function Wall({ list, say, reload }: { list: ToolWork[]; say: (t: string) => void; reload: () => void }) {
  const [big, setBig] = useState<ToolWork | null>(null)
  useEffect(() => {
    if (!big) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setBig(null) } }
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true)
  }, [big])
  return <div className="wall">{list.map((j) => <figure key={j.id}>
    <button type="button" className="frame" onClick={() => setBig(j)} aria-label="放大看"><img src={file(j)} alt={nameOf(j)} loading="lazy" /></button>
    <figcaption><b>{nameOf(j)}</b><small>{when(j.at)}</small>
      <div className="row"><a className="btn small ghost" href={file(j, true)}>下載</a><Reveal kind="tool" id={j.id} say={say} /><Trash name={nameOf(j)} path={`/tools/${encodeURIComponent(j.id)}`} done={reload} /></div></figcaption>
  </figure>)}
    {big && createPortal(<div className="lightbox" role="dialog" aria-label="放大看" onClick={() => setBig(null)}><img src={file(big)} alt={nameOf(big)} /><button type="button" className="btn small">關閉</button></div>, document.body)}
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
        <div className="row"><a className="btn small ghost" href={file(now, true)}>下載</a><Reveal kind="tool" id={now.id} say={say} /><Trash name={nameOf(now)} path={`/tools/${encodeURIComponent(now.id)}`} done={reload} /></div>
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
  const list = jobs.filter((j) => kinds.includes(j.kind) && j.status === 'ready' && j.file)
  if (!list.length) return <p className="hint">{empty} <button className="link" onClick={onMake}>去小工具做 →</button></p>
  const Scene = kinds[0] === 'music' ? DJ : kinds[0] === 'image' ? Wall : Booth
  return <Scene key={list.length} list={list} say={say} reload={reload} />
}

export type Reel = { key: string; title: string; src: string; poster?: string; actions: React.ReactNode; info?: string; note?: string }

/** A screen between the house's own curtains; the strip underneath chooses what is on. */
export function Cinema({ list }: { list: Reel[] }) {
  const [key, setKey] = useState(list[0].key)
  const video = useRef<HTMLVideoElement>(null)
  const wanted = useRef(false)
  const now = list.find((r) => r.key === key) || list[0]
  useEffect(() => { if (wanted.current) video.current?.play().catch(() => {}); wanted.current = false }, [now.key])
  const pick = (r: Reel) => { wanted.current = true; setKey(r.key) }
  return <div className="scene-wrap">
    <div className="cinema">
      <div className="bigscreen"><video key={now.key} ref={video} controls preload="metadata" poster={now.poster} src={now.src} /></div>
      <i className="drape l" aria-hidden="true" /><i className="drape r" aria-hidden="true" />
      <i className="seats" aria-hidden="true" />
    </div>
    <div className="nowcard">
      <b>{now.title}</b>{now.info && <small className="hint">{now.info}</small>}{now.note && <p className="hint">{now.note}</p>}
      <div className="row">{now.actions}</div>
    </div>
    {list.length > 1 && <div className="posters" role="list">{list.map((r) => <button type="button" role="listitem" key={r.key} className={'poster' + (r.key === now.key ? ' on' : '')} aria-pressed={r.key === now.key} onClick={() => pick(r)}>
      {r.poster ? <img src={r.poster} alt="" loading="lazy" /> : <video src={r.src + '#t=1'} preload="metadata" muted tabIndex={-1} />}<span>{r.title}</span></button>)}</div>}
  </div>
}

// animation films are saved as 我的檔案/4_做好的作品/動畫_<title>/<title>.mp4 (older ones: ClaudeAnimationBase_<title>)
export const films = (a: Archive | null) => (a?.groups || []).filter((g) => /^(動畫|ClaudeAnimationBase)/.test(g.name)).flatMap((g) => g.files.filter((f) => f.kind === 'video'))

export function FilmGallery({ data, empty, reload }: { data: Archive | null; empty?: string; reload: () => void }) {
  const [err, setErr] = useState('')
  if (!data) return <p className="hint">讀取中…</p>
  const list = films(data)
  if (!list.length) return empty ? <p className="hint">{empty}</p> : null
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
    <Cinema list={list.map((f) => ({ key: f.path, title: f.name.replace(/\.mp4$/i, ''), src: archiveSrc(f.path),
      actions: <><a className="btn small ghost" href={archiveSrc(f.path) + '?download'}>下載 MP4</a><button type="button" className="btn small ghost" onClick={() => reveal(f.path)}>打開位置</button><button type="button" className="link danger" onClick={() => recycle(f.path, f.name)}>丟回收筒</button></> }))} />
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
