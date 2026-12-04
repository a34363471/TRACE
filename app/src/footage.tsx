// Jobs of 照腳本做片 (the form lives in composer.tsx).
import { useEffect, useState } from 'react'
import { api } from './api'

type Job = { id: string; title: string; style: string; status: 'uploading' | 'running' | 'error'; error: string | null; progress: string | null }

export function FootageJobs({ tick, onDone }: { tick: number; onDone: () => void }) {
  const [jobs, setJobs] = useState<Job[]>([])
  const load = () => api<Job[]>('/footage').then((l) => { setJobs((old) => { if (old.length > l.length) onDone(); return l }) }).catch(() => {})
  useEffect(() => { load() }, [tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const running = jobs.some((j) => j.status === 'running')
  useEffect(() => { if (!running) return; const t = setInterval(load, 2000); return () => clearInterval(t) }, [running]) // eslint-disable-line react-hooks/exhaustive-deps
  const retry = async (j: Job) => { const r = await api(`/footage/${encodeURIComponent(j.id)}/start`, { body: {} }); if (!r.ok) alert(r.error); load() }
  const stop = async () => { await api('/footage/stop', { body: {} }); load() }
  const remove = async (j: Job) => { if (!confirm(`要把「${j.title}」丟到資源回收筒嗎？（素材也一起）`)) return; const r = await api('/videos/' + encodeURIComponent(j.id), { method: 'DELETE' }); if (!r.ok) alert(r.error); load(); onDone() }
  return <>{jobs.map((j) => (
    <section className="deckset" key={j.id} data-job={j.id}>
      <header>
        <div><b>{j.title}</b><small>{j.style}・{j.status === 'running' ? '製作中…' : '沒有完成'}</small></div>
        {j.status === 'running' ? <button className="btn small ghost" onClick={stop}>停止</button> : <button className="link danger" onClick={() => remove(j)}>丟到回收筒</button>}
      </header>
      {j.progress && <p className="hint">{j.progress}</p>}
      {j.status === 'error' && <div className="row"><p className="err">{j.error}</p><button className="btn small" onClick={() => retry(j)}>再做一次</button></div>}
    </section>
  ))}</>
}
