// Background music for the app. The tracks in public/bgm were made on this PC with ACE-Step 1.5 (app/server/music/ace_gen.py).
import { useEffect, useRef, useState } from 'react'
import { api } from './api'

export const TRACKS = [
  { k: 'morning', label: '晨光鋼琴', sub: '放鬆、輕輕的節拍' },
  { k: 'afternoon', label: '午後咖啡館', sub: '明亮、有精神' },
  { k: 'night', label: '星夜', sub: '安靜、慢慢的' },
  { k: 'pixel', label: '像素小鎮', sub: '可愛的遊戲風' },
]

// 30-second samples made on this PC with ACE-Step 1.5 (the same music model as 做配樂).
// PRESETS: one per style button in 小工具 → AI 配樂, made from that button's exact prompt (seed 7) on 2026-12-10.
export const PRESETS: [string, string, string][] = [
  ['p1', '輕快教學', 'light upbeat background music, soft claps, ukulele, friendly, positive, simple'],
  ['p2', '溫暖鋼琴', 'warm gentle piano, soft strings, calm and hopeful, cinematic background'],
  ['p3', 'Lofi 生活', 'chill lofi hip hop, boom bap beat, warm piano chords, vinyl crackle, relaxed'],
  ['p4', '科技宣傳', 'futuristic tech product launch, pulsing synth arpeggios, steady kick, cinematic build'],
  ['p5', '可愛 8-bit', 'cute chiptune 8-bit, bouncy square wave melody, playful, happy video game'],
  ['p6', '熱血電子', 'energetic electronic, four-on-the-floor kick, punchy drums, heavy bass, hype'],
]
// more samples, one per kind of video 做影片 cuts to music
const SAMPLES = [['01', '遊戲卡點・電子'], ['02', '遊戲卡點・Phonk'], ['03', '教學片・輕快'], ['04', '宣傳片・未來感'], ['05', '生活 vlog・Lofi'], ['06', '可愛・像素']]
export const SAMPLE_COUNT = PRESETS.length + SAMPLES.length
/** every sample, for 成果展示 → 音樂 */
export function MusicSamples() {
  return <>
    <h4>配樂範例<small className="hint">（{SAMPLE_COUNT} 首，都是這台電腦用「AI 配樂」做的 30 秒範例）</small></h4>
    <ul className="takes">{PRESETS.map(([k, label]) => <li key={k}><b>{label}</b><small className="hint">小工具的風格按鈕</small><audio controls preload="none" src={`/music-samples/${k}.mp3`} /></li>)}
      {SAMPLES.map(([k, label]) => <li key={k}><b>{label}</b><small className="hint">做影片的配樂</small><audio controls preload="none" src={`/music-samples/${k}.mp3`} /></li>)}</ul>
  </>
}

/** The app's own background tracks, playable: they show what the music tool can make (made on this PC with ACE-Step 1.5). */
export function BuiltinMusic() {
  return <>
    <h4>TRACE 內建配樂<small className="hint">（{TRACKS.length} 首，用這台電腦的 ACE-Step 做的，也是 app 的背景音樂）</small></h4>
    <ul className="takes">{TRACKS.map((t) => <li key={t.k}><b>{t.label}</b><small className="hint">{t.sub}</small><audio controls preload="none" src={`/bgm/${t.k}.mp3`} /></li>)}</ul>
  </>
}

const read = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d } catch { return d } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private window */ } }

export function Bgm({ started }: { started: boolean }) {
  const [track, setTrack] = useState(() => read('trace-bgm', 'morning'))
  const [vol, setVol] = useState(() => Number(read('trace-bgm-vol', '0.35')))
  const [open, setOpen] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const audio = useRef<HTMLAudioElement>(null)
  const ducked = useRef(new Set<EventTarget>())
  const [list, setList] = useState(false) // the dropdown: closed shows only the chosen track
  const [last, setLast] = useState(() => read('trace-bgm-last', read('trace-bgm', 'morning') || 'morning')) // kept while switched off
  const [mine, setMine] = useState<{ k: string; label: string; sub: string }[]>([]) // music the user made in 小工具
  useEffect(() => {
    if (!open) return setList(false)
    api<{ jobs: { id: string; kind: string; status: string; brief: { prompt?: string; seconds?: number } }[] }>('/tools')
      .then((d) => setMine(d.jobs.filter((j) => j.kind === 'music' && j.status === 'ready').map((j) => ({ k: 'mine:' + j.id, label: (j.brief.prompt || '我做的配樂').slice(0, 18), sub: `我做的配樂・${j.brief.seconds || '?'} 秒` })))).catch(() => {})
  }, [open])

  const play = () => {
    const a = audio.current
    if (!a || ducked.current.size) return
    a.play().then(() => setBlocked(false)).catch(() => setBlocked(true))
  }

  useEffect(() => {
    const a = audio.current!
    a.volume = vol; write('trace-bgm-vol', String(vol))
  }, [vol])
  useEffect(() => {
    write('trace-bgm', track)
    if (!track || !started) audio.current?.pause()
    else play()
  }, [track, started])

  // Stay quiet while any video or voice in the app is playing with sound.
  useEffect(() => {
    const done = (t: EventTarget) => { if (ducked.current.delete(t) && !ducked.current.size && audio.current?.getAttribute('src')) play() }
    const on = (e: Event) => {
      const t = e.target as HTMLMediaElement
      if (t === audio.current) return
      if (e.type === 'play' || e.type === 'volumechange') {
        if (!t.paused && !t.muted && t.volume > 0) { ducked.current.add(t); audio.current?.pause() } else done(t)
      } else done(t)
    }
    const names = ['play', 'pause', 'ended', 'volumechange', 'emptied']
    names.forEach((n) => document.addEventListener(n, on, true))
    // A removed <video> fires no event on the document, so drop detached ones here.
    const sweep = setInterval(() => ducked.current.forEach((t) => { if (!(t as HTMLMediaElement).isConnected) done(t) }), 1500)
    return () => { names.forEach((n) => document.removeEventListener(n, on, true)); clearInterval(sweep) }
  }, [])

  // close the menu on Esc or a click anywhere outside it, like every other popup in TRACE
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const down = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('keydown', key); document.addEventListener('pointerdown', down)
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', down) }
  }, [open])

  const pick = (k: string) => { setTrack(k); setLast(k); write('trace-bgm-last', k); setList(false); if (k === track) play() }
  const power = (on: boolean) => { setTrack(on ? last : ''); if (on && last === track) play() }
  const all = [...TRACKS, ...mine]
  const now = all.find((t) => t.k === (track || last)) || { k: last, label: last.startsWith('mine:') ? '我做的配樂' : TRACKS[0].label, sub: '' }
  const src = !track ? undefined : track.startsWith('mine:') ? `/tools/${encodeURIComponent(track.slice(5))}/music.mp3` : `/bgm/${track}.mp3`

  return (
    <div className="bgm" ref={box}>
      <button type="button" className="theme" onClick={() => setOpen((v) => !v)} aria-label="背景音樂" aria-expanded={open} title="背景音樂">{track && !blocked ? '🎵' : '🔇'}</button>
      <audio ref={audio} src={src} loop preload="none" onCanPlay={() => { if (started && track && audio.current?.paused) play() }} />
      {open && (
        <div className="bgmmenu paper" role="dialog" aria-label="背景音樂">
          <b>背景音樂</b>
          <label className="bgmswitch"><input type="checkbox" checked={!!track} onChange={(e) => power(e.target.checked)} /> 播放網站背景音樂</label>
          <button type="button" className="bgmpick" aria-expanded={list} onClick={() => setList((v) => !v)}><span>{now.label}</span><small>{list ? '收起清單 ▴' : '換一首 ▾'}</small></button>
          {list && <div className="bgmlist">{all.map((t) => (
            <button type="button" key={t.k} className={track === t.k ? 'on' : ''} aria-pressed={track === t.k} onClick={() => pick(t.k)}><span>{t.label}</span><small>{t.sub}</small></button>
          ))}</div>}
          <label>音量<input type="range" min="0" max="1" step="0.05" value={vol} onChange={(e) => setVol(Number(e.target.value))} /></label>
          <small>內建四首是用這台電腦的 AI（ACE-Step）做的。你在「小工具 → AI 配樂」做的音樂也能選。</small>
        </div>
      )}
    </div>
  )
}
