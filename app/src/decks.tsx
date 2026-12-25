// 做簡報: type a topic, choose ONE style from real 5-page samples (or let TRACE pick), optionally drop in photos /
// recordings / videos / documents, then read the outline and get the finished HTML + PPTX.
// Decks made before 2026-12 still have three directions; the full-screen picker below is kept for them.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { HowButton } from './worknotes'
import { DeckWork } from './workpage'
import { api } from './api'
import { MissingAsk, OutlineEditor, guessSkeleton, missingExtra, outlineReady, type Outline } from './story'
import { saveAnswers } from './handoff'

export type DeckDir = { id: string; base: string; slides: string[]; name?: string; idea?: string; styleName?: string; family?: string }
export type DeckSet = { id: string; title: string; picked: string | null; pickedAt: string | null; addedAt: string | null; dirs: DeckDir[]; finals: string[]
  generated: boolean; status: 'running' | 'outline' | 'ready' | 'error'; step: string | null; error: string | null; warnings: string[]; missing?: string[]
  usage: { calls: number; input: number; output: number; cacheRead: number; total: number; reported: boolean }
  brief?: { topic?: string; audience?: string; purpose?: string; style?: string; must?: string; pages?: number } | null
  recipe: { text: string; styleName: string; pages: number; skeleton: string } | null
  pages?: { layout: string; pace: string; title: string; text: string; note: string }[]
  outline?: Outline | null; progress?: string | null
  style?: { id: string; name: string } | null
  refs?: { photos: number; texts: string[]; skipped: string[] } | null
  qa: { checked: boolean; pages: number; rounds: { round: number; issues: number | null }[]; fixedPages: number[]; remaining: { page: number; kind: string; text: string; detail: string }[]; note: string } | null }
export type DeckStyle = { id: string; name: string; look: string; fit: string; family: string; familyLabel: string }
type Say = (t: string) => void

const src = (set: DeckSet, file: string) => `/decks/${encodeURIComponent(set.id)}/${file.split('/').map(encodeURIComponent).join('/')}`
const dirLabel = (id: string) => '方向 ' + id.replace('dir-', '')
const SAMPLE_PAGES = 10 // public/deck-samples: the same 10-page sample deck in every style (scripts/make-deck-samples.mjs)

/** A 1920×1080 slide, scaled to fit its box. Sandboxed: the slide cannot reach the app. */
export function Slide({ url, playKey }: { url: string; playKey?: string | number }) {
  const box = useRef<HTMLDivElement>(null)
  const [k, setK] = useState(0.2)
  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const fit = () => setK(Math.min(el.clientWidth / 1920, el.clientHeight / 1080))
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect()
  }, [])
  return (
    <div className="slidebox" ref={box}>
      <iframe key={String(playKey ?? '') + url} src={url} title="簡報預覽" sandbox="allow-scripts" loading="lazy"
        style={{ width: 1920, height: 1080, transform: `translate(-50%,-50%) scale(${k})` }} />
    </div>
  )
}

/** Every style with its sample picture, grouped by the layout it is drawn with; click one to play its 5 sample pages. */
export function StyleGallery({ styles, current, onPick, onClose, pickLabel = '用這個風格' }: { styles: DeckStyle[]; current?: string; onPick: (id: string) => void; onClose: () => void; pickLabel?: string }) {
  const [view, setView] = useState<DeckStyle | null>(() => styles.find((x) => x.id === current) || null)
  const [page, setPage] = useState(1)
  const fams = [...new Set(styles.map((x) => x.family))]
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); if (view) setView(null); else onClose() }
      if (view && e.key === 'ArrowRight') setPage((p) => Math.min(SAMPLE_PAGES, p + 1))
      if (view && e.key === 'ArrowLeft') setPage((p) => Math.max(1, p - 1))
    }
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true)
  }, [view, onClose])
  return createPortal(
    <div className="sgal" role="dialog" aria-label="選簡報風格">
      <div className="sgal-box">
        <header className="sgal-top">
          <div><b>{view ? view.name : '選一個簡報風格'}</b><span>{view ? `${view.familyLabel}版型・${view.fit}` : `${styles.length} 種風格，用 ${fams.length} 種版型畫出來；同一種版型的風格，差在顏色和字型。每種都是同一份 10 頁樣張（演講頁＋報告頁）。`}</span></div>
          <button className="btn small ghost" onClick={() => (view ? setView(null) : onClose())}>{view ? '← 回到全部風格' : '關閉'}</button>
        </header>
        {!view ? (
          <div className="sgal-list">
            {fams.map((f) => {
              const list = styles.filter((x) => x.family === f)
              return (
                <section key={f}>
                  <h4>{list[0].familyLabel}版型 <small>{list.length} 種</small></h4>
                  <div className="sgal-grid">{list.map((x) => (
                    <button key={x.id} className={'sgal-card' + (x.id === current ? ' on' : '')} onClick={() => { setView(x); setPage(1) }}>
                      <img src={`/deck-samples/${x.id}.jpg`} alt="" loading="lazy" /><b>{x.name}{x.id === current && ' ✓'}</b><small>{x.fit}</small>
                    </button>))}</div>
                </section>
              )
            })}
          </div>
        ) : (
          <div className="sgal-view">
            <div className="sgal-stage">
              <button className="nav prev" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="上一頁">‹</button>
              <div className="big"><Slide url={`/deck-samples/${view.id}.html?slide=${page}`} playKey={page} /></div>
              <button className="nav next" disabled={page >= SAMPLE_PAGES} onClick={() => setPage(page + 1)} aria-label="下一頁">›</button>
            </div>
            <div className="sgal-bottom">
              <div className="dots">{Array.from({ length: SAMPLE_PAGES }, (_, i) => <button key={i} className={i + 1 === page ? 'on' : ''} onClick={() => setPage(i + 1)} aria-label={`第 ${i + 1} 頁`} />)}</div>
              <p className="hint">{view.look}。樣張的內容和數字是示意；你的簡報會換成你的主題，頁數和版面順序依內容決定。</p>
              <button className="btn" onClick={() => onPick(view.id)}>{pickLabel}</button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

// steps a deck goes through (only the ones that apply are shown)
const STEP_NAMES: [string, string][] = [['refs', '讀參考檔（這台電腦）'], ['outline', '寫大綱（你看過才繼續）'], ['content', '寫內容'], ['directions', '挑風格'], ['previews', '畫出預覽'],
  ['final', '組裝簡報'], ['check', '逐頁檢查'], ['fix', '只修有問題的頁']]
function stepsFor(s: DeckSet) {
  const legacy = !s.brief?.style // made before 2026-12: three directions, then the user picks
  if (legacy) return STEP_NAMES.filter(([k]) => (['final', 'check', 'fix'].includes(s.step || '') ? ['final', 'check', 'fix'] : ['outline', 'content', 'directions', 'previews']).includes(k))
  return STEP_NAMES.filter(([k]) => k !== 'previews' && (k !== 'refs' || s.refs || s.step === 'refs') && (k !== 'directions' || s.brief?.style === 'auto'))
}
const fmtN = (n: number) => n.toLocaleString('zh-TW')
const newUpload = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36)
const REF_ACCEPT = 'image/*,audio/*,video/*,.docx,.txt,.md'

// full deck player shown inside TRACE (arrow keys, buttons; Esc closes only the player)
export function DeckViewer({ title, url, onClose }: { title: string; url: string; onClose: () => void }) {
  const turn = (m: string) => (document.getElementById("deckview") as HTMLIFrameElement | null)?.contentWindow?.postMessage(m, "*")
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); turn("trace-next") } else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); turn("trace-prev") } else if (e.key === "Escape") { e.stopPropagation(); onClose() } }
    addEventListener("keydown", k, true); return () => removeEventListener("keydown", k, true)
  }, [onClose])
  return createPortal(<div className="sgal" onClick={onClose}><div className="sgal-box viewer" onClick={(e) => e.stopPropagation()}>
    <header className="sgal-top"><div><b>{title}</b><span>← → 或下面的按鈕換頁，點畫面也可以</span></div><button className="btn small ghost" onClick={onClose}>關閉</button></header>
    <iframe id="deckview" title={title} src={url} sandbox="allow-scripts allow-fullscreen" allow="fullscreen" style={{ display: "block", width: "min(100%, calc((100vh - 200px) * 16 / 9))", aspectRatio: "16/9", margin: "0 auto", border: 0, background: "#000" }} />
    <div className="row" style={{ justifyContent: "center", padding: 10 }}><button className="btn small ghost" onClick={() => turn("trace-prev")}>‹ 上一頁</button><button className="btn small" onClick={() => turn("trace-next")}>下一頁 ›</button></div></div></div>, document.body)
}

export function Decks({ say, setAtDesk, provider }: { say: Say; setAtDesk: (v: boolean) => void; provider: string }) {
  const [sets, setSets] = useState<DeckSet[] | null>(null)
  const [open, setOpen] = useState<DeckSet | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [form, setForm] = useState({ topic: '', audience: '', purpose: '', pages: 12, must: '', provider, detail: 'rich' })
  // edits not sent yet: kept for this visit, so going to 問答 to look something up does not lose them
  const [outlines, setOutlinesRaw] = useState<Record<string, Outline>>(() => { try { return JSON.parse(sessionStorage.getItem('trace-deck-outlines') || '{}') } catch { return {} } })
  const setOutlines = (v: Record<string, Outline>) => { setOutlinesRaw(v); try { sessionStorage.setItem('trace-deck-outlines', JSON.stringify(v)) } catch { /* private window */ } }
  const skel = guessSkeleton('簡報', form.topic + ' ' + form.purpose) // chosen by code from what the user wrote; no picker on the form
  const [sameAs, setSameAs] = useState<DeckSet | null>(null) // 「做一樣的」: which finished deck to follow
  const [style, setStyle] = useState('auto')
  const [styles, setStyles] = useState<DeckStyle[]>([])
  const [gallery, setGallery] = useState<null | { forDeck?: DeckSet }>(null)
  const [showForm, setShowForm] = useState(false)
  const [upload, setUpload] = useState(newUpload)
  const [files, setFiles] = useState<{ name: string; state: 'up' | 'ok' | 'bad'; why?: string }[]>([])
  const [over, setOver] = useState(false)
  const load = () => api<DeckSet[]>('/decks').then(setSets).catch(() => setSets([]))
  useEffect(() => { load(); api<DeckStyle[]>('/deck-styles').then(setStyles).catch(() => {}) }, [])
  const running = !!sets?.some((s) => s.status === 'running')
  const wasRunning = useRef(false)
  useEffect(() => { // poll only while a deck is being made
    if (!running) {
      if (wasRunning.current) {
        wasRunning.current = false
        const r = sets?.find((s) => s.generated)
        if (r?.status === 'outline') say('大綱寫好了，你看一下、改一改～')
        else if (r?.status === 'ready') say(r.finals.length ? (r.qa?.remaining.length ? '簡報做好了，有幾個地方要你看一下～' : '簡報做好了，每一頁都檢查過囉！') : '三個方向做好了！按「全螢幕挑選」看看吧～')
        else if (r?.status === 'error') say('出了點問題，看一下錯誤說明喔')
      }
      return
    }
    wasRunning.current = true
    const t = setInterval(load, 2000)
    return () => clearInterval(t)
  }, [running]) // eslint-disable-line react-hooks/exhaustive-deps

  // reference files go to this PC's TRACE folder right away (nothing is sent to an AI until 開始)
  const addFiles = async (list: FileList | File[]) => {
    // two different files can share a name (every picture from 生圖 is image.png): give the later one "image (2).png"
    const taken = new Set(files.map((x) => x.name))
    for (const f of [...list]) {
      const dot = f.name.lastIndexOf('.'), base = dot > 0 ? f.name.slice(0, dot) : f.name, ext = dot > 0 ? f.name.slice(dot) : ''
      let name = f.name
      for (let i = 2; taken.has(name); i++) name = `${base} (${i})${ext}`
      taken.add(name)
      setFiles((fs) => [...fs, { name, state: 'up' }])
      const r = await fetch('/api/decks/ref-file', { method: 'POST', headers: { 'x-trace': '1', 'x-upload': upload, 'x-filename': encodeURIComponent(name) }, body: f }).then((x) => x.json()).catch(() => ({ ok: false, error: '上傳失敗' }))
      setFiles((fs) => fs.map((x) => (x.name === name ? { ...x, name: r.ok ? r.name : name, state: r.ok ? 'ok' : 'bad', why: r.error } : x)))
    }
  }
  const dropFile = (name: string) => { setFiles((fs) => fs.filter((x) => x.name !== name)); api('/decks/ref-file/remove', { body: { upload, name } }) }
  const uploading = files.some((x) => x.state === 'up')
  const create = async () => {
    setErr(null)
    const r = await api('/decks/create', { body: { ...form, skeleton: skel, style, like: sameAs?.id, upload: files.some((x) => x.state === 'ok') ? upload : null } })
    if (!r.ok) return setErr(r.error)
    setShowForm(false); setForm({ ...form, topic: '', must: '' }); setSameAs(null); setFiles([]); setUpload(newUpload()); say('收到！我去電腦前開始寫～'); load()
  }
  const approve = async (s: DeckSet) => {
    const o = outlines[s.id] ?? s.outline!
    setErr(null)
    const r = await api('/decks/' + encodeURIComponent(s.id) + '/outline', { body: { outline: o, extra: missingExtra(s.outline?.missing, 'deck:' + s.id) } })
    if (!r.ok) return setErr(r.error)
    saveAnswers('deck:' + s.id, null)
    say('好，照這個大綱寫全文～'); load()
  }
  const makeSame = (s: DeckSet) => {
    setSameAs(s); setShowForm(true); setErr(null)
    setForm({ ...form, topic: '', must: '', pages: s.recipe!.pages, audience: s.brief?.audience || '', purpose: s.brief?.purpose || '' })
    document.querySelector('.decks')?.closest('.page-body')?.scrollTo({ top: 0, behavior: 'smooth' })
    say('好，照這份做，告訴我新主題～')
  }
  // the deck said what data it lacked: open a new deck with the same topic, and the missing items listed for the user to fill in
  const fillMissing = (s: DeckSet) => {
    setSameAs(null); setShowForm(true); setErr(null)
    const asks = (s.missing || []).map((m) => `${m}：`).join('\n')
    setForm({ ...form, topic: s.brief?.topic || s.title, audience: s.brief?.audience || '', purpose: s.brief?.purpose || '', pages: s.brief?.pages || form.pages, must: [s.brief?.must?.trim(), asks].filter(Boolean).join('\n') })
    document.querySelector('.decks')?.closest('.page-body')?.scrollTo({ top: 0, behavior: 'smooth' })
    say('把冒號後面填上，再按做簡報～')
  }
  const retry = async (s: DeckSet, provider?: string) => { const r = await api('/decks/' + encodeURIComponent(s.id) + '/retry', { body: provider ? { provider } : {} }); if (!r.ok) setErr(r.error); else if (provider) say(`改用 ${provider === 'claude' ? 'Claude' : 'Codex'} 接著做～`); load() }
  // TRACE walks to the desk first, then opens the big screen
  const openPicker = (s: DeckSet) => {
    setAtDesk(true); say('我去電腦前幫你打開～')
    setTimeout(() => setOpen(s), 2100)
  }
  // played inside TRACE (← → to turn pages, F for full screen)
  const [viewing, setViewing] = useState<{ title: string; url: string } | null>(null)
  const play = (s: DeckSet, f: string) => { setViewing({ title: s.title, url: src(s, f) }); say('播放囉！按 ← → 換頁，F 全螢幕～') }
  const restyle = async (s: DeckSet, styleId: string) => {
    const name = styles.find((x) => x.id === styleId)?.name
    if (!confirm(`要把「${s.title}」換成「${name}」嗎？\n內容不變，不呼叫 AI；現在的 HTML 和 PPTX 會換成新風格。`)) return
    setGallery(null)
    const r = await api('/decks/' + encodeURIComponent(s.id) + '/restyle', { body: { style: styleId } }); if (!r.ok) setErr(r.error); else say(`換成「${name}」，重新組裝中～`); load()
  }
  const remove = async (s: DeckSet) => {
    if (!confirm(`要把「${s.title}」丟到資源回收筒嗎？（清空回收筒前都找得回來）`)) return
    const r = await api('/decks/' + encodeURIComponent(s.id), { method: 'DELETE' }); if (!r.ok) setErr(r.error); load()
  }
  const chosen = styles.find((x) => x.id === style)

  return (
    <div className="decks">
      {!showForm ? (
        <button className="btn" onClick={() => { setSameAs(null); setShowForm(true) }} disabled={running}>＋ 做一份新簡報</button>
      ) : (
        <div className="deckform">
          <label className="field">簡報主題<input value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="例如：社團期末成果發表" autoFocus /></label>
          {sameAs
            ? <p className="hint">照《{sameAs.title}》做一份一樣的：頁面順序和設計（{sameAs.recipe?.styleName}）沿用，內容換成新主題。<button type="button" className="link" onClick={() => setSameAs(null)}>改成全新的</button></p>
            : <div className="field">風格
                <div className="stylepick">
                  {chosen ? <img src={`/deck-samples/${chosen.id}.jpg`} alt="" /> : <span className="styleauto">✨</span>}
                  <div><b>{chosen ? chosen.name : '讓 TRACE 挑'}</b><small>{chosen ? chosen.look : '依主題從 ' + styles.length + ' 種風格挑一個，並配合主題調顏色（多呼叫 AI 1 次）'}</small></div>
                  <button type="button" className="btn small" onClick={() => setGallery({})}>看全部風格</button>
                  {chosen && <button type="button" className="link" onClick={() => setStyle('auto')}>讓 TRACE 挑</button>}
                </div>
              </div>}
          <div className="field">參考檔案 <small>（可以不放）</small>
            <label className={'refdrop' + (over ? ' over' : '')} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files) }}>
              <input type="file" multiple accept={REF_ACCEPT} hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = '' }} />
              <b>把照片、錄音、影片或 Word 文件拖進來</b><small>照片會放進投影片；錄音和影片在這台電腦轉成文字；文件讀出文字。照片不會送給 AI，只有轉出來的文字會。</small>
            </label>
            {files.length > 0 && <ul className="reflist">{files.map((f) => (
              <li key={f.name} className={f.state}><span>{f.state === 'up' ? '⏳' : f.state === 'ok' ? '✓' : '✗'} {f.name}</span>{f.why && <small className="err">{f.why}</small>}<button type="button" className="link danger" onClick={() => dropFile(f.name)}>移除</button></li>))}</ul>}
          </div>
          <details><summary className="hint">更多設定（都可以不填）</summary>
            <div className="field">簡報類型
              <div className="seg">{([['rich', '報告型：資訊完整（目錄、表格、甘特圖、架構圖）'], ['talk', '演講型：一頁一個重點、字少']] as const).map(([k, l]) => <button key={k} type="button" className={form.detail === k ? 'on' : ''} onClick={() => setForm({ ...form, detail: k })}>{l}</button>)}</div>
            </div>
            <label className="field">給誰看<input value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} placeholder="例如：老師和同學" /></label>
            <label className="field">想達成什麼<input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="例如：說服評審採用這個活動企劃" /></label>
            <div className="grid2">
              <label className="field">要幾頁（連封面和結語）<select value={form.pages} onChange={(e) => setForm({ ...form, pages: Number(e.target.value) })}>{[6, 8, 10, 12, 14, 16].map((n) => <option key={n} value={n}>{n} 頁</option>)}</select></label>
              <label className="field">用哪個 AI<select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}><option value="claude">Claude</option><option value="codex">Codex</option></select></label>
            </div>
            <label className="field">一定要放的內容或數據<textarea rows={3} value={form.must} onChange={(e) => setForm({ ...form, must: e.target.value })} maxLength={6000} placeholder="有數據請寫上來源，例如：全台 600 家門市（聯合報 2026/5）。沒寫的數據，TRACE 不會自己編。" /><small className="hint">{form.must.length} / 6000 字{form.must.length > 5500 ? '：快滿了，資料很多可以改成 Word 或 .txt 放進「參考檔案」' : ''}</small></label>
          </details>
          <div className="row">
            <button className="btn" onClick={create} disabled={!form.topic.trim() || uploading}>{uploading ? '檔案傳送中…' : '開始'}</button>
            <button className="link" onClick={() => setShowForm(false)}>取消</button>
          </div>
          <p className="hint">{`按下開始後，${files.length ? '你的主題和參考檔轉出來的文字' : '你的主題'}會送到 ${form.provider === 'codex' ? 'Codex' : 'Claude'}。TRACE 先寫大綱給你看；同意後寫內容、${sameAs || chosen ? '套用你選的風格' : '挑一個風格'}，直接做出 HTML＋PPTX 並逐頁檢查。每份上限 8 萬 tokens。`}</p>
        </div>
      )}
      {err && <p className="err">{err}</p>}
      {sets === null ? <p className="hint">讀取中…</p> : !sets.length ? (
        <div className="empty-deck"><img src="/art/icons/slides.png" alt="" /><div>還沒有簡報。<br />按「做一份新簡報」，輸入主題、挑一個風格就好。</div></div>
      ) : sets.map((s) => {
        const html = s.finals.find((f) => /\.html?$/i.test(f))
        const legacy = !s.brief?.style && s.dirs.length > 0
        return (
          <section key={s.id} className="deckset">
            <header>
              <div><b>{s.title}</b><small>{s.status === 'running' ? (s.progress || '製作中…') : s.status === 'outline' ? '大綱等你確認' : s.status === 'error' ? '沒有完成' : s.style ? `風格：${s.style.name}` : legacy ? `${s.dirs.length} 個方向${s.picked ? `・已選 ${dirLabel(s.picked)}` : '・還沒選'}` : ''}</small></div>
              {s.status === 'ready' && legacy && <button className="btn" onClick={() => openPicker(s)}>全螢幕挑選</button>}
            </header>
            {s.generated && s.status !== 'ready' && (
              <ol className="steps">{stepsFor(s).map(([k, label], i, list) => {
                const at = list.findIndex(([x]) => x === s.step)
                const st = i < at ? 'done' : i === at ? (s.status === 'error' ? 'fail' : 'now') : 'todo'
                return <li key={k} className={st}><i />{label}{st === 'now' && s.status === 'running' && <span className="hint">{s.progress?.startsWith('排隊中') ? '　排隊中（還沒開始）' : '　進行中…'}</span>}</li>
              })}</ol>
            )}
            {s.status === 'outline' && s.outline && (
              <div>
                <OutlineEditor value={outlines[s.id] ?? s.outline} onChange={(o) => setOutlines({ ...outlines, [s.id]: o })} />
                <MissingAsk items={s.outline.missing || []} store={'deck:' + s.id} back={{ go: 'decks', label: '做簡報', key: 'deck:' + s.id }} topic={s.brief?.topic || s.title} />
                <button className="btn" onClick={() => approve(s)} disabled={running || !outlineReady(outlines[s.id] ?? s.outline)}>照這個大綱寫全文</button>
              </div>
            )}
            {s.status === 'error' && <div className="row"><p className="err">{s.error}</p><button className="btn small" onClick={() => retry(s)} disabled={running}>從這一步重試</button>
              {/額度|限流|usage limit/i.test(s.error || '') && <button className="btn small ghost" onClick={() => retry(s, s.error?.includes('Codex') ? 'claude' : 'codex')} disabled={running}>改用 {s.error?.includes('Codex') ? 'Claude' : 'Codex'} 重試</button>}</div>}
            {legacy && s.status === 'ready' && (
              <div className="minis">
                {s.dirs.map((d) => (
                  <button key={d.id} className={'mini' + (s.picked === d.id ? ' picked' : '')} onClick={() => openPicker(s)}>
                    <Slide url={src(s, d.slides[0])} />
                    <span>{dirLabel(d.id)}{d.name ? `・${d.name}` : ''}{s.picked === d.id && ' ✓'}</span>
                  </button>
                ))}
              </div>
            )}
            {!legacy && html && s.status === 'ready' && <button className="deckcover" onClick={() => play(s, html)} title="播放完整簡報"><Slide url={src(s, html) + '?static=1&slide=1'} /></button>}
            <div className="finals">
              {s.finals.length > 0 && <HowButton k={'deck:' + s.id} title={s.title}><DeckWork d={s} /></HowButton>}
              {s.finals.map((f) => /\.pptx$/i.test(f)
                ? <a key={f} className="btn small ghost" href={src(s, f)} download>下載 PPTX</a>
                : <button key={f} className="btn small ghost" onClick={() => play(s, f)}>播放完整簡報</button>)}
              {s.status === 'ready' && legacy && !s.finals.length && <span className="hint">選好方向後，TRACE 會組裝完整簡報（HTML＋PPTX），並逐頁檢查。</span>}
              {s.status === 'ready' && s.generated && <button className="btn small ghost" onClick={() => setGallery({ forDeck: s })} disabled={running}>換風格（不呼叫 AI）</button>}
              {s.status !== 'running' && <button className="link danger" onClick={() => remove(s)}>丟到回收筒</button>}
            </div>
            {s.qa && s.status === 'ready' && (
              <div className="qa">
                {!s.qa.checked ? <p className="hint">逐頁檢查沒有執行：{s.qa.note}</p> : <>
                  <span className={'chip ' + (s.qa.remaining.length ? 'guess' : 'ok')}>{s.qa.remaining.length ? `逐頁檢查：還有 ${s.qa.remaining.length} 個問題` : `逐頁檢查：${s.qa.pages} 頁全部通過`}</span>
                  {s.qa.fixedPages.length > 0 && <span className="hint">　AI 修正了第 {s.qa.fixedPages.join('、')} 頁（{s.qa.rounds.map((r) => r.issues).join(' → ')} 個問題）</span>}
                  {s.qa.note && <p className="hint">{s.qa.note}</p>}
                  {s.qa.remaining.length > 0 && <details className="hint"><summary>看問題在哪裡</summary>{s.qa.remaining.map((r, i) => <div key={i}>・第 {r.page} 頁「{r.text.slice(0, 20)}」{r.detail}</div>)}</details>}
                </>}
              </div>
            )}
            {s.status === 'ready' && s.finals.length > 0 && s.recipe && (
              <div className="row wrap">
                <button className="btn small" onClick={() => makeSame(s)} disabled={running}>做一樣的</button>
                <span className="hint">做好時自動記下：{s.recipe.pages} 頁・{s.recipe.styleName}</span>
              </div>
            )}
            {s.refs && <p className="hint">參考檔：{[s.refs.photos ? `${s.refs.photos} 張照片` : '', ...s.refs.texts].filter(Boolean).join('、') || '沒有讀到內容'}{s.refs.skipped.length > 0 && `；沒用到：${s.refs.skipped.join('、')}`}</p>}
            {s.generated && s.usage.calls > 0 && (
              <p className="hint">AI 用量：{s.usage.reported ? `${fmtN(s.usage.total)} tokens（輸入 ${fmtN(s.usage.input)}，快取讀取 ${fmtN(s.usage.cacheRead)}；輸出 ${fmtN(s.usage.output)}）` : '服務商沒有回報部分數字'}・{s.usage.calls} 次呼叫・CLI 回報</p>
            )}
            {(s.missing?.length || 0) > 0 && <p className="hint">📝 寫的時候還是缺這些資料，所以這幾頁寫得比較籠統（沒有放占位字，也沒有編）：{s.missing!.join('、')}。這不會自動補：TRACE 不知道真實的資料，要你告訴它。<button className="link" onClick={() => fillMissing(s)} disabled={running}>補上這些資料再做一次 →</button></p>}
            {s.warnings.length > 0 && <details className="hint"><summary>{s.warnings.length} 個自動檢查提醒</summary>{s.warnings.map((w, i) => <div key={i}>・{w}</div>)}</details>}
          </section>
        )
      })}
      {viewing && <DeckViewer {...viewing} onClose={() => setViewing(null)} />}
      {open && <Picker set={open} onClose={() => { setOpen(null); load(); setAtDesk(false) }} say={say} />}
      {gallery && styles.length > 0 && <StyleGallery styles={styles} current={gallery.forDeck ? gallery.forDeck.style?.id : style}
        pickLabel={gallery.forDeck ? '換成這個風格' : '用這個風格'}
        onPick={(id) => { if (gallery.forDeck) restyle(gallery.forDeck, id); else { setStyle(id); setGallery(null); say(`好，用「${styles.find((x) => x.id === id)?.name}」～`) } }}
        onClose={() => setGallery(null)} />}
    </div>
  )
}

/** Full-screen chooser: three live previews float in; click one to play it large, then pick it. */
function Picker({ set, onClose, say }: { set: DeckSet; onClose: () => void; say: Say }) {
  const [focus, setFocus] = useState<DeckDir | null>(null)
  const [page, setPage] = useState(0)
  const [picked, setPicked] = useState(set.picked)
  const [leaving, setLeaving] = useState(false)
  const [line, setLine] = useState(set.picked ? `上次你選了${dirLabel(set.picked)}，要再看看別的嗎？` : '三個方向都放好了！先看看哪一個最有感覺？')
  const [nod, setNod] = useState(0)
  const talk = (t: string) => { setLine(t); setNod((n) => n + 1) }
  const HOVER = ['這個方向要不要點開看看？', '點進去可以看完整的動畫喔', '每個方向都是同樣的內容，只是設計不同～']
  const close = () => { setLeaving(true); setTimeout(onClose, 380) }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      e.stopPropagation()
      if (e.key === 'Escape') { if (focus) setFocus(null); else close() }
      if (!focus) { const n = Number(e.key); if (n >= 1 && n <= set.dirs.length) { setFocus(set.dirs[n - 1]); setPage(0) } return }
      if (['ArrowRight', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); setPage((p) => { const n = Math.min(focus.slides.length - 1, p + 1); if (n === p) talk('這是最後一頁了～喜歡就選它吧！'); return n }) }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); setPage((p) => Math.max(0, p - 1)) }
    }
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true)
  })
  const pick = async (d: DeckDir) => {
    const r = await api('/decks/' + encodeURIComponent(set.id) + '/pick', { method: 'PUT', body: { dir: d.id } })
    if (!r.ok) return say(r.error)
    setPicked(d.id); talk(r.building ? `好眼光！我開始用${dirLabel(d.id)}組裝完整簡報，會一頁一頁檢查～` : `好眼光！我記下來了：${dirLabel(d.id)}～`); say(r.building ? '組裝中，我會逐頁檢查，有問題的頁再請 AI 修～' : `就用${dirLabel(d.id)}！`)
    setTimeout(() => { setFocus(null); close() }, 900)
  }
  return createPortal(
    <div className={'picker' + (leaving ? ' leaving' : '') + (focus ? ' focused' : '')}>
      <div className="picker-bg" />
      <div className="guide" aria-live="polite">
        <div key={nod} className="guide-bubble">{line}</div>
        <div key={'t' + nod} className="guide-trace" />
      </div>
      <header className="picker-top">
        <div><b>{set.title}</b><span>{focus ? `${dirLabel(focus.id)}・第 ${page + 1} / ${focus.slides.length} 頁` : '點一個方向放大播放，按 1／2／3 也可以'}</span></div>
        <button className="picker-x" onClick={() => (focus ? setFocus(null) : close())}>{focus ? '← 回到三個方向' : '關閉'}</button>
      </header>
      {!focus ? (
        <div className="picker-row">
          {set.dirs.map((d, i) => (
            <button key={d.id} className={'pcard' + (picked === d.id ? ' picked' : '')} style={{ animationDelay: 0.12 + i * 0.12 + 's' }} onMouseEnter={() => talk(d.idea ? `${dirLabel(d.id)}「${d.name}」：${d.idea}` : `${dirLabel(d.id)}：` + HOVER[i % HOVER.length])} onClick={() => { setFocus(d); setPage(0); talk('用 ← → 換頁，喜歡就按下面的按鈕！') }}>
              <Slide url={src(set, d.slides[0])} />
              <div className="pcard-label"><b>{dirLabel(d.id)}{d.name ? `・${d.name}` : ''}</b><span>{d.styleName ? `參考：${d.styleName}・` : ''}{d.slides.length} 頁預覽{picked === d.id ? '・已選' : ''}</span></div>
            </button>
          ))}
        </div>
      ) : (
        <div className="picker-stage" key={focus.id}>
          <button className="nav prev" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="上一頁">‹</button>
          <div className="big"><Slide url={src(set, focus.slides[page])} playKey={page} /></div>
          <button className="nav next" disabled={page >= focus.slides.length - 1} onClick={() => setPage(page + 1)} aria-label="下一頁">›</button>
          <div className="picker-bottom">
            <div className="dots">{focus.slides.map((_, i) => <button key={i} className={i === page ? 'on' : ''} onClick={() => setPage(i)} aria-label={`第 ${i + 1} 頁`} />)}</div>
            <button className="pick-btn" onClick={() => pick(focus)}>{picked === focus.id ? '✓ 已選這個方向' : `選${dirLabel(focus.id)}`}</button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}
