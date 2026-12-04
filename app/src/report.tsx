// 做報告 with Word files: drop a template (same format) or a requirements document, check what was read, then write.
import { useRef, useState } from 'react'
import { api } from './api'

type Found = { headings: { level: number; text: string }[]; format: { font: string | null; sizePt: number | null; lineSpacing: number | null; marginCm: number | null }; hasHeaderFooter: boolean }
type Doc = Found & { id: string; name: string; chars: number; front?: { pages: string[]; toc: boolean; sections: number } | null }
export type WordSpec = {
  template: Doc | null; reqDoc: Doc | null
  sections: string; wordCount: string; others: string
  format: { font: string; sizePt: string; lineSpacing: string }
}
export const NO_WORD: WordSpec = { template: null, reqDoc: null, sections: '', wordCount: '', others: '', format: { font: '', sizePt: '', lineSpacing: '' } }

/** The confirmed requirements, as text added to what the AI is asked to write. */
export const wordBrief = (w: WordSpec) => [
  // the template keeps its own cover / 摘要 / 目錄 pages; the AI writes the 摘要 text and the chapters only
  w.template?.front && `樣板已經有封面${w.template.front.toc ? '和目錄' : ''}，不要寫封面、目錄。${w.template.front.pages.some((x) => /摘/.test(x)) ? '最前面寫「# 摘要」一段（300 字內），最後一行寫「關鍵字：」三到五個詞；' : ''}正文每一章用「# 」開頭，章名照下面的章節（例如「# 第一章　緒論」），小節用「## 」。`,
  w.sections.trim() && `必須有這些章節，順序照這裡（比故事骨架優先）：\n${w.sections.trim()}`,
  w.wordCount.trim() && `字數或頁數：${w.wordCount.trim()}`,
  w.others.trim() && `其他要求：\n${w.others.trim()}`,
].filter(Boolean).join('\n')

function Drop({ title, note, doc, onFile, onClear }: { title: string; note: string; doc: Doc | null; onFile: (f: File) => void; onClear: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div>
      <div className="drop" role="button" tabIndex={0} onClick={() => input.current?.click()} onKeyDown={(e) => { if (e.key === 'Enter') input.current?.click() }}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) onFile(f) }}>
        <b>{title}</b><small>{doc ? `已讀：${doc.name}` : note}</small>
        <input ref={input} type="file" accept=".docx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} />
      </div>
      {doc && <button type="button" className="link" onClick={onClear}>拿掉這份</button>}
    </div>
  )
}

export function ReportFromWord({ value: w, onChange, provider }: { value: WordSpec; onChange: (w: WordSpec) => void; provider: string }) {
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const read = async (file: File): Promise<Doc | null> => {
    setMsg(''); setBusy('正在讀檔（在這台電腦讀，不會上傳）…')
    try {
      const res = await fetch('/api/report/read', { method: 'POST', headers: { 'x-trace': '1', 'x-filename': encodeURIComponent(file.name) }, body: file })
      const r = await res.json()
      if (!r.ok) { setMsg(r.error || '讀不了這個檔案'); return null }
      return r
    } catch { setMsg('讀檔失敗，請再試一次'); return null } finally { setBusy('') }
  }
  const useTemplate = async (file: File) => {
    const d = await read(file); if (!d) return
    const f = d.format
    onChange({
      ...w, template: d,
      sections: w.sections || d.headings.map((h) => '  '.repeat(h.level - 1) + h.text).join('\n'),
      format: { font: f.font || '', sizePt: f.sizePt ? String(f.sizePt) : '', lineSpacing: f.lineSpacing ? String(f.lineSpacing) : '' },
    })
  }
  const useRequirements = async (file: File) => { const d = await read(file); if (d) onChange({ ...w, reqDoc: d }) }
  const askAI = async () => {
    const doc = w.reqDoc; if (!doc) return
    if (!confirm(`要把「${doc.name}」裡的文字交給 ${provider === 'claude' ? 'Claude（Anthropic）' : 'Codex（OpenAI）'} 整理要求嗎？\n文字會送到該公司的雲端，會用掉 1 次 AI 呼叫。`)) return
    setMsg(''); setBusy('AI 正在讀要求…')
    const r = await api('/report/requirements', { body: { id: doc.id, provider } }).catch(() => ({ ok: false, error: '沒有成功，請再試一次' }))
    setBusy('')
    if (!r.ok) return setMsg(r.error)
    const f = r.found, text = (v: unknown) => (Array.isArray(v) ? v.join('\n') : v == null ? '' : String(v))
    onChange({
      ...w, sections: text(f.sections) || w.sections, wordCount: text(f.wordCount), others: text(f.others),
      format: { font: text(f.font) || w.format.font, sizePt: text(f.sizePt) || w.format.sizePt, lineSpacing: text(f.lineSpacing) || w.format.lineSpacing },
    })
    setMsg(`讀好了，請對照原文件檢查一次。空白的欄位代表文件沒寫或不確定。${r.cut ? '文件太長，只讀了前面 2 萬字。' : ''}`)
  }
  const set = (patch: Partial<WordSpec>) => onChange({ ...w, ...patch })
  const setFormat = (k: keyof WordSpec['format'], v: string) => set({ format: { ...w.format, [k]: v } })
  const shown = w.template || w.reqDoc || wordBrief(w)
  return (
    <div className="field">用 Word 檔（可以不放）
      <div className="grid2">
        <Drop title="做成一樣的格式" note="拖入一份 Word 當樣板（.docx）" doc={w.template} onFile={useTemplate} onClear={() => set({ template: null })} />
        <Drop title="照裡面的要求做" note="拖入作業說明 Word（.docx）" doc={w.reqDoc} onFile={useRequirements} onClear={() => set({ reqDoc: null })} />
      </div>
      {busy && <p className="hint">{busy}</p>}
      {w.reqDoc && !busy && <div className="row"><button type="button" className="btn small" onClick={askAI}>請 AI 讀出要求</button><span className="hint">也可以不用 AI，自己填下面的欄位。</span></div>}
      {msg && <p className="hint">{msg}</p>}
      {shown && <>
        <b>確認要求（可以自己改）</b>
        <label className="field">章節（一行一個）<textarea rows={6} value={w.sections} onChange={(e) => set({ sections: e.target.value })} placeholder="不確定：沒有讀到章節" /></label>
        <label className="field">字數或頁數<input value={w.wordCount} onChange={(e) => set({ wordCount: e.target.value })} placeholder="不確定：沒有讀到" /></label>
        <label className="field">字型<input value={w.format.font} onChange={(e) => setFormat('font', e.target.value)} placeholder="不確定：沒有讀到" /></label>
        <div className="grid2">
          <label className="field">內文字級（pt）<input inputMode="decimal" value={w.format.sizePt} onChange={(e) => setFormat('sizePt', e.target.value)} placeholder="不確定" /></label>
          <label className="field">行距（倍）<input inputMode="decimal" value={w.format.lineSpacing} onChange={(e) => setFormat('lineSpacing', e.target.value)} placeholder="不確定" /></label>
        </div>
        <label className="field">其他要求<textarea rows={3} value={w.others} onChange={(e) => set({ others: e.target.value })} /></label>
        <p className="hint">按「先寫大綱」時，這些欄位的文字會和需求一起送給 AI；樣板檔本身不會送出。{w.template ? `下載 Word 時沿用樣板的樣式和版面${w.template.format.marginCm ? `（左右邊界約 ${w.template.format.marginCm} 公分）` : ''}，複雜排版（封面、圖片、目錄、文字方塊）不會照搬。${w.template.hasHeaderFooter ? '樣板的頁首頁尾會原樣保留，記得檢查裡面的舊文字。' : ''}` : ''}</p>
      </>}
    </div>
  )
}
