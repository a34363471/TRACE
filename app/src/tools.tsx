// 小工具: record my voice, music, pictures, speech-to-text — everything that used to hide under 「能做什麼」.
// All four run on this computer; nothing is sent to an AI service and no tokens are used.
import { BuiltinMusic, PRESETS } from './bgm'
import { answersOf, askHand, bringBack, dropHand, goTo, saveAnswers, type AskHand, type StickerIdea } from './handoff'
import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { Tabs, useTab } from './tabs'
import { VoicePick, VoiceSetup, type VoiceInfo } from './voice'
import { imageTitle, isStickerJob, Reveal, type ToolWork } from './gallery'
import { QueueNote } from './queue'
import { HowButton } from './worknotes'
import { Popup } from './popup'
import { ImageWork, MusicWork, SpeakWork } from './workpage'
import { StickerWorkshop } from './stickers'

type Ready = Record<string, { ok: boolean; why?: string; note?: string }>
type Job = { id: string; kind: string; status: 'running' | 'ready' | 'error'; progress?: string | null; error?: string; file?: string; files?: string[]; text?: string; seconds?: number; at: string; match?: number | null; heard?: string | null
  brief: { prompt?: string; seconds?: number; text?: string; file?: string; inputs?: string[]; count?: number } }
const MUSIC = PRESETS.map(([, l, c]) => [l, c])
// one-click ideas (tested on this PC 2026-12-02: Chinese instructions work; drawing from words alone works too)
const DRAW = [
  ['電影海報', '一個女孩撐著透明雨傘站在夜晚的台北街頭，霓虹招牌倒映在濕亮的地面，電影海報構圖，青藍與粉紅色調，景深模糊，細緻寫實插畫'],
  ['IG 限動封面', '俯視角度的書桌，筆電、拿鐵、便利貼和一盆小植物，奶油色系，柔和自然光，乾淨留白，適合放標題的扁平插畫，直式構圖'],
  ['像素小房間', '等角視角的像素風小房間，木地板、窗外下著雨、書架和暖黃檯燈，一隻貓睡在床上，溫暖舒服的配色，細緻的像素畫'],
  ['產品廣告', '一瓶透明玻璃瓶的氣泡飲料，周圍有飛濺的水花和切片檸檬，亮黃色背景，攝影棚燈光，商業廣告攝影風格，高清晰度'],
  ['奇幻場景', '漂浮在雲上的小島，上面有一座發光的圖書館，瀑布從島邊流下，黃昏的金色光線，吉卜力風格的手繪動畫背景'],
]
const EDITS = [
  ['水彩繪本', '改畫成日系水彩繪本風格，人物和動作不要變'],
  ['坐在咖啡廳', '讓她坐在有陽光的咖啡廳窗邊，畫風、臉和衣服不要變'],
  ['3D 公仔', '做成有圓形底座的 3D 公仔商品照，白色桌面，柔和的攝影棚燈光'],
  ['白色背景', '把背景換成純白色，人物完全不要變'],
  ['拿珍珠奶茶', '讓她一手拿著一杯珍珠奶茶，畫風、臉和衣服不要變'],
]
const newUpload = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36)
const url = (j: Job, dl = false, file = j.file) => `/tools/${encodeURIComponent(j.id)}/${encodeURIComponent(file || '')}${dl ? '?download' : ''}`

function Files({ accept, max, files, setFiles, upload, label }: { accept: string; max: number; files: string[]; setFiles: (f: string[]) => void; upload: string; label: string }) {
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const add = async (list: FileList) => {
    setBusy(true)
    const names = [...files]
    for (const f of [...list].slice(0, max - files.length)) {
      const r = await fetch('/api/tools/file', { method: 'POST', headers: { 'x-trace': '1', 'x-upload': upload, 'x-filename': encodeURIComponent(f.name) }, body: f }).then((x) => x.json()).catch(() => ({ ok: false }))
      if (r.ok) names.push(r.name)
    }
    setFiles(names); setBusy(false)
  }
  return (
    <label className={'refdrop' + (over ? ' over' : '')} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files) }}>
      <input type="file" accept={accept} multiple={max > 1} hidden onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = '' }} />
      <b>{busy ? '放進來中…' : files.length ? `✓ ${files.join('、')}` : label}</b>
      {files.length > 0 && <small>點這裡可以再加{max > 1 ? `（最多 ${max} 個）` : '／換一個'}</small>}
    </label>
  )
}

// finished pictures stay folded away: one small cover per time, opened only when picked
function PictureShelf({ list, say, del }: { list: Job[]; say: (t: string) => void; del: (j: Job) => void }) {
  const [openId, setOpenId] = useState('')
  const done = list.filter((j) => j.status === 'ready' && j.file)
  const open = done.find((j) => j.id === openId)
  if (!done.length) return null
  const pics = (j: Job) => ((j.files?.length ? j.files : [j.file]).filter(Boolean) as string[])
  const title = (j: Job) => imageTitle(j.brief.prompt || '')
  return <>
    <h4>你在這裡畫過的圖<small className="hint">（共 {done.length} 次，新的在前面；一次畫好幾張的，封面右上角會寫張數。點一張打開。貼圖在「貼圖工作室」）</small></h4>
    <div className="covers">{done.map((j) => <button type="button" key={j.id} className="cover" title={title(j)} onClick={() => setOpenId(j.id)}>
      <img src={url(j, false, pics(j)[0])} alt={title(j)} loading="lazy" />{pics(j).length > 1 && <span className="badge">{pics(j).length} 張</span>}<small>{j.at.slice(5, 10).replace('-', '/')}</small></button>)}</div>
    {open && <Popup title="做好的圖片" onClose={() => setOpenId('')}>
      <div className={pics(open).length > 1 ? 'pop-pics' : ''}>{pics(open).map((p) => <a key={p} href={url(open, false, p)} target="_blank" rel="noreferrer"><img className={pics(open).length > 1 ? '' : 'pop-pic'} src={url(open, false, p)} alt={title(open)} /></a>)}</div>
      <div className="row"><HowButton k={'tool:' + open.id} title={title(open)}><ImageWork j={open as unknown as ToolWork} /></HowButton>
        {pics(open).length > 1 ? <a className="btn small ghost" href={`/tools/${encodeURIComponent(open.id)}/zip`}>全部下載（zip）</a> : <a className="btn small ghost" href={url(open, true)}>下載</a>}
        <Reveal kind="tool" id={open.id} say={say} /><button className="link danger" onClick={() => del(open)}>丟到回收筒</button></div>
    </Popup>}
  </>
}

function Results({ jobs, kind, reload, say }: { jobs: Job[]; kind: string; reload: () => void; say: (t: string) => void }) {
  // the 貼圖工作室's pictures are kept there (the hint above says so), not in this list
  const list = jobs.filter((j) => j.kind === kind && !(kind === 'image' && isStickerJob(j as unknown as ToolWork)))
  if (!list.length) return null
  const del = async (j: Job) => { if (!confirm('要把這個結果丟到資源回收筒嗎？')) return; const r = await api('/tools/' + encodeURIComponent(j.id), { method: 'DELETE' }); if (!r.ok) alert(r.error); reload() }
  const stop = async () => { await api('/tools/stop', { body: {} }); reload() }
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => say('複製好了～'), () => say('這個視窗不能複製，請手動選取'))
  return (
    <div className="toolres">
      {kind !== 'image' && <h4>做好的</h4>}
      {list.filter((j) => kind !== 'image' || j.status !== 'ready').map((j) => (
        <div key={j.id} className={'toolitem ' + j.status}>
          <div className="row wrap"><b>{j.brief.prompt || j.brief.text || j.brief.file || '結果'}</b><small className="hint">{j.at.slice(5, 16).replace('T', ' ')}{j.seconds ? `・花了 ${j.seconds} 秒` : ''}</small></div>
          {j.status === 'running' && <div className="row"><span className="busy"><span className="dots"><i /><i /><i /></span>{j.progress || '做中…'}</span><button className="link danger" onClick={stop}>停止</button></div>}
          {j.status === 'error' && <p className="err">{j.error}</p>}
          {(j.status === 'ready' || (kind === 'image' && (j.files?.length ?? 0) > 0)) && (kind === 'image' ? <div className="row wrap">{(j.files?.length ? j.files : [j.file]).map((f) => f && <a key={f} href={url(j, false, f)} target="_blank" rel="noreferrer"><img className="toolimg" style={{ background: 'repeating-conic-gradient(#d8d8d8 0 25%, #f4f4f4 0 50%) 50% / 16px 16px' }} src={url(j, false, f)} alt="生成的圖片（背景已變透明）" /></a>)}</div>
            : kind === 'transcribe' ? <TextResult j={j} copy={copy} /> : <audio controls src={url(j)} />)}
          {j.status === 'running' && kind === 'image' && (j.files?.length ?? 0) > 0 && <small className="hint">已經畫好 {j.files!.length} 張</small>}
          {j.status === 'ready' && kind === 'speak' && j.heard && <small className="hint">語音辨識聽到：「{j.heard}」{j.match != null ? `（和原句吻合 ${Math.round(j.match * 100)}%）` : ''}</small>}
          <div className="row">{j.status === 'ready' && j.kind !== 'transcribe' && <HowButton k={'tool:' + j.id} title={j.brief.prompt || j.brief.text || '作品'}>{kind === 'image' ? <ImageWork j={j as unknown as ToolWork} /> : kind === 'music' ? <MusicWork j={j as unknown as ToolWork} /> : <SpeakWork j={j as unknown as ToolWork} />}</HowButton>}{j.status === 'ready' && <a className="btn small ghost" href={url(j, true)}>下載{(j.files?.length ?? 0) > 1 ? '第一張' : ''}</a>}{j.status === 'ready' && (j.files?.length ?? 0) > 1 && <a className="btn small ghost" href={`/tools/${encodeURIComponent(j.id)}/zip`}>全部下載（zip，{j.files!.length} 張）</a>}{j.status === 'ready' && kind === 'image' && j.file && <Reveal kind="tool" id={j.id} say={say} />}{j.status !== 'running' && <button className="link danger" onClick={() => del(j)}>丟到回收筒</button>}</div>
        </div>
      ))}
      {kind === 'image' && <PictureShelf list={list} say={say} del={del} />}
    </div>
  )
}
type AskResult = { ideas?: StickerIdea[]; question: string; mode: 'answer' | 'image' | 'music'; answer: string; facts: string[]; guesses: string[]; sources: { title: string; url: string; date: string }[]; imagePrompt: string; musicPrompt: string; seconds: number; tips: string[]; provider: string; webSearched: boolean }
// 問答 examples: real information, an image prompt, a music prompt
const ASK_IDEAS = [
  ['查最新資訊', '輝達（NVIDIA）今天的股價多少？最近為什麼漲跌？'],
  ['生圖提示詞', '我要做一張「期末成果發表會」的 IG 海報，提示詞要怎麼下？'],
  ['音樂提示詞', '我想要適合讀書、下雨天的輕音樂，音樂提示詞怎麼寫？'],
  ['報告找資料', '台灣大學生使用生成式 AI 的比例是多少？有哪些可以引用的數據？'],
]
// 問答 answer: plain text for a question, or a ready image / music prompt
// a long answer is cut into short paragraphs (two sentences each) so it is not one wall of text; the words are not changed
const paras = (t: string) => {
  if (!t.trim()) return ['（沒有回答）']
  return t.split(/[\r\n]+/).flatMap((line) => {
    const ss = line.match(/[^。！？!?]+[。！？!?]*/g) || [line]
    if (line.length < 60) return [line]
    const out: string[] = []
    for (let i = 0; i < ss.length; i += 2) out.push(ss.slice(i, i + 2).join(''))
    return out
  }).filter((x) => x.trim())
}
function AskResultView({ r, useImage, useMusic }: { r: AskResult; useImage: (p: string) => void; useMusic: (p: string, sec: number) => void }) {
  return (
    <div className="askres">
      <div className="row wrap"><b>{r.mode === 'image' ? '生圖提示詞' : r.mode === 'music' ? '音樂提示詞' : '查到的資訊'}</b><small className="hint">{r.provider}{r.mode !== 'answer' ? '' : r.webSearched ? '・有上網查' : '・這次沒有查到網路來源，只用它原本的知識，請小心使用'}</small></div>
      {r.mode === 'answer' && <>
        <div className="askblock"><b className="askhead">簡短回答</b>{paras(r.answer).map((p, i) => <p key={i} className="askans">{p}</p>)}</div>
        {r.facts.length > 0 && <details className="askblock ask-fact" open><summary><b>查到的事實</b><small>（{r.facts.length} 條・點一下收合）</small></summary><ul>{r.facts.map((f) => <li key={f}>{f}</li>)}</ul></details>}
        {r.guesses.length > 0 && <details className="askblock ask-guess" open><summary><b>推測</b><small>（{r.guesses.length} 條・不是查到的，請自己判斷）</small></summary><ul>{r.guesses.map((g) => <li key={g}>{g}</li>)}</ul></details>}
        {r.sources.length > 0 && <details className="askblock ask-src"><summary><b>來源</b><small>（{r.sources.length} 個網址・點一下展開）</small></summary><ul>{r.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>{s.date ? `（${s.date}）` : ''}</li>)}</ul></details>}
      </>}
      {r.mode !== 'answer' && ((r.mode === 'image' ? r.imagePrompt : r.musicPrompt)
        ? <><textarea className="doc" rows={5} readOnly value={r.mode === 'image' ? r.imagePrompt : r.musicPrompt} />
            {r.tips.length > 0 && <><small className="hint">想改效果，可以換這些地方</small><ul>{r.tips.map((t) => <li key={t}>{t}</li>)}</ul></>}
            <div className="row">{r.mode === 'image' ? <button className="btn small" onClick={() => useImage(r.imagePrompt)}>帶到生圖・改圖</button> : <button className="btn small" onClick={() => useMusic(r.musicPrompt, r.seconds)}>帶到 AI 配樂（{r.seconds} 秒）</button>}</div></>
        : <p className="askans">這次沒有整理出提示詞，請換個說法再問一次。</p>)}
    </div>
  )
}
/** The answer goes back where the question came from: sticker ideas become stickers; facts fill a missing item. */
function BringBack({ hand, r }: { hand: AskHand; r: AskResult }) {
  const nl = String.fromCharCode(10)
  const [text, setText] = useState(() => [r.answer, ...r.facts.map((f) => '・' + f), r.sources.length ? '來源：' + r.sources.map((s) => `${s.title}${s.date ? `（${s.date}）` : ''} ${s.url}`).join('；') : ''].filter(Boolean).join(nl).slice(0, 3000))
  if (hand.purpose === 'sticker') return <div className="bringback">
    <b>找到的貼圖靈感</b><small className="hint">（按「做成貼圖」會回到貼圖工作室，動作和字都填好，你再按「開始畫」）</small>
    {r.ideas?.length ? <div className="idea-list">{r.ideas.map((x) => <div key={x.caption} className="idea-row">
      <div><b>{x.caption}</b><small className="hint">{x.meaning ? `意思：${x.meaning}` : ''}</small><span>{x.action}</span></div>
      <button type="button" className="btn small" onClick={() => bringBack(hand.back, x)}>做成貼圖</button></div>)}</div>
      : <p className="hint">這次沒有整理出可以直接做的點子，下面的回答可以參考，或換個說法再問一次。</p>}
  </div>
  return <div className="bringback">
    <b>帶回「{hand.back.label}」</b><small className="hint">（會填進「{hand.field}」。可以先刪掉不要的，只留要寫進去的）</small>
    <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} />
    <div className="row"><button type="button" className="btn small" disabled={!text.trim()} onClick={() => { if (hand.field) saveAnswers(hand.back.key, { ...answersOf(hand.back.key), [hand.field]: text.trim() }); bringBack(hand.back, null) }}>填進去，回{hand.back.label}</button></div>
  </div>
}
function TextResult({ j, copy }: { j: Job; copy: (t: string) => void }) {
  const [t, setT] = useState(j.text || '')
  useEffect(() => { if (!t) fetch(url(j)).then((r) => r.text()).then(setT).catch(() => {}) }, [j.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return <><textarea className="doc" rows={6} readOnly value={t} /><button className="btn small" onClick={() => copy(t)}>複製文字</button></>
}

export function Tools({ say }: { say: (t: string) => void }) {
  const [tab, setTab] = useTab('tools', 'voice')
  const [data, setData] = useState<{ ready: Ready; running: string | null; jobs: Job[] } | null>(null)
  const [voice, setVoice] = useState<VoiceInfo | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [music, setMusic] = useState({ prompt: MUSIC[0][1], seconds: 30 })
  const [freeMusic, setFreeMusic] = useState(false) // 「換你試試」: an empty box for the user's own idea
  const [img, setImg] = useState({ prompt: '', size: 'square', count: 1 })
  // 常用提示詞: kept in this browser (localStorage), so they come back next time the app opens
  const [favs, setFavs] = useState<string[]>(() => { try { const v = JSON.parse(localStorage.getItem('trace:favPrompts') || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] } })
  const saveFavs = (next: string[]) => { setFavs(next); try { localStorage.setItem('trace:favPrompts', JSON.stringify(next)) } catch { /* private window: keep it for this visit only */ } }
  // 問答: each question is sent when the user presses 送出, and only then is AI used
  // another screen sent the user here to look something up: the question is written, the answer can go back (handoff.ts)
  const [hand, setHand] = useState<AskHand | null>(() => askHand())
  const [ask, setAsk] = useState(() => askHand()?.question || ''), [askRes, setAskRes] = useState<AskResult | null>(null), [asking, setAsking] = useState(false)
  const leaveHand = () => { const h = hand; dropHand(); setHand(null); if (h) goTo(h.back.go) }
  const runAsk = async () => {
    const q = ask.trim(); if (q.length < 2) return
    setAsking(true); setAskRes(null); setErr(null)
    const r = await api<{ ok: boolean; result?: AskResult; error?: string }>('/ask', { body: { question: q, purpose: hand?.purpose === 'sticker' ? 'sticker' : '' } }).catch(() => ({ ok: false, error: '連不到 TRACE，請重新開啟。' }) as { ok: boolean; result?: AskResult; error?: string })
    setAsking(false)
    if (!r.ok || !r.result) return setErr(r.error || '問不出來，請再試一次。')
    setAskRes(r.result)
  }
  const addFav = () => { const p = img.prompt.trim(); if (!p) return; if (favs.includes(p)) return say('這句已經在常用裡了'); saveFavs([p, ...favs].slice(0, 30)); say('存進常用了～') }
  const [imgUp, setImgUp] = useState(newUpload), [imgFiles, setImgFiles] = useState<string[]>([])
  const [txtUp, setTxtUp] = useState(newUpload), [txtFiles, setTxtFiles] = useState<string[]>([])
  const [line, setLine] = useState('今天的報告由我來介紹，請大家多多指教。')
  const [voiceId, setVoiceId] = useState('')
  const load = () => api('/tools').then(setData).catch(() => {})
  const loadVoice = () => api<VoiceInfo>('/voice').then(setVoice).catch(() => {})
  useEffect(() => { load(); loadVoice() }, [])
  const running = !!data?.running
  const was = useRef(false)
  // the newest result sits below the form: bring it into view when a job starts and when it ends, so nobody has to scroll to find it
  const showNewest = () => setTimeout(() => document.querySelector('.toolres .toolitem')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 400)
  useEffect(() => {
    if (!running) { if (was.current) { was.current = false; say('做好了～在下面「做好的」'); showNewest() } return }
    was.current = true; showNewest()
    const t = setInterval(load, 1500); return () => clearInterval(t)
  }, [running]) // eslint-disable-line react-hooks/exhaustive-deps
  const start = async (kind: string, body: object, after?: () => void) => {
    setErr(null)
    const r = await api('/tools/' + kind, { body })
    if (!r.ok) return setErr(r.error)
    after?.(); say('開始了，在這台電腦上做，不用 AI 額度～'); load()
  }
  const can = (k: string) => data?.ready[k]
  const Blocked = ({ k }: { k: string }) => (can(k) && !can(k)!.ok ? <p className="hint">⚠️ {can(k)!.why}</p> : null)
  const tabs = [{ key: 'ask', label: '問答', icon: '💬' }, { key: 'voice', label: '錄我的聲音', icon: '🎙️' }, { key: 'music', label: 'AI 配樂', icon: '🎵' }, { key: 'image', label: '生圖・改圖', icon: '🖼️' }, { key: 'sticker', label: '貼圖工作室', icon: '🧩' }, { key: 'transcribe', label: '語音轉文字', icon: '📝' }]

  return (
    <div className="tools">
      <Tabs tabs={tabs} value={tab} onChange={setTab} className="grid3" />
      <p className="hint">錄音、配樂、生圖、語音轉文字都在這台電腦上做，不會上傳，也不用 AI 額度。問答會用你選的 AI（會用額度）。一次做一個。</p>
      {err && <p className="err">{err}</p>}
      {tab === 'voice' && <>
        <VoiceSetup info={voice} onChange={() => { loadVoice(); load() }} />
        <div className="toolform">
          <h4>用錄好的聲音唸一句（試聽）</h4>
          <Blocked k="speak" />
          <VoicePick voices={voice?.voices || []} value={voiceId} onChange={setVoiceId} />
          <div className="row"><input className="grow" value={line} onChange={(e) => setLine(e.target.value)} maxLength={200} />
            <button className="btn small" disabled={running || !can('speak')?.ok || !line.trim()} onClick={() => start('speak', { text: line, voiceId })}>唸出來</button></div>
          <p className="hint">第一次要載入聲音模型，大約 1～2 分鐘。做影片時也可以挑要用誰的聲音。</p>
        </div>
        {data && <Results jobs={data.jobs} kind="speak" reload={load} say={say} />}
      </>}
      {tab === 'music' && <>
        <div className="toolform">
          <Blocked k="music" />
          <div className="chips">{MUSIC.map(([l, c]) => <button key={l} type="button" className={'chip pickable' + (!freeMusic && music.prompt === c ? ' on' : '')} onClick={() => { setFreeMusic(false); setMusic({ ...music, prompt: c }) }}>{l}</button>)}
            <button type="button" className={'chip pickable' + (freeMusic ? ' on' : '')} onClick={() => { setFreeMusic(true); setMusic({ ...music, prompt: '' }); setTimeout(() => document.getElementById('music-free')?.focus(), 0) }}>✏️ 換你試試</button></div>
          <label className="field">{freeMusic ? '換你試試：寫下你想要的音樂（樂器、心情、速度、用在哪裡都可以寫）' : '曲風描述（英文效果最穩，也可以自己改）'}
            <textarea id="music-free" rows={3} value={music.prompt} onChange={(e) => setMusic({ ...music, prompt: e.target.value })}
              placeholder={'例如：下雨天的咖啡廳，慢慢的爵士鋼琴和輕刷的鼓\n或：epic orchestral trailer, big drums, rising strings'} /></label>
          <div className="row"><label className="field">長度（秒，5～240，想要多長自己打）<input type="number" min={5} max={240} step={1} value={music.seconds} onChange={(e) => setMusic({ ...music, seconds: Number(e.target.value) })} /></label>
            <button className="btn" disabled={running || !can('music')?.ok || !music.prompt.trim()} onClick={() => start('music', music)}>做配樂</button></div>
          {!freeMusic && (() => { const p = PRESETS.find(([, , c]) => c === music.prompt); return p ? <div className="row"><small className="hint">「{p[1]}」做出來大概像這樣（用這個按鈕的描述真的做過一次，每次做都會不一樣）：</small><audio key={p[0]} controls preload="metadata" src={`/music-samples/${p[0]}.mp3`} /></div> : null })()}
          <p className="hint">純音樂、沒有歌詞。30 秒大約要 1 分鐘（第一次要載入模型）。做出來的可以下載，拿去影片或簡報用。</p>
        </div>
        {data && <Results jobs={data.jobs} kind="music" reload={load} say={say} />}
        <BuiltinMusic />
      </>}
      {tab === 'ask' && <>
        {hand && <div className="handoff"><b>從「{hand.back.label}」來的</b><span>問題幫你寫好了，可以改。按「送出」才會開始查（會用一次 AI）；查完可以一鍵帶回去。</span>
          <button type="button" className="btn small ghost" onClick={leaveHand}>不查了，回{hand.back.label}</button></div>}
        <div className="toolform">
          <label className="field">你想知道什麼？或不知道圖、音樂的提示詞怎麼下？<textarea rows={3} value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="例如：輝達今天的股價多少？／我要做期末發表會海報，生圖提示詞怎麼下？" /></label>
          <div className="chips">{ASK_IDEAS.map(([l, q]) => <button key={l} type="button" className={'chip pickable' + (ask === q ? ' on' : '')} onClick={() => setAsk(q)}>{l}</button>)}</div>
          <div className="row"><button className="btn" disabled={asking || ask.trim().length < 2} onClick={runAsk}>{asking ? '上網查詢中…（大約半分鐘到兩分鐘）' : '送出'}</button></div>
          <QueueNote on={asking} match={/^問答$/} />
          <p className="hint">查資訊會先上網找，附上來源和日期，並分開標出「查到的事實」和「推測」，拿去寫報告比較放心。問提示詞會直接寫好，一鍵帶到生圖或配樂。每送出一次，會用一次 AI。</p>
        </div>
        {askRes && hand && <BringBack hand={hand} r={askRes} />}
        {askRes && <AskResultView r={askRes} useImage={(p) => { setImg({ ...img, prompt: p }); setTab('image') }} useMusic={(p, sec) => { setFreeMusic(true); setMusic({ prompt: p, seconds: sec }); setTab('music') }} />}
      </>}
      {tab === 'image' && <>
        <div className="toolform">
          <Blocked k="image" />
          <div className="field">要改的圖 <small>（可以不放：不放就從文字畫一張新的。最多 3 張。放兩張可以試「把 A 的人放進 B 的場景」，這種合成比較不穩，常要多畫幾次）</small>
            <Files accept="image/*" max={3} files={imgFiles} setFiles={setImgFiles} upload={imgUp} label="把圖片拖進來，或點這裡選" /></div>
          <div className="chips">{(imgFiles.length ? EDITS : DRAW).map(([l, t]) => <button key={l} type="button" className={'chip pickable' + (img.prompt === t ? ' on' : '')} onClick={() => setImg({ ...img, prompt: t })}>{l}</button>)}</div>
          <label className="field">{imgFiles.length ? '要怎麼改' : '要畫什麼'}（點上面的例子，或自己寫一句）<textarea rows={3} value={img.prompt} onChange={(e) => setImg({ ...img, prompt: e.target.value })} placeholder={imgFiles.length ? "例如：讓她圍一條紅色圍巾，畫風不要變" : "例如：夜晚的夜市，霓虹燈招牌，人潮，日系插畫"} /></label>
          <div className="row wrap"><span className="hint">{favs.length ? '我的常用提示詞（點一下就填進去）：' : '喜歡的提示詞可以存起來，下次點一下就能用：'}</span>{favs.map((p) => <span key={p} className="chip pickable">
            <button type="button" className="link" onClick={() => setImg({ ...img, prompt: p })}>{p.length > 24 ? p.slice(0, 24) + '…' : p}</button>
            <button type="button" className="link danger" aria-label="移除這句" onClick={() => saveFavs(favs.filter((x) => x !== p))}>×</button></span>)}
            <button type="button" className="btn small ghost" disabled={!img.prompt.trim()} onClick={addFav}>把上面這句存成常用</button></div>
          <div className="row"><label className="field">尺寸<select value={img.size} onChange={(e) => setImg({ ...img, size: e.target.value })}><option value="square">方形 1:1</option><option value="wide">橫的 16:9</option><option value="tall">直的 9:16</option></select></label>
            <label className="field">一次畫幾張（你自己填，一張一張慢慢生）<input type="number" min={1} step={1} value={img.count} onChange={(e) => { const v = Math.floor(Number(e.target.value)); setImg({ ...img, count: Number.isFinite(v) && v >= 1 ? v : 1 }) }} /></label>
            <button className="btn" disabled={running || !can('image')?.ok || !img.prompt.trim()} onClick={() => start('image', { ...img, upload: imgFiles.length ? imgUp : null }, () => { setImgFiles([]); setImgUp(newUpload()) })}>開始畫</button></div>
          <div className="notice"><b>⚠️ 第一次按「開始畫」會跳出一個黑色視窗</b><small>那是本機生圖程式 ComfyUI 在工作，不是當機，也不是病毒。畫圖時不要關掉它（會縮在工作列）；今天不畫了再關，下次 TRACE 會自己再開。</small></div>
          <p className="hint">第一張要載入模型，大約 1～2 分鐘；之後每張幾十秒。一次可以畫 1～4 張，一張接一張畫（模型只載入一次）；每張都不一樣。不滿意就再按一次。</p>
        </div>
        {data && <Results jobs={data.jobs} kind="image" reload={load} say={say} />}
      </>}
      {tab === 'sticker' && <StickerWorkshop />}
      {tab === 'transcribe' && <>
        <div className="toolform">
          <Files accept="audio/*,video/*" max={1} files={txtFiles} setFiles={setTxtFiles} upload={txtUp} label="把錄音或影片拖進來，或點這裡選" />
          <div className="row"><button className="btn" disabled={running || !txtFiles.length} onClick={() => start('transcribe', { upload: txtUp }, () => { setTxtFiles([]); setTxtUp(newUpload()) })}>轉成文字</button>
            <span className="hint">{txtFiles.length ? '準備好了，按下去就開始' : '先放一個錄音或影片，按鈕才會亮'}</span></div>
          <p className="hint">訪談、上課錄音、自己講的稿子都可以（mp3、m4a、wav、mp4…）。同音字可能打錯，用之前看一遍。文字可以貼到「做報告」或「做簡報」。</p>
        </div>
        {data && <Results jobs={data.jobs} kind="transcribe" reload={load} say={say} />}
      </>}
    </div>
  )
}
