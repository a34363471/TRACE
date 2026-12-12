// 用主題做影片: the whole job with a fake AI (no quota): script -> captions + music -> frames -> MP4.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { makeTopicJobs, checkVideoScript, SCRIPT_PROMPT } from '../server/video/topic.mjs'
import { makeTechniques, cutOf } from '../server/techniques.mjs'

let pass = 0, fail = 0
const ok = (name, cond, extra = '') => { if (cond) pass++; else fail++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' ' + extra : ''}`) }

const bad = checkVideoScript({ lines: [{ zh: 'a', act: { type: 'nope' } }, { zh: 'b', act: { type: 'steps', items: ['x'] } }, { zh: 'c', act: { type: 'counter', to: 0 } }] }, 'stage')
ok('unknown or empty actions become big text', bad.script.beats.slice(0, 3).every((b) => b.act.type === 'big'))
ok('an end card is added', bad.script.beats.at(-1).act.type === 'end')
ok('TRACE facts only for TRACE topics', SCRIPT_PROMPT({ topic: 'TRACE 簡介', style: 'promo', seconds: 30 }, 8).includes('真實功能') && !SCRIPT_PROMPT({ topic: '泡茶', style: 'promo', seconds: 30 }, 8).includes('真實功能'))

for (const style of ['promo', 'stage']) {
  const videosDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-topic-'))
  const tech = makeTechniques({ dataDir: videosDir }); tech.seed()
  const beats = [{ zh: '{測試}開場', say: '測試開場', bars: 1, act: { type: 'big', text: '{測試}' } },
    { zh: '三個{步驟}', say: '三個步驟', bars: 1, act: { type: 'steps', items: ['一', '二', '三'] } },
    { zh: '結束', say: '結束', bars: 1, act: { type: 'end', title: '結束' } }]
  let calls = 0
  const jobs = makeTopicJobs({ videosDir, usageFor: () => ({ total: 0, fresh: 0, reported: true }), voiceProfile: () => null, voiceTools: () => ({}), hostPng: null, probe: async () => ({ duration: 1 }), techniques: tech, targetFor: () => ({ avgLine: 2.5 }),
    stickers: () => ['02', '14', '09'].map((id, i) => ({ id, mood: ['從容', '驚訝', '得意'][i], file: path.join(import.meta.dirname, '..', 'public', 'art', 'trace.png') })),
    runAI: async () => { calls++; return { ok: true, callId: calls, text: JSON.stringify({ title: '測試片', accent: '金色', [style === 'promo' ? 'sections' : 'lines']: beats }) } } })
  const r = jobs.start({ topic: '測試', style, seconds: 30, provider: 'claude' }, { use: false, why: '測試' })
  ok(`${style}: job starts`, r.ok)
  for (let i = 0; i < 600 && jobs.active; i++) await new Promise((x) => setTimeout(x, 500))
  const dir = path.join(videosDir, r.id), meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'))
  const mp4 = path.join(dir, 'video.mp4')
  ok(`${style}: MP4 finished`, meta.job.status === 'ready' && fs.existsSync(mp4) && fs.statSync(mp4).size > 20000, meta.job.error || '')
  ok(`${style}: one AI call`, calls === 1)
  // automatic check ran inside the same job and went to the cut's style card
  ok(`${style}: automatic check saved`, Array.isArray(meta.check?.checks) && meta.check.checks.length === 6 && meta.check.ran >= 2, JSON.stringify(meta.check?.checks?.map((c) => [c.id, c.ok])))
  const lib = tech.list(), card = lib.styles.find((x) => x.cut === cutOf(style))
  ok(`${style}: one style card per cut (6)`, lib.styles.length === 6)
  ok(`${style}: the video is on its cut's card with its check`, card?.works === 1 && card?.checks === 1)
  ok(`${style}: built-in rule cards were used and auto-scored`, lib.cards.some((c) => c.id.startsWith('rule:' + cutOf(style) + ':') && c.uses === 1 && (c.autoGood + c.autoBad) === 1))
  if (style === 'stage') {
    const html = fs.readFileSync(path.join(dir, 'stage.html'), 'utf8')
    ok('stage: lines carry a sticker and a pose', /"pic":"(02|14|09)"/.test(html) && /"pose":"(pop|corner|duo)"/.test(html))
    ok('stage: no sticker twice in a row', (() => { const p = [...html.matchAll(/"pic":"(\d\d)"/g)].map((m) => m[1]); return p.every((x, i) => i === 0 || x !== p[i - 1]) })())
  }
  try { fs.rmSync(videosDir, { recursive: true, force: true }) } catch {}
}
ok('cuts: 8 renderers fold into 6 cuts', ['stage', 'news', 'host', 'promo', 'game', 'vlog', 'talk', 'anim'].map((k) => cutOf(k)).join() === 'stage,vertical,vertical,beat,beat,beat,talk,anim' && cutOf('stage', true) === 'qa')
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
