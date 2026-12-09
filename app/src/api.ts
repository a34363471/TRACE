// Thin client for the local TRACE server. The x-trace header is required by the server (CSRF guard).
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch('/api' + path, {
    method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
    headers: { 'x-trace': '1', ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  })
  return res.json()
}

export async function upload(file: File, projectId?: number | null) {
  const res = await fetch('/api/refs/upload', {
    method: 'POST',
    headers: { 'x-trace': '1', 'x-filename': encodeURIComponent(file.name), ...(projectId ? { 'x-project': String(projectId) } : {}) },
    body: file,
  })
  return res.json()
}

export async function uploadDeckFile(set: string, rel: string, file: File) {
  const res = await fetch('/api/decks/upload', {
    method: 'POST',
    headers: { 'x-trace': '1', 'x-set': encodeURIComponent(set), 'x-path': encodeURIComponent(rel) },
    body: file,
  })
  return res.json()
}

export async function uploadVideo(file: File, title: string, style = '') {
  const res = await fetch('/api/videos/upload', {
    method: 'POST',
    headers: { 'x-trace': '1', 'x-title': encodeURIComponent(title), 'x-style': encodeURIComponent(style) },
    body: file,
  })
  return res.json()
}

export type Provider = { id: string; label: string; installed: boolean; version: string | null; loggedIn: boolean | null; authNote: string }
export type State = {
  settings: Record<string, string>
  today: { input: number; output: number; cacheRead: number; calls: number; total: number }
  running: { task: string; provider: string; startedAt: number } | null
  /** AI jobs waiting for their turn (one AI call at a time); behind = the job they wait for */
  waiting?: { task: string; since: number; behind: string | null }[]
  dataDir: string
  counts: { refs: number; knowledge: number; projects: number; outputs: number; texts: number; decks: number; videos: number; skills: number; tools?: number }
}
export const fmt = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('zh-TW'))

export async function uploadVoice(file: Blob, text: string, consent: boolean, cut?: { start: number; end: number }, to: { name?: string; replace?: string; primary?: boolean } = {}) {
  const res = await fetch('/api/voice', {
    method: 'POST',
    headers: { 'x-trace': '1', 'x-text': encodeURIComponent(text), ...(consent ? { 'x-consent': '1' } : {}), ...(cut ? { 'x-start': cut.start.toFixed(2), 'x-end': cut.end.toFixed(2) } : {}), 'x-name': encodeURIComponent(to.name || ''), 'x-replace': to.replace || '', 'x-primary': to.primary ? '1' : '' },
    body: file,
  })
  return res.json()
}
