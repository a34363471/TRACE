// Deck job rules with a fake AI (no tokens): only failing pages are sent back, a fix that does not help stops the loop,
// and the per-deck token cap stops the job. Needs Chrome or Edge for the page check.
// Run: node tests/deck-job.mjs
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeDeckJobs, JOB_BUDGET } from '../server/deck/job.mjs'
import { checkDirections } from '../server/deck/validate.mjs'
import { STYLES } from '../server/deck/styles.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const fixture = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'starbucks.deck.json'), 'utf8'))
const results = []
const ok = (name, cond, extra = '') => results.push([cond ? 'PASS' : 'FAIL', name, extra])
const LONG = '這是一段刻意寫得非常非常長的測試說明文字，'.repeat(4)

function setup(name) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-deckjob-'))
  const id = name
  fs.mkdirSync(path.join(root, id))
  const slides = structuredClone(fixture.slides)
  slides[7].items[0].desc = LONG // page 8 (pillars) cannot fit
  fs.writeFileSync(path.join(root, id, 'script.json'), JSON.stringify({ script: { title: fixture.title, slides }, problems: [] }))
  const cands = ['stage', 'block', 'paper'].map((f) => STYLES.find((s) => s.family === f))
  fs.writeFileSync(path.join(root, id, 'directions.json'), JSON.stringify(checkDirections({ directions: [] }, cands)))
  fs.writeFileSync(path.join(root, id, 'trace-deck.json'), JSON.stringify({ title: 't', generated: true, brief: { topic: 't' }, calls: [], status: 'ready' }))
  return { root, id }
}
const waitIdle = async (jobs) => { while (jobs.active) await new Promise((r) => setTimeout(r, 100)) }
const meta = (root, id) => JSON.parse(fs.readFileSync(path.join(root, id, 'trace-deck.json'), 'utf8'))

// 1. a good fix: only page 8 is sent, and the deck ends clean
{
  const { root, id } = setup('good')
  const sent = []
  const jobs = makeDeckJobs({ decksDir: root, safeName: (s) => s, usageFor: () => ({ total: 0, fresh: 0 }),
    runAI: async ({ prompt }) => { sent.push(prompt); const s = structuredClone(fixture.slides[7]); return { ok: true, callId: sent.length, text: JSON.stringify({ slides: [{ page: 8, slide: s }] }) } } })
  jobs.finish(id, 'dir-1'); await waitIdle(jobs)
  const m = meta(root, id)
  ok('good fix: one AI call', sent.length === 1, String(sent.length))
  ok('good fix: only page 8 sent', sent[0]?.includes('### 第 8 頁') && !/### 第 [1-79] 頁/.test(sent[0]))
  ok('good fix: ends with 0 problems', m.status === 'ready' && m.qa?.remaining.length === 0, JSON.stringify(m.qa?.rounds))
  ok('good fix: final HTML and PPTX written', fs.readdirSync(path.join(root, id, 'final')).length === 2)
}
// 2. a useless fix: the loop stops after one round and keeps the version with the fewest problems
{
  const { root, id } = setup('useless')
  let calls = 0
  const jobs = makeDeckJobs({ decksDir: root, safeName: (s) => s, usageFor: () => ({ total: 0, fresh: 0 }),
    runAI: async () => { calls++; const s = structuredClone(fixture.slides[7]); s.items[0].desc = LONG + LONG; return { ok: true, callId: calls, text: JSON.stringify({ slides: [{ page: 8, slide: s }] }) } } })
  jobs.finish(id, 'dir-1'); await waitIdle(jobs)
  const m = meta(root, id)
  ok('useless fix: stops after 1 AI call', calls === 1, String(calls))
  ok('useless fix: says it stopped because nothing improved', /沒有變少/.test(m.qa?.note || ''), m.qa?.note)
  ok('useless fix: problem still reported to the user', m.qa?.remaining.length > 0)
  const kept = JSON.parse(fs.readFileSync(path.join(root, id, 'script.json'), 'utf8')).script.slides[7].items[0].desc
  ok('useless fix: kept the better (original) version', kept === LONG)
}
// 3. token cap: no AI call once the deck has used its budget
{
  const { root, id } = setup('budget')
  let calls = 0
  const jobs = makeDeckJobs({ decksDir: root, safeName: (s) => s, usageFor: () => ({ total: JOB_BUDGET, fresh: JOB_BUDGET }), runAI: async () => { calls++; return { ok: false, error: 'should not be called' } } })
  jobs.finish(id, 'dir-1'); await waitIdle(jobs)
  const m = meta(root, id)
  ok('budget: no AI call over the cap', calls === 0)
  ok('budget: stops with a clear message', m.status === 'error' && /上限/.test(m.error || ''), m.error)
}
// 4. knowledge cards chosen in the form reach the content prompt; each step asks for its own model
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-deckjob-'))
  const seen = []
  const jobs = makeDeckJobs({ decksDir: root, safeName: (s) => s, usageFor: () => ({ total: 0, fresh: 0 }),
    runAI: async (a) => { seen.push(a); return { ok: false, error: 'stop here' } } })
  jobs.start({ topic: '知識卡測試', pages: 8, must: '' }, [{ id: 1, title: '結尾回扣開場', rule: '最後一頁回到第一頁的問題' }])
  await waitIdle(jobs)
  ok('cards: rule is in the content prompt', seen[0]?.prompt.includes('結尾回扣開場：最後一頁回到第一頁的問題'))
  ok('step model: first step is named deck_outline', seen[0]?.step === 'deck_outline', String(seen[0]?.step))
}
// 5. the outline waits for the user; the edited outline is what the content prompt gets
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-deckjob-'))
  const seen = []
  const jobs = makeDeckJobs({ decksDir: root, safeName: (s) => s, usageFor: () => ({ total: 0, fresh: 0 }),
    runAI: async (a) => { seen.push(a); return a.step === 'deck_outline' ? { ok: true, callId: 1, text: '{"hook":"原本的鉤子","points":["一","二"],"closing":"收尾"}' } : { ok: false, error: 'stop here' } } })
  const { id } = jobs.start({ topic: '大綱測試', pages: 8, must: '' }); await waitIdle(jobs)
  ok('outline: job stops and waits', meta(root, id).status === 'outline' && seen.length === 1, meta(root, id).status)
  ok('outline: empty edit is refused', jobs.approve(id, { hook: '', points: [], closing: '' }).ok === false)
  jobs.approve(id, { hook: '我改過的鉤子', points: ['一', '二'], closing: '收尾' }); await waitIdle(jobs)
  ok('outline: edited outline reaches the content prompt', seen[1]?.step === 'deck_content' && seen[1].prompt.includes('我改過的鉤子') && !seen[1].prompt.includes('原本的鉤子'))
}
// 6. one style chosen from the samples: no design call; reference photo is read on this PC and lands on a slide
{
  const { spawnSync } = await import('node:child_process')
  const JSZip = (await import('jszip')).default
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-deckjob-'))
  const up = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-deckref-'))
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720', '-frames:v', '1', path.join(up, '櫃台.png')])
  fs.writeFileSync(path.join(up, '訪談.txt'), '受訪同學說：每學期買書大約花三千元。')
  const seen = []
  const script = { title: fixture.title, slides: [...fixture.slides.slice(0, 3), { layout: 'photo', photo: 'photo1', title: '櫃台就是交換站', caption: '下課順路就能取書。' }, fixture.slides[fixture.slides.length - 1]] }
  const fake = async (a) => {
    seen.push(a)
    if (a.step === 'deck_outline') return { ok: true, callId: 1, text: '{"hook":"鉤子","points":["一","二"],"closing":"收尾"}' }
    if (a.step === 'deck_content') return { ok: true, callId: 2, text: JSON.stringify(script) }
    if (a.step === 'deck_directions') return { ok: true, callId: 3, text: '{"directions":[{"style":"e01","family":"paper","name":"紙","idea":"安靜","theme":{"bg":"#f4f1ea","ink":"#222222","soft":"#444444","muted":"#555555","accent":"#9b2c1f"}}]}' }
    return { ok: false, error: 'not expected: ' + a.step }
  }
  const jobs = makeDeckJobs({ decksDir: root, safeName: (x) => x, usageFor: () => ({ total: 0, fresh: 0 }), runAI: fake })
  const { id } = jobs.start({ topic: '選好風格', pages: 8, must: '', style: 'p03' }, [], null, up); await waitIdle(jobs)
  jobs.approve(id, { hook: '鉤子', points: ['一', '二'], closing: '收尾' }); await waitIdle(jobs)
  const m = meta(root, id)
  ok('chosen style: no design AI call', !seen.some((x) => x.step === 'deck_directions'), seen.map((x) => x.step).join(','))
  ok('chosen style: goes straight to the finished deck', m.status === 'ready' && m.picked === 'dir-1' && fs.readdirSync(path.join(root, id, 'final')).length === 2, m.status + ' ' + (m.error || ''))
  ok('chosen style: the deck uses that style', JSON.parse(fs.readFileSync(path.join(root, id, 'directions.json'), 'utf8')).directions[0].style === 'p03')
  ok('refs: text file read and given to the AI as facts', seen.find((x) => x.step === 'deck_content')?.prompt.includes('每學期買書大約花三千元'))
  ok('refs: the photo is offered by code name, not sent', seen.find((x) => x.step === 'deck_content')?.prompt.includes('photo1：櫃台.png') && !seen.some((x) => /data:image/.test(x.prompt)))
  const fin = fs.readdirSync(path.join(root, id, 'final'))
  const html = fs.readFileSync(path.join(root, id, 'final', fin.find((f) => f.endsWith('.html'))), 'utf8')
  ok('refs: the photo is inside the HTML (one file)', /<img alt="" src="data:image\/jpeg;base64,/.test(html))
  const zip = await JSZip.loadAsync(fs.readFileSync(path.join(root, id, 'final', fin.find((f) => f.endsWith('.pptx')))))
  ok('refs: the photo is inside the PPTX', Object.keys(zip.files).some((f) => /^ppt\/media\/trace-s4-1\.jpg$/.test(f)))
  // 換風格: a style from the list, applied by code
  const before = seen.length
  ok('restyle: accepted', jobs.restyle(id, 'e04').ok === true); await waitIdle(jobs)
  ok('restyle: no AI call', seen.length === before)
  ok('restyle: now drawn in the new style', JSON.parse(fs.readFileSync(path.join(root, id, 'directions.json'), 'utf8')).directions[0].style === 'e04' && meta(root, id).status === 'ready')
  // 讓 TRACE 挑: exactly one design call, and the style it picked is used with its own family
  const seen2 = seen.length
  const r2 = jobs.start({ topic: '讓 TRACE 挑', pages: 8, must: '', style: 'auto' }); await waitIdle(jobs)
  jobs.approve(r2.id, { hook: '鉤子', points: ['一', '二'], closing: '收尾' }); await waitIdle(jobs)
  const steps = seen.slice(seen2).map((x) => x.step)
  ok('auto: one design call', steps.filter((x) => x === 'deck_directions').length === 1, steps.join(','))
  const d2 = JSON.parse(fs.readFileSync(path.join(root, r2.id, 'directions.json'), 'utf8')).directions
  ok('auto: picked style and its family used', d2.length === 1 && d2[0].style === 'e01' && d2[0].family === 'paper' && meta(root, r2.id).status === 'ready', JSON.stringify(d2[0]?.style) + ' ' + meta(root, r2.id).error)
}
for (const [s, n, e] of results) console.log(s, n, e || '')
const failed = results.filter((r) => r[0] === 'FAIL').length
console.log(`\n${results.length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
