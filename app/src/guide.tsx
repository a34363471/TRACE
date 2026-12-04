// 使用說明: a small help site inside TRACE. Each chapter shows, live, whether this computer is ready for it.
import { useEffect, useState } from 'react'
import { api } from './api'
import { CHAPTERS as ZH } from './guide-content'
import GUIDE_EN from './i18n/guide.en.json'
import { useLang } from './i18n'

type Feature = { name: string; ok: boolean; why: string }

function Md({ text }: { text: string }) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const inline = (s: string) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
  let html = '', list = ''
  const flush = () => { if (list) { html += `</${list}>`; list = '' } }
  for (const l of text.trim().split('\n')) {
    const ul = /^- (.*)/.exec(l), ol = /^\d+\. (.*)/.exec(l)
    if (ul || ol) { const t = ul ? 'ul' : 'ol'; if (list !== t) { flush(); html += `<${t}>`; list = t } html += `<li>${inline((ul || ol)![1])}</li>`; continue }
    flush()
    if (l.startsWith('## ')) html += `<h4>${inline(l.slice(3))}</h4>`
    else if (l.trim()) html += `<p>${inline(l)}</p>`
  }
  flush()
  return <div className="gtext" data-noi18n dangerouslySetInnerHTML={{ __html: html }} />
}

export function Guide({ start }: { start?: string }) {
  const lang = useLang()
  const CHAPTERS = lang === 'en' ? ZH.map((c) => ({ ...c, ...((GUIDE_EN as Record<string, { title: string; body: string }>)[c.id] || {}) })) : ZH
  const [at, setAt] = useState(() => Math.max(0, CHAPTERS.findIndex((c) => c.id === start)))
  const [env, setEnv] = useState<Feature[] | null>(null)
  useEffect(() => { api('/env').then((e) => setEnv(e.features)).catch(() => setEnv([])) }, [])
  const ch = CHAPTERS[at]
  const checks = (ch.check || []).map((n) => env?.find((f) => f.name === n)).filter(Boolean) as Feature[]
  return (
    <div className="guide-site">
      <nav className="gnav">{CHAPTERS.map((c, i) => (
        <button key={c.id} className={i === at ? 'on' : ''} onClick={() => setAt(i)}><span>{c.icon}</span>{c.title}</button>
      ))}</nav>
      <article className="gpage" key={ch.id}>
        <h3><span className="gicon">{ch.icon}</span>{ch.title}</h3>
        {ch.check && <div className="gcheck">
          <b>這台電腦：</b>
          {env === null ? <span className="hint">檢查中…</span> : checks.map((f) => (
            <span key={f.name} className={'chip ' + (f.ok ? 'ok' : 'unk')} title={f.why}>{f.ok ? '✓' : '✗'} {f.name}{!f.ok && f.why ? `（${f.why}）` : ''}</span>
          ))}
        </div>}
        <Md text={ch.body} />
        <div className="gfoot">
          <button className="btn small ghost" disabled={at === 0} onClick={() => setAt(at - 1)}>← {at > 0 ? CHAPTERS[at - 1].title : ''}</button>
          <button className="btn small" disabled={at === CHAPTERS.length - 1} onClick={() => setAt(at + 1)}>{at < CHAPTERS.length - 1 ? CHAPTERS[at + 1].title : ''} →</button>
        </div>
      </article>
    </div>
  )
}
