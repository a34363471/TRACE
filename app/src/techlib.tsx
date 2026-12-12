// 招式庫, timelines and 這支好／不行 — how TRACE learns, shown so the user can see and steer it.
import { useEffect, useState } from 'react'
import { api } from './api'
import './techlib.css'

export type Tech = { id: string; name: string; kind: string; what: string; can?: boolean | null; todo?: string | null; fits: string[]; cuts?: string[]; uses: number; good: number; bad: number; autoGood?: number; autoBad?: number; approval: number; score: number
  sources: { from: string; ref: string; title: string; at: number[]; sure?: string; when: string }[]; notes: { at: string; text: string; verdict: string; ref: string }[] }
type Check = { checks: { id: string; name: string; ok: boolean | null; detail: string }[]; passed: number; ran: number }
type Work = { id: string; kind: string; cut?: string; title: string; used: string[]; recipe: string[]; at: string; verdict?: 'good' | 'bad'; note?: string; check?: Check }
export type CutStyle = { cut: string; label: string; note: string; refs: { id: string; title: string; kind: string; techniques: number }[]; rules: number; measured: number; works: number; good: number; bad: number; checks: number; passed: number; issues: Record<string, number> }
type Lib = { cards: Tech[]; works: Work[]; recipes: { kind: string; label: string; text: string; ids: string[]; tokens: number; cannot?: string[] }[]; styles?: CutStyle[] }

const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
const KIND: Record<string, string> = { visual: '畫面', text: '字', sound: '聲音', rule: '內建規則' }
// 2026-12-12: 6 cuts; older records name the renderer (news, promo…), shown under the cut it belongs to
const CUTNAME: Record<string, string> = { stage: '橫式講解', qa: '一問一答', vertical: '直式解說', beat: '節拍卡點', talk: '講話精華', anim: '動畫片' }
export const KINDCUT: Record<string, string> = { stage: 'stage', qa: 'qa', news: 'vertical', host: 'vertical', promo: 'beat', game: 'beat', vlog: 'beat', talk: 'talk', anim: 'anim' }
const KINDNAME: Record<string, string> = Object.fromEntries(Object.entries(KINDCUT).map(([k, c]) => [k, CUTNAME[c]]))

// one learned style per cut: where it came from, what the automatic check found, what the user said; empty parts say so
export function CutStyleCard({ s, compact = false }: { s: CutStyle; compact?: boolean }) {
  const empty = !s.refs.length && !s.works
  const issues = Object.entries(s.issues || {}).sort((a, b) => b[1] - a[1])
  return <div className={'cutstyle' + (compact ? ' compact' : '')}>
    <div className="row"><b>{s.label}</b><small className="hint">{s.note}</small></div>
    <div className="cs-row"><span>從參考影片學</span><em>{s.refs.length ? s.refs.map((r) => r.title + (r.techniques ? `（${r.techniques} 招）` : '（範本，沒有量測）')).join('、') : '還沒有。丟一支這種影片讓 TRACE 學'}</em></div>
    <div className="cs-row"><span>內建規則</span><em>{s.rules ? `${s.rules} 條（寫在 TRACE 程式裡的做法）` : '沒有'}</em></div>
    <div className="cs-row"><span>自動檢查</span><em>{s.checks ? `檢查過 ${s.checks} 支，${s.passed} 支全部通過` + (issues.length ? `；常見問題：${issues.slice(0, 3).map(([k, n]) => `${k} ${n} 次`).join('、')}` : '') : '還沒有資料（做出第一支就會自動檢查）'}</em></div>
    <div className="cs-row"><span>你的回饋</span><em>{s.good + s.bad ? `👍 ${s.good}・👎 ${s.bad}（做了 ${s.works} 支）` : s.works ? `做了 ${s.works} 支，還沒評` : '還沒有資料'}</em></div>
    {empty && !compact && <small className="hint">這張卡還很新：做影片、自動檢查和你的 👍👎 都會記在這裡。</small>}
  </div>
}

function CheckList({ c }: { c: Check }) {
  return <div className="checks">{c.checks.map((k) => <div key={k.id} className={'ck ' + (k.ok === null ? 'na' : k.ok ? 'ok' : 'bad')}><b>{k.ok === null ? '－' : k.ok ? '✓' : '✗'} {k.name}</b><small>{k.detail}</small></div>)}</div>
}
const ACTC: Record<string, string> = { big: '#5b8fd6', pills: '#8c6bd6', cards: '#4fa3a5', steps: '#d68a4a', checklist: '#5aa874', counter: '#d6b84a', compare: '#d66a8a', typing: '#6b9fd6', chapter: '#888', window: '#7a7fd6', bars: '#c2a03c', end: '#555' }

// one timeline for a learned reference video or a video TRACE made; each lane is measured or recorded, never drawn for show
export type TrackData = { duration: number; cuts?: number[]; pops?: number[]; subs?: number[]; flashes?: number[]; sfx?: number[]; voice?: number[][]
  acts?: { t: number; end: number; type: string }[]; bgm?: string | { gapDb: number; speechDb: number } | null }
export function Tracks({ d, actNames = {} }: { d: TrackData; actNames?: Record<string, string> }) {
  const D = Math.max(1, d.duration)
  const x = (t: number) => `${Math.min(100, (t / D) * 100)}%`
  const ticks = (arr: number[] | undefined, color: string, label: string) => (arr || []).map((t, i) => <i key={i} className="tk" style={{ left: x(t), background: color }} title={`${label} ${mmss(t)}`} />)
  const lanes: [string, React.ReactNode, string][] = []
  if (d.acts?.length) lanes.push(['畫面動作', d.acts.map((a, i) => <i key={i} className="blk" style={{ left: x(a.t), width: `${Math.max(0.6, ((a.end - a.t) / D) * 100)}%`, background: ACTC[a.type] || '#888' }} title={`${mmss(a.t)} ${actNames[a.type] || a.type}`} />), `${d.acts.length} 段`])
  if (d.cuts) lanes.push(['硬切', ticks(d.cuts, '#e8eef9', '硬切'), `${d.cuts.length} 次`])
  if (d.pops) lanes.push(['元素跳出', ticks(d.pops, '#f2c14e', '跳出'), `${d.pops.length} 次`])
  if (d.subs) lanes.push(['字幕換句', ticks(d.subs, '#9ad0a8', '字幕'), `${d.subs.length} 次`])
  if (d.voice?.length) lanes.push(['口白', d.voice.map(([a, b], i) => <i key={i} className="blk" style={{ left: x(a), width: `${Math.max(0.3, ((b - a) / D) * 100)}%`, background: '#5aa874' }} title={`口白 ${mmss(a)}–${mmss(b)}`} />), `${d.voice.length} 句`])
  if (d.bgm !== undefined) lanes.push(['背景音樂', d.bgm ? <i className="blk" style={{ left: 0, width: '100%', background: 'linear-gradient(90deg,#8c6bd6,#6b4fb0)' }} title={typeof d.bgm === 'string' ? d.bgm : `空檔 ${d.bgm.gapDb} dB`} /> : null,
    d.bgm == null ? '量不到' : typeof d.bgm === 'string' ? d.bgm : d.bgm.gapDb > -45 ? `比口白小 ${Math.round(d.bgm.speechDb - d.bgm.gapDb)} dB` : '幾乎沒有'])
  if (d.sfx) lanes.push(['聲音重擊', ticks(d.sfx, '#d46a6a', '短促的聲音'), `${d.sfx.length} 次（候選）`])
  if (d.flashes?.length) lanes.push(['白閃', ticks(d.flashes, '#fff', '白閃'), `${d.flashes.length} 次`])
  return <div className="tl">
    {lanes.map(([name, body, note]) => <div className="tl-row" key={name}><span>{name}</span><div className="tl-bar">{body}</div><small>{note}</small></div>)}
    <div className="tl-row axis"><span /><div className="tl-bar">{[0, 0.25, 0.5, 0.75, 1].map((k) => <b key={k} style={{ left: `${k * 100}%` }}>{mmss(D * k)}</b>)}</div><small /></div>
  </div>
}

// learned techniques of one reference video, with the seconds they were seen at
export function TechList({ list }: { list: { id: string; name: string; what: string; kind: string; at: number[]; sure?: string }[] }) {
  if (!list.length) return <p className="hint">這支影片沒有拆出招式（可能是舊版分析過的，按「重新分析」就會拆）。</p>
  return <div className="techs">{list.map((t) => <div className="tech" key={t.id}>
    <div className="row"><b>{t.name}</b><span className="chip">{KIND[t.kind] || t.kind}</span>{t.sure === 'guess' && <span className="chip guess">推測，要確認</span>}</div>
    <p>{t.what}</p>{t.at?.length > 0 && <small className="hint">在 {t.at.slice(0, 8).map(mmss).join('、')}{t.at.length > 8 ? '…' : ''} 看得到</small>}
  </div>)}</div>
}

// under a finished video: what it used, and the two buttons that move those cards' scores
export function WorkLearn({ id }: { id: string }) {
  const [d, setD] = useState<{ work: Work | null; tracks: TrackData | null; recipe: { ids: string[]; tokens: number; text: string } | null } | null>(null)
  const [lib, setLib] = useState<Tech[]>([])
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState('')
  const load = () => { api(`/techniques/work/${encodeURIComponent(id)}`).then(setD).catch(() => setD({ work: null, tracks: null, recipe: null })); api<Lib>('/techniques').then((l) => setLib(l.cards || [])).catch(() => {}) }
  useEffect(load, [id])
  if (!d) return null
  const names = Object.fromEntries(lib.filter((c) => c.id.startsWith('act:')).map((c) => [c.id.slice(4), c.name]))
  const send = async (verdict: 'good' | 'bad') => {
    const r = await api('/techniques/feedback', { body: { video: id, verdict, note: note.trim() } })
    setMsg(r.ok ? (verdict === 'good' ? `記下來了：記在「${CUTNAME[d.work?.cut || KINDCUT[d.work?.kind || ''] || ''] || '這種剪法'}」的風格卡上，用到的招都加分。` : `記下來了：記在「${CUTNAME[d.work?.cut || KINDCUT[d.work?.kind || ''] || ''] || '這種剪法'}」的風格卡上，用到的招都扣分，下次少用。`) : r.error); if (r.ok) load()
  }
  return <section className="wp-section learn">
    <h4>製作時間軸<small>（每一條都是做的時候記下來的，滑鼠移上去看時間）</small></h4>
    {d.tracks ? <Tracks d={d.tracks} actNames={names} /> : <p className="hint">這支影片是招式庫出現前做的，沒有時間軸。</p>}
    {d.work?.check && <><h4>自動檢查<small>（做完後在這台電腦檢查的，沒有叫 AI；結果已經加減到這支用到的招）</small></h4><CheckList c={d.work.check} /></>}
    {d.work && <>
      <h4>這支用了哪些招</h4>
      <div className="chips">{d.work.used.map((u) => { const c = lib.find((x) => x.id === u); return <span key={u} className={'chip' + (u.startsWith('act:') ? '' : ' on')} title={c?.what}>{c?.name || u}</span> })}</div>
      {d.recipe && <details className="hint"><summary>AI 寫稿時讀到的配方卡（約 {d.recipe.tokens} tokens）</summary><pre className="recipe">{d.recipe.text || '（招式庫還是空的，這次沒有配方卡）'}</pre></details>}
      <h4>這支做得怎麼樣？<small>（你的回答會改變下一支同類影片的做法）</small></h4>
      <div className="row"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="想說哪裡好、哪裡不行（可不寫）" style={{ flex: 1 }} />
        <button className={'btn small' + (d.work.verdict === 'good' ? '' : ' ghost')} onClick={() => send('good')}>👍 這支好</button>
        <button className={'btn small' + (d.work.verdict === 'bad' ? '' : ' ghost')} onClick={() => send('bad')}>👎 這支不行</button></div>
      {d.work.verdict && <p className="hint">你上次說：{d.work.verdict === 'good' ? '好' : '不行'}{d.work.note ? `（${d.work.note}）` : ''}。可以改。</p>}
      {msg && <p className="hint">{msg}</p>}
    </>}
  </section>
}

// the 招式庫 page (was 剪輯手冊): grows by itself from learned videos and the user's feedback
export function TechLib() {
  const [lib, setLib] = useState<Lib | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => { api<Lib>('/techniques').then((l) => (l && Array.isArray(l.cards) ? setLib(l) : setErr('伺服器是舊版，請重新啟動 TRACE。'))).catch(() => setErr('讀不到招式庫。')) }, [])
  if (err) return <p className="err">{err}</p>
  if (!lib) return <p className="hint">翻招式庫中…</p>
  const learned = lib.cards.filter((c) => !c.id.startsWith('act:') && !c.id.startsWith('rule:')), acts = lib.cards.filter((c) => c.id.startsWith('act:')), rules = lib.cards.filter((c) => c.id.startsWith('rule:'))
  const rated = lib.works.filter((w) => w.verdict)
  return <div className="techlib">
    <div className="flow4">
      <div><b>① 拆解</b><small>丟一支喜歡的影片，在這台電腦量出每一招、記下第幾秒</small></div>
      <div><b>② 招式庫</b><small>每一招一張卡：看過幾次、用過幾次、你說好或不行</small></div>
      <div><b>③ 配方卡</b><small>做新片時挑幾招給 AI，AI 不讀整個庫，省 token</small></div>
      <div><b>④ 自動檢查＋回饋</b><small>做完自動檢查黑畫面、音量、字幕、旁白、節奏；你按 👍／👎 算三倍</small></div>
    </div>
    <h4 className="sec">學到的風格<small className="hint">（每種剪法一張：參考影片、內建規則、自動檢查、你的回饋都記在同一張）</small></h4>
    {lib.styles?.length ? <div className="cutstyles">{lib.styles.map((x) => <CutStyleCard key={x.cut} s={x} />)}</div> : <p className="hint">伺服器是舊版，請重新啟動 TRACE。</p>}
    <div className="facts-row">
      <span className="fact"><b>{learned.length}</b><small>學到的招</small></span>
      <span className="fact"><b>{acts.length}</b><small>TRACE 自己用過的畫面動作</small></span>
      <span className="fact"><b>{lib.works.length}</b><small>記下做法的作品</small></span>
      <span className="fact"><b>{rated.length}</b><small>你評過的作品</small></span>
    </div>

    <h4 className="sec">做下一支片時，AI 會讀到的配方卡</h4>
    <div className="recipes">{lib.recipes.map((r) => <details key={r.kind}><summary><b>{r.label}</b><small className="hint">　{r.text ? `${r.ids.length} 招・約 ${r.tokens} tokens` : '還沒有可用的招'}</small></summary><pre className="recipe">{r.text || '招式庫裡還沒有適合這種片的招。先在做影片裡學一支參考影片，或做幾支片並按 👍／👎。'}</pre></details>)}</div>

    <h4 className="sec">學到的招<small className="hint">（從參考影片量出來的，按分數排）</small></h4>
    {learned.some((c) => c.can === false) && <p className="hint">🛠 開發清單：{learned.filter((c) => c.can === false).map((c) => c.todo).join('；')}。這些招學到了，但 TRACE 現在畫不出來，所以不會放進配方卡。</p>}
    {!learned.length ? <p className="hint">還沒有。到「做影片 → 學新的剪法」丟一支影片。</p> : <div className="techs">{learned.map((c) => <Card key={c.id} c={c} />)}</div>}

    <h4 className="sec">TRACE 自己的畫面動作<small className="hint">（做片時用過的，你按 👍／👎 會改分數）</small></h4>
    {!acts.length ? <p className="hint">還沒有。做一支影片就會開始記。</p> : <div className="techs">{acts.map((c) => <Card key={c.id} c={c} />)}</div>}

    <h4 className="sec">內建規則<small className="hint">（每種剪法本來就會的做法，自動檢查和你的回饋一樣會改分數）</small></h4>
    <div className="techs">{rules.map((c) => <Card key={c.id} c={c} />)}</div>

    <h4 className="sec">成長紀錄<small className="hint">（每一支用招式庫做的片，照時間排）</small></h4>
    {!lib.works.length ? <p className="hint">還沒有。</p> : <table className="grow"><thead><tr><th>做的時間</th><th>影片</th><th>剪法</th><th>用了</th><th>自動檢查</th><th>你的評價</th></tr></thead><tbody>
      {lib.works.map((w) => <tr key={w.id}><td>{w.at.slice(0, 16).replace('T', ' ')}</td><td>{w.title}</td><td>{CUTNAME[w.cut || ''] || KINDNAME[w.kind] || w.kind}</td><td>{w.used.length} 招（學到的 {w.recipe.length}）</td><td>{w.check ? `${w.check.passed}／${w.check.ran} 項通過` : '這支做的時候還沒有自動檢查'}</td><td>{w.verdict === 'good' ? '👍 好' : w.verdict === 'bad' ? '👎 不行' : '還沒評'}{w.note ? `：${w.note}` : ''}</td></tr>)}
    </tbody></table>}
  </div>
}

function Card({ c }: { c: Tech }) {
  return <div className="tech">
    <div className="row"><b>{c.name}</b><span className="chip">{KIND[c.kind] || c.kind}</span>{[...new Set([...(c.cuts || []).map((k) => CUTNAME[k]), ...c.fits.filter((f) => KINDNAME[f]).map((f) => KINDNAME[f])])].map((f) => <span key={f} className="chip">{f}</span>)}{c.can === false && <span className="chip guess" title={c.todo || ''}>TRACE 還做不到</span>}</div>
    <p>{c.what}</p>{c.can === false && c.todo && <small className="hint">待開發：{c.todo}</small>}
    {(() => {
      const refs = c.sources.filter((s) => s.from === 'style').length, auto = (c.autoGood || 0) + (c.autoBad || 0), votes = c.good + c.bad
      if (!refs && !auto && !votes && !c.uses) return <small className="hint">還沒有資料：{c.id.startsWith('rule:') ? '用這種剪法做出影片後，自動檢查會開始記分。' : '還沒用過。'}</small>
      return <>
        <div className="tl-meter" title={`綜合分數 ${c.approval}%（你的 👍👎 算三倍，自動檢查算一倍）`}><i style={{ width: `${c.approval}%` }} /></div>
        <div className="srcs">
          <span>從參考影片量到：{refs ? `${refs} 支` : '沒有'}</span>
          <span>自動檢查：{auto ? `✓ ${c.autoGood || 0}・✗ ${c.autoBad || 0}` : '還沒有資料'}</span>
          <span>你的回饋：{votes ? `👍 ${c.good}・👎 ${c.bad}` : '還沒有資料'}</span>
          <span>用過：{c.uses ? `${c.uses} 次` : '還沒有'}</span>
        </div>
      </>
    })()}
    {c.sources.length > 0 && <details className="hint"><summary>出處</summary>{c.sources.map((s) => <div key={s.ref}>「{s.title}」{s.at.length ? `：${s.at.map(mmss).join('、')}` : ''}{s.sure === 'guess' ? '（推測）' : ''}</div>)}</details>}
    {c.notes.length > 0 && <details className="hint"><summary>你說過的話（{c.notes.length}）</summary>{c.notes.map((n, i) => <div key={i}>{n.verdict === 'good' ? '👍' : '👎'} {n.text}</div>)}</details>}
  </div>
}
