// 做影片: one place instead of four forms. Say what you want, drop material if you have any, pick a cut, start.
// What happens is decided by what was given: words only -> AI writes a new video; script + material -> follow the
// script; material only -> edit it.
import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { VoicePick, type VoiceInfo } from './voice'
import { archiveSrc, writeStoryboard } from './anim'
import { CutStyleCard, type CutStyle } from './techlib'

type Cut = 'stage' | 'promo' | 'news' | 'host' | 'talk' | 'game' | 'vlog' | 'anim'
type Style = { id: string; title: string; status: string; kind?: 'stage' | 'promo' | 'news' | 'host' | null; demoVideo?: string | null; facts: { avgShot?: number | null; orientation?: string } | null; kindGuessed?: boolean; techniques?: { name: string }[] }
type Voice = VoiceInfo | null

// 2026-12-12 (user approved): the 8 cuts were really 6. 直式解說 has two layouts; 節拍卡點 draws its own pictures when
// no footage is given and cuts the footage (game or event) when it is; 一問一答 became a cut of its own.
type UCut = 'stage' | 'qa' | 'vertical' | 'beat' | 'talk' | 'anim'
const UCUTS: { id: UCut; icon: string; name: string; note: string; about: string }[] = [
  { id: 'stage', icon: '🎬', name: '橫式講解', note: '橫式・有旁白', about: '每唸一句，畫面就多一個動作。適合教學、介紹。' },
  { id: 'qa', icon: '💬', name: '一問一答', note: '橫式・兩個聲音', about: '一個聲音問、一個聲音答，像訪談。適合介紹作品、常見問題。要先錄好兩個聲音。' },
  { id: 'vertical', icon: '📱', name: '直式解說', note: '直式・有旁白', about: '手機直式：上面段落標題、中間畫面一塊塊長出來、角色照每句的情緒換貼圖。適合介紹工具、懶人包、時事。' },
  { id: 'beat', icon: '🥁', name: '節拍卡點', note: '跟著拍子剪', about: '跟著音樂的拍子換畫面。沒放素材就用大標題做宣傳片；放了素材就把素材剪到拍子上（遊戲錄影會自動找擊殺）。' },
  { id: 'talk', icon: '🗣️', name: '講話精華', note: '要放素材', about: '剪掉停頓，留下說話的段落。適合講話、螢幕錄影。' },
  { id: 'anim', icon: '🎞️', name: '動畫片', note: '橫式・手繪', about: '第 1 步打的是故事點子。AI 先寫劇本和分鏡給你看（呼叫 1 次）；滿意了再按「畫成動畫」，Claude 一個鏡頭一個鏡頭畫成手繪動畫（約 30～90 分鐘）。主角 Clawd 沒有台詞，靠動作說故事。' },
]

async function uploadEditFile(id: string, f: File, kind: 'clip' | 'music') {
  const res = await fetch(`/api/edits/${encodeURIComponent(id)}/file`, { method: 'POST', headers: { 'x-trace': '1', 'x-name': encodeURIComponent(f.name), 'x-kind': kind }, body: f })
  return res.json()
}

const EXAMPLE = `[開場] 作品做完了 / 做法呢？
AI 幫你做完{作品}
[畫面 1 0-8] 1 先填主題
做簡報，先{填上主題} | For slides, type a topic
[結尾] TRACE / AI 創作小屋
現在就試試看`

// the edited cuts have no learned style card: their preview is the newest video this PC made with that cut
const MADE_AS: Partial<Record<Cut, string>> = { news: '直式資訊解說', host: '主持人卡片', talk: '講話／螢幕錄影', game: '遊戲擊殺卡點', vlog: '課程需求' }

// the chat's 「我想做動畫片」 opens 做影片 with this cut picked
const goCut = (): UCut => { try { return sessionStorage.getItem('trace-go-cut') === 'anim' ? 'anim' : 'stage' } catch { return 'stage' } }

export function Composer({ provider, voice, styles, videos, onStart, onScriptStart, onLearn, onStoryboard }: {
  provider: string; voice: Voice; styles: Style[]; videos: { id: string; style: string }[]; onStart: (r: any) => void; onScriptStart: () => void; onLearn: () => void; onStoryboard: () => void
}) {
  const [text, setText] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [ucut, setUcut] = useState<UCut>(goCut)
  const [layout, setLayout] = useState<'news' | 'host'>('news') // 直式解說's two layouts
  const [beatKind, setBeatKind] = useState<'game' | 'vlog'>('vlog') // 節拍卡點 with footage: game recording or event/class clips
  // the renderer each choice runs (the rest of this page and the server still speak in these)
  const cut: Cut = ucut === 'qa' ? 'stage' : ucut === 'vertical' ? layout : ucut === 'beat' ? (files.length ? beatKind : 'promo') : ucut
  const picked = null as Style | null
  const [cutStyles, setCutStyles] = useState<CutStyle[]>([])
  useEffect(() => { api('/techniques').then((l: any) => setCutStyles(l?.styles || [])).catch(() => {}) }, [])
  const [voiceId, setVoiceId] = useState('')
  const dialog = ucut === 'qa' // 一問一答: a second voice asks, the main voice answers
  const [voiceId2, setVoiceId2] = useState('')
  const [animExample, setAnimExample] = useState<string | null>(null)
  const [animSeconds, setAnimSeconds] = useState(45)
  useEffect(() => { try { sessionStorage.removeItem('trace-go-cut') } catch { /* private window */ } }, [])
  useEffect(() => { if (cut === 'anim') api('/animation').then((d) => setAnimExample(d.example)).catch(() => {}) }, [cut])
  const [o, setO] = useState({ seconds: 30, shape: 'auto', music: '', musicStyle: '', captions: false, aiPick: false, review: true, flash: true, zoom: true, shake: false, demoire: false, voice: true, style: '' })
  const [musicFile, setMusicFile] = useState<File | null>(null)
  const [ms, setMs] = useState<{ ai: boolean; styles: { id: string; label: string }[] } | null>(null)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const pick = useRef<HTMLInputElement>(null)
  useEffect(() => { api('/music-styles').then(setMs).catch(() => {}) }, [])
  const set = (p: Partial<typeof o>) => setO({ ...o, ...p })

  const isScript = /\[(開場|畫面|字卡|結尾)/.test(text)
  const anim = cut === 'anim'
  const editing = cut === 'talk' || cut === 'game' || cut === 'vlog'
  const way = !files.length ? 'topic' : isScript ? 'script' : 'edit'
  const music = o.music || (cut === 'talk' ? 'none' : ms?.ai ? 'ai' : 'synth')
  const musicStyle = o.musicStyle || (cut === 'game' ? 'game_edm' : cut === 'vlog' ? 'lofi' : 'tutorial')
  const demo = styles.find((s) => s.kind === cut && s.demoVideo)?.demoVideo ?? videos.find((v) => v.style === MADE_AS[cut])?.id
  const add = (list: FileList | null) => {
    const more = [...(list || [])]
    if (!more.length) return
    setFiles((f) => [...f, ...more]); setErr('')
    if (!editing && !isScript && ucut !== 'beat') setUcut('talk')
  }
  // what is missing, said before the button is pressed
  // the second voice: any saved voice other than the main one (the picked one, or the primary)
  const mainId = voiceId || voice?.voices.find((v) => v.primary)?.id || ''
  const others = (voice?.voices || []).filter((v) => v.id !== mainId)
  const second = others.some((v) => v.id === voiceId2) ? voiceId2 : others[0]?.id || ''
  const missing = ucut === 'qa' && way === 'topic' && !(voice?.ready.use && others.length > 0)
    ? '一問一答要兩個聲音：先到「小工具 → 我的聲音」錄好兩個聲音。'
    : anim
    ? (files.length ? '動畫片不用素材，請按「清掉」。' : text.trim().length < 4 ? '先在第 1 步打一句故事點子。' : '')
    : way === 'topic'
    ? (editing ? '這種剪法要先放素材。' : !text.trim() ? '先打一句你想做什麼。' : '')
    : way === 'edit' && !editing ? '有素材又想用這種剪法，請貼腳本（按「放一份腳本範本」）。'
      : way === 'edit' && music === 'own' && !musicFile ? '請選音樂檔。' : ''

  const upload = async (url: string, file: File) => (await fetch(url, { method: 'POST', headers: { 'x-trace': '1', 'x-name': encodeURIComponent(file.name) }, body: file })).json()
  const done = () => { setText(''); setFiles([]); setBusy('') }
  const fail = (r: any) => { setBusy(''); setErr(r.error || '沒有成功，請再試一次。') }

  const go = async () => {
    setErr('')
    const who = provider === 'codex' ? 'Codex（OpenAI）' : 'Claude（Anthropic）'
    if (anim) {
      if (!confirm(`要請 ${who} 把這個故事點子寫成劇本和分鏡嗎？\n你打的文字會送到該公司的雲端，呼叫 AI 1 次。先看分鏡，滿意了才畫成動畫。`)) return
      setBusy('寫劇本和分鏡中…')
      const r = await writeStoryboard(text.trim(), animSeconds, provider)
      if (!r.ok) return fail(r)
      done(); return onStoryboard()
    }
    if (way === 'topic') {
      const [first, ...rest] = text.trim().split('\n')
      if (!confirm(`要做一支「${first.slice(0, 40)}」嗎？\n你打的文字會交給 ${who} 寫逐句稿（呼叫 1 次），畫面和聲音在這台電腦做。`)) return
      setBusy('開始中…')
      const r = await api('/videos/make', { body: { topic: first.slice(0, 80), facts: [first.length > 80 ? first : '', ...rest].join('\n').trim(), audience: '', style: cut, styleId: picked?.id, seconds: o.seconds, provider, voiceId, dialog: dialog && !!second, voiceId2: second } })
      if (!r.ok) return fail(r)
      done(); return onStart(r)
    }
    if (way === 'script') {
      setBusy('檢查腳本…')
      const r = await api('/footage', { body: { title: '', look: cut === 'promo' ? 'promo' : 'howto', shape: o.shape === 'h' ? 'h' : o.shape === 'v' || cut === 'promo' || cut === 'news' || cut === 'host' ? 'v' : 'h', target: 0, voice: o.voice && !!voice?.ready.use, voiceId, demoire: o.demoire, script: text, files: files.length } })
      if (!r.ok) return fail(r)
      for (let i = 0; i < files.length; i++) {
        setBusy(`放素材 ${i + 1}／${files.length}…`)
        const u = await upload(`/api/footage/${encodeURIComponent(r.id)}/file`, files[i]); if (!u.ok) return fail(u)
      }
      const s = await api(`/footage/${encodeURIComponent(r.id)}/start`, { body: {} }); if (!s.ok) return fail(s)
      done(); return onScriptStart()
    }
    const aiPick = cut === 'talk' && o.aiPick
    if (aiPick && !confirm(`要讓 AI 讀逐字稿挑重點嗎？\n只會把語音辨識出來的「文字」交給 ${who}，影片和聲音不會上傳。呼叫 AI 1 次。`)) return
    const videos = files.filter((f) => !f.type.startsWith('image/'))
    if (videos.length !== files.length) return setErr('直接剪片只能放影片；照片請搭配腳本使用。')
    setBusy('建立工作…')
    const r = await api('/edits', { body: { mode: cut, music, musicStyle, shape: o.shape, fx: { flash: o.flash, zoom: o.zoom, shake: o.shake }, review: o.review, captions: o.captions, aiPick, target: aiPick ? o.seconds : null, style: cut === 'vlog' && o.style ? o.style : null, title: text.trim().split('\n')[0].slice(0, 60), provider } })
    if (!r.ok) return fail(r)
    for (let i = 0; i < videos.length; i++) {
      setBusy(`放素材 ${i + 1}／${videos.length}：${videos[i].name}`)
      const u = await uploadEditFile(r.id, videos[i], 'clip'); if (!u.ok) return fail(u)
    }
    if (music === 'own' && musicFile) { setBusy('放音樂…'); const u = await uploadEditFile(r.id, musicFile, 'music'); if (!u.ok) return fail(u) }
    const s = await api(`/edits/${encodeURIComponent(r.id)}/start`, { body: {} }); if (!s.ok) return fail(s)
    done(); onStart(s)
  }

  const check = (k: 'captions' | 'aiPick' | 'review' | 'flash' | 'zoom' | 'shake' | 'demoire', label: string) =>
    <label className="accrow"><input type="checkbox" checked={o[k]} onChange={(e) => set({ [k]: e.target.checked })} /> {label}</label>
  return (
    <div className="composer">
      <section onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files) }}>
        <h4><i>1</i>你想做什麼？</h4>
        <textarea rows={isScript ? 9 : 3} value={text} onChange={(e) => setText(e.target.value)} placeholder={anim ? '打一句故事點子。例如：Clawd 撿到一顆會發光的種子，想讓它在下雪的城市裡開花' : '打一句話，或貼上腳本。例如：社團招新'} />
        <div className="drop" role="button" tabIndex={0} onClick={() => pick.current?.click()} onKeyDown={(e) => { if (e.key === 'Enter') pick.current?.click() }}>
          <b>有素材就拖進來</b><small>影片、錄影、照片；沒有也可以</small>
        </div>
        <input ref={pick} type="file" multiple accept="video/*,image/png,image/jpeg,image/webp" hidden onChange={(e) => { add(e.target.files); e.target.value = '' }} />
        {files.length > 0 && <p className="hint">{files.map((f, i) => `${i + 1}. ${f.name}`).join('　')}　<button type="button" className="link" onClick={() => setFiles([])}>清掉</button></p>}
        {!text && !anim && <button type="button" className="link" onClick={() => setText(EXAMPLE)}>放一份腳本範本</button>}
      </section>
      <section>
        <h4><i>2</i>選一個剪法</h4>
        <div className="cuts">
          {UCUTS.map((c) => <button key={c.id} type="button" className={'cut' + (ucut === c.id ? ' on' : '')} onClick={() => { setUcut(c.id); setO({ ...o, music: '', musicStyle: '' }) }}><span>{c.icon}</span><b>{c.name}</b><small>{c.note}</small></button>)}
          <button type="button" className="cut add" onClick={onLearn}><span>＋</span><b>教 TRACE 一支影片</b><small>學到的會併進同一種剪法</small></button>
        </div>
        <p className="hint">{UCUTS.find((c) => c.id === ucut)!.about}</p>
        {ucut === 'vertical' && <div className="row wrap"><span className="hint">版面：</span>{(['news', 'host'] as const).map((k) => <button key={k} type="button" className={'chip' + (layout === k ? ' on' : '')} onClick={() => setLayout(k)}>{k === 'news' ? '資訊卡（角色在旁邊陪講）' : '主持人（角色當主角）'}</button>)}</div>}
        {ucut === 'beat' && files.length > 0 && <div className="row wrap"><span className="hint">素材是：</span>{(['vlog', 'game'] as const).map((k) => <button key={k} type="button" className={'chip' + (beatKind === k ? ' on' : '')} onClick={() => setBeatKind(k)}>{k === 'game' ? '遊戲錄影（找擊殺對鼓點）' : '活動／課程（挑最熱鬧的段落）'}</button>)}</div>}
        {(() => { const st = cutStyles.find((x) => x.cut === ucut); return st ? <CutStyleCard s={st} compact /> : null })()}
        {anim
          ? (animExample
            ? <figure className="demo"><video key={animExample} controls muted playsInline preload="metadata" src={archiveSrc(animExample) + '#t=2'} /><figcaption className="hint">範例：頭頂上的鳥巢（74 秒），用這個方法一個鏡頭一個鏡頭畫出來的</figcaption></figure>
            : <div className="demo-empty demo-none"><b>🎬 這裡會放範例動畫片</b><small>這台電腦還沒有畫過動畫片。畫好第一支之後，這裡會播放它，讓你知道做出來大概的樣子。</small></div>)
          : demo
          ? <figure className="demo"><video key={demo} controls autoPlay muted loop playsInline poster={`/videos/${encodeURIComponent(demo)}/poster.jpg`} src={`/videos/${encodeURIComponent(demo)}/video.mp4`} /><figcaption className="hint">這個剪法做出來的樣子（靜音播放，可以打開聲音）</figcaption></figure>
          : <div className="demo-empty demo-none"><b>🎬 這裡會放範例影片</b><small>這個剪法在這台電腦還沒有做過影片，所以還沒有範例可以看。用這個剪法做好第一支之後，這裡會播放它，讓你知道做出來大概的樣子。</small></div>}
        <details><summary className="hint">更多設定（不改也可以）</summary>
          <div className="grid2">
            {anim && <label className="field">大約多長（秒，10～300，想要多長自己打）<input type="number" min={10} max={300} step={5} value={animSeconds} onChange={(e) => setAnimSeconds(Number(e.target.value))} /></label>}
            {!anim && (way === 'topic' || (cut === 'talk' && o.aiPick)) && <label className="field">大約多長（秒，10～300，想要多長自己打）<input type="number" min={10} max={300} step={5} value={o.seconds} onChange={(e) => set({ seconds: Number(e.target.value) })} /></label>}
            {!anim && way !== 'topic' && <label className="field">畫面方向<select value={o.shape} onChange={(e) => set({ shape: e.target.value })}><option value="auto">自動</option><option value="h">橫式 16:9</option><option value="v">直式 9:16</option></select></label>}
            {way === 'edit' && <label className="field">音樂<select value={music} onChange={(e) => set({ music: e.target.value })}>
              {ms?.ai && <option value="ai">AI 配樂（在這台電腦作曲）</option>}<option value="synth">合成節奏</option><option value="own">用我的音樂</option><option value="none">不加音樂</option></select></label>}
            {way === 'edit' && music === 'ai' && <label className="field">配樂風格<select value={musicStyle} onChange={(e) => set({ musicStyle: e.target.value })}>{ms?.styles.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>}
            {way === 'edit' && music === 'own' && <label className="field">音樂檔<input type="file" accept="audio/*" onChange={(e) => setMusicFile(e.target.files?.[0] || null)} /></label>}
            {way === 'edit' && cut === 'vlog' && <label className="field">照學到的節奏剪<select value={o.style} onChange={(e) => set({ style: e.target.value })}><option value="">預設</option>{styles.filter((s) => s.status === 'ready' && s.facts?.avgShot).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></label>}
          </div>
          {way === 'edit' && cut === 'talk' && <div className="row wrap">{check('captions', '幫我上字幕')}{check('aiPick', '讓 AI 挑重點（只送文字）')}</div>}
          {way === 'edit' && cut === 'game' && <div className="row wrap">{check('flash', '擊殺閃光')}{check('zoom', '擊殺放大')}{check('shake', '畫面震動')}{check('review', '剪之前讓我確認擊殺時間')}</div>}
          {way === 'script' && <div className="row wrap">
            <label className="accrow"><input type="checkbox" checked={o.voice && !!voice?.ready.use} disabled={!voice?.ready.use} onChange={(e) => set({ voice: e.target.checked })} /> 用錄好的聲音唸旁白</label>
            {check('demoire', '素材是手機拍螢幕的')}</div>}
          {way === 'topic' && dialog && voice?.ready.use && others.length > 0 && <div className="row wrap">
            <label className="accrow">發問的聲音<select value={second} onChange={(e) => setVoiceId2(e.target.value)}>{others.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label></div>}
          {((way === 'script' && o.voice) || (way === 'topic' && cut !== 'promo' && !anim)) && voice?.ready.use && <VoicePick voices={voice.voices} value={voiceId} onChange={setVoiceId} />}
        </details>
      </section>
      <div className="gobar">
        <span className="hint">{missing || (anim ? 'AI 寫劇本和分鏡 1 次・先看分鏡再決定要不要畫' : way === 'topic' ? `AI 寫稿 1 次${cut !== 'promo' && !editing && voice?.ready.use ? `・旁白：${voice.voices.find((v) => v.id === voiceId)?.name || voice.profile?.name || ''}` : ''}` : way === 'script' ? '照你的腳本做・不用 AI' : cut === 'talk' && o.aiPick ? '剪你的素材・AI 挑重點 1 次' : '剪你的素材・不用 AI')}</span>
        <button className="btn" onClick={go} disabled={!!busy || !!missing}>{busy || (anim ? '先寫劇本和分鏡' : '開始做')}</button>
      </div>
      {err && <p className="err">{err}</p>}
    </div>
  )
}
