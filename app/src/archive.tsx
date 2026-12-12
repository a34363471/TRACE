import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from './api'
import { HowButton } from './worknotes'
import './workpage.css'

export type Archive = { found: boolean; dir: string; groups: { name: string; cover?: string; files: { path: string; name: string; kind: 'play' | 'video' | 'slides' | 'doc' | 'pdf' | 'image' | 'text' | 'music'; size: number }[] }[] }

const src = (p: string) => `/archive/${p.split('/').map(encodeURIComponent).join('/')}`
const mb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

// a folder holding several pictures and nothing but pictures and their notes is one set, shown as one cover
const isSet = (g: Archive['groups'][number]) => g.files.filter((f) => f.kind === 'image').length > 1 && g.files.every((f) => f.kind === 'image' || f.kind === 'text')

/** small page previews of a hand-made deck (.html): page n is reached the same way the 下一頁 button does, by sending 'trace-next' n times */
function DeckMini({ url, page }: { url: string; page: number }) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [k, setK] = useState(0.2)
  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const fit = () => setK(Math.min(el.clientWidth / 1920, el.clientHeight / 1080))
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect()
  }, [])
  const turnTo = () => { for (let i = 0; i < page; i++) setTimeout(() => frame.current?.contentWindow?.postMessage('trace-next', '*'), 500 + i * 700) }
  return <div className="mini"><div className="slidebox" ref={box}>
    <iframe ref={frame} src={url} title={`第 ${page + 1} 頁預覽`} sandbox="allow-scripts" loading="lazy" onLoad={turnTo} style={{ width: 1920, height: 1080, transform: `translate(-50%,-50%) scale(${k})`, pointerEvents: 'none' }} />
  </div></div>
}

/** Works already sitting in the 成果 folder: played or downloaded straight from there. */
export function ArchiveList({ data, reload, hideHint }: { data: Archive | null; reload?: () => void; hideHint?: boolean }) {
  const [playing, setPlaying] = useState('')
  const [view, setView] = useState<{ name: string; url: string } | null>(null)
  const [msg, setMsg] = useState('')
  const [opened, setOpened] = useState('') // the picture set that is open
  // everything opens inside TRACE: HTML as a page, PPTX/Word as a PDF made on this PC
  const open = async (f: { path: string; name: string; kind: string }) => {
    if (f.kind === 'play' || f.kind === 'pdf' || f.kind === 'image' || f.kind === 'text' || f.kind === 'music') return setView({ name: f.name, url: src(f.path) })
    setMsg('準備預覽中（在這台電腦轉成 PDF，第一次要幾秒）…')
    const r = await api('/archive/preview', { body: { path: f.path } }); setMsg(r.ok ? '' : r.error)
    if (r.ok) setView({ name: f.name, url: r.url })
  }
  const turn = (m: string) => (document.getElementById('archview') as HTMLIFrameElement | null)?.contentWindow?.postMessage(m, '*')
  useEffect(() => { // arrow keys turn deck pages while a page is open; Esc closes it
    if (!view) return
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); turn('trace-next') } else if (e.key === 'ArrowLeft') { e.preventDefault(); turn('trace-prev') } else if (e.key === 'Escape') setView(null) }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [view])
  const reveal = (p: string) => api('/archive/reveal', { body: { path: p } })
  const recycle = async (f: { path: string; name: string }) => { if (!confirm(`要把「${f.name}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return; const r = await api('/archive/recycle', { body: { path: f.path } }); if (!r.ok) setMsg(r.error); reload?.() }
  if (!data) return <p className="hint">讀取中…</p>
  if (!data.groups.length) return <p className="hint">{data.found ? '成果資料夾裡還沒有可以看的檔案。' : '這台電腦找不到成果資料夾。'}</p>
  return <div className="archive">
    {!hideHint && <p className="hint">這些是做好的檔案（我的檔案／4_做好的作品）。按「打開」在 TRACE 裡看；「丟到回收筒」前會先問。</p>}
    {msg && <p className="hint">{msg}</p>}
    {view && createPortal(<div className="sgal" onClick={() => setView(null)}><div className="sgal-box viewer" onClick={(e) => e.stopPropagation()}>
      <header className="sgal-top"><div><b>{view.name}</b></div><button className="btn small ghost" onClick={() => setView(null)}>關閉</button></header>
      <iframe id="archview" title={view.name} src={view.url} style={{ width: '100%', height: 'calc(100vh - 200px)', border: 0, background: '#000' }} />
      {/\.html?$/i.test(view.name) && <div className="row" style={{ justifyContent: 'center', padding: 10 }}><button className="btn small ghost" onClick={() => turn('trace-prev')}>‹ 上一頁</button><button className="btn small" onClick={() => turn('trace-next')}>下一頁 ›</button></div>}</div></div>, document.body)}
    <div className="covers">{data.groups.filter(isSet).map((g) => { const pics = g.files.filter((f) => f.kind === 'image'); return <button type="button" key={g.name} className={'cover' + (opened === g.name ? ' on' : '')} aria-expanded={opened === g.name} onClick={() => setOpened(opened === g.name ? '' : g.name)}>
      <img src={src(g.cover || pics[0].path)} alt="" loading="lazy" /><b>{g.name}</b><small>{pics.length} 張</small></button> })}</div>
    {data.groups.filter((g) => isSet(g) && g.name === opened).map((g) => <section key={g.name} className="gcard">
      <div className="row"><b className="grow">{g.name}</b><HowButton k={'dir:' + g.name} title={g.name} /><button className="btn small ghost" onClick={() => reveal(g.files[0].path)}>打開資料夾</button></div>
      <div className="covers">{g.files.filter((f) => f.kind === 'image').map((f) => <button type="button" key={f.path} className="cover" onClick={() => open(f)}><img src={src(f.path)} alt={f.name} loading="lazy" /><small>{f.name.replace(/\.\w+$/, '')}</small></button>)}</div>
    </section>)}
    {data.groups.filter((g) => !isSet(g)).map((g) => <section key={g.name} className="gcard">
      {(() => {
        // a deck made by hand: an .html with a .pptx of the same name. Show a few pages and a 播放 button, like the decks made in the app
        const stem = (p: string) => p.replace(/\.[^./]+$/, '')
        const deck = g.files.find((f) => f.kind === 'play' && g.files.some((x) => x.kind === 'slides' && stem(x.path) === stem(f.path)))
        return <>
          <div className="row"><b className="grow">{g.name}</b>{deck && <button className="btn" onClick={() => open(deck)}>播放</button>}{g.files.length > 1 && <HowButton k={'dir:' + g.name} title={g.name} />}</div>
          {deck && <div className="minis">{[0, 1, 2].map((n) => <DeckMini key={n} url={src(deck.path)} page={n} />)}</div>}
        </>
      })()}
      {g.files.map((f) => <div key={f.path}>
        <div className="row">
          <span className="grow">{f.name}</span><small>{mb(f.size)}</small>
          {f.kind === 'video' && <button className="btn small ghost" onClick={() => setPlaying(playing === f.path ? '' : f.path)}>{playing === f.path ? '收起' : '播放'}</button>}
          {f.kind !== 'video' && <button className="btn small ghost" onClick={() => open(f)}>打開</button>}
          <HowButton k={'file:' + f.path} share={'dir:' + g.name} title={f.name} />
          <a className="btn small ghost" href={src(f.path) + '?download'}>下載</a>
          <button className="btn small ghost" onClick={() => reveal(f.path)}>打開位置</button>
          <button className="link danger" onClick={() => recycle(f)}>丟到回收筒</button>
        </div>
        {playing === f.path && <video controls autoPlay src={src(f.path)} style={{ width: '100%', maxHeight: 400, borderRadius: 12 }} />}
      </div>)}
    </section>)}
  </div>
}
