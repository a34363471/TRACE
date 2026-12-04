// 照腳本做片: script parsing, timing, and a real short render from generated footage (no AI, no voice).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { makeFootageJobs, parseScript, plan, placeVoice } from '../server/video/footage.mjs'

let pass = 0, fail = 0
const ok = (name, cond, extra = '') => { if (cond) pass++; else fail++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' ' + extra : ''}`) }
const SCRIPT = `[開場] 做完了 / 做法呢？
開場一句
[畫面 1 0-2 右] 第一步
先{填主題} | type a topic | 先填主題
[畫面 2] 看圖
[字卡] 流程 / 填 → 挑 → 拿
[結尾] 感謝觀看`

const p = parseScript(SCRIPT, 2)
ok('script parses', !p.errors.length && p.scenes.length === 5, p.errors.join())
ok('range, zoom, English and reading are read', p.scenes[1].from === 0 && p.scenes[1].to === 2 && p.scenes[1].zoom === '右' && p.scenes[1].lines[0].en === 'type a topic' && p.scenes[1].lines[0].say === '先填主題')
ok('missing clip number is refused', parseScript('[畫面 3]', 2).errors.length === 1)
ok('unknown block and text before any block are refused', parseScript('[片頭] a', 0).errors.length >= 1 && parseScript('hello', 0).errors.length >= 1)
const t = plan(p.scenes, [1, 2], 30)
ok('spare time is shared up to the wanted length', Math.abs(t.duration - 30) < 0.01 && t.scenes.every((s, i) => !i || Math.abs(s.a - t.scenes[i - 1].b) < 0.01))
ok('voice lines stay inside their scene', t.scenes.every((s) => s.lines.every((l) => l.t0 >= s.a && l.t1 <= s.b)))

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-footage-'))
const wav = path.join(root, 'v.wav')
spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-ar', '24000', '-ac', '1', wav])
placeVoice(wav, [{ start: 0, end: 1 }, { start: 1, end: 3 }], t.scenes, t.duration, path.join(root, 'o.wav'))
ok('voice track has the full length', Math.abs((fs.statSync(path.join(root, 'o.wav')).size - 44) / 48000 - 30) < 0.01)

const clip = path.join(root, 'a.mp4'), pic = path.join(root, 'b.png')
spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:duration=3:rate=30', '-pix_fmt', 'yuv420p', clip])
spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=360x640', '-frames:v', '1', pic])
for (const [look, shape] of [['howto', 'v'], ['promo', 'h']]) {
  const videosDir = path.join(root, look)
  const jobs = makeFootageJobs({ videosDir, voiceProfile: () => null, voiceTools: () => ({}), hostPng: null, probe: async () => ({}) })
  const r = jobs.create({ look, shape, target: 0, demoire: true }, '測試', '[開場] 開場\n[畫面 1 0-2] 第一步\n一句\n[畫面 2] 看圖\n[結尾] 完', { use: false, why: '測試' })
  for (const f of [clip, pic]) { const tmp = path.join(videosDir, r.id, 'src', 'up.part'); fs.copyFileSync(f, tmp); jobs.addFile(r.id, path.basename(f), tmp) }
  ok(`${look}: starts`, jobs.start(r.id).ok)
  for (let i = 0; i < 600 && jobs.active; i++) await new Promise((x) => setTimeout(x, 500))
  const dir = path.join(videosDir, r.id), m = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'))
  ok(`${look}: MP4 finished, working frames removed`, m.job.status === 'ready' && fs.statSync(path.join(dir, 'video.mp4')).size > 20000 && !fs.existsSync(path.join(dir, 'frames')), m.job.error || '')
}
try { fs.rmSync(root, { recursive: true, force: true }) } catch {}
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
