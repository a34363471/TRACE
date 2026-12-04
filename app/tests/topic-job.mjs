// 用主題做影片: the whole job with a fake AI (no quota): script -> captions + music -> frames -> MP4.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { makeTopicJobs, checkVideoScript, SCRIPT_PROMPT } from '../server/video/topic.mjs'

let pass = 0, fail = 0
const ok = (name, cond, extra = '') => { if (cond) pass++; else fail++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' ' + extra : ''}`) }

const bad = checkVideoScript({ lines: [{ zh: 'a', act: { type: 'nope' } }, { zh: 'b', act: { type: 'steps', items: ['x'] } }, { zh: 'c', act: { type: 'counter', to: 0 } }] }, 'stage')
ok('unknown or empty actions become big text', bad.script.beats.slice(0, 3).every((b) => b.act.type === 'big'))
ok('an end card is added', bad.script.beats.at(-1).act.type === 'end')
ok('TRACE facts only for TRACE topics', SCRIPT_PROMPT({ topic: 'TRACE 簡介', style: 'promo', seconds: 30 }, 8).includes('真實功能') && !SCRIPT_PROMPT({ topic: '泡茶', style: 'promo', seconds: 30 }, 8).includes('真實功能'))

for (const style of ['promo', 'stage']) {
  const videosDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-topic-'))
  const beats = [{ zh: '{測試}開場', say: '測試開場', bars: 1, act: { type: 'big', text: '{測試}' } },
    { zh: '三個{步驟}', say: '三個步驟', bars: 1, act: { type: 'steps', items: ['一', '二', '三'] } },
    { zh: '結束', say: '結束', bars: 1, act: { type: 'end', title: '結束' } }]
  let calls = 0
  const jobs = makeTopicJobs({ videosDir, usageFor: () => ({ total: 0, fresh: 0, reported: true }), voiceProfile: () => null, voiceTools: () => ({}), hostPng: null, probe: async () => ({ duration: 1 }),
    runAI: async () => { calls++; return { ok: true, callId: calls, text: JSON.stringify({ title: '測試片', accent: '金色', [style === 'promo' ? 'sections' : 'lines']: beats }) } } })
  const r = jobs.start({ topic: '測試', style, seconds: 30, provider: 'claude' }, { use: false, why: '測試' })
  ok(`${style}: job starts`, r.ok)
  for (let i = 0; i < 600 && jobs.active; i++) await new Promise((x) => setTimeout(x, 500))
  const dir = path.join(videosDir, r.id), meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'))
  const mp4 = path.join(dir, 'video.mp4')
  ok(`${style}: MP4 finished`, meta.job.status === 'ready' && fs.existsSync(mp4) && fs.statSync(mp4).size > 20000, meta.job.error || '')
  ok(`${style}: one AI call`, calls === 1)
  try { fs.rmSync(videosDir, { recursive: true, force: true }) } catch {}
}
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
