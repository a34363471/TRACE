// One command for every test: `npm test`. Starts a throwaway TRACE (own port, own temp data folder, never the
// real data), runs all suites, then removes the temp folder. No AI calls, so it costs no quota.
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = process.env.TRACE_TEST_PORT || '5399'
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-test-'))
const env = { ...process.env, TRACE_PORT: PORT, TRACE_DATA_DIR: data }
const browser = [process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find((p) => p && fs.existsSync(p))
if (browser) env.CHROME = browser

if (!fs.existsSync(path.join(app, 'dist', 'index.html'))) { console.error('還沒有建置畫面，請先執行 npm run build。'); process.exit(2) }
const up = async () => { try { return (await fetch(`http://127.0.0.1:${PORT}/`)).ok } catch { return false } }
if (await up()) { console.error(`連接埠 ${PORT} 已經有程式在用。請關掉它，或設定 TRACE_TEST_PORT。`); process.exit(2) }

const summary = []
const suite = (name, file) => {
  console.log(`\n===== ${name} =====`)
  const r = spawnSync(process.execPath, [path.join('tests', file)], { cwd: app, env, encoding: 'utf8', maxBuffer: 1e8 })
  const lines = (r.stdout + r.stderr).split('\n')
  // only problems and the totals; passing lines would bury them
  console.log(lines.filter((l) => !l.startsWith('PASS ')).join('\n').trim())
  summary.push(`${r.status === 0 ? '通過' : '失敗'}  ${name}  ${lines.filter((l) => / passed, \d+ failed/.test(l)).join('')}`)
}

suite('Word 樣板讀寫', 'report.mjs')
suite('Word 專題格式樣板（封面、目錄、分節頁碼）', 'word-thesis.mjs')
suite('聊天的檔案動作', 'fileops.mjs')
suite('聊天幫你打開對的功能', 'intent.mjs')
suite('聊天用本機 AI（不呼叫模型）', 'localchat.mjs')
suite('簡報排版（HTML＋PPTX）', 'deck.mjs')
suite('簡報製作流程（假的 AI）', 'deck-job.mjs')
suite('用主題做影片（假的 AI）', 'topic-job.mjs')
suite('照腳本做片', 'footage.mjs')
const server = spawn(process.execPath, ['server/index.mjs'], { cwd: app, env, stdio: 'ignore' })
try {
  for (let i = 0; i < 40 && !(await up()); i++) await new Promise((r) => setTimeout(r, 250))
  // another program took the port after the check above: the suites would test (and change) that program instead
  if (server.exitCode !== null) { console.error(`測試用的 TRACE 沒有啟動（連接埠 ${PORT} 可能被別的程式搶走了），停止測試。`); process.exit(2) }
  suite('主要 API', 'regression.mjs')
  suite('畫面操作', 'ui.mjs')
  suite('其他功能', 'features.mjs') // last: it closes the test server
} finally {
  server.kill()
  try { fs.rmSync(data, { recursive: true, force: true }) } catch {}
}
console.log('\n===== 總結 =====\n' + summary.join('\n'))
process.exit(summary.some((s) => s.startsWith('失敗')) ? 1 : 0)
