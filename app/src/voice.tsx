// 錄我的聲音: record several takes, delete the ones you don't like, cut off a bad start or end on the waveform,
// then keep one as a voice for voice-over. Recording and cutting happen in this window; only the kept part is saved, on this PC.
// Several voices can be saved; one is the primary voice, and each video can pick another.
import { useEffect, useRef, useState } from 'react'
import { api, uploadVoice } from './api'

export type SavedVoice = { id: string; name: string; text: string; seconds: number; at: string; primary: boolean }
export type VoiceInfo = { profile: { id: string; name: string; text: string; seconds: number; at: string } | null; voices: SavedVoice[]; ready: { use: boolean; why?: string } }

/** Which saved voice to narrate with. '' = whatever the primary voice is. */
export function VoicePick({ voices, value, onChange }: { voices: SavedVoice[]; value: string; onChange: (id: string) => void }) {
  if (voices.length < 2) return null
  return <label className="field voicepick">用誰的聲音
    <select value={voices.some((v) => v.id === value) ? value : ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">{`主要聲音：${voices.find((v) => v.primary)?.name || ''}`}</option>
      {voices.filter((v) => !v.primary).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
    </select></label>
}
// the sentence a new user reads aloud; it doubles as the transcript the voice model needs
/** 成果展示 → 聲音: every saved voice (data/voice and data/voices/*), each with a player. Loaded only when 試聽 is pressed. */
export function SavedVoiceList({ voices, onRecord }: { voices: SavedVoice[] | null; onRecord: () => void }) {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const play = async (id: string) => {
    setErr('')
    const r = await fetch(`/api/voice/${id}/audio`, { headers: { 'x-trace': '1' } }).catch(() => null)
    if (!r || !r.ok || !(r.headers.get('content-type') || '').startsWith('audio')) return setErr('這個聲音的錄音檔讀不到，可能被移走了。')
    const u = URL.createObjectURL(await r.blob())
    setUrls((x) => ({ ...x, [id]: u }))
  }
  if (!voices) return <p className="hint">讀取中…</p>
  return <div className="voicebox">
    <h4 className="sec">存好的聲音<small>（{voices.length}）</small></h4>
    {!voices.length ? <p className="hint">還沒有存任何聲音。<button className="link" onClick={onRecord}>去錄我的聲音 →</button></p> : <ul className="takes">{voices.map((v) => (
      <li key={v.id} className={v.primary ? 'on' : ''}>
        <span>🎙️ <b>{v.name}</b>・{v.seconds} 秒{v.at ? `・${String(v.at).slice(0, 10)} 存的` : ''}</span>
        {v.primary && <span className="chip ok">主要聲音</span>}
        {urls[v.id] ? <audio controls autoPlay src={urls[v.id]} /> : <button className="btn small ghost" onClick={() => play(v.id)}>▶ 試聽</button>}
      </li>))}</ul>}
    {err && <p className="err">{err}</p>}
    {!!voices.length && <p className="hint">這些是你錄下來、拿來唸旁白的聲音，只存在這台電腦。要改名字、換主要聲音或刪掉，到「小工具 → 錄我的聲音」。<button className="link" onClick={onRecord}>去錄我的聲音 →</button></p>}
  </div>
}

export const READ_ALOUD = '大家好，這是我自己錄的一段聲音。接下來你聽到的旁白，就是 AI 用我的聲音唸出來的。請多多指教。'
const MAX_TAKES = 5, MAX_SEC = 30
type Take = { id: number; blob: Blob; url: string; dur: number; peaks: number[] }

// loudness per small slice, for drawing the waveform
async function analyse(blob: Blob): Promise<{ dur: number; peaks: number[] }> {
  try {
    const ctx = new AudioContext()
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer())
    ctx.close()
    const d = buf.getChannelData(0), n = 240, step = Math.max(1, Math.floor(d.length / n)), peaks: number[] = []
    for (let i = 0; i < n; i++) { let m = 0; for (let k = i * step; k < Math.min(d.length, (i + 1) * step); k += 8) m = Math.max(m, Math.abs(d[k])); peaks.push(m) }
    const top = Math.max(...peaks, 0.01)
    return { dur: buf.duration, peaks: peaks.map((p) => p / top) }
  } catch { return { dur: 0, peaks: [] } }
}

function Wave({ take, cut, setCut, playAt }: { take: Take; cut: [number, number]; setCut: (c: [number, number]) => void; playAt: number | null }) {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = cv.current; if (!c) return
    const g = c.getContext('2d')!, W = c.width, H = c.height, n = take.peaks.length
    g.clearRect(0, 0, W, H)
    const css = getComputedStyle(c)
    take.peaks.forEach((p, i) => {
      const t = (i / n) * take.dur, inside = t >= cut[0] && t <= cut[1]
      g.fillStyle = inside ? css.getPropertyValue('--wave-on').trim() || '#4f8fd0' : css.getPropertyValue('--wave-off').trim() || '#c9ced8'
      const h = Math.max(2, p * (H - 8)); g.fillRect((i / n) * W, (H - h) / 2, Math.max(1, W / n - 1), h)
    })
    if (playAt != null) { g.fillStyle = '#e0522f'; g.fillRect((playAt / take.dur) * W, 0, 2, H) }
  }, [take, cut, playAt])
  const f = (t: number) => `${t.toFixed(1)} 秒`
  return (
    <div className="wave">
      <canvas ref={cv} width={960} height={90} />
      <div className="wave-cut">
        <label>從 <input type="range" min={0} max={take.dur} step={0.1} value={cut[0]} onChange={(e) => setCut([Math.min(Number(e.target.value), cut[1] - 1), cut[1]])} /> {f(cut[0])}</label>
        <label>到 <input type="range" min={0} max={take.dur} step={0.1} value={cut[1]} onChange={(e) => setCut([cut[0], Math.max(Number(e.target.value), cut[0] + 1)])} /> {f(cut[1])}</label>
      </div>
      <p className="hint">藍色是會留下的部分。開頭的雜音、唸錯的結尾，拉一下就剪掉了（留下 {f(cut[1] - cut[0])}）。</p>
    </div>
  )
}

// when one word keeps being read wrong: say how to read it instead. Only the voice changes, captions keep the real word.
function PronFixes() {
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => { api<{ fixes: { from: string; to: string }[] }>('/voice/pron').then((r) => setText((r.fixes || []).map((x) => `${x.from}=${x.to}`).join('\n'))).catch(() => {}) }, [])
  const save = async () => {
    const fixes = text.split('\n').map((l) => l.split(/[=＝]/)).filter((p) => p.length === 2).map(([from, to]) => ({ from, to }))
    const r = await api('/voice/pron', { method: 'PUT', body: { fixes } })
    setMsg(r.ok ? `存好了（${r.fixes.length} 組）。之後所有配音（影片旁白、試聽）都會先照這樣換掉再唸。` : r.error)
  }
  return (
    <details className="pron">
      <summary>某個字一直唸錯？</summary>
      <p className="hint">TRACE 已經自動處理大部分唸錯：配音前會先把繁體字轉成簡體字再給聲音模型（以前「報告」唸成「報誥」、「網站」唸成「羊展」，就是這樣解決的），所以這裡一開始是空的。以前做影片時改過的唸法（例如「量」），是寫在那支影片自己的配音稿裡，沒有存到這裡。</p>
      <label className="field">還是唸錯的，一行一組：原本的詞=改唸成。只改聲音，字幕還是原本的字。一個字有兩種唸法（像「量」）時，要寫整個詞，不要只寫一個字，例如：<br />量測=涼測　（ㄌㄧㄤˊ）<br />重量=重亮　（ㄌㄧㄤˋ）
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={'量測=涼測\n重量=重亮'} /></label>
      <div className="row"><button type="button" className="btn small ghost" onClick={save}>儲存唸法</button><span className="hint">{msg}</span></div>
    </details>
  )
}

export function VoiceSetup({ info, onChange }: { info: VoiceInfo | null; onChange: () => void }) {
  const [text, setText] = useState(READ_ALOUD)
  const [ok, setOk] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [rec, setRec] = useState<MediaRecorder | null>(null)
  const [secs, setSecs] = useState(0)
  const [takes, setTakes] = useState<Take[]>([])
  const [sel, setSel] = useState<number | null>(null)
  const [cut, setCut] = useState<[number, number]>([0, 0])
  const [playAt, setPlayAt] = useState<number | null>(null)
  const [saved, setSaved] = useState<{ id: string; url: string } | null>(null)
  const [replace, setReplace] = useState('')
  const [name, setName] = useState('')
  const [primary, setPrimary] = useState(false)
  const voices = info?.voices || []
  const audio = useRef<HTMLAudioElement | null>(null)
  const take = takes.find((t) => t.id === sel) || null
  const choose = (t: Take) => { setSel(t.id); setCut([0, Math.min(t.dur, MAX_SEC)]) }

  const add = async (blob: Blob) => {
    const a = await analyse(blob)
    const t: Take = { id: Date.now(), blob, url: URL.createObjectURL(blob), ...a }
    setTakes((ts) => [...ts, t].slice(-MAX_TAKES)); choose(t)
    if (!a.dur) setMsg('這段錄音在這個視窗裡畫不出波形，但還是可以存。')
  }
  const record = async () => {
    if (rec) return rec.stop()
    setMsg(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(stream), parts: Blob[] = []
      const t0 = Date.now(), tick = setInterval(() => setSecs(Math.round((Date.now() - t0) / 1000)), 250)
      r.ondataavailable = (e) => parts.push(e.data)
      r.onstop = () => { clearInterval(tick); stream.getTracks().forEach((t) => t.stop()); setRec(null); setSecs(0); add(new Blob(parts, { type: r.mimeType })) }
      r.start(); setRec(r)
      setTimeout(() => { if (r.state === 'recording') r.stop() }, (MAX_SEC + 5) * 1000)
    } catch { setMsg('打不開麥克風。請在視窗上方允許使用麥克風，或改用「選錄音檔」。') }
  }
  const remove = (t: Take) => { URL.revokeObjectURL(t.url); setTakes((ts) => ts.filter((x) => x.id !== t.id)); if (sel === t.id) setSel(null) }
  // play only the part that will be kept
  const listenCut = () => {
    if (!take) return
    audio.current?.pause()
    const a = new Audio(take.url); audio.current = a
    a.currentTime = cut[0]; a.play()
    const tick = () => { if (a.paused) return setPlayAt(null); if (a.currentTime >= cut[1]) { a.pause(); return setPlayAt(null) } setPlayAt(a.currentTime); requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  }
  const save = async () => {
    if (!take) return setMsg('請先錄一段，或選一個錄音檔。')
    if (!ok) return setMsg('請先勾選上面的同意框。')
    const old = voices.find((v) => v.id === replace)
    if (old && !confirm(`要換掉「${old.name}」的錄音嗎？舊的錄音會丟到資源回收筒。`)) return
    setBusy(true); setMsg(null)
    const r = await uploadVoice(take.blob, text, ok, take.dur ? { start: cut[0], end: cut[1] } : undefined, { name: name.trim(), replace: old?.id || '', primary: primary || !voices.length }); setBusy(false)
    if (!r.ok) return setMsg(r.error)
    setMsg(`存好了：「${r.name}」（${r.seconds} 秒）。${r.note || ''}`); setOk(false); setSaved(null); setName(''); setReplace(''); setPrimary(false); onChange()
  }
  const listen = async (id: string) => {
    const r = await fetch(`/api/voice/${id}/audio`, { headers: { 'x-trace': '1' } })
    setSaved({ id, url: URL.createObjectURL(await r.blob()) })
  }
  const makePrimary = async (v: SavedVoice) => { const r = await api(`/voice/${v.id}/primary`, { body: {} }); if (!r.ok) return setMsg(r.error); onChange() }
  const rename = async (v: SavedVoice) => {
    const n = prompt('這個聲音要叫什麼？（例如：小明、小美）', v.name)?.trim()
    if (!n) return
    const r = await api(`/voice/${v.id}/name`, { body: { name: n } }); if (!r.ok) return setMsg(r.error); onChange()
  }
  const removeSaved = async (v: SavedVoice) => {
    if (!confirm(`要把「${v.name}」的聲音丟到資源回收筒嗎？`)) return
    const r = await api(`/voice/${v.id}`, { method: 'DELETE' }); if (!r.ok) return setMsg(r.error); setSaved(null); onChange()
  }

  return (
    <div className="voicebox">
      {voices.length ? <>
        <p><b>已經存好的聲音</b></p>
        <ul className="takes">{voices.map((v) => (
          <li key={v.id} className={v.primary ? 'on' : ''}>
            <span>🎙️ {v.name}・{v.seconds} 秒</span>
            {v.primary ? <span className="chip ok">主要聲音</span> : <button className="btn small ghost" onClick={() => makePrimary(v)}>設為主要聲音</button>}
            <button className="link" onClick={() => listen(v.id)}>聽聽看</button>
            <button className="link" onClick={() => rename(v)}>改名字</button>
            <button className="link danger" onClick={() => removeSaved(v)}>丟到回收筒</button>
          </li>))}</ul>
        <p className="hint">做影片時沒有另外挑，就用「主要聲音」。</p>
      </> : <p className="hint">還沒有存任何聲音。錄一段，旁白就能用那個聲音唸。</p>}
      {saved && <audio controls autoPlay src={saved.url} />}
      <p><b>照著唸</b>{`：找安靜的地方，按「開始錄音」，唸下面這段（10～30 秒）。不滿意就再錄一次，最多留 ${MAX_TAKES} 段。`}</p>
      <label className="field">要唸的句子（可以改，但要和你唸的一字不差）<textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <div className="row">
        <button type="button" className={'btn small' + (rec ? ' rec' : '')} onClick={record}>{rec ? `■ 停止錄音（${secs} 秒）` : '● 開始錄音'}</button>
        <label className="hint">或選錄音檔 <input type="file" accept="audio/*,video/mp4" onChange={(e) => { const f = e.target.files?.[0]; if (f) add(f); e.target.value = '' }} /></label>
      </div>
      {takes.length > 0 && <>
        <p><b>挑一段</b>：點圓圈選要用的那段，不要的按「刪掉」。</p>
        <ul className="takes">{takes.map((t, i) => (
          <li key={t.id} className={t.id === sel ? 'on' : ''}>
            <label className="takepick"><input type="radio" name="take" checked={t.id === sel} onChange={() => choose(t)} /> {`第 ${i + 1} 段${t.dur ? `・${t.dur.toFixed(1)} 秒` : ''}`}</label>
            <audio controls src={t.url} />
            <button className="link danger" onClick={() => remove(t)}>刪掉</button>
          </li>))}</ul>
      </>}
      {take && take.dur > 0 && <>
        <p><b>剪掉不要的頭尾</b>（可以不剪）<button className="link" onClick={listenCut}>▶ 聽剪好的</button></p>
        <Wave take={take} cut={cut} setCut={setCut} playAt={playAt} />
      </>}
      {take && <>
        <div className="row wrap">
          {voices.length > 0 && <label className="field">存到哪裡<select value={replace} onChange={(e) => setReplace(e.target.value)}>
            <option value="">另外存一個聲音</option>
            {voices.map((v) => <option key={v.id} value={v.id}>{`換掉「${v.name}」的錄音`}</option>)}
          </select></label>}
          <label className="field">聲音的名字<input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder={voices.find((v) => v.id === replace)?.name || '例如：小明、小美'} /></label>
        </div>
        {voices.length > 0 && <label className="accrow"><input type="checkbox" checked={primary} onChange={(e) => setPrimary(e.target.checked)} /> 同時設為主要聲音</label>}
        <label className="accrow"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> 這段聲音是我本人的，或本人已同意讓 TRACE 用它唸旁白（只在這台電腦合成，不會上傳）</label>
        <div className="row"><button className="btn small" onClick={save} disabled={busy || !!rec}>{busy ? '存檔中…' : '這段當我的聲音'}</button></div>
      </>}
      {msg && <p className="hint">{msg}</p>}
      <PronFixes />
      {info && !info.ready.use && !!voices.length && <p className="hint">⚠️ 這台電腦現在不能用錄好的聲音：{info.ready.why}。做教學片時會改成只有字幕。</p>}
    </div>
  )
}
