// Small pill tabs used inside pages, so each page shows one kind of thing at a time instead of one long scroll.
// The last tab chosen on each page is remembered on this computer (a convenience only).
import { useState, type ReactNode } from 'react'

export type Tab = { key: string; label: string; count?: number; icon?: string }

export function useTab(page: string, first: string) {
  const [v, setV] = useState<string>(() => { try { return localStorage.getItem('tab:' + page) || first } catch { return first } })
  const set = (k: string) => { setV(k); try { localStorage.setItem('tab:' + page, k) } catch { /* private window */ } }
  return [v, set] as const
}

export function Tabs({ tabs, value, onChange, right, className = '' }: { tabs: Tab[]; value: string; onChange: (k: string) => void; right?: ReactNode; className?: string }) {
  return (
    <div className={'tabs ' + className} role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} className={'tab' + (value === t.key ? ' on' : '')} onClick={() => onChange(t.key)}>
          {t.icon && <span className="ticon">{t.icon}</span>}{t.label}{t.count != null && <em>{t.count}</em>}
        </button>
      ))}
      {right && <span className="tabsright">{right}</span>}
    </div>
  )
}
