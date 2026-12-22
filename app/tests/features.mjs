// The features regression.mjs and ui.mjs do not cover: decks, videos, learned styles, editing jobs, accounts,
// moving house (backup), skill book, models, this-computer check, Word export, path safety, shutdown.
// No AI calls. Same rule as the other suites: only against a separate test server + data folder.
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import JSZip from 'jszip'
import { DatabaseSync } from 'node:sqlite'
import { spawnSync } from 'node:child_process'

if (!process.env.TRACE_DATA_DIR || !process.env.TRACE_PORT || process.env.TRACE_PORT === '5320') {
  console.error('拒絕執行：請用測試資料夾啟動另一個 TRACE，並設定 TRACE_PORT 和 TRACE_DATA_DIR。')
  process.exit(2)
}
const DATA = process.env.TRACE_DATA_DIR
const PORT = Number(process.env.TRACE_PORT)
const B = 'http://127.0.0.1:' + PORT
const results = []
const ok = (name, cond, extra = '') => results.push([cond ? 'PASS' : 'FAIL', name, extra])
const call = async (p, method = 'GET', body, headers = {}) => {
  const r = await fetch(B + p, { method, headers: { 'x-trace': '1', ...headers }, body: body === undefined || Buffer.isBuffer(body) ? body : JSON.stringify(body) })
  return r.json()
}
const enc = encodeURIComponent
// a raw request keeps "..%2F" as typed (fetch would tidy the path before sending it)
const raw = (p) => new Promise((res) => {
  http.get({ host: '127.0.0.1', port: PORT, path: p }, (r) => { const c = []; r.on('data', (d) => c.push(d)); r.on('end', () => res({ status: r.statusCode, body: Buffer.concat(c).toString('utf8') })) }).on('error', () => res({ status: 0, body: '' }))
})

// decks: upload a direction preview, list, serve sandboxed, validation, recycle
const up = (set, file, text) => call('/api/decks/upload', 'POST', Buffer.from(text), { 'x-set': enc(set), 'x-path': enc(file) })
ok('deck preview upload', (await up('測試方向', 'dir-1/slides/01.html', '<h1>封面</h1>')).ok)
ok('deck upload skips unknown file types', (await up('測試方向', 'dir-1/x.exe', 'MZ')).skipped === true)
await up('測試方向', '../../escape.html', 'x')
ok('deck upload cannot escape its folder', !fs.existsSync(path.join(DATA, 'escape.html')))
const decks = await call('/api/decks')
ok('deck list shows the direction', decks.some((d) => d.id === '測試方向' && d.dirs[0]?.id === 'dir-1'))
const prev = await fetch(`${B}/decks/${enc('測試方向')}/dir-1/slides/01.html`)
ok('deck preview is served sandboxed', prev.status === 200 && prev.headers.get('content-security-policy') === 'sandbox allow-scripts')
ok('deck needs a topic', (await call('/api/decks/create', 'POST', { topic: ' ' })).ok === false)
ok('pick refuses an unknown direction', (await call(`/api/decks/${enc('測試方向')}/pick`, 'PUT', { dir: 'dir-9' })).ok === false)
ok('deck remove is permanent', (await call(`/api/decks/${enc('測試方向')}`, 'DELETE')).ok && !fs.existsSync(path.join(DATA, 'decks', '測試方向')) && !fs.readdirSync(path.join(DATA, 'trash')).some((n) => n.startsWith('deck-')))

// videos: a real 1-second MP4 made here when ffmpeg exists
ok('non-MP4 video is refused', (await call('/api/videos/upload', 'POST', Buffer.from('not a video at all'), { 'x-title': enc('假的') })).ok === false)
const mp4 = path.join(DATA, 'sample.mp4')
const hasFfmpeg = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15', '-t', '1', '-pix_fmt', 'yuv420p', mp4]).status === 0
if (hasFfmpeg) {
  const v = await call('/api/videos/upload', 'POST', fs.readFileSync(mp4), { 'x-title': enc('測試片') })
  const item = (await call('/api/videos')).find((x) => x.id === v.id)
  ok('video upload + list', v.ok && item?.title === '測試片')
  const part = await fetch(`${B}/videos/${enc(v.id)}/video.mp4`, { headers: { range: 'bytes=0-9' } })
  ok('video can be seeked (range request)', part.status === 206)
  ok('video has a poster image', (await fetch(`${B}/videos/${enc(v.id)}/poster.jpg`)).status === 200)
  ok('video remove moves to recycle', (await call(`/api/videos/${enc(v.id)}`, 'DELETE')).ok)
} else results.push(['SKIP', 'video upload (no ffmpeg on this computer)', ''])

// learned styles and editing jobs (validation only; real analysis needs footage)
ok('style upload refuses non-MP4', (await call('/api/styles/upload', 'POST', Buffer.from('hello world, not mp4'), { 'x-title': 'x' })).ok === false)
ok('learning from a missing video is refused', (await call('/api/videos/nope/learn', 'POST', { consent: true })).ok === false)
// learning is measured on this computer only (no AI call since 2026-12-12), so it no longer asks for upload consent
ok('learning a missing video without consent is refused as missing', /找不到/.test((await call('/api/videos/nope/learn', 'POST', {})).error || ''))
ok('style list loads', Array.isArray(await call('/api/styles')))
ok('removing a missing style is refused', (await call('/api/styles/nope', 'DELETE')).ok === false)
ok('edit needs a mode', (await call('/api/edits', 'POST', {})).ok === false)
const job = await call('/api/edits', 'POST', { mode: 'vlog', title: '測試剪片' })
ok('edit job is created', job.ok !== false && !!job.id, JSON.stringify(job).slice(0, 80))
ok('edit list shows the job', JSON.stringify(await call('/api/edits')).includes(job.id))
ok('empty clip is refused', (await call(`/api/edits/${enc(job.id)}/file`, 'POST', Buffer.alloc(10), { 'x-name': 'a.mp4' })).ok === false)
ok('edit cannot start without footage', (await call(`/api/edits/${enc(job.id)}/start`, 'POST', {})).ok === false)
ok('unfinished edit can be removed', (await call(`/api/videos/${enc(job.id)}`, 'DELETE')).ok)
ok('music styles listed', (await call('/api/music-styles')).styles?.length > 0)

// this computer, models, skill book
const env = await call('/api/env')
ok('this-computer check lists real tools', env.tools?.some((t) => t.id === 'ffmpeg'))
ok('models page data loads', !!(await call('/api/models')))
ok('models seen in past calls loads', typeof (await call('/api/models/seen')) === 'object')
const book = await call('/api/skills')
const skills = book.skills || book
ok('skill book lists skills', skills.length >= 5, `${skills.length} 個`)
const manual = await call(`/api/skills/${enc(skills[0].name)}`)
ok('a skill manual opens', JSON.stringify(manual).length > 200)

// accounts (no login is started, so no window opens)
ok('account needs a known service', (await call('/api/accounts', 'POST', { provider: 'x', label: 'a' })).ok === false)
const acc = await call('/api/accounts', 'POST', { provider: 'claude' })
ok('account create', acc.ok && fs.existsSync(path.join(DATA, 'accounts', acc.id)))
ok('account switch', (await call('/api/accounts/active', 'PUT', { provider: 'claude', id: acc.id })).ok)
const al = await call('/api/accounts')
ok('account list marks the active one', al.accounts.find((a) => a.id === acc.id)?.active === true && !('dir' in al.accounts[0] && al.accounts[0].dir))
ok('account remove deletes its login folder', (await call(`/api/accounts/${enc(acc.id)}`, 'DELETE')).ok && !fs.existsSync(path.join(DATA, 'accounts', acc.id)))

// Word export + moving house
await call('/api/knowledge', 'POST', { title: '搬家測試卡', rule: '會跟著走', category: '測試' })
const db = new DatabaseSync(path.join(DATA, 'trace.db'))
const oid = Number(db.prepare(`INSERT INTO outputs(title, kind, brief, content, knowledge_ids) VALUES(?,?,?,?,?)`).run('Word 測試', '報告', 'x', '# 標題\n\n- 一\n- 二\n\n**粗體**', '[]').lastInsertRowid)
const docx = Buffer.from(await (await fetch(`${B}/export-docx/${oid}`)).arrayBuffer())
const dz = await JSZip.loadAsync(docx)
ok('Word export is a real .docx with the text', (await dz.file('word/document.xml').async('string')).includes('粗體'))
// a drawn sticker and its 「畫好了」 mark must travel too (2026-12-23: the export had no stickers at all)
const stDir = path.join(DATA, 'stickers')
fs.mkdirSync(path.join(stDir, 'pics'), { recursive: true })
fs.writeFileSync(path.join(stDir, 'pics', 'zz-move.png'), Buffer.from('89504e470d0a1a0a', 'hex'))
const setFile = path.join(stDir, 'set.json'), setBefore = fs.existsSync(setFile) ? fs.readFileSync(setFile) : null
const setNow = setBefore ? JSON.parse(setBefore) : { items: {} }
fs.writeFileSync(setFile, JSON.stringify({ ...setNow, items: { ...setNow.items, 'zz-move': { status: 'ready' } } }))
const zipRes = await fetch(`${B}/api/backup/export`, { headers: { 'x-trace': '1' } })
const zip = Buffer.from(await zipRes.arrayBuffer())
const z = await JSZip.loadAsync(zip)
const dataJson = await z.file('data.json').async('string')
ok('backup export contains cards and outputs', dataJson.includes('搬家測試卡') && dataJson.includes('Word 測試'))
ok('backup export contains stickers', !!z.file('stickers/pics/zz-move.png') && !!z.file('stickers/set.json'))
db.exec(`DELETE FROM knowledge WHERE title='搬家測試卡'; DELETE FROM outputs WHERE title='Word 測試';`)
// like a new computer whose sticker page already wrote an empty set: the picture and its mark come back
fs.rmSync(path.join(stDir, 'pics', 'zz-move.png')); fs.writeFileSync(setFile, JSON.stringify({ items: { 'zz-move': { status: 'todo' } } }))
const imp = await call('/api/backup/import', 'POST', zip)
ok('backup import brings them back', imp.ok && imp.added.knowledge === 1 && imp.added.outputs === 1, JSON.stringify(imp.added))
const again = await call('/api/backup/import', 'POST', zip)
ok('backup import brings stickers back into an existing set', fs.existsSync(path.join(stDir, 'pics', 'zz-move.png')) && JSON.parse(fs.readFileSync(setFile, 'utf8')).items['zz-move']?.status === 'ready')
fs.rmSync(path.join(stDir, 'pics', 'zz-move.png')); if (setBefore) fs.writeFileSync(setFile, setBefore); else fs.rmSync(setFile)
ok('importing twice adds nothing', again.ok && again.added.knowledge === 0 && again.added.outputs === 0)
ok('a random file is not accepted as backup', (await call('/api/backup/import', 'POST', Buffer.from('nope'))).ok === false)
const liked = Number(db.prepare(`INSERT INTO outputs(title, kind, brief, content, knowledge_ids, skeleton, outline) VALUES(?,?,?,?,?,?,?)`).run('喜歡測試', '報告', 'x', '內容', '[]', 'teach', JSON.stringify({ hook: '鉤子', points: ['甲', '乙'], closing: '收尾' })).lastInsertRowid)
ok('like saves a writing card', (await call(`/api/outputs/${liked}/like`, 'POST', {})).ok)
await call(`/api/outputs/${liked}/like`, 'POST', {})
const cards = db.prepare(`SELECT category, rule FROM knowledge WHERE title='喜歡的寫法：喜歡測試'`).all()
ok('liking twice keeps one card, filed by skeleton', cards.length === 1 && cards[0].category === '敘事／教學說明' && cards[0].rule.includes('甲 → 乙'), JSON.stringify(cards))
ok('like without an outline is refused', (await call('/api/outputs/999999/like', 'POST', {})).ok === false)
ok('outline needs a brief', (await call('/api/outline', 'POST', { brief: ' ' })).ok === false)
db.exec(`DELETE FROM knowledge WHERE title='喜歡的寫法：喜歡測試'; DELETE FROM outputs WHERE title='喜歡測試';`)
db.exec(`DELETE FROM knowledge WHERE title='搬家測試卡'; DELETE FROM outputs WHERE title='Word 測試';`)
db.close()

// path safety: the database must not be readable through any file route
for (const p of ['/videos/..%2Ftrace.db', '/decks/..%2Ftrace.db', '/styles/..%2Ftrace.db', '/models/..%2Ftrace.db', '/..%2F..%2Fpackage.json']) {
  const r = await raw(p)
  ok(`blocked path ${p}`, !r.body.startsWith('SQLite format') && !r.body.includes('"devDependencies"'), String(r.status))
}

// closing TRACE (run this suite last: it stops the test server)
ok('shutdown answers', (await call('/api/shutdown', 'POST', {})).ok)
await new Promise((r) => setTimeout(r, 1200))
ok('server really stopped', (await raw('/')).status === 0)

// installer/launcher .cmd files: CRLF, and no goto/labels (cmd finds labels by byte position, which breaks on the
// UTF-8 Chinese text; on 2026-12-03 it cut "call npm install" down to "tall" on a PC that already had Node.js)
{
  const root = path.resolve(import.meta.dirname, '..', '..')
  const cmds = fs.readdirSync(root).filter((f) => /\.cmd$/i.test(f))
  ok('啟動／安裝 .cmd 檔都找得到', cmds.length >= 2, cmds.join(', '))
  for (const f of cmds) {
    const s = fs.readFileSync(path.join(root, f), 'utf8')
    ok(`${f}：沒有 goto 或標籤`, !/\bgoto\b|^\s*:[A-Za-z]/im.test(s.split(/\r?\n/).filter((l) => !/^\s*rem\b/i.test(l)).join('\n')))
    ok(`${f}：換行是 CRLF`, !/[^\r]\n/.test(s))
    // with chcp 65001 + Chinese, cmd misread "call npm install" as "tall" in a real console window: Chinese goes in scripts/*.ps1
    ok(`${f}：只有英文字元（中文放在 scripts 的 .ps1）`, /^[\x00-\x7f]*$/.test(s))
  }
  for (const f of fs.readdirSync(path.join(root, 'scripts')).filter((x) => /\.ps1$/i.test(x))) {
    const buf = fs.readFileSync(path.join(root, 'scripts', f))
    const ascii = buf.every((b) => b < 128)
    ok(`scripts/${f}：有中文就要有 BOM（Windows PowerShell 才讀得懂）`, ascii || (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf))
  }
}
for (const [r, n, e] of results) console.log(r, n, e ? `(${e})` : '')
const fails = results.filter((r) => r[0] === 'FAIL').length
console.log(`\n${results.filter((r) => r[0] === 'PASS').length} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
