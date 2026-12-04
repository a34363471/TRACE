// Skill 圖鑑: a picture book of every skill on this PC — what it is for, how to ask for it, and where it showed up in past work.
import { useEffect, useMemo, useState } from 'react'
import { api } from './api'
import { useLang } from './i18n'

type Skill = { name: string; where: string; folder: string; isNew: boolean; aiIntro: boolean; translated: boolean; archived: boolean; zh: string; cat: string; what: string; use: string[]; try: string; description: string; used: string[]; status: 'used' | 'unused' | 'archived'; hasScripts: boolean; en: { name: string; what: string; use: string[]; try: string } | null }
const CATS = ['全部', '設計', '文件', '影片', '角色', '3D', '工具', '封存']
const ICON: Record<string, string> = { 設計: '🎨', 文件: '📄', 影片: '🎬', 角色: '🧸', '3D': '🧊', 工具: '🧰', 封存: '📦', 其他: '✨' }
const STATUS: Record<string, [string, string]> = { used: ['案子裡出現過', 'ok'], unused: ['還沒用過', 'guess'], archived: ['封存', 'unk'] }

type Model = { id: string; zh: string; name: string; where: string; installed: boolean; canStart: boolean; web?: string; what: string; inApp?: string; steps: string[]; need: string; guide: string }
const forWho = (where: string) => (where.startsWith('專案') ? 'Claude 和 Codex 都能用' : where.includes('Codex') ? 'Codex' : where.includes('Claude') ? 'Claude' : where.startsWith('封存') ? '封存（不載入）' : '—')

// finished-work atlas: a static page in public/atlas (samples, requirements, step-by-step guides).
// It scrolls inside a fixed-height frame so its zoom window stays on screen.
function Atlas() {
  return <iframe className="atlas" title="成品圖鑑" src="/atlas/index.html" style={{ width: '100%', height: 'max(420px, calc(100vh - 340px))', border: 0, display: 'block' }} />
}

// the editing handbook (public/handbook, generated from the planning folder): techniques, which cut for which video, how to ask
function Handbook() {
  return <iframe className="atlas" title="剪輯手冊" src={'/handbook/index.html?theme=' + (document.documentElement.dataset.theme || 'light')} style={{ width: '100%', height: 'max(420px, calc(100vh - 340px))', border: 0, display: 'block' }} />
}

// the local AI models: what each is for, where to use it inside TRACE, where it is on this PC, and buttons that open it
function ModelsPage({ say }: { say: (t: string) => void }) {
  const [list, setList] = useState<Model[] | null>(null)
  const [err, setErr] = useState<{ id: string; text: string } | null>(null)
  useEffect(() => { api<Model[]>('/models').then(setList).catch(() => setList([])) }, [])
  if (!list) return <p className="hint">翻書中…</p>
  const open = async (id: string, what: 'start' | 'folder') => {
    setErr(null)
    const r = await api(`/models/${id}/open`, { body: { what } }).catch(() => null)
    if (!r?.ok) setErr({ id, text: r?.error || '沒有打開。' }); else say(what === 'start' ? '啟動中，等一下喔～' : '打開了～')
  }
  return (
    <div className="models">
      {list.map((m) => (
        <section key={m.id} className="mcard">
          <div className="mhead"><div><b>{m.zh}</b><small>{m.name}</small></div><span className={'chip ' + (m.installed ? 'ok' : 'unk')}>{m.installed ? '已安裝' : '這台電腦沒有'}</span></div>
          <p>{m.what}</p>
          {m.inApp && <p className="inapp">👉 在 TRACE 裡用：<b>{m.inApp}</b></p>}
          {m.installed ? <>
            <p className="hint">位置：<code data-noi18n>{m.where}</code></p>
            <div className="row">
              {m.canStart && <button className="btn small" onClick={() => open(m.id, 'start')}>啟動</button>}
              <button className="btn small ghost" onClick={() => open(m.id, 'folder')}>打開資料夾</button>
              {m.web && <a className="link" href={m.web} target="_blank" rel="noreferrer">打開網頁（啟動後）</a>}
            </div>
            <ol className="buse">{m.steps.map((u, i) => <li key={i}>{u}</li>)}</ol>
          </> : <p><a className="link" href={m.guide} target="_blank" rel="noreferrer">官方安裝說明</a></p>}
          <p className="hint">需要：{m.need}</p>
          {err?.id === m.id && <p className="err">{err.text}</p>}
        </section>
      ))}
    </div>
  )
}

function Md({ text }: { text: string }) { // tiny markdown: headings, lists, paragraphs, code spans
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const inline = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
  const html = text.split('\n').map((l) => /^#{1,3} /.test(l) ? `<h5>${inline(l.replace(/^#+ /, ''))}</h5>` : /^\s*[-*] /.test(l) ? `<li>${inline(l.replace(/^\s*[-*] /, ''))}</li>` : l.trim() ? `<p>${inline(l)}</p>` : '').join('')
  return <div className="manual" dangerouslySetInnerHTML={{ __html: html }} />
}

export function SkillBook({ say }: { say: (t: string) => void }) {
  const [raw, setList] = useState<Skill[] | null>(null)
  const lang = useLang() // built-in intros have an English version; AI-written ones stay Chinese
  const list = useMemo(() => (raw && lang === 'en' ? raw.map((x) => (x.en ? { ...x, zh: x.en.name, what: x.en.what, use: x.en.use, try: x.en.try } : x)) : raw), [raw, lang])
  const [cat, setCat] = useState('全部')
  const [only, setOnly] = useState<'all' | 'used' | 'unused'>('all')
  const [sel, setSel] = useState<string | null>(null)
  const [flip, setFlip] = useState(0)
  const [manual, setManual] = useState<{ name: string; text: string; lang: string } | null>(null)
  const [tab, setTab] = useState<'atlas' | 'book' | 'models' | 'handbook'>(() => { try { return (sessionStorage.getItem('trace-go-tab') as 'atlas' | 'book' | 'models' | 'handbook') || 'atlas' } catch { return 'atlas' } })
  useEffect(() => { try { sessionStorage.removeItem('trace-go-tab') } catch { /* private window */ } }, [])
  const [busy, setBusy] = useState<string | null>(null)
  const load = () => api<Skill[]>('/skills').then((l) => { setList(l); setSel((cur) => cur || l.find((x) => x.isNew)?.name || l.find((x) => x.status === 'used')?.name || l[0]?.name || null) }).catch(() => setList([]))
  useEffect(() => { load() }, [])
  const shown = useMemo(() => (list || []).filter((s) => (cat === '全部' ? !s.archived : s.cat === cat) && (only === 'all' || s.status === only)), [list, cat, only])
  const s = list?.find((x) => x.name === sel)
  const open = (n: string) => { if (n === sel) return; setSel(n); setFlip((f) => f + 1); setManual(null) }
  const readManual = async (lang = 'en') => { if (!s) return; const r = await api(`/skills/${encodeURIComponent(s.name)}${lang === 'zh' ? '?lang=zh' : ''}`); if (r.ok) setManual({ name: s.name, lang: r.lang || 'en', text: r.text + (r.truncated ? '\n\n（說明書太長，只顯示前面一段）' : '') }) }
  const translate = async () => {
    if (!s || !confirm(`要請 AI 把「${s.zh}」的完整說明書翻成中文嗎？
只會送出這個 skill 自己的說明書文字（不是你的檔案），呼叫 AI 1 次。翻好會存在這台電腦，下次直接看。`)) return
    setBusy('AI 正在翻譯說明書…'); const r = await api(`/skills/${encodeURIComponent(s.name)}/translate`, { body: {} }); setBusy(null)
    if (!r.ok) return say(r.error || '翻譯失敗'); setManual({ name: s.name, lang: 'zh', text: r.text }); load(); say('翻好了，以後打開就是中文～')
  }
  const writeIntros = async () => {
    const n = (list || []).filter((x) => x.isNew).length
    if (!confirm(`要請 AI 幫 ${Math.min(n, 8)} 個新 skill 寫中文介紹嗎？
只會送出這些 skill 自己的說明書（前面一段），呼叫 AI 1 次。`)) return
    setBusy('AI 正在讀新 skill 的說明書…'); const r = await api('/skills/intro', { body: {} }); setBusy(null)
    if (!r.ok) return say(r.error || '沒有成功'); say(`寫好 ${r.done.length} 個中文介紹了～`); load()
  }
  const copyTry = async () => { if (!s?.try) return; try { await navigator.clipboard.writeText(s.try); say('複製好了，貼給 AI 就可以試試看～') } catch { say('這個視窗不能複製，請手動選取文字') } }
  const counts = list ? { used: list.filter((x) => x.status === 'used').length, unused: list.filter((x) => x.status === 'unused').length, archived: list.filter((x) => x.archived).length } : null

  return (
    <div className="skillbook">
      <div className="booktabs">
        {([['atlas', '✨ 看成品'], ['handbook', '🎬 剪輯手冊'], ['models', '🧠 AI 模型用法'], ['book', '📖 全部 Skill']] as const).map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'atlas' ? <Atlas /> : tab === 'handbook' ? <Handbook /> : tab === 'models' ? <ModelsPage say={say} /> : list === null ? <p className="hint">翻書中…</p> : (
        <>
          {counts && <p className="hint">這台電腦有 {list.length} 個 skill：案子裡出現過 {counts.used} 個、還沒用過 {counts.unused} 個、封存 {counts.archived} 個。「出現過」是看工作素材的紀錄裡有沒有提到它。</p>}
          {list.some((x) => x.isNew) && <div className="newbanner"><span>✨ 有 {list.filter((x) => x.isNew).length} 個新 skill 還沒有中文介紹（例如剛在 Claude 或 Codex 裝的）</span>
            <button className="btn small" onClick={writeIntros} disabled={!!busy}>{busy || '請 AI 寫中文介紹'}</button></div>}
          <div className="chips cats">{CATS.map((c) => <button key={c} className={'chip pickable' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c === '全部' ? '全部' : `${ICON[c]} ${c}`}</button>)}</div>
          <div className="chips cats">{([['all', '全部'], ['used', '出現過'], ['unused', '還沒用過']] as const).map(([k, l]) => <button key={k} className={'chip pickable' + (only === k ? ' on' : '')} onClick={() => setOnly(k)}>{l}</button>)}</div>
          <div className="book">
            <div className="bpage bl">
              {!shown.length ? <p className="hint">這一類沒有 skill。</p> : shown.map((x) => (
                <button key={x.name} className={'bitem' + (x.name === sel ? ' on' : '')} onClick={() => open(x.name)}>
                  <span className="bicon">{ICON[x.cat] || '✨'}</span>
                  <span><b>{x.zh}{x.isNew && <em className="newtag">新</em>}</b><small>{x.name}</small></span>
                  <i className={'dot ' + x.status} />
                </button>
              ))}
            </div>
            <div className="bpage br" key={flip}>
              <span className="ribbon" />
              {!s ? <p className="hint">點左邊的 skill 看介紹。</p> : <>
                <div className="bhead"><span className="bbig">{ICON[s.cat] || '✨'}</span><div><h3>{s.zh}</h3><code>{s.name}</code></div></div>
                <div className="row"><span className={'chip ' + STATUS[s.status][1]}>{STATUS[s.status][0]}</span><span className="chip">{s.cat}</span><span className="chip">誰能用：{forWho(s.where)}</span>{s.aiIntro && <span className="chip guess">介紹是 AI 讀說明書寫的</span>}{s.hasScripts && <span className="chip">附程式</span>}</div>
                <p className="bwhat">{s.what || s.description}</p>
                <p className="hint">成品範例：這個 skill 還沒有放範例。有範例的在「看成品」。</p>
                {s.use.length > 0 && <><h4>可以拿來</h4><ul className="buse">{s.use.map((u, i) => <li key={i}>{u}</li>)}</ul></>}
                {s.try && <><h4>試試這樣跟 AI 說</h4><div className="btry"><span>「{s.try}」</span>{!s.archived && <button className="btn small" onClick={copyTry}>複製</button>}</div></>}
                <h4>在這些案子的紀錄裡出現過</h4>
                <p className="hint">{s.used.length ? s.used.join('、') : '還沒有。下次可以試試看！'}</p>
                {s.what && s.description && <details className="hint"><summary>原文說明（英文）</summary><p>{s.description}</p></details>}
                <p className="hint">裝在：{s.where}<br /><code>{s.folder}</code></p>
                <div className="row">
                  {s.translated ? <button className="btn small" onClick={() => readManual('zh')}>📘 完整說明書（中文）</button> : <button className="btn small" onClick={translate} disabled={!!busy}>{busy || '📘 把說明書翻成中文'}</button>}
                  <button className="btn small ghost" onClick={() => readManual('en')}>原文說明書</button>
                </div>
                {manual?.name === s.name && <><h4>完整說明書{manual.lang === 'zh' ? '（AI 翻譯）' : '（原文）'}</h4><Md text={manual.text} /></>}
              </>}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
