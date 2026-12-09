// 「排隊中」: TRACE makes one AI call at a time, so a second job waits (up to 10 minutes) instead of failing.
// While a screen is busy, this line says it is waiting and for what, so the wait does not look like a freeze.
import { useEffect, useState } from 'react'
import { api, type State } from './api'

/** Shown while `on` is true. Polls /api/state every 2 s (no AI call) and names the job this one waits for. */
export function QueueNote({ on, match }: { on: boolean; match: RegExp }) {
  const [w, setW] = useState<{ task: string; behind: string | null } | null>(null)
  useEffect(() => {
    if (!on) { setW(null); return }
    let live = true
    const tick = () => api<State>('/state').then((s) => { if (live) setW((s.waiting || []).find((x) => match.test(x.task)) || null) }).catch(() => {})
    tick(); const t = setInterval(tick, 2000)
    return () => { live = false; clearInterval(t) }
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!on || !w) return null
  return <p className="queue-note">⏳ 排隊中：在等前一件「{w.behind || '另一件 AI 工作'}」做完，輪到就會自己開始（最多等 10 分鐘），不用重按。</p>
}
