// Full regression for the TRACE server API without spending AI quota.
// Run with the server up:  node tests/regression.mjs
// It creates test rows and removes them again at the end.
import http from 'node:http'
import { CREATE } from '../server/prompts.mjs'
import { promptHash } from '../server/providers.mjs'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'

// Safety: this suite writes to and wipes tables in the database it points at. It only runs against a
// separate test server + data folder (TRACE_PORT and TRACE_DATA_DIR), never the real %LOCALAPPDATA%\TRACE data.
if (!process.env.TRACE_DATA_DIR || !process.env.TRACE_PORT || process.env.TRACE_PORT === '5320') {
  console.error('拒絕執行：請先用測試資料夾啟動另一個 TRACE（例如 TRACE_PORT=5399、TRACE_DATA_DIR=<暫存資料夾>），再用同樣的兩個變數跑測試。')
  process.exit(2)
}
const B = 'http://127.0.0.1:' + process.env.TRACE_PORT
const H = { 'x-trace': '1', 'Content-Type': 'application/json' }
const results = []
const ok = (name, cond, extra = '') => { results.push([cond ? 'PASS' : 'FAIL', name, extra]); }
const j = async (p, opts = {}) => (await fetch(B + '/api' + p, { headers: H, ...opts })).json()
const send = (p, method, body) => j(p, { method, body: JSON.stringify(body) })
const DB = path.join(process.env.TRACE_DATA_DIR, 'trace.db')

// security
ok('no x-trace header is refused', (await fetch(B + '/api/state')).status === 403)
const badHost = await new Promise((res) => { const r = http.request({ host: '127.0.0.1', port: Number(process.env.TRACE_PORT), path: '/api/state', headers: { 'x-trace': '1', Host: 'evil.example' } }, (x) => { x.resume(); res(x.statusCode) }); r.on('error', () => res(0)); r.end() })
ok('wrong Host header is refused (DNS-rebinding guard)', badHost === 403)

// state + providers + settings
const st = await j('/state'); ok('state loads', !!st.settings && st.counts != null)
const prov = await j('/providers'); ok('providers report real CLI versions', !!prov.claude?.version && !!prov.codex?.version, `${prov.claude?.version} / ${prov.codex?.version}`)
const s1 = await send('/settings', 'PUT', { theme: 'dark', model_claude: '' }); ok('settings save', s1.theme === 'dark')
await send('/settings', 'PUT', { theme: 'auto' })
const s2 = await send('/settings', 'PUT', { not_a_setting: 'x' }); ok('unknown settings are ignored', !('not_a_setting' in s2))

// projects
const p = await send('/projects', 'POST', { name: '測試專案' }); ok('project create', p.ok)
ok('project needs a name', (await send('/projects', 'POST', { name: ' ' })).ok === false)
await send(`/projects/${p.id}`, 'PUT', { name: '測試專案（改名）', status: '已完成' })
const plist = await j('/projects'); const pp = plist.find((x) => x.id === p.id)
ok('project rename + status', pp?.name === '測試專案（改名）' && pp?.status === '已完成')

// references: upload, dedupe, assign project, open, delete
const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000' + '1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex')
const up = async (name, buf) => (await fetch(B + '/api/refs/upload', { method: 'POST', headers: { 'x-trace': '1', 'x-filename': encodeURIComponent(name) }, body: buf })).json()
const r1 = await up('測試圖.png', png); ok('upload image', r1.ok && r1.id)
const r2 = await up('another-name.png', png); ok('same file is not stored twice', r2.duplicate === true && r2.id === r1.id)
const txt = await up('筆記.md', Buffer.from('# 標題\n內容', 'utf8')); ok('upload text', txt.ok)
await send(`/refs/${r1.id}`, 'PUT', { project_id: p.id })
const rd = await j(`/refs/${r1.id}`); ok('reference detail + project link', rd.name === '測試圖.png' && rd.project_id === p.id && rd.type === 'image')
ok('file is served for thumbnails', (await fetch(`${B}/files/${r1.id}`)).headers.get('content-type') === 'image/png')
ok('analysis needs consent', (await send(`/refs/${r1.id}/analyze`, 'POST', {})).ok === false)
ok('to-knowledge needs an analysis first', (await send(`/refs/${txt.id}/to-knowledge`, 'POST', {})).ok === false)
await send(`/refs/${txt.id}`, 'DELETE')
ok('delete moves to recycle (hidden from list)', !(await j('/refs')).some((x) => x.id === txt.id))

// knowledge
const k = await send('/knowledge', 'POST', { title: '封面大標配小副標', category: '排版', rule: '大標 60pt 以上' }); ok('knowledge create', k.ok)
ok('knowledge needs a title', (await send('/knowledge', 'POST', { title: '' })).ok === false)
await send(`/knowledge/${k.id}`, 'PUT', { title: '封面大標配小副標', category: '排版', rule: '大標 72pt', notes: '好用' })
ok('knowledge search finds it', (await j('/knowledge?q=' + encodeURIComponent('副標'))).some((x) => x.id === k.id && x.rule === '大標 72pt'))
ok('knowledge search misses others', !(await j('/knowledge?q=' + encodeURIComponent('完全不存在的字'))).length)

// outputs (inserted directly: creating one needs AI) + export + edit + delete
const db = new DatabaseSync(DB)
const oid = Number(db.prepare(`INSERT INTO outputs(project_id, title, kind, brief, content, knowledge_ids) VALUES(?,?,?,?,?,?)`).run(p.id, '測試成果', '報告', '需求', '## 第 1 頁\n內容', '[]').lastInsertRowid)
ok('outputs list', (await j('/outputs')).some((x) => x.id === oid))
await send(`/outputs/${oid}`, 'PUT', { content: '## 改過\n新內容' })
const ex = await fetch(`${B}/export/${oid}`); ok('export .md download', ex.headers.get('content-disposition')?.includes('.md') && (await ex.text()).includes('改過'))
ok('studio needs a brief', (await send('/create', 'POST', { brief: '' })).ok === false)
ok('chat needs a message', (await send('/chat', 'POST', { message: ' ' })).ok === false)

// token health without calling AI: budget block and repeat-loop pause
const ins = db.prepare(`INSERT INTO calls(task, provider, model, input_tokens, output_tokens, status, prompt_hash) VALUES(?,?,?,?,?,?,?)`)
ins.run('測試', 'claude', 'x', 900, 100, 'ok', 'h')
// three identical studio requests in 10 minutes -> the 4th is paused before any AI runs
const brief = '重複測試：' + Date.now()
const sameHash = promptHash('claude', CREATE('報告', brief, []))
for (let i = 0; i < 3; i++) ins.run('測試', 'claude', 'x', 1, 1, 'ok', sameHash)
const loop = await send('/create', 'POST', { brief, kind: '報告', provider: 'claude' })
ok('repeat-loop pauses the 4th identical request', loop.ok === false && /3 次/.test(loop.error), loop.error?.slice(0, 40))
const today = await j('/today'); ok('today summary', today.tokens.calls >= 4 && Array.isArray(today.byProvider))
ok('ledger lists calls', (await j('/ledger')).length >= 4)
ok('chat history loads', Array.isArray(await j('/chat')))

// cleanup
await send(`/outputs/${oid}`, 'DELETE'); await send(`/knowledge/${k.id}`, 'DELETE'); await send(`/projects/${p.id}`, 'DELETE')
ok('project delete', !(await j('/projects')).some((x) => x.id === p.id))
db.exec(`DELETE FROM calls; DELETE FROM refs; DELETE FROM chat; DELETE FROM settings;`)
await send('/settings', 'PUT', { theme: 'auto' })

for (const [r, n, e] of results) console.log(r, n, e ? `(${e})` : '')
const fails = results.filter((r) => r[0] === 'FAIL').length
console.log(`\n${results.length - fails} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
