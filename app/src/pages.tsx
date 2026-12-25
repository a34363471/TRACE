import { BuiltinMusic, MusicSamples, SAMPLE_COUNT, TRACKS } from './bgm'
import { NO_SOURCES, NO_WORD, ReportFromWord, ReportSources, sourceBrief, wordBrief, type Sources, type WordSpec } from './report'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api, fmt, upload, type Provider, type State } from './api'
import type { PageKey } from './Scene'
import { DeckViewer, Decks, Slide, type DeckSet } from './decks'
import { MissingAsk, OutlineEditor, guessSkeleton, missingExtra, outlineReady, type Outline } from './story'
import { saveAnswers } from './handoff'
import { Tabs, useTab } from './tabs'
import { PackShelf } from './packs'
import { Cinema, FilmGallery, films, isMaterialGroup, isStickerGroup, isStickerJob, Reveal, ToolGallery, Trash, type ToolWork } from './gallery'
import { VideoWork } from './workpage'
import { AnimBoards, downloadText } from './anim'
import { SkillBook } from './skillbook'
import { Guide } from './guide'
import { Videos, type Video } from './videos'
import { ArchiveList, type Archive } from './archive'
import { HowButton } from './worknotes'
import { DeckWork } from './workpage'
import { Tools } from './tools'
import { QueueNote } from './queue'
import { StickerShowcase, type Chara } from './stickers'
import { SavedVoiceList, type SavedVoice, type VoiceInfo } from './voice'

type Ctx = { state: State | null; refresh: () => void; say: (t: string) => void; close: () => void; open: (p: PageKey) => void; setTheme: (t: string) => void; setAtDesk: (v: boolean) => void }

const ICON: Record<string, string> = { guide: 'books', decks: 'slides', videos: 'video', refs: 'import', knowledge: 'books', studio: 'report', outputs: 'gallery', tools: 'sprout', today: 'report', settings: 'tea', chat: 'tea', look: 'gallery' }
const TITLE: Record<PageKey, [string, string]> = {
  refs: ['參考庫', '放進你喜歡的作品，讓 TRACE 分析它是怎麼做的'], knowledge: ['能做什麼', '做好的範例、招式庫、AI 模型用法、這台電腦會的 Skill'],
  guide: ['使用說明', '第一次用、要準備什麼、每個功能怎麼用'],
  videos: ['做影片', '做好的影片都在這裡，可以播放和下載'],
  decks: ['做簡報', '輸入主題、挑一個風格，做出可以播放的簡報和 PPTX'],
  studio: ['做報告', '說要寫什麼 → 看過大綱 → 下載 Word 或 PDF'], outputs: ['成果展示', '簡報、影片、動畫片、音樂、圖片、聲音和文字，做好的作品都在這裡'],
  tools: ['小工具', '錄自己的聲音、做配樂、生圖、語音轉文字，都在這台電腦做'], today: ['今日總結', '今天做了什麼、用了多少 AI'],
  settings: ['帳號與設定', 'AI 服務、用量上限與資料位置'], chat: ['聊天紀錄', '在沙發上跟 TRACE 聊聊天'], look: ['外觀與主題', '換成你喜歡的樣子'],
}

// places where things are made or looked at big open over the whole window (like 全螢幕挑選); the rest stay a paper
// beside the house. ⛶ switches either way and is remembered per page.
const FULL_FIRST: PageKey[] = ['decks', 'videos', 'studio', 'outputs', 'knowledge', 'tools']
const fullOf = (p: PageKey) => { try { const v = localStorage.getItem('full:' + p); return v === null ? FULL_FIRST.includes(p) : v === '1' } catch { return FULL_FIRST.includes(p) } }
export function Page({ page, ctx }: { page: PageKey; ctx: Ctx }) {
  const [t, sub] = TITLE[page]
  const [full, setFullRaw] = useState(() => fullOf(page))
  useEffect(() => { setFullRaw(fullOf(page)) }, [page])
  const setFull = (v: boolean) => { setFullRaw(v); try { localStorage.setItem('full:' + page, v ? '1' : '0') } catch { /* private window */ } }
  const body: Record<PageKey, ReactNode> = {
    guide: <Guide />, videos: <Videos say={ctx.say} provider={ctx.state?.settings.provider || 'claude'} />, decks: <Decks say={ctx.say} setAtDesk={ctx.setAtDesk} provider={ctx.state?.settings.provider || 'claude'} />, refs: <Refs ctx={ctx} />, knowledge: <SkillBook say={ctx.say} />, studio: <Studio ctx={ctx} />, outputs: <Outputs ctx={ctx} />,
    tools: <Tools say={ctx.say} />, today: <Today />, settings: <Settings ctx={ctx} />, chat: null, look: <Look ctx={ctx} />,
  }
  return (
    <section className={'page paper' + (full ? ' full' : '')} key={page}>
      <span className="tape" />
      <header className="page-head">
        {full && <button type="button" className="home" onClick={ctx.close}>← 回首頁</button>}
        <img src={`/art/icons/${ICON[page]}.png`} alt="" />
        <div><h2>{t}</h2><p>{sub}</p></div>
        <button type="button" className="fs" onClick={() => setFull(!full)} title={full ? '縮小成旁邊的小紙' : '放大成全螢幕'}>{full ? '⛶ 縮小' : '⛶ 放大'}</button>
        {!full && <button className="x" onClick={ctx.close} aria-label="關閉">✕</button>}
      </header>
      <div className="page-body">{body[page]}</div>
    </section>
  )
}

/* ---------- shared bits ---------- */
function Empty({ icon, children }: { icon: string; children: ReactNode }) {
  return <div className="empty big"><img src={`/art/icons/${icon}.png`} alt="" /><div>{children}</div></div>
}
function Busy({ text }: { text: string }) { return <div className="busy"><span className="dots"><i /><i /><i /></span>{text}</div> }
function Err({ text }: { text?: string | null }) { return text ? <div className="err">{text}</div> : null }
function ProviderPick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="seg">
      {[['claude', 'Claude'], ['codex', 'Codex']].map(([k, l]) => <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)} type="button">{l}</button>)}
    </div>
  )
}
function Confirm({ title, children, ok, onOk, onCancel }: { title: string; children: ReactNode; ok: string; onOk: () => void; onCancel: () => void }) {
  return (
    <div className="confirm-bg" onClick={onCancel}>
      <div className="confirm paper" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3><div className="confirm-text">{children}</div>
        <div className="row-end"><button className="btn ghost" onClick={onCancel}>先不要</button><button className="btn" onClick={onOk}>{ok}</button></div>
      </div>
    </div>
  )
}
export function Md({ text }: { text: string }) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()))
  const lines = text.replace(/\r/g, '').split('\n')
  let html = '', m: RegExpExecArray | null
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    if (/^\s*\|.*\|\s*$/.test(l)) { // table: header row, |---| row, body rows
      const rows: string[] = []
      for (; i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i]); i++) if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(lines[i])
      i--
      html += '<table>' + rows.map((r, k) => '<tr>' + cells(r).map((c) => (k ? `<td>${c}</td>` : `<th>${c}</th>`)).join('') + '</tr>').join('') + '</table>'
    } else if ((m = /^(#{1,4}) (.*)$/.exec(l))) { const h = ['h3', 'h4', 'h5', 'h5'][m[1].length - 1]; html += `<${h}>${inline(m[2])}</${h}>` }
    else if ((m = /^\s*[-*] (.*)$/.exec(l))) html += `<li>${inline(m[1])}</li>`
    else if ((m = /^\s*(\d+)[.)] (.*)$/.exec(l))) html += `<div class="num">${m[1]}. ${inline(m[2])}</div>`
    else if (/^\s*---+\s*$/.test(l)) html += '<hr/>'
    else if (l.trim()) html += `<p>${inline(l)}</p>`
  }
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />
}

/* ---------- 參考庫 ---------- */
type Ref = { id: number; name: string; type: string; size: number; project_id: number | null; analyzed: number; added_at: string }
function Refs({ ctx }: { ctx: Ctx }) {
  const [list, setList] = useState<Ref[]>([])
  const [sel, setSel] = useState<any>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [ask, setAsk] = useState<false | 'normal' | 'force'>(false)
  const [cacheNote, setCacheNote] = useState<string | null>(null)
  const [provider, setProvider] = useState(ctx.state?.settings.provider || 'claude')
  const input = useRef<HTMLInputElement>(null)
  const load = () => api('/refs').then(setList)
  useEffect(() => { load() }, [])
  const openRef = (id: number) => api(`/refs/${id}`).then((r) => { setSel(r); setErr(null) })
  const files = async (fl: FileList | null) => {
    if (!fl?.length) return
    setBusy(`正在放進參考庫（${fl.length} 個檔案）…`)
    for (const f of Array.from(fl)) { const r = await upload(f); if (r.duplicate) ctx.say(r.message) }
    setBusy(null); load(); ctx.refresh(); ctx.say('收到新的參考作品了！')
  }
  const analyze = async () => {
    const force = ask === 'force'
    setAsk(false); setCacheNote(null); setBusy(`TRACE 正在用 ${provider === 'claude' ? 'Claude' : 'Codex'} 分析…（通常 30 秒到 2 分鐘）`); setErr(null); ctx.refresh()
    const r = await api(`/refs/${sel.id}/analyze`, { body: { consent: true, provider, force } })
    setBusy(null); ctx.refresh()
    if (!r.ok) return setErr(r.error)
    openRef(sel.id); load()
    if (r.cached) { setCacheNote(`這個檔案用同一個 AI、同一個模型分析過（${r.cachedAt}），直接沿用上次的結果，這次沒有呼叫 AI、沒有花額度。`); ctx.say('分析過了，直接用上次的結果～') }
    else ctx.say('分析完成！')
  }
  const del = async () => { if (!confirm(`要把「${sel.name}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return; await api(`/refs/${sel.id}`, { method: 'DELETE' }); setSel(null); load(); ctx.refresh() }
  const a = sel?.analysis
  if (sel) return (
    <div>
      <button className="link" onClick={() => setSel(null)}>← 回參考庫</button>
      <div className="split">
        <div className="preview">{sel.type === 'image' ? <img src={`/files/${sel.id}`} alt="" /> : <div className="filebig">{sel.type.toUpperCase()}</div>}
          <b>{sel.name}</b><small>{(sel.size / 1024).toFixed(0)} KB·{sel.added_at}</small>
          <button className="btn ghost small" onClick={del}>丟到回收筒</button>
        </div>
        <div className="grow">
          {busy ? <Busy text={busy} /> : (
            <div className="row"><ProviderPick value={provider} onChange={setProvider} /><button className="btn" onClick={() => setAsk('normal')} disabled={sel.type === 'other'}>{a ? '重新分析' : '請 TRACE 分析'}</button>{a && <button className="link" onClick={() => setAsk('force')}>強制重新呼叫 AI</button>}</div>
          )}
          {cacheNote && <p className="hint"><span className="chip ok">快取命中</span> {cacheNote}</p>}
          <Err text={err} />
          {sel.type === 'pptx' && <p className="hint">PPTX 目前只擷取每頁的文字給 AI，版面圖片要等縮圖功能完成。</p>}
          {!a && !busy && <p className="hint">還沒分析。分析會把檔案交給你選的 AI 服務（雲端），送出前會再問你一次。</p>}
          {a && <>
            <h4 className="sec">總結</h4><p>{a.summary}</p>
            <h4 className="sec"><span className="chip ok">看得到的事實</span></h4><ul className="facts">{(a.observed || []).map((o: any, i: number) => <li key={i}>{o.point}<small>{o.where}</small></li>)}</ul>
            <h4 className="sec"><span className="chip guess">AI 的推測</span></h4><ul className="facts">{(a.inferred || []).map((o: any, i: number) => <li key={i}>{o.point}<small>{o.where}</small></li>)}</ul>
            <h4 className="sec"><span className="chip unk">無法判斷</span></h4><ul className="facts">{(a.unknown || []).map((o: any, i: number) => <li key={i}>{o.point}</li>)}</ul>
            <h4 className="sec">可以重複使用的做法</h4>
            <ul className="facts">{(a.reusable || []).map((k: any, i: number) => <li key={i}><b>{k.title}</b>：{k.rule}<small>{k.category}</small></li>)}</ul>
          </>}
        </div>
      </div>
      {ask && <Confirm title="要把檔案交給雲端 AI 嗎？" ok="同意，開始分析" onOk={analyze} onCancel={() => setAsk(false)}>
        TRACE 會把「<b>{sel.name}</b>」交給 <b>{provider === 'claude' ? 'Claude（Anthropic）' : 'Codex（OpenAI）'}</b> 讀取，檔案內容會送到該公司的雲端。這次分析會用到你的 AI 額度，用量會記在帳本裡。
        {ask === 'normal' ? ' 如果這個檔案以前用同一個 AI 和模型分析過，TRACE 會直接沿用結果，不會送出檔案。' : ' 強制重新分析：不沿用上次的結果，一定會呼叫 AI。'}
      </Confirm>}
    </div>
  )
  return (
    <div>
      <div className="drop" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); files(e.dataTransfer.files) }}>
        <img src="/art/icons/import.png" alt="" /><b>把檔案拖進來，或點這裡選擇</b><small>支援圖片、PDF、PPTX、文字檔；同一份檔案不會重複放進來</small>
        <input ref={input} type="file" multiple hidden onChange={(e) => files(e.target.files)} />
      </div>
      {busy && <Busy text={busy} />}
      {!list.length ? <Empty icon="import">參考庫還是空的～先放一份你喜歡的簡報或設計進來吧！</Empty> : (
        <div className="cards">
          {list.map((r) => (
            <button key={r.id} className="refcard" onClick={() => openRef(r.id)}>
              {r.type === 'image' ? <img src={`/files/${r.id}`} alt="" /> : <div className="filebig">{r.type.toUpperCase()}</div>}
              <b>{r.name}</b><small>{r.analyzed ? '已分析' : '還沒分析'}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------- 做報告（電腦桌） ---------- */
const DRAFT = 'trace-outline-draft' // an outline costs a call, so it survives leaving the page
const readDraft = (): { outline: Outline; kind: string; brief: string } | null => { try { return JSON.parse(sessionStorage.getItem(DRAFT) || 'null') } catch { return null } }
// what each kind on this page really gives back (the writer prompt has a format per kind: server/prompts.mjs KIND_FORMAT)
const KIND_HINT: Record<string, string> = {
  影片腳本: '一場一段，每場分成「畫面／旁白／字幕音效」三行，標好秒數，可以直接照著拍或錄旁白。',
  社群貼文: '150～300 字的手機短文：第一行抓眼球、短段落、行動邀請、hashtag，再附一句配圖建議。',
}
function Studio({ ctx }: { ctx: Ctx }) {
  const [f, setF] = useState({ kind: (() => { try { const k = sessionStorage.getItem('trace-studio-kind'); sessionStorage.removeItem('trace-studio-kind'); const want = k || readDraft()?.kind; return want === '影片腳本' || want === '社群貼文' ? want : '報告' } catch { return '報告' } })(), title: '', brief: readDraft()?.brief || '', provider: ctx.state?.settings.provider || 'claude' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [outline, setOutline] = useState<Outline | null>(() => readDraft()?.outline || null)
  const report = f.kind === '報告'
  const pickKind = (kind: string) => { setF({ ...f, kind }); setOutline(null); setErr(null) }
  const skel = guessSkeleton(f.kind, f.brief) // picked automatically; nothing to choose on this form
  useEffect(() => { try { outline ? sessionStorage.setItem(DRAFT, JSON.stringify({ outline, kind: f.kind, brief: f.brief })) : sessionStorage.removeItem(DRAFT) } catch { /* private window */ } }, [outline, f.kind, f.brief])
  const [word, setWord] = useState<WordSpec>(NO_WORD)
  const [src, setSrc] = useState<Sources>(NO_SOURCES)
  const [plain, setPlain] = useState(() => !!readDraft()?.outline.plain)
  const body = () => (f.kind === '報告' ? { ...f, plain, brief: [f.brief, wordBrief(word), sourceBrief(src, plain)].filter(Boolean).join('\n\n'), word: { templateId: word.template?.id, format: word.format, images: src.shots.map(({ id, caption }) => ({ id, caption })) }, skeleton: skel } : { ...f, skeleton: skel })
  const ready = !!f.brief.trim() || (f.kind === '報告' && !!(wordBrief(word) || sourceBrief(src)))
  const draft = async () => {
    setBusy(true); setErr(null); ctx.refresh()
    const r = await api('/outline', { body: body() })
    setBusy(false); ctx.refresh()
    if (!r.ok) return setErr(r.error)
    setOutline(r.outline); ctx.say('大綱寫好了，你看一下、改一改～')
  }
  const go = async () => {
    setBusy(true); setErr(null); ctx.refresh()
    const r = await api('/create', { body: { ...body(), outline, extra: missingExtra(outline?.missing, 'studio') } })
    setBusy(false); ctx.refresh()
    if (!r.ok) return setErr(r.error)
    setOutline(null); saveAnswers('studio', null)
    try { sessionStorage.removeItem(DRAFT) } catch { /* private window */ }
    // open the 成果展示 page on the text tab with this report selected (it used to land on whatever tab was last used)
    try { localStorage.setItem('tab:outputs', 'text'); sessionStorage.setItem('trace-open-output', String(r.id)) } catch { /* private window */ }
    ctx.say('做好了！在電視上可以看到～'); ctx.open('outputs')
  }
  return (
    <div className="form">
      {/* one job per screen: this page writes reports. Slides start at 做簡報 and videos at 做影片, each with its own outline,
          so the old four-way choice is gone; the two short kinds are one quiet link away at the bottom. */}
      {report ? <ol className="flow3">{['說要寫什麼', '看大綱、改大綱', '下載 Word 或 PDF'].map((t, i) => <li key={t} className={i === (outline ? 1 : 0) ? 'on' : ''}><i>{i + 1}</i>{t}</li>)}</ol>
        : <div className="row"><button type="button" className="btn small ghost" onClick={() => pickKind('報告')}>← 回到做報告</button><b>{f.kind}</b><small className="hint">{KIND_HINT[f.kind]}</small></div>}
      <label className="field">{report ? '要寫什麼？' : '要講什麼？'}<textarea rows={5} value={f.brief} onChange={(e) => setF({ ...f, brief: e.target.value })} placeholder={report ? '例如：期末報告，主題是生成式 AI 在校園的應用，要有緒論、方法、結論，大約 8 頁。老師的題目也可以整段貼上來。' : '想做給誰看？要講哪些重點？'} /></label>
      {report && <ReportFromWord value={word} onChange={setWord} provider={f.provider} />}
      <details><summary className="hint">更多設定（都可以不填）{report && (src.refs.length || src.shots.length || src.notes.trim()) ? '・已放作業材料' : ''}</summary>
        <label className="field">標題<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="不填就照內容取一個" /></label>
        {report && <div className="field">寫法
          <div className="seg">{([[false, '完整報告'], [true, '簡單作答（只回答題目）']] as const).map(([v, l]) => <button key={l} type="button" className={plain === v ? 'on' : ''} onClick={() => { setPlain(v); setOutline(null) }}>{l}</button>)}</div>
        </div>}
        {report && <ReportSources value={src} onChange={setSrc} />}
        <div className="field">用哪個 AI<div className="row"><ProviderPick value={f.provider} onChange={(v) => setF({ ...f, provider: v })} /></div></div>
      </details>
      {outline && <OutlineEditor value={outline} onChange={setOutline} />}
      {outline && <MissingAsk items={outline.missing || []} store="studio" back={{ go: 'studio', label: '做報告', key: 'studio' }} topic={f.title || f.kind} />}
      <div className="row">{busy ? <><Busy text="TRACE 在電腦前努力創作中…" /><QueueNote on={busy} match={/^(創作|大綱|讀報告要求)：?/} /></> : !outline ? <button className="btn" onClick={draft} disabled={!ready}>先寫大綱</button>
        : <><button className="btn" onClick={go} disabled={!ready || !outlineReady(outline)}>照這個大綱寫全文</button><button className="link" onClick={() => setOutline(null)}>丟掉大綱</button></>}
        <span className="hint">會呼叫 AI 兩次：先寫大綱給你看，同意後才寫全文。</span></div>
      <Err text={err} />
      {report && !busy && !outline && <p className="hint">也可以在這裡寫：<button type="button" className="link" onClick={() => pickKind('社群貼文')}>社群貼文</button>・<button type="button" className="link" onClick={() => pickKind('影片腳本')}>影片腳本</button></p>}
    </div>
  )
}

/* ---------- 成果展示 ---------- */
// decks and videos made in TRACE (or put into it), shown together on the TV
function DeckGallery({ ctx, decks }: { ctx: Ctx; decks: DeckSet[] }) {
  const [gone, setGone] = useState<string[]>([])
  const [viewing, setViewing] = useState<{ title: string; url: string } | null>(null)
  const done = decks.filter((d) => d.finals.length && !gone.includes(d.id))
  const remove = async (d: DeckSet) => {
    if (!confirm(`要把「${d.title}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return
    const r = await api('/decks/' + encodeURIComponent(d.id), { method: 'DELETE' })
    if (r.ok) setGone((g) => [...g, d.id]); else ctx.say(r.error)
  }
  const src = (d: DeckSet, f: string) => `/decks/${encodeURIComponent(d.id)}/${f.split('/').map(encodeURIComponent).join('/')}`
  if (!done.length) return <Empty icon="slides">還沒有完成的簡報。<button className="link" onClick={() => ctx.open('decks')}>去做簡報 →</button></Empty>
  return <div className="decks">{done.map((d) => {
    const dir = d.dirs.find((x) => x.id === d.picked) || d.dirs[0]
    const html = d.finals.find((f) => /\.html?$/i.test(f)), pptx = d.finals.find((f) => /\.pptx$/i.test(f))
    return <section key={d.id} className="deckset">
      <header><div><b>{d.title}</b><small>{d.addedAt ? new Date(d.addedAt).toLocaleDateString('zh-TW') : ''}{d.qa ? (d.qa.remaining.length ? `・還有 ${d.qa.remaining.length} 個問題` : `・${d.qa.pages} 頁檢查通過`) : ''}</small></div>
        {html && <button className="btn" onClick={() => setViewing({ title: d.title, url: src(d, html) })}>播放</button>}</header>
      {dir ? <div className="minis">{dir.slides.slice(0, 3).map((x) => <div key={x} className="mini"><Slide url={src(d, x)} /></div>)}</div>
        : html && <div className="minis">{[1, 2, 3].map((n) => <div key={n} className="mini"><Slide url={src(d, html) + `?static=1&slide=${n}`} /></div>)}</div>}
      <div className="finals">{pptx && <a className="btn small ghost" href={src(d, pptx)}>下載 PPTX</a>}<HowButton k={'deck:' + d.id} title={d.title}><DeckWork d={d} /></HowButton><Reveal kind="deck" id={d.id} say={ctx.say} /><button className="link danger" onClick={() => remove(d)}>丟到回收筒</button></div>
    </section>
  })}{viewing && <DeckViewer {...viewing} onClose={() => setViewing(null)} />}</div>
}

function Outputs({ ctx }: { ctx: Ctx }) {
  const [list, setList] = useState<any[]>([])
  const [sel, setSel] = useState<any>(null)
  const [editing, setEditing] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [decks, setDecks] = useState<DeckSet[] | null>(null)
  const [videos, setVideos] = useState<Video[] | null>(null)
  const [saved, setTab] = useTab('outputs', 'decks')
  const tab = saved === 'archive' ? 'decks' : saved // the old 「其他」 tab is gone
  const [archive, setArchive] = useState<Archive | null>(null)
  const [works, setWorks] = useState<ToolWork[] | null>(null)
  const loadWorks = () => api<{ jobs: ToolWork[] }>('/tools').then((d) => setWorks(d.jobs)).catch(() => setWorks([]))
  useEffect(() => { loadWorks() }, [])
  // the 貼圖工作台's pictures are listed under 貼圖, never mixed into 圖片
  const plain = works && works.filter((j) => !isStickerJob(j))
  const count = (...k: ToolWork['kind'][]) => plain?.filter((j) => k.includes(j.kind) && j.status === 'ready').length
  const [charas, setCharas] = useState<Chara[] | null>(null)
  useEffect(() => { api<Chara[]>('/stickers/characters').then((d) => setCharas(Array.isArray(d) ? d : [])).catch(() => setCharas([])) }, [])
  const [voiceList, setVoiceList] = useState<SavedVoice[] | null>(null)
  useEffect(() => { api<VoiceInfo>('/voice').then((v) => setVoiceList(v.voices || [])).catch(() => setVoiceList([])) }, [])
  const toTool = (tab: string) => { try { localStorage.setItem('tab:tools', tab) } catch { /* private window */ } ctx.open('tools') }
  const saveFile = async (format: string) => { const r = await api(`/outputs/${sel.id}/save`, { body: { format } }); if (!r.ok) return setErr(r.error); setErr(null); ctx.say(`存好了：${r.name}`) }
  useEffect(() => { api<Archive>('/archive').then(setArchive).catch(() => setArchive({ found: false, dir: '', groups: [] })) }, [])
  const loadVideos = () => api<Video[]>('/videos').then(setVideos).catch(() => setVideos([]))
  useEffect(() => { api<DeckSet[]>('/decks').then(setDecks).catch(() => setDecks([])); loadVideos() }, [])
  const load = () => api('/outputs').then((l) => {
    setList(l)
    let want: number | null = null
    try { want = Number(sessionStorage.getItem('trace-open-output')) || null; sessionStorage.removeItem('trace-open-output') } catch { /* private window */ }
    if (want && l.some((o: any) => o.id === want)) openOut(want)
    else if (!sel && l.length) openOut(l[0].id)
  })
  const openOut = (id: number) => api(`/outputs/${id}`).then((o) => { setSel(o); setEditing(false); setErr(null) })
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const saveEdit = async () => { await api(`/outputs/${sel.id}`, { method: 'PUT', body: { content: sel.content, title: sel.title } }); setEditing(false); load() }
  const del = async () => { if (!confirm(`要把「${sel.title}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return; await api(`/outputs/${sel.id}`, { method: 'DELETE' }); setSel(null); load(); ctx.refresh() }
  // every finished file goes to the tab for its kind automatically
  const isFilmGroup = (g: string) => /^(動畫|ClaudeAnimationBase)/.test(g)
  // an .html next to a .pptx with the same name is the web version of that deck: it belongs with the slides, not with the reports
  const stemOf = (p: string) => p.replace(/\.[^./]+$/, '')
  const deckStems = new Set(archive ? archive.groups.flatMap((g) => g.files.filter((f) => f.kind === 'slides').map((f) => stemOf(f.path))) : [])
  const isDeckHtml = (f: { kind: string; path: string }) => f.kind === 'play' && deckStems.has(stemOf(f.path))
  const pick = (kinds: string[], groupOk: (g: string) => boolean = () => true, fileOk: (f: { kind: string; path: string }) => boolean = () => true): Archive | null => archive && {
    ...archive, groups: archive.groups.filter((g) => groupOk(g.name)).map((g) => ({ ...g, files: g.files.filter((f) => kinds.includes(f.kind) && fileOk(f)) })).filter((g) => g.files.length),
  }
  // 素材: what things are made from (character reference pictures, design drafts), kept apart from finished pictures
  const plainGroup = (g: string) => !isStickerGroup(g) && !isMaterialGroup(g)
  const imgArc = pick(['image'], plainGroup)
  const matArc = pick(['image', 'text', 'doc', 'pdf', 'play', 'slides', 'video', 'music'], isMaterialGroup)
  const stickerArc = pick(['image'], isStickerGroup)
  const slidesArc = pick(['slides', 'play'], undefined, (f) => f.kind === 'slides' || isDeckHtml(f))
  const textArc = pick(['doc', 'pdf', 'play', 'text'], (g) => !isMaterialGroup(g), (f) => !isDeckHtml(f))
  const musArc = pick(['music'])
  const vidArc = pick(['video'], (g) => !isFilmGroup(g))
  const deckItems = [
    ...(decks || []).filter((d) => d.finals.length).map((d) => ({ t: d.addedAt || '', node: <DeckGallery key={'d:' + d.id} ctx={ctx} decks={[d]} /> })),
    ...(slidesArc ? slidesArc.groups : []).map((g) => ({ t: g.files.reduce((a, f) => ((f as { changed?: string }).changed || '') > a ? (f as { changed?: string }).changed || '' : a, ''),
      node: <ArchiveList key={'a:' + g.name} data={{ ...slidesArc!, groups: [g] }} hideHint reload={() => api<Archive>('/archive').then(setArchive)} /> })),
  ].sort((a, b) => b.t.localeCompare(a.t))
  const n = (a: Archive | null) => (a ? a.groups.reduce((k, g) => k + g.files.length, 0) : 0)
  return (
    <div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'decks', label: '簡報', count: (decks ? decks.filter((d) => d.finals.length).length : 0) + n(slidesArc) },
        { key: 'videos', label: '影片', count: (videos?.length ?? 0) + n(vidArc) }, { key: 'films', label: '動畫片', count: archive ? films(archive).length : undefined },
        { key: 'music', label: '音樂', count: (count('music') ?? 0) + n(musArc) + TRACKS.length + SAMPLE_COUNT }, { key: 'images', label: '圖片', count: (count('image') ?? 0) + n(imgArc) }, { key: 'stickers', label: '貼圖', count: charas ? charas.reduce((k, c) => k + (c.count || 0), 0) : undefined }, { key: 'materials', label: '素材', count: n(matArc) },
        { key: 'voices', label: '聲音', count: (voiceList?.length ?? 0) + (count('speak', 'transcribe') ?? 0) },
        { key: 'text', label: '報告與文字', count: list.length + n(textArc) }]} />
      {/* decks made in the app and decks made by hand sit in one list, newest first */}
      {tab === 'decks' && (!decks ? <p className="hint">讀取中…</p> : !deckItems.length ? <DeckGallery ctx={ctx} decks={[]} /> : <>
        <p className="hint">最新的在最上面。「打開」在 TRACE 裡看；「丟到回收筒」前會先問。</p>
        {deckItems.map((x) => x.node)}</>)}
      {tab === 'videos' && (!videos ? <p className="hint">讀取中…</p> : !videos.length ? <Empty icon="video">還沒有影片。<button className="link" onClick={() => ctx.open('videos')}>去做影片 →</button></Empty> : <Cinema list={videos.map((v) => ({ key: v.id, title: v.title, src: `/videos/${encodeURIComponent(v.id)}/video.mp4`, poster: v.poster ? `/videos/${encodeURIComponent(v.id)}/poster.jpg` : undefined,
        info: `${v.duration ? `${Math.round(v.duration)} 秒` : ''}${v.source === 'generated' ? '・TRACE 產生' : '・放進來的影片'}`, note: v.note,
        // the settings it was made with are read here, in the app; nothing is made again unless the file is gone
        how: { k: 'video:' + v.id, body: <VideoWork id={v.id} src={`/videos/${encodeURIComponent(v.id)}/video.mp4`} fallbackTitle={v.title} /> },
        actions: <><a className="btn small ghost" href={`/videos/${encodeURIComponent(v.id)}/video.mp4?download`}>下載 MP4</a>{v.redo && <button className="btn small ghost" onClick={() => api<{ ok: boolean; markdown?: string; error?: string }>(`/videos/${encodeURIComponent(v.id)}/recipe`).then((r) => r.ok && r.markdown ? downloadText(`${v.title}_製作設定.md`, r.markdown) : setErr(r.error || '沒有下載到。'))}>下載製作設定</button>}<Reveal kind="video" id={v.id} say={ctx.say} /><Trash name={v.title} path={`/videos/${encodeURIComponent(v.id)}`} done={loadVideos} /></> }))} />)}
      {tab === 'videos' && n(vidArc) > 0 && <ArchiveList data={vidArc} reload={() => api<Archive>('/archive').then(setArchive)} />}
      {tab === 'films' && <FilmGallery data={archive} reload={() => api<Archive>('/archive').then(setArchive)} empty="還沒有動畫片。到「做影片」選「動畫片」，先寫分鏡再畫。" />}
      {/* the storyboards behind the films: 先寫劇本/分鏡 again, 畫成動畫 again, copy the production prompt */}
      {tab === 'films' && <AnimBoards say={ctx.say} tick={0} />}
      {tab === 'music' && <ToolGallery jobs={works} kinds={['music']} reload={loadWorks} empty="還沒有做好的音樂。" onMake={() => toTool('music')} say={ctx.say} />}
      {tab === 'music' && <BuiltinMusic />}
      {tab === 'music' && <MusicSamples />}
      {tab === 'music' && n(musArc) > 0 && <ArchiveList data={musArc} reload={() => api<Archive>('/archive').then(setArchive)} />}
      {tab === 'images' && (!!count('image') || !n(imgArc)) && <ToolGallery jobs={plain} kinds={['image']} reload={loadWorks} empty="還沒有做好的圖片。" onMake={() => toTool('image')} say={ctx.say} />}
      {tab === 'images' && n(imgArc) > 0 && <ArchiveList data={imgArc} reload={() => api<Archive>('/archive').then(setArchive)} />}
      {tab === 'stickers' && <StickerShowcase toStudio={() => toTool('sticker')} />}
      {tab === 'stickers' && n(stickerArc) > 0 && <><h4 className="sec">收成的貼圖組<small className="hint">（可以整組下載、拿去上架）</small></h4><ArchiveList data={stickerArc} reload={() => api<Archive>('/archive').then(setArchive)} /></>}
      {tab === 'materials' && (n(matArc) ? <><p className="hint">做東西用的材料：角色參考圖、設計稿、比較圖和給 AI 的提示詞。做好的作品在其他分頁。</p><ArchiveList data={matArc} reload={() => api<Archive>('/archive').then(setArchive)} /></>
        : <Empty icon="gallery">還沒有素材。資料夾名字以「角色-」開頭或含「素材」的，會放在這裡。</Empty>)}
      {tab === 'voices' && <SavedVoiceList voices={voiceList} onRecord={() => toTool('voice')} />}
      {tab === 'voices' && <><h4 className="sec">唸好的句子和轉好的文字</h4><ToolGallery jobs={plain} kinds={['speak', 'transcribe']} reload={loadWorks} empty="還沒有唸好的句子或轉好的文字。" onMake={() => toTool('voice')} say={ctx.say} /></>}
      {tab === 'text' && !list.length && !n(textArc) && <Empty icon="slides">還沒有報告或文字成果。<button className="link" onClick={() => ctx.open('studio')}>去做報告 →</button></Empty>}
      {tab === 'text' && n(textArc) > 0 && <ArchiveList data={textArc} reload={() => api<Archive>('/archive').then(setArchive)} />}
    {tab === 'text' && !!list.length && <div className="desk"><div className="split">
      <div className="list">{list.map((o) => <button key={o.id} className={sel?.id === o.id ? 'li on' : 'li'} onClick={() => openOut(o.id)}><b>{o.title}</b><small>{o.kind}·{o.created_at.slice(5, 16)}</small></button>)}</div>
      {sel && <div className="grow">
        {/* the title gets its own line: beside seven buttons a long title was squeezed to one character per line */}
        {editing ? <input className="search" value={sel.title} onChange={(e) => setSel({ ...sel, title: e.target.value })} /> : <h3 className="otitle">{sel.title}</h3>}
        <div className="row wrap">
          <a className="btn small" href={`/export-docx/${sel.id}`}>下載 Word</a>
          <a className="btn ghost small" href={`/export-pdf/${sel.id}`}>下載 PDF</a>
          <a className="btn ghost small" href={`/export/${sel.id}`}>下載純文字</a>
          <select className="savepick" value="" aria-label="存到作品資料夾並打開位置" onChange={(e) => { if (e.target.value) saveFile(e.target.value) }}><option value="">打開位置…</option><option value="docx">存成 Word 並打開</option><option value="pdf">存成 PDF 並打開</option></select>
          {editing ? <button className="btn small" onClick={saveEdit}>儲存</button> : <button className="btn ghost small" onClick={() => setEditing(true)}>修改</button>}
          <button className="btn ghost small" onClick={del}>刪除</button>
          <HowButton key={sel.id} k={'output:' + sel.id} title={sel.title} />
        </div>
        {editing ? <textarea className="doc" value={sel.content} onChange={(e) => setSel({ ...sel, content: e.target.value })} /> : <div className="doc"><Md text={sel.content} /></div>}
        <Err text={err} />
      </div>}
    </div></div>}
    </div>
  )
}

/* ---------- 今日總結＋用量帳本 ---------- */
function Today() {
  const [d, setD] = useState<any>(null)
  const [led, setLed] = useState<any[]>([])
  useEffect(() => { api('/today').then(setD); api('/ledger').then(setLed) }, [])
  if (!d) return <Busy text="整理中…" />
  return (
    <div>
      <div className="stats">
        <div><b>{fmt(d.tokens.total)}</b><small>今天的 tokens（輸入＋輸出）</small></div>
        <div><b>{fmt(d.tokens.calls)}</b><small>AI 呼叫次數</small></div>
        <div><b>{d.outputs.length + (d.decks?.length || 0) + (d.videos?.length || 0)}</b><small>做好的成果（簡報 {d.decks?.length || 0}・影片 {d.videos?.length || 0}・文字 {d.outputs.length}）</small></div>
        <div><b>{d.refs.length}</b><small>新的參考作品</small></div>
      </div>
      <p className="hint">tokens 是 Claude／Codex CLI 自己回報的數字，TRACE 照實記錄；CLI 沒回報的欄位會顯示「—」。快取讀取另外計算（今天 {fmt(d.tokens.cacheRead)}）。</p>
      {!!d.flagged.length && <><h4 className="sec"><span className="chip guess">用量提醒</span></h4><ul className="facts">{d.flagged.map((f: any, i: number) => <li key={i}>{f.task}：{JSON.parse(f.flags).join('、')}<small>{f.created_at}</small></li>)}</ul></>}
      {!!d.errors.length && <><h4 className="sec"><span className="chip unk">錯誤或暫停</span></h4><ul className="facts">{d.errors.map((f: any, i: number) => <li key={i}>{f.task}：{f.error}<small>{f.created_at}</small></li>)}</ul></>}
      <h4 className="sec">用量帳本（最近 300 筆）</h4>
      {!led.length ? <p className="hint">還沒有任何 AI 呼叫。</p> : (
        <div className="tablewrap"><table className="ledger"><thead><tr><th>時間</th><th>任務</th><th>服務</th><th>帳號</th><th>實際模型</th><th>輸入</th><th>輸出</th><th>快取讀取</th><th>秒數</th><th>狀態</th></tr></thead>
          <tbody>{led.map((c) => <tr key={c.id} className={c.status}><td>{c.created_at.slice(5, 16)}</td><td>{c.task}</td><td>{c.provider}</td><td>{c.account || '預設帳號'}</td><td>{c.model || 'CLI 未回報'}</td><td>{fmt(c.input_tokens)}</td><td>{fmt(c.output_tokens)}</td><td>{fmt(c.cache_read)}</td><td>{c.duration_ms ? (c.duration_ms / 1000).toFixed(1) : '—'}</td><td>{c.status === 'ok' ? '完成' : c.status === 'blocked' ? '已暫停' : c.status === 'cached' ? '快取（沒有呼叫 AI）' : c.status === 'running' ? '進行中' : c.status === 'interrupted' ? '中斷' : '錯誤'}</td></tr>)}</tbody></table></div>
      )}
    </div>
  )
}

/* ---------- 外觀 ---------- */
function Look({ ctx }: { ctx: Ctx }) {
  const cur = ctx.state?.settings.theme || 'auto'
  return (
    <div className="looks">
      {[['light', '白天', '柔和的藍天和奶油色'], ['dark', '夜晚', '星空，室內暖暖的燈'], ['auto', '跟著電腦', '電腦是深色就切換成夜晚']].map(([k, l, d]) => (
        <button key={k} className={cur === k ? 'look on' : 'look'} onClick={() => ctx.setTheme(k)}><span className={'sw sw-' + k} /><b>{l}</b><small>{d}</small></button>
      ))}
      <p className="hint">幫 TRACE 換衣服的功能還在準備中。</p>
    </div>
  )
}

/* ---------- 設定 ---------- */
// which features work on this computer, and moving data between computers (home PC <-> school PC)
// which AI the chat uses: the main one above, or the AI running on this PC (Ollama). Only the chat: a small local model
// follows the written app guide well enough, but decks, reports and scripts stay on Claude / Codex.
function ChatAI({ s, save }: { s: Record<string, string>; save: (p: Record<string, string>) => void }) {
  const [st, setSt] = useState<{ running: boolean; version: string | null; models: { name: string; size: number | null }[] } | null>(null)
  const load = () => { setSt(null); api('/local-ai').then(setSt).catch(() => setSt({ running: false, version: null, models: [] })) }
  useEffect(() => { load() }, [])
  const model = s.model_ollama || st?.models[0]?.name || ''
  return (
    <>
      <h4 className="sec">聊天用的 AI：固定用這台電腦的本機 AI（Ollama）</h4>
      <div className="row wrap"><button className="link" onClick={load}>重新檢查</button></div>
      {!st ? <p className="hint">檢查這台電腦的 Ollama…</p>
        : !st.running ? <p className="hint">這台電腦的 Ollama 沒有開（或沒有安裝），聊天現在回不了話。到「資源包與搬家」裝「本機聊天包」，或把 Ollama 打開。</p>
        : !st.models.length ? <p className="hint">Ollama {st.version} 有開，但還沒有下載模型。</p>
        : <>
          <label className="field">本機模型（Ollama 回報的，已下載在這台電腦）<select value={model} onChange={(e) => save({ model_ollama: e.target.value })}>
            {st.models.map((m) => <option key={m.name} value={m.name}>{m.name}{m.size ? `（${(m.size / 1e9).toFixed(1)} GB）` : ''}</option>)}</select></label>
          <p className="hint">聊天不會用到 Claude／Codex 的額度：就算訂閱或免費額度用完，還是能聊天、問 app 怎麼用、請她幫你打開畫面或整理檔案。本機 AI 比較小，做簡報、報告和影片腳本還是用上面選的 Claude／Codex。</p>
        </>}
    </>
  )
}

function EnvAndMove({ say }: { say: (t: string) => void }) {
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const [withVoice, setWithVoice] = useState(true)
  const [left, setLeft] = useState<{ done: string[]; failed: string[] } | null>(null)
  const leave = async () => {
    if (!confirm('這是借用別人的電腦嗎？\n\n按「確定」會：\n・登出這台電腦上的 Claude 和 Codex\n・刪掉 TRACE 存的登入\n・永久刪掉聲音樣本、聊天紀錄和用量帳本（不經過回收筒，無法復原）\n\n自己家裡的電腦不要按。')) return
    if (!confirm('再確認一次：聲音樣本會永久刪掉，要從搬家的 zip 才拿得回來。確定要清掉嗎？')) return
    setBusy('正在清掉…'); const r = await api('/leave', { body: {} }); setBusy('')
    if (!r.ok) return setMsg(r.error)
    setLeft(r); say('私人的東西清乾淨了～')
  }
  const exportData = async () => {
    setBusy('正在打包…（影片多的話要等一下）'); setMsg(null)
    const res = await fetch('/api/backup/export' + (withVoice ? '' : '?voice=0'), { headers: { 'x-trace': '1' } })
    if (!res.ok) { setBusy(''); return setMsg('打包失敗') }
    const blob = await res.blob(), a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `TRACE資料_${new Date().toLocaleDateString('sv-SE')}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    setBusy(''); setMsg(`打包好了（${(blob.size / 1024 / 1024).toFixed(1)} MB），帶去另一台電腦用「匯入」。`); say('資料打包好了～')
  }
  const importData = async (fl: FileList | null) => {
    const f = fl?.[0]; if (!f) return
    if (!confirm(`要把「${f.name}」的資料匯入這台電腦嗎？\n這台電腦已經有的同一份簡報、影片、風格會保留原本的，不會被覆蓋。`)) return
    setBusy('正在匯入…'); setMsg(null)
    const r = await (await fetch('/api/backup/import', { method: 'POST', headers: { 'x-trace': '1' }, body: f })).json()
    setBusy(''); if (!r.ok) return setMsg(r.error)
    const a = r.added; setMsg(`匯入完成：簡報 ${a.decks}、影片 ${a.videos}、風格 ${a.styles}、文字成果 ${a.outputs}、小工具作品 ${a.tools}、動畫分鏡 ${a.animations}、貼圖 ${a.stickers ?? 0}、聲音 ${a.voice + a.voices}${a.skipped ? `；已經有的 ${a.skipped} 份保留原本的` : ''}。`); say('搬家完成！')
  }
  return (
    <>
      <h4 className="sec">資源包（裝了就能用）</h4>
      <PackShelf say={say} />
      <h4 className="sec">搬家（換電腦用）</h4>
      <p className="hint">把簡報、影片、學到的風格、文字成果、小工具做的音樂圖片、動畫分鏡和聲音樣本打包成一個 zip，帶到學校或另一台電腦，在那邊安裝 TRACE 後按「匯入資料」。登入資料、聊天紀錄和用量帳本不會打包（到新電腦重新登入就好）；參考影片原檔也不打包（風格卡照樣能看）。</p>
      <label className="accrow"><input type="checkbox" checked={withVoice} onChange={(e) => setWithVoice(e.target.checked)} /> 包含聲音樣本（例如你存好的聲音）</label>
      {withVoice && <p className="hint">⚠️ zip 裡有人的聲音，別人拿到就能仿造她講話：放雲端硬碟時分享設成「只有我」，用完把 zip 刪掉。</p>}
      <div className="row"><button className="btn small" onClick={exportData} disabled={!!busy}>匯出我的資料</button><button className="btn small ghost" onClick={() => file.current?.click()} disabled={!!busy}>匯入資料</button>{busy && <span className="hint">{busy}</span>}</div>
      <input ref={file} type="file" accept=".zip" hidden onChange={(e) => { importData(e.target.files); e.target.value = '' }} />
      {msg && <p className="hint">{msg}</p>}
      <h4 className="sec">離開這台電腦</h4>
      <p className="hint">在學校或同學家用完要走之前按這裡：登出 AI，並把聲音樣本、聊天紀錄這些私人的東西永久刪掉。簡報、影片這些作品不會刪。</p>
      <div className="row"><button className="link danger" onClick={leave} disabled={!!busy}>清掉我的私人東西並登出</button></div>
      {left && <div className="hint"><p>✅ 已清掉：{left.done.join('、')}{left.failed.length ? `；⚠️ 沒成功：${left.failed.join('、')}（可能本來就沒登入或沒安裝）` : ''}</p>
        <p>最後三步：① 關掉 TRACE（雙擊「停止 TRACE」）② 把下載的 TRACE 資料夾和搬家 zip 丟掉 ③ 清空資源回收筒。如果在瀏覽器登入過 Claude／ChatGPT 網站，也記得登出。</p></div>}
    </>
  )
}

// several logins per AI service (for example group members), each kept in its own folder. Names are never typed:
// they are what the CLI reports after the user signs in.
function Accounts() {
  const [data, setData] = useState<any>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const load = () => { setData(null); api('/accounts').then(setData).catch(() => setData({ accounts: [], active: {}, own: {} })) }
  useEffect(() => { load() }, [])
  const login = async (id: string) => { await api(`/accounts/${encodeURIComponent(id)}/login`, { body: {} }); setMsg('已經打開登入視窗，登入好之後按「重新檢查」。') }
  const add = async (provider: string) => {
    const r = await api('/accounts', { body: { provider } }); if (!r.ok) return setMsg(r.error)
    await login(r.id); load()
  }
  const use = async (provider: string, id: string) => { const r = await api('/accounts/active', { method: 'PUT', body: { provider, id } }); if (!r.ok) setMsg(r.error); load() }
  const remove = async (a: any) => {
    if (!confirm('要移除這個帳號嗎？\n這個帳號在這台電腦的登入資料會被刪掉（帳號本身不會被刪除，之後可以再登入）。')) return
    const r = await api(`/accounts/${encodeURIComponent(a.id)}`, { method: 'DELETE' }); if (!r.ok) setMsg(r.error); load()
  }
  const who = (s: any) => s.email ? <>{s.email}{s.plan && <small>（{s.plan}）</small>}</> : s.loggedIn ? <>{s.note || '已登入'} <small>（沒有提供 email）</small></> : <>{s.loggedIn === false ? '還沒登入完成' : '無法確認'}</>
  return (
    <>
      {data && !data.own && <p className="err">TRACE 剛更新過，要整個關掉再打開，帳號才讀得到。</p>}
      {!data ? <Busy text="問 CLI 每個帳號的登入狀態…" /> : (['claude', 'codex'] as const).filter((p) => data.own?.[p]).map((p) => {
        const list = data.accounts.filter((a: any) => a.provider === p), active = data.active[p] || ''
        return <div key={p} className="acc">
          <b>{p === 'claude' ? 'Claude' : 'Codex'}</b>
          <label className="accrow"><input type="radio" checked={!active} onChange={() => use(p, '')} /> {who(data.own[p])} <span className="chip">這台電腦原本的</span></label>
          {list.map((a: any) => <label key={a.id} className="accrow">
            <input type="radio" checked={active === a.id} disabled={!a.loggedIn} onChange={() => use(p, a.id)} /> {who(a)}
            {!a.loggedIn && <button type="button" className="link" onClick={() => login(a.id)}>登入</button>}
            <button type="button" className="link danger" onClick={() => remove(a)}>移除</button>
          </label>)}
          <button className="link" onClick={() => add(p)}>＋ 登入另一個帳號</button>
        </div>
      })}
      <button className="link" onClick={load}>重新檢查</button>
      {msg && <p className="hint">{msg}</p>}
      <p className="hint">TRACE 不會讀取或複製密碼。在公用電腦用完記得移除。</p>
    </>
  )
}

function Settings({ ctx }: { ctx: Ctx }) {
  const [prov, setProv] = useState<Record<string, Provider> | null>(null)
  const [s, setS] = useState<Record<string, string>>(ctx.state?.settings || {})
  const [saved, setSaved] = useState(false)
  const [test, setTest] = useState<{ id: string; text: string } | null>(null)
  const [asking, setAsking] = useState<string | null>(null)
  const loadProv = (force = false) => { setProv(null); api('/providers' + (force ? '?refresh' : '')).then(setProv) }
  useEffect(() => { loadProv() }, [])
  const save = async (patch: Record<string, string>) => { const n = { ...s, ...patch }; setS(n); await api('/settings', { method: 'PUT', body: patch }); setSaved(true); setTimeout(() => setSaved(false), 1500); ctx.refresh() }
  const runTest = async (id: string) => {
    setAsking(null); setTest({ id, text: '測試中…' }); ctx.refresh()
    const r = await api('/chat', { body: { message: '（連線測試）請只回覆：連線成功', test: true } }).catch(() => null)
    setTest({ id, text: r?.ok ? `成功：「${r.text.trim().slice(0, 40)}」` : `失敗：${r?.error || '沒有回應'}` }); ctx.refresh()
  }
  const [tab, setTab] = useTab('settings', 'ai')
  return (
    <div className="form">
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'ai', label: 'AI 服務與用量' }, { key: 'accounts', label: '帳號' }, { key: 'pc', label: '資源包與搬家' }]} right={saved && <span className="saved">已儲存</span>} />
      {tab === 'ai' && <>
      <h4 className="sec">AI 服務</h4>
      {!prov ? <Busy text="正在問 CLI 版本和登入狀態…" /> : Object.values(prov).map((p) => (
        <div key={p.id} className={s.provider === p.id ? 'prov on' : 'prov'}>
          <div className="row"><b>{p.label}</b>
            <span className={'chip ' + (p.installed && p.loggedIn ? 'ok' : 'unk')}>{!p.installed ? '沒有安裝' : p.loggedIn ? `已登入·${(p as any).email || p.authNote}` : p.loggedIn === false ? '沒有登入' : '無法確認登入'}</span>
            <button className={s.provider === p.id ? 'btn small' : 'btn ghost small'} onClick={() => save({ provider: p.id })}>{s.provider === p.id ? '目前使用' : '改用這個'}</button>
            {s.provider === p.id && <button className="link" onClick={() => setAsking(p.id)}>測試連線</button>}</div>
          {test?.id === p.id && <p className="hint">{test.text}</p>}
          {s.provider === p.id && (!p.installed || p.loggedIn === false) && <p className="err">{`${p.label} ${p.installed ? '還沒登入' : '還沒安裝'}，做東西會失敗。請到「資源包與搬家」按${p.installed ? '「登入」' : '「安裝」'}，或改用另一個 AI。`}</p>}
        </div>
      ))}
      <button className="link" onClick={() => loadProv(true)}>重新檢查</button>
      <p className="hint">十分鐘內重複送出同樣內容 3 次，TRACE 會先暫停。TRACE 不會自己在背景呼叫 AI。</p>
      <ChatAI s={s} save={save} />
      </>}
      {tab === 'accounts' && <Accounts />}
      {tab === 'pc' && <>
      <h4 className="sec">畫面動畫</h4>
      <label className="field">TRACE 畫面上的動畫（翻書、卡片、方向挑選…）<select value={s.motion || 'on'} onChange={(e) => save({ motion: e.target.value })}>
        <option value="on">開（建議）</option><option value="system">跟著 Windows 的「動畫效果」設定</option><option value="off">關</option></select></label>
      <p className="hint">做出來的簡報 HTML 一律會播動畫；播放時按 M 可以暫時關掉。</p>
      <h4 className="sec">上傳確認</h4><p className="hint">一律開啟：任何檔案要交給雲端 AI 之前，TRACE 都會先問你。這個設定不能關閉。</p>
      <EnvAndMove say={ctx.say} />
      <h4 className="sec">資料位置</h4><p className="pre">{ctx.state?.dataDir}</p><p className="hint">放在本機（不在 OneDrive 裡），避免雲端同步鎖住資料庫。在 TRACE 裡按「永久刪除」會直接刪掉檔案，無法復原。</p>
      </>}
      {asking && <Confirm title="要測試連線嗎？" ok="測試" onOk={() => runTest(asking)} onCancel={() => setAsking(null)}>會真的送出一則很短的訊息給 AI，用掉一點點額度，並記在用量帳本裡。</Confirm>}
    </div>
  )
}
