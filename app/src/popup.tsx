// One thing opened on top of the page (a picture and what can be done with it). Esc or 關閉 shuts only this.
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './workpage.css'

export function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.how-box:not(.pop)')) { e.stopPropagation(); onClose() } }
    addEventListener('keydown', esc, true); return () => removeEventListener('keydown', esc, true)
  }, [onClose])
  return createPortal(<div className="how-back pop-back" onClick={onClose}>
    <div className="how-box pop" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
      <header><b>{title}</b><button type="button" className="btn small ghost" onClick={onClose}>關閉</button></header>
      <div className="how-body">{children}</div>
    </div>
  </div>, document.body)
}
