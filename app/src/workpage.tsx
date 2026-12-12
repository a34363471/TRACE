// 作品頁: one page per finished work, in the look of the storyboard preview (a frame or number per step, the technique
// as a tag, the prompt printed on a card). Only what TRACE really recorded is shown; a missing record says so.
import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { api } from './api'
import { WorkLearn } from './techlib'
import { downloadText, recipeMarkdown } from './anim'
import type { Board } from './anim'
import type { ToolWork } from './gallery'
import type { DeckSet } from './decks'
import './workpage.css'

export type WorkStep = { key: string; no: string; title: string; text?: string; sub?: string; time?: string; tags?: string[]; frame?: string }
export type WorkPrompt = { label: string; text: string; note?: string }
type Fact = [string, string]

export function WorkPage({ title, chips, media, note, steps, extra, prompts, facts, emptySteps }: {
  title: string; chips: string[]; media?: ReactNode; note?: string; steps: WorkStep[]; extra?: ReactNode; prompts: WorkPrompt[]; facts: Fact[]; emptySteps?: string
}) {
  return <article className="wp">
    <header className="wp-head"><h3>{title}</h3>
      <div className="wp-chips">{chips.filter(Boolean).map((c) => <span key={c}>{c}</span>)}</div></header>
    {media && <div className="wp-media">{media}</div>}
    {note && <p className="wp-note">{note}</p>}
    {steps.length > 0
      ? <section className="wp-section"><h4>怎麼做的<small>（{steps.length} 步）</small></h4>
        <ol className="wp-steps">{steps.map((s, i) => <li key={s.key} className="wp-step">
          {s.frame ? <img className="wp-thumb" src={s.frame} alt="" loading="lazy" /> : <span className="wp-num">{s.no || i + 1}</span>}
          <div className="wp-body">
            <div className="wp-top"><b>{s.title}</b>{s.time && <small>{s.time}</small>}</div>
            {s.tags && s.tags.length > 0 && <div className="wp-tags">{s.tags.map((t) => <span key={t}>{t}</span>)}</div>}
            {s.text && <p>{s.text}</p>}
            {s.sub && <p className="wp-sub">{s.sub}</p>}
          </div>
        </li>)}</ol></section>
      : emptySteps && <p className="wp-note">{emptySteps}</p>}
    {extra}
    {prompts.length > 0 && <section className="wp-section"><h4>提示詞</h4>
      {prompts.map((p) => <Fragment key={p.label}>
        <div className="wp-prompt"><b>{p.label}</b>{p.note && <small>{p.note}</small>}<pre>{p.text}</pre></div>
      </Fragment>)}</section>}
    {facts.length > 0 && <section className="wp-section"><h4>設定</h4>
      <dl className="wp-facts">{facts.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl></section>}
  </article>
}

const when = (at: string) => (at ? at.slice(0, 16).replace('T', ' ') : '沒有記錄')
const secs = (n?: number | null) => (n ? `${n} 秒` : '沒有記錄')
const toolFile = (j: ToolWork, name?: string) => `/tools/${encodeURIComponent(j.id)}/${name || j.file}`

/** A made animation film: its storyboard, one card per shot. A pasted prompt (older film) has no shots and says so. */
export function FilmWork({ b, minutes }: { b: Board; minutes?: number }) {
  const shots = b.shots.length
  return <WorkPage
    title={b.title}
    chips={[b.seconds ? `${b.seconds} 秒` : '', shots ? `${shots} 個鏡頭` : '', `做出時間 ${when(b.at)}`, minutes ? `花了 ${minutes} 分鐘` : '']}
    note={b.manual ? '這部是你貼上來的製作提示詞。當初沒有記下分鏡表，所以只能看提示詞。' : undefined}
    steps={b.shots.map((s) => ({ key: s.id, no: s.id, title: `鏡頭 ${s.id}`, text: s.event, sub: `感覺：${s.feeling}`, time: `${s.seconds} 秒`, tags: [s.camera] }))}
    prompts={[{ label: '製作提示詞', note: '貼給 Claude Code，照它一個鏡頭一個鏡頭畫。', text: b.prompt }]}
    facts={[
      ...(b.idea ? [['原來的點子', b.idea] as Fact] : []),
      ...(b.logline ? [['故事', b.logline] as Fact] : []),
      ...(b.world ? [['場景與色調', b.world] as Fact] : []),
      ...(b.motif ? [['重複元素', b.motif] as Fact] : []),
    ]}
    emptySteps={b.manual ? undefined : '這部片的分鏡沒有記下鏡頭。'}
    extra={<div className="wp-actions"><button type="button" className="btn small ghost" onClick={() => downloadText(`${b.title}_製作提示詞.md`, recipeMarkdown(b))}>下載製作提示詞（.md）</button></div>}
  />
}

/** A made piece of background music: the description it was made from, and the model that made it on this PC. */
export function MusicWork({ j }: { j: ToolWork }) {
  const b = j.brief
  return <WorkPage
    title={b.prompt || '配樂'}
    chips={[b.seconds ? `${b.seconds} 秒` : '', `做出時間 ${when(j.at)}`, j.seconds ? `花了 ${j.seconds} 秒` : '']}
    media={<audio controls preload="metadata" src={toolFile(j)} />}
    steps={[
      { key: 'p', no: '1', title: '寫下描述', text: b.prompt || '沒有記錄' },
      { key: 'g', no: '2', title: 'AI 作曲', text: `在這台電腦用 ACE-Step 1.5 做出 ${secs(b.seconds)} 的純音樂，沒有歌詞。`, time: j.seconds ? `花了 ${j.seconds} 秒` : undefined, tags: ['ACE-Step 1.5', '這台電腦'] },
      { key: 'f', no: '3', title: j.file?.endsWith('.mp3') ? '轉成 MP3' : '保留成 WAV', text: `檔案：${j.file || '沒有記錄'}` },
    ]}
    prompts={b.prompt ? [{ label: '配樂的描述（提示詞）', text: b.prompt }] : []}
    facts={[['長度', secs(b.seconds)], ['做出時間', when(j.at)], ['檔案', j.file || '沒有記錄']]}
  />
}

/** A made picture (or a set of pictures): each one with its seed, so the same picture can be drawn again on purpose. */
export function ImageWork({ j }: { j: ToolWork }) {
  const b = j.brief
  const names = (j.files?.length ? j.files : [j.file]).filter(Boolean) as string[]
  const seeds = j.seeds || []
  const size = ({ square: '方形 1:1', wide: '橫的 16:9', tall: '直的 9:16' } as Record<string, string>)[b.size || 'square'] || b.size || ''
  const editing = (b.inputs?.length || 0) > 0
  return <WorkPage
    title={b.prompt || '圖片'}
    chips={[size, `${names.length} 張`, editing ? `改圖（用了 ${b.inputs!.length} 張原圖）` : '從一句話畫的', `做出時間 ${when(j.at)}`]}
    media={<img src={toolFile(j)} alt={b.prompt || '圖片'} />}
    steps={names.map((n, i) => ({ key: n, no: String(i + 1), title: names.length > 1 ? `第 ${i + 1} 張` : '這張', frame: toolFile(j, n),
      tags: [seeds[i] !== undefined ? `seed ${seeds[i]}` : 'seed 沒有記錄', size].filter(Boolean) }))}
    prompts={b.prompt ? [{ label: editing ? '改圖的文字指示' : '提示詞', note: editing ? '原圖沒有留下，只能看到這段指示。' : undefined, text: b.prompt }] : []}
    facts={[['尺寸', size || '沒有記錄'], ['張數', String(names.length)], ['做出時間', when(j.at)], ['seed', seeds.length ? seeds.join('、') : '沒有記錄（舊的圖）']]}
  />
}

/** A recorded voice line: the sentence, the voice it was said in, and how clear the best of the three takes was. */
export function SpeakWork({ j }: { j: ToolWork }) {
  const b = j.brief
  return <WorkPage
    title={b.text || '唸好的句子'}
    chips={[b.voiceName ? `用「${b.voiceName}」的聲音` : '聲音沒有記錄', `做出時間 ${when(j.at)}`, j.seconds ? `花了 ${j.seconds} 秒` : '']}
    media={<audio controls preload="metadata" src={toolFile(j)} />}
    steps={[
      { key: 't', no: '1', title: '寫要唸的句子', text: b.text || '沒有記錄' },
      { key: 'v', no: '2', title: '用你錄的聲音唸三次', text: `用「${b.voiceName || '沒有記錄'}」的聲音，每次都唸一遍，第一次要載入聲音模型。`, tags: ['Qwen3-TTS', '這台電腦'] },
      { key: 'p', no: '3', title: '用語音辨識挑最清楚的一次', text: j.heard ? `辨識聽到的字：${j.heard}` : '這次沒有語音辨識的結果。', tags: j.match != null ? [`符合 ${Math.round(j.match * 100)}%`] : [] },
    ]}
    prompts={[]}
    facts={[['要唸的字', b.text || '沒有記錄'], ['聲音', b.voiceName || '沒有記錄'], ['做出時間', when(j.at)]]}
  />
}

// the page layouts and pace the deck engine uses, in words a user understands (they were shown as cover, tree, snappy…)
const LAYOUT_ZH: Record<string, string> = { cover: '封面', statement: '一句重點', quote: '引言', photo: '照片', closing: '結尾', bars: '長條圖', dots: '比例點陣', pillars: '並列重點', timeline: '時間軸', kpis: '大數字', list: '條列', agenda: '目錄', table: '表格', gantt: '甘特圖', tree: '架構圖', cards: '卡片' }
const PACE_ZH: Record<string, string> = { slow: '停久一點', snappy: '快速帶過' }
/** A made deck: what was asked for, each page in order with its layout, and the prompt to make one like it. */
export function DeckWork({ d }: { d: DeckSet }) {
  const b = (d.brief || {}) as { topic?: string; audience?: string; purpose?: string; must?: string; pages?: number }
  const pages = d.pages || []
  const dir = d.dirs.find((x) => x.id === d.picked)
  const asked = [b.topic && `主題：${b.topic}`, b.audience && `給誰看：${b.audience}`, b.purpose && `目的：${b.purpose}`, b.pages && (pages.length && pages.length !== b.pages ? `頁數：要求 ${b.pages} 頁，實際做出 ${pages.length} 頁` : `頁數：${b.pages}`), b.must && `一定要放的內容：\n${b.must}`].filter(Boolean).join('\n')
  return <WorkPage
    title={d.title}
    chips={[d.recipe?.styleName || dir?.styleName || '', pages.length ? (b.pages && pages.length !== b.pages ? `要求 ${b.pages} 頁・實際 ${pages.length} 頁` : `${pages.length} 頁`) : '', d.addedAt ? `做出時間 ${when(d.addedAt)}` : '', d.usage?.calls ? `呼叫 AI ${d.usage.calls} 次` : '']}
    note={!pages.length ? '這份簡報是放進來的，TRACE 沒有它的大綱和設定。手上有的話，可以在下面補上。' : b.pages && pages.length !== b.pages ? `頁數和要求不一樣：你要求 ${b.pages} 頁，AI 實際做出 ${pages.length} 頁（AI 沒有完全照頁數寫）。想要剛好的頁數，可以重做一次，或在 PowerPoint 裡刪掉或合併幾頁。` : undefined}
    steps={pages.map((p, i) => ({ key: String(i), no: String(i + 1), title: p.title, text: p.text || undefined, sub: p.note || undefined, tags: [LAYOUT_ZH[p.layout] || p.layout, PACE_ZH[p.pace] || ''].filter(Boolean) }))}
    prompts={[
      ...(asked ? [{ label: '當初填的需求', note: 'TRACE 把這些交給 AI 寫每一頁。', text: asked }] : []),
      ...(d.recipe ? [{ label: '做一樣的簡報用的提示詞', text: d.recipe.text }] : []),
    ]}
    facts={[]}
  />
}

const ACT: Record<string, string> = { big: '大字', pills: '標籤', cards: '卡片', steps: '步驟', checklist: '清單', counter: '數字', compare: '對比', typing: '打字', chapter: '章節', window: '視窗', bars: '長條', end: '收尾' }
const STYLE: Record<string, string> = { stage: '舞台教學片（橫式）', promo: '節拍宣傳片（直式）', news: '直式資訊片', host: '主持人短片' }
const EDIT_MODE: Record<string, string> = { talk: '講話／螢幕錄影', game: '遊戲擊殺卡點', vlog: '生活片配音樂' }
const EDIT_HOW: Record<string, string> = { talk: '去掉停頓和口頭禪（嗯、呃…），只留講話的部分。', game: '每個擊殺對在音樂的重拍上，擊殺前後留一點反應。', vlog: '把素材配上音樂剪在一起。' }
const MUSIC: Record<string, string> = { own: '你放進來的配樂', ai: 'AI 作曲（ACE-Step 1.5，這台電腦）', synth: '程式合成的配樂（這台電腦）', none: '沒有配樂' }
const plain = (t: unknown) => String(t ?? '').replace(/[{}]/g, '')

/** What one line puts on screen, in words (from the script TRACE wrote for it). */
function onScreen(a: any): string {
  if (!a) return ''
  switch (a.type) {
    case 'big': return [a.text, a.sub].filter(Boolean).map(plain).join('　')
    case 'pills': return (a.items || []).join(' · ')
    case 'cards': return (a.items || []).map((x: any) => x.title).join(' / ')
    case 'steps': return (a.items || []).join(' → ')
    case 'checklist': return (a.items || []).join('；')
    case 'counter': return `${a.prefix || ''}${a.to}${a.suffix || ''}（${a.label || ''}）${a.source ? `　來源：${a.source}` : ''}`
    case 'compare': return `以前：${a.bad}　現在：${a.good}`
    case 'typing': return `${a.label}：${a.text}`
    case 'chapter': return plain(a.text2 || a.text)
    case 'window': return `${a.label}：${(a.items || []).join('、')}`
    case 'bars': return (a.items || []).map((x: any) => `${x.label} ${x.value}${a.unit || ''}`).join('、')
    case 'end': return [a.title, a.sub].filter(Boolean).join('　')
    default: return ''
  }
}

type VideoWorkData = { ok: boolean; error?: string; id: string; title: string; style: string; source: string; addedAt: string; duration: number | null
  brief: { topic?: string; audience?: string; facts?: string; style?: string; seconds?: number } | null; voice: { use?: boolean; why?: string } | null
  script: any; stills: string[]
  edit: { opts: any; clips: string[]; kills: number | null; calls: number } | null }

/** A made video: a 做影片 result (its script line by line, what each line showed, check stills, the brief) or a 剪片 result
 *  (the clips, the cut style, the music and the AI calls it was made with). */
export function VideoWork({ id, src, fallbackTitle }: { id: string; src: string; fallbackTitle: string }) {
  const [d, setD] = useState<VideoWorkData | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    api<VideoWorkData>(`/videos/${encodeURIComponent(id)}/work`).then((r) => (r.ok ? setD(r) : setErr(r.error || '沒有記錄。'))).catch(() => setErr('讀不到這支影片的記錄。'))
  }, [id])
  if (err) return <p className="hint">{err}</p>
  if (!d) return <p className="hint">讀取中…</p>
  const media = <video controls preload="metadata" src={src} />
  if (d.edit) return <EditWork id={id} d={d} media={media} fallbackTitle={fallbackTitle} />
  const sc = d.script
  const rows: any[] = sc?.lines || sc?.sections || []
  const isPromo = !!sc?.sections
  const steps: WorkStep[] = rows.map((r, i) => ({
    key: String(i), no: String(i + 1),
    title: plain(r.zh || r.say || `第 ${i + 1} 段`),
    text: isPromo ? undefined : r.say ? `旁白：${r.say}` : undefined,
    sub: onScreen(r.act) || undefined,
    time: isPromo && r.bars ? `${r.bars} 小節` : undefined,
    tags: [ACT[r.act?.type] || r.act?.type].filter(Boolean),
  }))
  const b = d.brief
  const prompts: WorkPrompt[] = b ? [{ label: '送給 AI 的內容', note: '做這支影片時，TRACE 把下面這些交給 AI 寫逐句稿。', text: [
    `主題：${b.topic || '（沒有記錄）'}`,
    b.audience ? `給誰看：${b.audience}` : '',
    b.facts ? `使用者提供的事實和數字：\n${b.facts}` : '使用者沒有提供數字。',
    b.seconds ? `大約長度：${b.seconds} 秒` : '',
  ].filter(Boolean).join('\n') }] : []
  return <WorkPage
    title={sc?.title || d.title || fallbackTitle}
    chips={[STYLE[b?.style || ''] || d.style || '', d.duration ? `${Math.round(d.duration)} 秒` : '', d.source === 'generated' ? 'TRACE 產生' : '放進來的影片', `做出時間 ${when(d.addedAt)}`]}
    media={media}
    note={!b ? '這支影片是舊版做的或是放進來的，沒有記下當時的設定和逐句稿，所以只能看成品。' : undefined}
    steps={steps}
    emptySteps={!sc && b ? '逐句稿沒有留下來。' : undefined}
    extra={<>{b && <WorkLearn id={id} />}{d.stills.length > 0 && <section className="wp-section"><h4>畫面截圖<small>（做的時候拍下來檢查用，不是每一步的對應）</small></h4>
      <div className="wp-stills">{d.stills.map((s) => <img key={s} src={s} alt="" loading="lazy" />)}</div></section>}</>}
    prompts={prompts}
    facts={[
      ...(b?.style ? [['風格', STYLE[b.style] || b.style] as Fact] : []),
      ...(d.voice ? [['旁白', d.voice.use ? '用你錄的聲音' : `不用旁白${d.voice.why ? `（${d.voice.why}）` : ''}`] as Fact] : []),
      ...(sc ? [['畫面段數', `${rows.length} ${isPromo ? '段' : '句'}`] as Fact] : []),
    ]}
  />
}

/** A 剪片 result, from what its job recorded: the clips, the cut style, the music and any AI picks. */
function EditWork({ id, d, media, fallbackTitle }: { id: string; d: VideoWorkData; media: ReactNode; fallbackTitle: string }) {
  const e = d.edit!, o = e.opts || {}
  const mode = EDIT_MODE[o.mode] || o.mode || '沒有記錄'
  const music = MUSIC[o.music] || (o.music ? o.music : '沒有記錄')
  // steps are numbered by position (no = '' means the number is the position)
  const steps: WorkStep[] = [
    { key: 'clips', no: '', title: '放進素材', text: e.clips.length ? e.clips.join('、') : '沒有記錄', time: `${e.clips.length} 段` },
    { key: 'mode', no: '', title: `剪的方式：${mode}`, text: EDIT_HOW[o.mode] || undefined, tags: [mode] },
    ...(o.mode === 'game' && e.kills !== null ? [{ key: 'kills', no: '', title: '你確認擊殺的時間', text: `確認了 ${e.kills} 個擊殺，每一個都對在音樂的重拍上。`, tags: ['你確認'] }] : []),
    ...(o.aiPick ? [{ key: 'ai', no: '', title: 'AI 幫忙挑段落', text: `用 ${o.provider === 'codex' ? 'Codex（OpenAI）' : 'Claude（Anthropic）'} 挑段落，這次呼叫了 ${e.calls} 次。`, tags: ['AI'] }] : []),
    { key: 'music', no: '', title: '配樂', text: music },
    { key: 'mp4', no: '', title: '剪成 MP4', text: d.duration ? `成片約 ${Math.round(d.duration)} 秒，在成果展示的影片裡。` : '成片在成果展示的影片裡。' },
  ]
  const prompts: WorkPrompt[] = o.music === 'ai' ? [{ label: 'AI 配樂的描述（英文）', note: o.musicCaption ? '你自己寫的描述。' : '沒有自己寫，用內建的風格：' + (o.musicStyle || '內建'), text: o.musicCaption || `內建風格：${o.musicStyle || '（沒有記錄）'}` }] : []
  return <WorkPage
    title={d.title || fallbackTitle}
    chips={[mode, o.style ? `風格：${o.style}` : '', `素材 ${e.clips.length} 段`, d.duration ? `${Math.round(d.duration)} 秒` : '', `做出時間 ${when(d.addedAt)}`]}
    media={media}
    steps={steps}
    prompts={prompts}
    extra={<WorkLearn id={id} />}
    facts={[['剪法', mode], ['配樂', music], ['AI 挑段落', o.aiPick ? `是（${o.provider === 'codex' ? 'Codex' : 'Claude'}）` : '否'], ['素材', e.clips.length ? e.clips.join('、') : '沒有記錄']]}
  />
}

