// 做影片: learn a video's editing style (works now, on this PC), finished videos, and the auto-edit actions that come next.
import { Composer } from './composer'
import { useEffect, useRef, useState } from 'react'
import { api, uploadVideo } from './api'
import { VoiceSetup, type VoiceInfo } from './voice'
import { AnimBoards, archiveSrc } from './anim'
import { FilmGallery, films } from './gallery'
import type { Archive } from './archive'
import { HowButton } from './worknotes'
import { VideoWork } from './workpage'
import { Tabs, useTab } from './tabs'
import { FootageJobs } from './footage'

export type Video = { id: string; title: string; style: string; duration: number | null; width: number | null; height: number | null; size: number | null; source: string; note: string; addedAt: string | null; poster: boolean; redo?: boolean }
type Facts = { duration: number; width: number; height: number; fps: number; orientation: string; hasAudio: boolean; cuts: number; avgShot: number | null; palette?: string[]; tempoGuess?: number; loudnessSpread?: number; lines?: number; avgLine?: number; speechRatio?: number; charsPerSec?: number }
type StyleCard = { id: string; title: string; status: 'running' | 'ready' | 'error'; step: string | null; error: string | null; facts: Facts | null; transcript: { t: number; text: string }[]; rhythm: string[]; unknown: string[]; sheet: boolean
  method?: string | null; kind?: 'stage' | 'promo' | 'news' | 'host' | null; demo?: string | null; demoVideo?: string | null; demoPoster?: boolean; fromVideo?: string | null; aiState?: string | null; aiError?: string | null
  ai: { pro?: { aspect: string; seen: string; guess: string; improve: string }[]; makePrompt?: string; name: string; oneLine: string; observed: string[]; inferred: string[]; rules: string[]; components: string[]; goodFor: string[] } | null }
const vsrc = (v: Video, f: string) => `/videos/${encodeURIComponent(v.id)}/${f}`
const ssrc = (s: StyleCard, f: string) => `/styles/${encodeURIComponent(s.id)}/${f}`
const secs = (n: number | null | undefined) => (n == null ? '—' : n >= 60 ? `${Math.floor(n / 60)} 分 ${Math.round(n % 60)} 秒` : `${Math.round(n)} 秒`)
const STEPS = ['讀取影片資訊', '找出畫面切換', '擷取關鍵畫面', '聽口白與節奏', '完成']

async function uploadStyle(file: File, title: string) {
  const res = await fetch('/api/styles/upload', { method: 'POST', headers: { 'x-trace': '1', 'x-title': encodeURIComponent(title) }, body: file })
  return res.json()
}

// finished videos are filed by the cut that made them (the label saved with each video), not by what they talk about
const GROUPS: [string, string[]][] = [['🎬 一句一畫面講解', ['舞台教學片', '舞台型教學片（學自 Claude in Chrome）']], ['👾 節拍卡點宣傳', ['像素宣傳短片']], ['📰 直式資訊解說', ['直式資訊解說']], ['🎤 主持人卡片', ['主持人卡片']],
  ['🗣️ 講話精華', ['講話／螢幕錄影']], ['🎮 遊戲卡點', ['遊戲擊殺卡點']], ['📚 課程需求', ['課程需求']], ['📝 照腳本做的', ['宣傳片', '操作教學']], ['📁 自己放進來的', []]]
const kindOf = (v: Video) => (GROUPS.find(([, labels]) => labels.includes(v.style)) || GROUPS[GROUPS.length - 1])[0].replace(/^\S+\s/, '')

export function VideoCard({ v, onDelete, onLearn, learned }: { v: Video; onDelete?: () => void; onLearn?: () => void; learned?: boolean }) {
  return (
    <section className="vcard">
      <video controls preload="metadata" poster={v.poster ? vsrc(v, 'poster.jpg') : undefined} src={vsrc(v, 'video.mp4')} />
      <div className="vinfo">
        <b>{v.title}</b>
        <small>{secs(v.duration)}{v.width ? `・${v.width}×${v.height}` : ''}{v.style ? `・風格：${v.style.replace(/（學自[^）]*）/, '').replace('舞台型教學片', '舞台教學片')}` : ''}・{v.source === 'generated' ? 'TRACE 產生' : '放進來的影片'}</small>
        {v.note && <p className="hint">{v.note}</p>}
        <div className="row">
          <HowButton k={'video:' + v.id} title={v.title}><VideoWork id={v.id} src={vsrc(v, 'video.mp4')} fallbackTitle={v.title} /></HowButton>
          <a className="btn small ghost" href={vsrc(v, 'video.mp4') + '?download'}>下載 MP4</a>
          {onLearn && <button className="btn small" onClick={onLearn} disabled={learned}>{learned ? '已學成風格' : '🎓 學成風格＋專業分析'}</button>}
          {onDelete && <button className="link danger" onClick={onDelete}>丟到回收筒</button>}
        </div>
      </div>
    </section>
  )
}

function StyleView({ s, onChange, say, provider, onStart }: { s: StyleCard; onChange: () => void; say: (t: string) => void; provider: string; onStart: (r: any) => void }) {
  const [topic, setTopic] = useState('')
  const [secs, setSecs] = useState(30)
  const [busy, setBusy] = useState(false)
  const make = async () => {
    if (!confirm(`要用這個剪法做一支「${topic.trim()}」嗎？\n主題會交給 ${provider === 'codex' ? 'Codex（OpenAI）' : 'Claude（Anthropic）'} 寫逐句稿（呼叫 1 次），畫面和聲音在這台電腦做。`)) return
    setBusy(true)
    const r = await api('/videos/make', { body: { topic: topic.trim(), style: s.kind, seconds: secs, audience: '', facts: '', provider } })
    setBusy(false)
    if (!r.ok) return say(r.error)
    setTopic(''); onStart(r)
  }
  const [err, setErr] = useState<string | null>(null)
  const f = s.facts
  const remove = async () => { if (!confirm(`要把「${s.title}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return; await api(`/styles/${encodeURIComponent(s.id)}`, { method: 'DELETE' }); onChange() }
  const retry = async () => { const r = await api(`/styles/${encodeURIComponent(s.id)}/retry`, { body: {} }); if (!r.ok) setErr(r.error); onChange() }
  const aiName = provider === 'codex' ? 'Codex' : 'Claude'
  const [asking, setAsking] = useState(false)
  const describe = async () => {
    if (!confirm(`要請 ${aiName} 做專業分析嗎？\n會把這支影片的關鍵畫面總表（一張圖）和這台電腦量到的數字交給 ${aiName}，呼叫 1 次。影片檔本身不會上傳。`)) return
    setAsking(true); setErr(null)
    const r = await api(`/styles/${encodeURIComponent(s.id)}/describe`, { body: { consent: true, provider } })
    setAsking(false)
    if (!r.ok) setErr(r.error); else say('分析好了～規則和提示詞在「剪法紀錄」裡')
    onChange()
  }
  return (
    <section className="stylecard">
      <header><div><b>{s.method || s.ai?.name || s.title}</b>{f && <small>{f.orientation}</small>}</div>
        <button className="link danger" onClick={remove} disabled={s.status === 'running'}>丟到回收筒</button></header>
      {s.status === 'running' && <ol className="steps">{STEPS.map((x, i) => { const at = STEPS.indexOf(s.step || ''); return <li key={x} className={i < at ? 'done' : i === at ? 'now' : 'todo'}><i />{x}</li> })}</ol>}
      {s.status === 'error' && <div className="row"><p className="err">{s.error}</p><button className="btn small" onClick={retry}>重試</button></div>}
      {s.status === 'ready' && s.kind && <>
        {/* no poster: #t=0.5 makes the player show a real frame instead of a black box */}
        {s.demoVideo ? <video controls preload="metadata" style={{ maxWidth: "100%", maxHeight: 360 }} poster={s.demoPoster ? `/videos/${encodeURIComponent(s.demoVideo)}/poster.jpg` : undefined} src={`/videos/${encodeURIComponent(s.demoVideo)}/video.mp4${s.demoPoster ? '' : '#t=0.5'}`} />
          : <div className="demo-empty"><b>🎬 這裡會放範例影片</b><small>這個剪法還沒有範例影片。在下面打一句主題、按「用這個剪法做一支」，做好的影片會放在「成果展示 → 影片」，可以先看那支當範例。</small></div>}
        <div className="row"><input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="打一句主題，例如：社團招新" style={{ flex: 1 }} /><label className="field" style={{ minWidth: 0 }}>大約多長（秒）<input type="number" min={10} max={300} step={5} value={secs} onChange={(e) => setSecs(Number(e.target.value))} style={{ width: 90 }} /></label><button className="btn small" onClick={make} disabled={busy || !topic.trim()}>{busy ? '開始中…' : '用這個剪法做一支'}</button></div>
      </>}
      {/* a cut learned from a dropped-in video has only this PC's numbers until the user asks the AI to turn them into rules */}
      {s.status === 'ready' && f && !s.ai && s.aiState !== 'running' && <div className="row wrap">
        {asking ? <span className="hint">{`${aiName} 正在看關鍵畫面、寫成照著做的規則…`}</span>
          : <button className="btn small" onClick={describe}>請 AI 做專業分析</button>}
        <small className="hint">{`把關鍵畫面總表和量到的數字交給 ${aiName}（呼叫 1 次），整理成照著剪的規則和提示詞。`}</small></div>}
      {s.status === 'ready' && f && <details><summary className="hint">剪法紀錄</summary>
        {/* never show pictures from someone else's video: only from our own works */}
        {s.sheet && (s.demo || s.fromVideo) && <img className="sheet" src={ssrc(s, 'sheet.jpg')} alt="關鍵畫面總表" />}
        <div className="facts-row">
          <span className="fact"><b>{f.avgLine || '—'}</b><small>秒換一句</small></span>
          <span className="fact"><b>{f.avgShot ?? '—'}</b><small>秒硬切一次</small></span>
          <span className="fact"><b>{f.charsPerSec || '—'}</b><small>字／秒（口白）</small></span>
          <span className="fact"><b>{f.cuts}</b><small>次畫面切換</small></span>
          {f.palette && <span className="fact"><span className="swatches">{f.palette.map((c) => <i key={c} style={{ background: c }} title={c} />)}</span><small>主要配色</small></span>}
        </div>
        {s.rhythm.length > 0 && <ul className="buse">{s.rhythm.map((r, i) => <li key={i}>{r}</li>)}</ul>}
        {s.unknown.length > 0 && <p className="hint">量不到的：{s.unknown.join('；')}</p>}
        {s.aiState === 'running' && <p className="hint">AI 正在做專業分析…</p>}
        {s.aiError && !s.ai && <p className="err">{s.aiError}</p>}
        {s.ai ? <div className="aistyle">
          <p className="bwhat">「{s.ai.oneLine}」</p>
          {s.ai.pro && s.ai.pro.length > 0 && <><h4>全方面專業分析</h4><div className="prolist">{s.ai.pro.map((x) => <div key={x.aspect}><b>{x.aspect}</b><p><em>看到的</em>{x.seen}</p><p><em>推測</em>{x.guess}</p><p><em>可改進</em>{x.improve}</p></div>)}</div></>}
          {s.ai.makePrompt && <><h4>做同款影片的提示詞</h4><p className="makeprompt" data-noi18n>{s.ai.makePrompt}</p></>}
          <h4>照著做的規則</h4><ul className="buse">{s.ai.rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
          {s.ai.components?.length > 0 && <><h4>常用的畫面元件</h4><div className="chips">{s.ai.components.map((c) => <span key={c} className="chip">{c}</span>)}</div></>}
          <details className="hint"><summary>看得到的事實／AI 的推測</summary><b>事實：</b>{s.ai.observed.join('；')}<br /><b>推測：</b>{s.ai.inferred.join('；')}</details>
          {s.ai.goodFor?.length > 0 && <p className="hint">適合拿來做：{s.ai.goodFor.join('、')}</p>}
        </div> : null}
        {s.transcript.length > 0 && <details className="hint"><summary>逐字稿（{s.transcript.length} 句，本機語音辨識，可能有錯字）</summary>{s.transcript.map((x, i) => <div key={i}>{x.t}s　{x.text}</div>)}</details>}
        {err && <p className="err">{err}</p>}
      </details>}
    </section>
  )
}

type Job = { id: string; title: string; style: string; status: 'running' | 'error' | 'ready'; step: string | null; error: string | null; progress: string | null
  brief: { topic: string; style: 'stage' | 'promo'; seconds: number; provider: string }; voice?: { use: boolean; why?: string }; usage: { total: number; reported: boolean } }
const VSTEPS: [string, string][] = [['script', 'AI 寫逐句稿（呼叫 AI 1 次）'], ['voice', '用你的聲音唸稿（這台電腦）'], ['render', '一格一格畫畫面、合成 MP4（這台電腦）']]

function JobCard({ j, onChange, say }: { j: Job; onChange: () => void; say: (t: string) => void }) {
  const steps = VSTEPS.filter(([k]) => k !== 'voice' || (j.brief.style === 'stage' && j.voice?.use))
  const at = steps.findIndex(([k]) => k === j.step)
  const retry = async (provider?: string) => { const r = await api(`/videos/jobs/${encodeURIComponent(j.id)}/retry`, { body: provider ? { provider } : {} }); if (!r.ok) alert(r.error); else say('接著做～'); onChange() }
  const remove = async () => { if (!confirm(`要把「${j.title}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return; const r = await api('/videos/' + encodeURIComponent(j.id), { method: 'DELETE' }); if (!r.ok) alert(r.error); onChange() }
  const stop = async () => { await api('/videos/jobs/stop', { body: {} }); onChange() }
  const quota = /額度|限流|usage limit/i.test(j.error || '')
  const other = j.brief.provider === 'codex' ? 'claude' : 'codex'
  return (
    <section className="deckset" data-job={j.id}>
      <header>
        <div><b>{j.title}</b><small>{j.style}・{j.brief.seconds} 秒・{j.status === 'running' ? '製作中…' : '沒有完成'}{j.usage.total ? `・${j.usage.total.toLocaleString()} tokens` : ''}</small></div>
        {j.status === 'running' ? <button className="btn small ghost" onClick={stop}>停止</button> : <button className="link danger" onClick={remove}>丟到回收筒</button>}
      </header>
      <ol className="steps">{steps.map(([k, label], i) => {
        const st = i < at ? 'done' : i === at ? (j.status === 'error' ? 'fail' : 'now') : 'todo'
        return <li key={k} className={st}><i />{label}{st === 'now' && j.progress && <span className="hint">　{j.progress}</span>}</li>
      })}</ol>
      {j.voice && !j.voice.use && j.brief.style === 'stage' && <p className="hint">這支只有字幕：{j.voice.why}</p>}
      {j.status === 'error' && <div className="row"><p className="err">{j.error}</p><button className="btn small" onClick={() => retry()}>從這一步重試</button>
        {quota && <button className="btn small ghost" onClick={() => retry(other)}>改用 {other === 'claude' ? 'Claude' : 'Codex'} 重試</button>}</div>}
    </section>
  )
}

// ---------- 「幫我剪片」 ----------
type EditJob = { id: string; title: string; style: string; status: 'uploading' | 'running' | 'review' | 'error' | 'ready'; step: string | null; error: string | null; progress: string | null
  opts: { mode: 'talk' | 'game' | 'vlog'; music: string; aiPick: boolean; provider: string }; clips: number; music: boolean
  review: EditReview[] | null; usage: { total: number } }
type EditReview = { clip: number; n: number; file: string; name: string; duration: number; t: number; thumb: string; use: boolean; guess: string | null }
// one row per kill TRACE found: a picture of the screen centre just after it, a tick to keep it, and its exact time.
// One shared player: "看這裡" plays from just before the kill; pause on the hit frame and press "用現在這格".
function KillReview({ j, onDone }: { j: EditJob; onDone: () => void }) {
  const [rows, setRows] = useState(() => (j.review || []).map((r) => ({ ...r })))
  const [cur, setCur] = useState(0)
  const player = useRef<HTMLVideoElement | null>(null)
  const base = `/videos/${encodeURIComponent(j.id)}/`
  const set = (i: number, patch: Partial<EditReview>) => setRows(rows.map((r, x) => (x === i ? { ...r, ...patch } : r)))
  const look = (i: number) => {
    setCur(i)
    const v = player.current, r = rows[i]
    if (!v) return
    const go = () => { v.currentTime = Math.max(0, r.t - 1.5); v.play().catch(() => {}) }
    if (!v.src.endsWith(encodeURIComponent(r.file))) { v.src = base + 'src/' + encodeURIComponent(r.file); v.onloadedmetadata = () => { v.onloadedmetadata = null; go() } } else go()
  }
  const used = rows.filter((r) => r.use).length
  const go = async () => { const r = await api(`/edits/${encodeURIComponent(j.id)}/confirm`, { body: { kills: rows.map((x) => ({ clip: x.clip, t: x.t, use: x.use })) } }); if (!r.ok) alert(r.error); onDone() }
  return (
    <div className="review">
      <p className="hint">TRACE 找到 {rows.length} 個擊殺（{rows.some((r) => r.n > 0) ? '看準心下方的擊殺圖示＋槍聲' : '每段最響的那一下'}）。不是擊殺的就取消勾選；時間不準的，按「看這裡」，停在擊殺那一格再按「用現在這格」。</p>
      <video ref={player} className="killplayer" controls preload="metadata" src={rows[0] ? base + 'src/' + encodeURIComponent(rows[0].file) : undefined} />
      <div className="killgrid">
        {rows.map((r, i) => (
          <div key={i} className={'killtile' + (r.use ? '' : ' off') + (cur === i ? ' cur' : '')}>
            <img src={base + r.thumb} alt="" loading="lazy" onClick={() => look(i)} />
            <label className="accrow"><input type="checkbox" checked={r.use} onChange={(e) => set(i, { use: e.target.checked })} /> 第 {i + 1} 個</label>
            <label className="accrow"><input type="number" step="0.01" min={0} max={r.duration} value={r.t} onChange={(e) => set(i, { t: Number(e.target.value) })} /> 秒</label>
            {r.guess && <small className="hint">⚠️ {r.guess}</small>}
            <div className="row">
              <button className="btn small ghost" onClick={() => look(i)}>看這裡</button>
              <button className="btn small" disabled={cur !== i} onClick={() => { const v = player.current; if (v) set(i, { t: Math.round(v.currentTime * 100) / 100 }) }}>用現在這格</button>
            </div>
          </div>
        ))}
      </div>
      <button className="btn" onClick={go} disabled={!used}>照這樣剪（{used} 個擊殺）</button>
    </div>
  )
}

function EditJobCard({ j, onChange, say }: { j: EditJob; onChange: () => void; say: (t: string) => void }) {
  const steps: [string, string][] = [['upload', '放素材'], ['analyze', '分析素材（這台電腦）'], ...(j.opts.mode === 'game' ? [['review', '你確認擊殺時間']] as [string, string][] : []),
    ...(j.opts.aiPick ? [['ai', 'AI 讀逐字稿挑重點（只送文字）']] as [string, string][] : []), ...(j.opts.music === 'ai' ? [['music', 'AI 作曲（這台電腦）']] as [string, string][] : []), ['render', '剪接、配音樂、合成 MP4（這台電腦）']]
  const at = steps.findIndex(([k]) => k === j.step)
  const retry = async (provider?: string) => { const r = await api(`/edits/${encodeURIComponent(j.id)}/retry`, { body: provider ? { provider } : {} }); if (!r.ok) alert(r.error); else say('接著剪～'); onChange() }
  const remove = async () => { if (!confirm(`要把「${j.title}」丟到資源回收筒嗎？（素材也一起）`)) return; const r = await api('/videos/' + encodeURIComponent(j.id), { method: 'DELETE' }); if (!r.ok) alert(r.error); onChange() }
  const quota = /額度|限流|usage limit/i.test(j.error || ''), other = j.opts.provider === 'codex' ? 'claude' : 'codex'
  return (
    <section className="deckset" data-job={j.id}>
      <header>
        <div><b>{j.title}</b><small>{j.style}・{j.clips} 段素材{j.music ? '・有音樂' : ''}・{j.status === 'running' ? '剪片中…' : j.status === 'review' ? '等你確認' : j.status === 'uploading' ? '素材沒放完' : '沒有完成'}{j.usage.total ? `・${j.usage.total.toLocaleString()} tokens` : ''}</small></div>
        {j.status === 'running' ? <button className="btn small ghost" onClick={async () => { await api('/edits/stop', { body: {} }); onChange() }}>停止</button> : <button className="link danger" onClick={remove}>丟到回收筒</button>}
      </header>
      <ol className="steps">{steps.map(([k, label], i) => {
        const st = i < at ? 'done' : i === at ? (j.status === 'error' ? 'fail' : 'now') : 'todo'
        return <li key={k} className={st}><i />{label}{st === 'now' && j.progress && <span className="hint">　{j.progress}</span>}</li>
      })}</ol>
      {j.status === 'review' && <KillReview j={j} onDone={onChange} />}
      {j.status === 'error' && <div className="row"><p className="err">{j.error}</p><button className="btn small" onClick={() => retry()}>從這一步重試</button>
        {quota && <button className="btn small ghost" onClick={() => retry(other)}>改用 {other === 'claude' ? 'Claude' : 'Codex'} 重試</button>}</div>}
    </section>
  )
}

export function Videos({ say, provider }: { say: (t: string) => void; provider: string }) {
  const [jobs, setJobs] = useState<Job[]>([])
  const [voice, setVoice] = useState<VoiceInfo | null>(null)
  const [book, setBook] = useState(false)
  const [showVoice, setShowVoice] = useState(() => { try { return sessionStorage.getItem('trace-go-voice') === '1' } catch { return false } })
  useEffect(() => { try { sessionStorage.removeItem('trace-go-voice') } catch { /* private window */ } }, [])
  const [tick, setTick] = useState(0)
  const loadVoice = () => api<VoiceInfo>('/voice').then(setVoice).catch(() => {})
  const [edits, setEdits] = useState<EditJob[]>([])
  const [tab, setTab] = useTab('videos', 'made')
  const [list, setList] = useState<Video[] | null>(null)
  const [styles, setStyles] = useState<StyleCard[]>([])
  const [busy, setBusy] = useState('')
  const [arc, setArc] = useState<Archive | null>(null)
  const loadArc = () => api<Archive>('/archive').then(setArc).catch(() => {})
  useEffect(() => { loadArc() }, [])
  const [open, setOpen] = useState('') // which finished video is shown full size
  const [err, setErr] = useState<string | null>(null)
  const addVideo = useRef<HTMLInputElement>(null)
  const learn = useRef<HTMLInputElement>(null)
  const load = () => { api<Video[]>('/videos').then(setList).catch(() => setList([])); api<StyleCard[]>('/styles').then(setStyles).catch(() => {}); api<EditJob[]>('/edits').then(setEdits).catch(() => {}); api<Job[]>('/videos/jobs').then(setJobs).catch(() => {}) }
  useEffect(() => { load(); loadVoice() }, [])
  const running = styles.some((s) => s.status === 'running' || s.aiState === 'running')
  const editingNow = edits.some((j) => j.status === 'running')
  const makingNow = jobs.some((j) => j.status === 'running')
  useEffect(() => { if (!running && !editingNow && !makingNow) return; const t = setInterval(load, 2000); return () => clearInterval(t) }, [running, editingNow, makingNow])
  // the progress card appears under the long form: scroll to it, or the page looks frozen for the minutes a video takes
  const composed = (r: any) => {
    if (!r.ok) return setErr(r.error)
    setErr(null); say('收到了，進度在這裡～'); load()
    setTimeout(() => document.querySelector('[data-job]')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 900)
  }
  const upload = async (fl: FileList | null, kind: 'video' | 'style') => {
    const f = fl?.[0]; if (!f) return
    const title = prompt(kind === 'style' ? '這支參考影片叫什麼名字？' : '這支影片叫什麼名字？', f.name.replace(/\.mp4$/i, ''))
    if (title === null) return
    setErr(null); setBusy(kind === 'style' ? '正在把影片放進來，等一下就開始分析…' : '正在放進小屋…')
    const r = kind === 'style' ? await uploadStyle(f, title || f.name) : await uploadVideo(f, title || f.name)
    setBusy(''); if (!r.ok) return setErr(r.error)
    // the analysis shows its progress in 「學到的風格」 far below the form: open that tab and bring the new card into view
    if (kind === 'style') { setTab('styles'); setTimeout(() => document.querySelector('.stylecard')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 700) }
    load(); say(kind === 'style' ? '我在電腦上一格一格看這支片，等我一下～' : '影片放好了，可以直接播放～')
  }
  const learnVideo = async (v: Video) => {
    if (!confirm(`把「${v.title}」學成風格嗎？\n1. 先在這台電腦量剪法和節奏。\n2. 再把 16 張關鍵畫面、量到的數字和逐字稿交給 ${provider === 'codex' ? 'Codex（OpenAI）' : 'Claude（Anthropic）'} 雲端做專業分析（呼叫 AI 1 次，會用額度）。`)) return
    setErr(null)
    const r = await api(`/videos/${encodeURIComponent(v.id)}/learn`, { body: { consent: true, provider } })
    if (!r.ok) return setErr(r.error)
    setTab('styles'); load(); say('我先量一量，再請 AI 做專業分析～')
  }
  const removeVideo = async (v: Video) => {
    if (!confirm(`要把「${v.title}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return
    const r = await api('/videos/' + encodeURIComponent(v.id), { method: 'DELETE' }); if (!r.ok) setErr(r.error); load()
  }
  if (book) return (
    <div>
      <button className="link" onClick={() => setBook(false)}>← 回做影片</button>
      <iframe title="剪輯手法手冊" src={'/handbook/index.html?theme=' + (document.documentElement.dataset.theme || 'light')} style={{ width: '100%', height: 'max(420px, calc(100vh - 300px))', border: 0, display: 'block', borderRadius: 14 }} />
    </div>
  )
  // everything finished on one shelf: made or added videos, then animation films
  const shelf: { key: string; title: string; tag: string; secs: string; src: string; v?: Video }[] = [
    ...(list || []).map((v) => ({ key: v.id, title: v.title, tag: kindOf(v), secs: v.duration ? secs(v.duration) : '', src: '', v })),
    ...films(arc).map((f) => ({ key: f.path, title: f.name.replace(/\.mp4$/i, ''), tag: '動畫片', secs: '', src: archiveSrc(f.path) })),
  ]
  return (
    <div className="videos">
      <div className="row wrap" style={{ justifyContent: 'flex-end' }}>
        <button className="btn small" onClick={() => setBook(true)}>📖 打開剪輯手法手冊</button>
        <button className="link" onClick={() => setShowVoice(!showVoice)}>🎙️ 我的聲音{voice?.profile ? '' : '（還沒設定）'}</button>
      </div>
      {showVoice && <VoiceSetup info={voice} onChange={loadVoice} />}
      <Composer provider={provider} voice={voice} styles={styles} videos={list || []} onStart={composed} onScriptStart={() => { setTick(tick + 1); say('素材收到了，我照你的腳本剪～'); setTimeout(() => document.querySelector('[data-job]')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 1500) }} onLearn={() => learn.current?.click()} onStoryboard={() => { setTick(tick + 1); say('劇本和分鏡寫好了，在下面，你看看～') }} />
      <input ref={learn} type="file" accept="video/mp4" hidden onChange={(e) => { upload(e.target.files, 'style'); e.target.value = '' }} />
      <input ref={addVideo} type="file" accept="video/mp4" hidden onChange={(e) => { upload(e.target.files, 'video'); e.target.value = '' }} />
      <FootageJobs tick={tick} onDone={load} />
      {jobs.map((j) => <JobCard key={j.id} j={j} onChange={load} say={say} />)}
      {edits.map((j) => <EditJobCard key={j.id} j={j} onChange={load} say={say} />)}
      <AnimBoards say={say} tick={tick} />
      {busy && <p className="hint">{busy}</p>}
      {err && <p className="err">{err}</p>}
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'made', label: '做好的影片', count: shelf.length }, { key: 'styles', label: '學到的風格', count: styles.length }]}
        right={tab === 'made' && <button className="link" onClick={() => addVideo.current?.click()} disabled={!!busy}>＋ 放進做好的影片</button>} />
      {tab === 'styles'
        ? (!styles.length ? <p className="hint">還沒有。在「做好的影片」按「學成風格＋專業分析」，或在上面按「學新的剪法」放一支別的影片。</p> : styles.map((s) => <StyleView key={s.id} s={s} onChange={load} say={say} provider={provider} onStart={composed} />))
        : (list === null ? <p className="hint">讀取中…</p> : !shelf.length ? <p className="hint">還沒有影片。在上面打一句話做一支，或放進一支做好的影片。</p> : <>
          {/* one shelf for everything finished: videos TRACE made or you added, and animation films, each tile tagged with its kind */}
          {shelf.filter((t) => t.key === open).map((t) => t.v ? <VideoCard key={t.key} v={t.v} onDelete={() => removeVideo(t.v!)} onLearn={() => learnVideo(t.v!)} learned={styles.some((s) => s.fromVideo === t.v!.id)} /> : <FilmGallery key={t.key} data={arc} only={t.key} reload={loadArc} />)}
          <div className="vgrid">{shelf.map((t) => <button key={t.key} type="button" className={'vthumb' + (t.key === open ? ' on' : '')} aria-expanded={t.key === open} onClick={() => setOpen(t.key === open ? '' : t.key)}>
            {t.v ? (t.v.poster ? <img src={vsrc(t.v, 'poster.jpg')} alt="" loading="lazy" /> : <span className="noimg">🎬</span>) : <span className="noimg"><video src={t.src + '#t=1'} preload="metadata" muted tabIndex={-1} /></span>}
            <b>{t.title}</b><small>{t.tag}{t.secs ? `・${t.secs}` : ''}</small></button>)}</div>
        </>)}
    </div>
  )
}
