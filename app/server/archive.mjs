// Finished works kept in 我的檔案/4_做好的作品/ (made outside TRACE). Read-only: nothing is copied, moved or changed.
import fs from 'node:fs'
import { pipeline } from 'node:stream' // closes the file when the player hangs up, so Windows can move or delete it
import path from 'node:path'

const LISTED = { '.html': 'play', '.mp4': 'video', '.pptx': 'slides', '.docx': 'doc', '.pdf': 'pdf', '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.webp': 'image', '.md': 'text', '.txt': 'text', '.wav': 'music', '.mp3': 'music', '.m4a': 'music' }
const SKIP_DIRS = new Set(['assets', 'node_modules', 'design-demos'])
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.mp4': 'video/mp4', '.pdf': 'application/pdf', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }

function filesIn(dir, rel = [], depth = 0) {
  let entries = []; try { entries = fs.readdirSync(path.join(dir, ...rel), { withFileTypes: true }) } catch { return [] }
  return entries.flatMap((e) => {
    if (e.name.startsWith('.') || e.name.startsWith('~$') || e.name === '製作提示詞.md') return [] // a film's recipe is downloaded from its film, not listed as a file
    if (e.isDirectory()) return depth < 2 && !SKIP_DIRS.has(e.name) ? filesIn(dir, [...rel, e.name], depth + 1) : []
    const kind = LISTED[path.extname(e.name).toLowerCase()]
    if (!kind) return []
    const s = fs.statSync(path.join(dir, ...rel, e.name))
    return [{ path: [...rel, e.name].join('/'), name: e.name, kind, size: s.size, changed: s.mtime.toISOString() }]
  })
}

export function archiveList(dir) {
  const groups = new Map()
  for (const f of filesIn(dir)) {
    const parts = f.path.split('/'), group = parts.length > 1 ? parts.slice(0, -1).join(' / ') : '其他'
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push(f)
  }
  const newest = (files) => files.reduce((a, f) => (f.changed > a ? f.changed : a), '')
  // the cover the user picked for a set (kept in <folder>/assets/, which is not listed)
  const coverOf = (name, files) => {
    let pick = ''
    try { pick = fs.readFileSync(path.join(dir, ...name.split(' / '), 'assets', '封面.txt'), 'utf8').trim() } catch { return '' }
    return files.find((f) => f.name === pick)?.path || ''
  }
  return { found: fs.existsSync(dir), dir, groups: [...groups].map(([name, files]) => ({ name, files, cover: coverOf(name, files) })).sort((a, b) => newest(b.files).localeCompare(newest(a.files))) }
}

// GET /archive/<path inside 成果>
export function serveArchive(dir, req, res, url) {
  const parts = url.pathname.split('/').slice(2).map((x) => decodeURIComponent(x))
  const f = path.resolve(dir, ...parts), ext = path.extname(f).toLowerCase()
  if (!f.startsWith(path.resolve(dir) + path.sep) || !TYPES[ext] || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found') }
  const size = fs.statSync(f).size, range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '')
  const head = { 'Content-Type': TYPES[ext], 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' }
  if (ext === '.html' || ext === '.svg') head['Content-Security-Policy'] = 'sandbox allow-scripts' // a page from disk must not reach the app
  if (ext === '.pptx' || ext === '.docx' || url.searchParams.has('download')) head['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(f))}`
  if (range && size) {
    const start = range[1] ? Number(range[1]) : 0, end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end() }
    res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 })
    return pipeline(fs.createReadStream(f, { start, end }), res, () => {})
  }
  res.writeHead(200, { ...head, 'Content-Length': size }); return pipeline(fs.createReadStream(f), res, () => {})
}
