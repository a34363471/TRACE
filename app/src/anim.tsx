// 動畫片 is one of the cuts in 做影片: the story idea typed in step 1 becomes a screenplay and storyboard (1 AI call)
// to read first; 畫成動畫 then has Claude draw it with the ClaudeAnimationBase engine. This file holds the storyboard
// list shown under the composer; writing the storyboard starts from the composer (writeStoryboard).
import { useEffect, useState } from 'react'
import { api } from './api'
import { HowButton } from './worknotes'
import { FilmWork } from './workpage'

type Shot = { id: string; seconds: number; camera: string; event: string; feeling: string }
type Film = { status: 'running' | 'ready' | 'error'; step?: string; file?: string; error?: string; minutes?: number; note?: string; at?: string }
export type Board = { id: string; idea: string; seconds: number | null; at: string; title: string; logline: string; world: string; motif: string; shots: Shot[]; prompt: string; film?: Film; manual?: boolean }
export type AnimInfo = { engine: boolean; drawing: string | null; example: string | null; boards: Board[] }

export const archiveSrc = (rel: string) => `/archive/${rel.split('/').map(encodeURIComponent).join('/')}`
export const writeStoryboard = (idea: string, seconds: number, provider?: string) => api('/animation/storyboard', { body: { idea, seconds, provider } })

/** Everything needed to make the same film again, as one Markdown file: the original idea, the storyboard and the production prompt. */
export function recipeMarkdown(b: Board): string {
  const shots = b.shots.map((s) => `| ${s.id} | ${s.seconds} | ${s.camera} | ${String(s.event).replace(/\|/g, '｜')} | ${s.feeling} |`)
  return [
    `# ${b.title}：製作提示詞`, '',
    `做出時間：${b.at.slice(0, 16).replace('T', ' ')}　長度：${b.seconds ? `${b.seconds} 秒` : '未記錄'}　鏡頭數：${b.shots.length || '未記錄'}`, '',
    '## 原來的點子', '', b.idea || '（這份分鏡沒有記下原本的點子）', '',
    '## 故事', '', b.logline, '', `場景：${b.world}`, `重複元素：${b.motif}`, '',
    '## 鏡頭', '', '| 鏡頭 | 秒數 | 鏡頭運動 | 內容 | 感覺 |', '|---|---|---|---|---|', ...shots, '',
    '## 製作指令（貼給 Claude Code，照它做）', '', '```', b.prompt, '```', '',
  ].join('\n')
}
export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click()
  URL.revokeObjectURL(url)
}

export function AnimBoards({ say, tick }: { say: (t: string) => void; tick: number }) {
  const [data, setData] = useState<AnimInfo | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const load = () => api<AnimInfo>('/animation').then(setData).catch(() => {})
  useEffect(() => { load() }, [tick])
  useEffect(() => { if (!data?.drawing) return; const t = setInterval(load, 8000); return () => clearInterval(t) }, [data?.drawing]) // eslint-disable-line react-hooks/exhaustive-deps
  const draw = async (b: Board) => {
    if (!confirm(`要請 Claude 把「${b.title}」畫成動畫嗎？\n\n・大約 30～90 分鐘，會用掉不少 Claude 額度（用量會記在帳本）。\n・Claude 只能在這支動畫自己的資料夾裡寫檔案、執行畫圖程式，不能動你其他檔案、不能上網。\n・畫的時候可以繼續用 TRACE 做別的事，隨時可以按「停止」。`)) return
    const r = await api('/animation/' + encodeURIComponent(b.id) + '/film', { body: {} })
    if (!r.ok) return setErr(r.error)
    setErr(null); say('交給 Claude 一個鏡頭一個鏡頭畫囉，好了我會放在這裡～'); load()
  }
  const stop = async () => { if (!confirm('要停止畫這支動畫嗎？已經用掉的額度不會退回。')) return; await api('/animation/stop', { body: {} }); load() }
  // 「先寫劇本」 again: the same idea and length go back to Claude/Codex for a new script and storyboard (the old one stays)
  const rewrite = async (b: Board) => {
    if (!b.idea) return setErr('這份分鏡沒有記下原本的點子，沒辦法照原來的點子重寫。')
    if (!confirm(`要照「${b.title}」的點子（${b.seconds} 秒）重新寫一次劇本和分鏡嗎？\n\n・會用掉 1 次 AI 額度（用量記在帳本）。\n・新的是另一份，這份會保留。`)) return
    const r = await writeStoryboard(b.idea, b.seconds ?? 45)
    if (!r.ok) return setErr(r.error)
    setErr(null); say('新的劇本和分鏡寫好了，放在下面～'); load()
  }
  const remove = async (b: Board) => { if (!confirm(`要把「${b.title}」的分鏡丟到資源回收筒嗎？`)) return; await api('/animation/' + encodeURIComponent(b.id), { method: 'DELETE' }); load() }
  if (!data?.boards.length) return null
  return (
    <div className="anim">
      <h4 className="sec">動畫片的分鏡<small>（{data.boards.length}）</small></h4>
      {err && <p className="err">{err}</p>}
      {data.boards.map((b) => (
        <section key={b.id} className="gcard">
          <div className="row wrap"><b>{b.title}</b><small className="hint">{b.manual ? '你貼上來的提示詞（沒有分鏡表）' : `${b.seconds} 秒・${b.shots.length} 個鏡頭`}・{b.at.slice(5, 16).replace('T', ' ')}</small></div>
          <p>{b.logline}</p>
          <p className="hint">場景：{b.world}　重複元素：{b.motif}</p>
          <ol className="shots">{b.shots.map((s) => <li key={s.id}><b>鏡頭 {s.id}</b><small>{s.seconds} 秒・{s.camera}・{s.feeling}</small><span>{s.event}</span></li>)}</ol>
          <details><summary className="link">製作指令（貼給 Claude Code 就能照做）</summary>
            <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 13, lineHeight: 1.7, userSelect: 'text', maxHeight: 360, overflow: 'auto', background: '#0a0f1c', color: '#e3e9f7', borderRadius: 10, padding: '10px 12px' }}>{b.prompt}</pre></details>
          {b.film?.status === 'running' && <div className="row"><span className="busy"><span className="dots"><i /><i /><i /></span>{b.film.step}</span><button className="link danger" onClick={stop}>停止</button></div>}
          {b.film?.status === 'error' && <p className="err">沒有畫完：{b.film.error}</p>}
          {b.film?.status === 'ready' && b.film.file && <>
            <p className="hint">花了 {b.film.minutes} 分鐘。也放在「我的檔案／4_做好的作品」，成果展示看得到。{b.film.note}</p>
          </>}
          {b.manual ? null : data.engine
            ? b.film?.status !== 'running' && <div className="row"><button className="btn" onClick={() => draw(b)} disabled={!!data.drawing}>{b.film?.status === 'ready' ? '再畫一次' : '畫成動畫'}</button><span className="hint">{data.drawing ? '另一支動畫還在畫，畫完才能畫下一支' : '這一步固定用 Claude（Codex 還不支援）：照分鏡一個鏡頭一個鏡頭畫，約 30～90 分鐘'}</span></div>
            : <p className="hint">這台電腦沒有動畫引擎 ClaudeAnimationBase，TRACE 不能自己畫。可以把下面的製作指令貼給 Claude Code（它會先問你要不要裝引擎）。</p>}
          <div className="row wrap"><HowButton k={b.film?.file ? 'file:' + b.film.file : 'tool:anim-' + b.id} title={b.title}><FilmWork b={b} /></HowButton><button className="btn small ghost" onClick={() => downloadText(`${b.title}_製作提示詞.md`, recipeMarkdown(b))}>下載製作提示詞</button>{!b.manual && <button className="btn small ghost" onClick={() => rewrite(b)}>照原來的點子重寫劇本和分鏡</button>}<button className="link danger" onClick={() => remove(b)}>丟到回收筒</button></div>
        </section>
      ))}
    </div>
  )
}
