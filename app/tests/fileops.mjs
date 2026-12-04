// Chat file actions on a throwaway folder tree (never the real desktop). One tiny temp file goes to the Recycle Bin.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { makeFileOps } from '../server/fileops.mjs'

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-files-'))
const roots = { desktop: path.join(base, 'desk'), documents: path.join(base, 'docs'), downloads: path.join(base, 'down') }
const at = (k, ...p) => path.join(roots[k], ...p)
for (const k in roots) fs.mkdirSync(roots[k])
const put = (f, t = 'x') => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t) }
put(at('desktop', 'RIFE 片段慢動作', 'README.md')); put(at('desktop', 'TRACE', 'AGENTS.md')); put(at('desktop', 'note.txt'))
put(at('desktop', '照片 A', 'a')); put(at('desktop', '照片 B', 'b')); put(path.join(base, 'outside', 'secret'))
fs.symlinkSync(path.join(base, 'outside'), at('desktop', 'jump'), 'junction')

const ops = makeFileOps({ roots, protectedPaths: [at('desktop', 'TRACE')] })
const results = []
const ok = (name, cond) => results.push([cond ? 'PASS' : 'FAIL', name])
const one = (a) => ops.plan([a])
const refused = (name, a) => { const r = one(a); ok(name, r.plan?.status !== 'waiting') }

let r = one({ op: 'move', root: 'desktop', path: 'RIFE 片段慢動作', toRoot: 'documents' })
ok('move is only planned, nothing moves yet', r.plan.status === 'waiting' && fs.existsSync(at('desktop', 'RIFE 片段慢動作')))
ok('reply text carries no file names', !r.text.includes('RIFE'))
let x = ops.execute(r.plan)
ok('confirmed move happens', x.plan.status === 'done' && fs.existsSync(at('documents', 'RIFE 片段慢動作', 'README.md')))
ok('a card runs only once', !!ops.execute(x.plan).error)
ok('undo puts it back', ops.undo(x.plan).plan.status === 'undone' && fs.existsSync(at('desktop', 'RIFE 片段慢動作', 'README.md')))
r = one({ op: 'rename', path: 'note', newName: '筆記' }); ops.execute(r.plan)
ok('rename finds the file without extension and keeps it', fs.existsSync(at('desktop', '筆記.txt')))
r = one({ op: 'mkdir', root: 'documents', path: '作業' }); x = ops.execute(r.plan)
ok('mkdir', fs.existsSync(at('documents', '作業')))
put(at('documents', '作業', 'keep'))
ok('undo never removes a folder that has content', !!ops.undo(x.plan).error && fs.existsSync(at('documents', '作業', 'keep')))

refused('protected folder cannot move', { op: 'move', path: 'TRACE', toRoot: 'documents' })
refused('inside protected folder cannot be deleted', { op: 'delete', path: 'TRACE/AGENTS.md', root: 'desktop' })
refused('.. is refused', { op: 'delete', root: 'desktop', path: '../outside/secret' })
refused('whole root is refused', { op: 'delete', root: 'desktop', path: '' })
refused('unknown root is refused', { op: 'delete', root: 'C:', path: 'Windows' })
refused('junction leading outside is refused', { op: 'delete', root: 'desktop', path: 'jump/secret' })
refused('ambiguous name asks instead of guessing', { op: 'delete', path: '照片' })
put(at('documents', '筆記.txt', ''))
refused('never overwrites', { op: 'move', root: 'desktop', path: '筆記.txt', toRoot: 'documents' })
refused('folder into itself', { op: 'move', root: 'desktop', path: '照片 A', toRoot: 'desktop', toPath: '照片 A' })
ok('outside file untouched', fs.existsSync(path.join(base, 'outside', 'secret')))
r = one({ op: 'find', path: '照片' }); ok('find lists matches', r.plan.status === 'list' && r.plan.found.length === 2)
put(at('downloads', 'trace-recycle-test.txt'))
r = one({ op: 'delete', root: 'downloads', path: 'trace-recycle-test.txt' }); x = ops.execute(r.plan)
ok('delete goes through the Recycle Bin', x.plan.status === 'done' && !fs.existsSync(at('downloads', 'trace-recycle-test.txt')))

put(at('downloads', 'a.jpg')); put(at('downloads', 'b.pdf')); put(at('downloads', 'run.exe')); put(at('downloads', '圖片', 'old.png'))
r = one({ op: 'list', root: 'downloads' })
ok('list shows what is in a folder without moving anything', r.plan.status === 'list' && r.plan.found.some((f) => f.show.endsWith('a.jpg')) && !r.text.includes('a.jpg'))
r = one({ op: 'organize', root: 'downloads' })
ok('organize is only planned', r.plan.status === 'waiting' && fs.existsSync(at('downloads', 'a.jpg')))
x = ops.execute(r.plan)
ok('confirmed organize sorts files by type and leaves programs', fs.existsSync(at('downloads', '圖片', 'a.jpg')) && fs.existsSync(at('downloads', '文件', 'b.pdf')) && fs.existsSync(at('downloads', 'run.exe')))
ok('organize can be undone', ops.undo(x.plan).plan.status === 'undone' && fs.existsSync(at('downloads', 'a.jpg')) && fs.existsSync(at('downloads', 'b.pdf')) && !fs.existsSync(at('downloads', '文件')))

r = one({ op: 'list', root: 'downloads', then: 'delete' })
ok('delete-everything shows the list and asks which, planning nothing', r.plan.status === 'list' && r.text.includes('要刪哪幾個'))
r = one({ op: 'organize', root: 'downloads', skip: ['照片'] })
ok('organize leaves what the user excluded', r.plan.status === 'waiting' && !r.plan.steps.some((s) => String(s.from).endsWith('a.jpg')) && r.plan.steps.some((s) => String(s.from).endsWith('b.pdf')))

r = ops.plan([{ op: 'mkdir', root: 'downloads', path: '舊的' }, { op: 'move', root: 'downloads', path: 'b.pdf', toRoot: 'downloads', toPath: '舊的' }])
ok('make a folder and move into it in one card', r.plan?.status === 'waiting')
x = ops.execute(r.plan)
ok('both steps run in order and undo together', fs.existsSync(at('downloads', '舊的', 'b.pdf')) && ops.undo(x.plan).plan.status === 'undone' && fs.existsSync(at('downloads', 'b.pdf')) && !fs.existsSync(at('downloads', '舊的')))

fs.rmdirSync(at('desktop', 'jump'))
fs.rmSync(base, { recursive: true, force: true })
for (const [s, n] of results) console.log(s, n)
const fails = results.filter((a) => a[0] === 'FAIL').length
console.log(`\n${results.length - fails} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
