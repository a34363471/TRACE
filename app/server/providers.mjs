// Provider adapter layer: every AI call in TRACE goes through runAI().
// Claude Code and Codex CLIs are started in an isolated way (no personal hooks, plugins, MCP, rulebook or memory),
// in an empty work folder, and every call is written to the ledger with what the CLI reports.
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { WORK_DIR, all, get, getSettings, run } from './db.mjs'

const IS_WIN = process.platform === 'win32'
const MCP_EMPTY = path.join(WORK_DIR, 'mcp-empty.json')
fs.writeFileSync(MCP_EMPTY, JSON.stringify({ mcpServers: {} }))

export const PROVIDERS = {
  claude: { label: 'Claude', cmd: 'claude' },
  codex: { label: 'Codex', cmd: 'codex' },
}
// AI that runs on this PC. Not a sign-in service, so it is not in PROVIDERS (the 「連接你的 AI」 list): it is only offered
// where a small model is good enough, which today is the chat (it follows the written app guide; decks and scripts stay on Claude/Codex).
export const LOCAL_PROVIDERS = { ollama: { label: '本機 AI（Ollama）' } }
const OLLAMA = process.env.OLLAMA_HOST ? (/^https?:/.test(process.env.OLLAMA_HOST) ? process.env.OLLAMA_HOST : 'http://' + process.env.OLLAMA_HOST) : 'http://127.0.0.1:11434'
/** What the Ollama server itself reports: version and the models that are downloaded on this PC (never a guessed list). */
export async function ollamaStatus() {
  try {
    const sig = () => AbortSignal.timeout(3000)
    const v = await (await fetch(OLLAMA + '/api/version', { signal: sig() })).json()
    const t = await (await fetch(OLLAMA + '/api/tags', { signal: sig() })).json()
    return { running: true, version: v.version || null, models: (t.models || []).map((m) => ({ name: m.name, size: m.size ?? null })) }
  } catch { return { running: false, version: null, models: [] } }
}

// on Windows the CLI runs under cmd.exe: kill the whole tree, not just the shell
export function killTree(pid) {
  if (!pid) return
  try { if (IS_WIN) spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }); else process.kill(-pid) } catch { /* already gone */ }
}

// ---------- accounts ----------
export function accounts() { try { return JSON.parse(getSettings().accounts || '[]') } catch { return [] } }
export function activeAccount(provider) {
  const id = getSettings()['account_' + provider] || ''
  return accounts().find((a) => a.id === id && a.provider === provider) || null
}
export const accountEnv = (a) => (!a ? {} : a.provider === 'claude' ? { CLAUDE_CONFIG_DIR: a.dir } : { CODEX_HOME: a.dir })

const q = (a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)

/** Run a CLI. Arguments never contain user text (that goes through stdin). */
function exec(cmd, args, { input = null, timeout = 240000, cwd = WORK_DIR, env = {}, onSpawn = null } = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now()
    const child = spawn(IS_WIN ? [cmd, ...args].map(q).join(' ') : cmd, IS_WIN ? [] : args, { cwd, shell: IS_WIN, windowsHide: true, env: { ...process.env, NO_COLOR: '1', ...env } })
    if (onSpawn && child.pid) onSpawn(child)
    let out = '', err = ''
    child.stdout.setEncoding('utf8').on('data', (d) => (out += d))
    child.stderr.setEncoding('utf8').on('data', (d) => (err += d))
    const timer = setTimeout(() => { killTree(child.pid); err += '\n[TRACE] 超過時間限制，已停止。' }, timeout)
    child.on('error', (e) => { err += String(e) })
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err, ms: Date.now() - t0 }) })
    if (input != null) child.stdin.end(input, 'utf8'); else child.stdin.end()
  })
}

// ---------- detection (real versions and login state from the CLIs) ----------
let detectCache = null
export async function detect(force = false) {
  // a CLI that was missing or signed out a moment ago may be fixed now (just installed, just logged in): look again after 30 s
  if (detectCache && !force && (detectCache.ok || Date.now() - detectCache.at < 30000)) return detectCache.res
  const res = {}
  for (const [id, p] of Object.entries(PROVIDERS)) {
    const v = await exec(p.cmd, ['--version'], { timeout: 30000 })
    const item = { id, label: p.label, installed: v.code === 0, version: v.code === 0 ? v.out.trim().split('\n')[0] : null, loggedIn: null, authNote: '' }
    if (item.installed) {
      if (id === 'claude') {
        const a = await exec('claude', ['auth', 'status'], { timeout: 30000 })
        try { const j = JSON.parse(a.out); item.loggedIn = !!j.loggedIn; item.authNote = j.authMethod === 'claude.ai' ? 'Claude 訂閱帳號' : (j.authMethod || '') } catch { item.loggedIn = null; item.authNote = '無法讀取登入狀態' }
      } else {
        const a = await exec('codex', ['login', 'status'], { timeout: 30000 })
        const t = (a.out + a.err).trim()
        item.loggedIn = /logged in/i.test(t) && !/not logged in/i.test(t)
        item.authNote = /chatgpt/i.test(t) ? 'ChatGPT 帳號' : /api key/i.test(t) ? 'API Key' : ''
      }
    }
    if (item.installed && item.loggedIn) item.email = (await accountStatus({ provider: id })).email || ''
    res[id] = item
  }
  detectCache = { res, at: Date.now(), ok: Object.values(res).every((x) => x.installed && x.loggedIn) }
  return res
}

// ---------- token health ----------
export const promptHash = (provider, prompt) => crypto.createHash('sha1').update(provider + '\n' + prompt).digest('hex')
const today = () => new Date().toLocaleDateString('sv-SE')
export function todayTokens() {
  const r = get(`SELECT COALESCE(SUM(input_tokens),0) i, COALESCE(SUM(output_tokens),0) o, COALESCE(SUM(cache_read),0) cr, COUNT(*) n FROM calls WHERE substr(created_at,1,10)=? AND status != 'cached'`, today())
  return { input: r.i, output: r.o, cacheRead: r.cr, calls: r.n, total: r.i + r.o }
}
function preflight(promptHash) {
  const repeats = get(`SELECT COUNT(*) n FROM calls WHERE prompt_hash=? AND created_at >= datetime('now','localtime','-10 minutes')`, promptHash).n
  if (repeats >= 3) return '十分鐘內已經送出同樣的內容 3 次，TRACE 先暫停這個任務，避免重複消耗額度。'
  return null
}
// a spike is judged against the same AI's recent calls, on new input only: Codex counts its ~70k cached prompt inside
// input_tokens, so comparing it with Claude calls (cache reported apart) flagged every Codex call as a spike
const FRESH = `CASE WHEN provider='codex' THEN MAX(input_tokens - COALESCE(cache_read, 0), 0) ELSE input_tokens END`
function flagsFor(provider, inputTokens, cacheRead) {
  const fresh = provider === 'codex' ? Math.max(0, inputTokens - (cacheRead || 0)) : inputTokens
  const avg = get(`SELECT AVG(f) a, COUNT(*) n FROM (SELECT ${FRESH} f FROM calls WHERE status='ok' AND provider=? AND input_tokens IS NOT NULL ORDER BY id DESC LIMIT 20)`, provider)
  const f = []
  if (avg.n >= 5 && fresh > avg.a * 3) f.push('用量暴增：這次的輸入比最近平均高出 3 倍以上')
  return f
}

// ---------- calls ----------
let running = null
export const runningTask = () => running
// AI jobs waiting for their turn (one call at a time), oldest first, so the screens can say 「排隊中：在等前一件…」
const waiting = []
export const waitingTasks = () => waiting.map((w) => ({ task: w.task, since: w.since, behind: running?.task || null }))

function parseClaude(out) {
  const j = JSON.parse(out.trim().split('\n').filter(Boolean).pop())
  const u = j.usage || {}
  const models = Object.keys(j.modelUsage || {})
  return {
    text: j.result ?? '', isError: !!j.is_error, model: models.join(', ') || null,
    input: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0), output: u.output_tokens || 0,
    cacheRead: u.cache_read_input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0, cost: j.total_cost_usd ?? null,
  }
}
function parseCodex(out) {
  let text = '', input = 0, output = 0, cacheRead = 0, err = '', model = null
  for (const line of out.split('\n')) {
    if (!line.trim().startsWith('{')) continue
    let e; try { e = JSON.parse(line) } catch { continue }
    if (e.type === 'item.completed' && e.item?.type === 'agent_message') text = e.item.text || text
    if (e.type === 'turn.completed' && e.usage) { input += e.usage.input_tokens || 0; output += e.usage.output_tokens || 0; cacheRead += e.usage.cached_input_tokens || 0 }
    if (e.type === 'error' || e.type === 'turn.failed') err = e.message || e.error?.message || JSON.stringify(e)
    if (e.model) model = e.model
  }
  return { text, isError: !!err && !text, error: err, model, input, output, cacheRead, cacheWrite: 0, cost: null }
}

/** One request to the Ollama server on this PC. Token counts are the ones Ollama reports (prompt_eval_count / eval_count);
 *  there is no cost. Thinking is turned off: the chat only follows the written guide and a fast answer matters more. */
async function runOllama({ system, prompt, format, model, timeout, abort }) {
  const r = { ms: 0 }, t0 = Date.now(), ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeout)
  abort(() => ctl.abort())
  try {
    if (!model) return { r, parsed: null, error: '本機 AI（Ollama）裡還沒有下載任何模型。' }
    const res = await fetch(OLLAMA + '/api/chat', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }], ...(format ? { format } : {}), stream: false, think: false }) })
    const j = await res.json().catch(() => ({}))
    r.ms = Date.now() - t0
    if (!res.ok || j.error) return { r, parsed: null, error: `本機 AI 回報錯誤：${j.error || res.status}` }
    const text = String(j.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim()
    return { r, parsed: { text, isError: !text, model: j.model || model, input: j.prompt_eval_count ?? null, output: j.eval_count ?? null, cacheRead: null, cacheWrite: null, cost: null }, error: text ? '' : '本機 AI 沒有回覆內容' }
  } catch (e) {
    r.ms = Date.now() - t0
    return { r, parsed: null, error: e.name === 'AbortError' ? '本機 AI 被停止或超過時間限制。' : '連不到本機 AI（Ollama）：請確認它有開（工作列右下角的羊駝圖示）。' }
  } finally { clearTimeout(timer) }
}

/**
 * runAI({ task, prompt, provider?, model?, readDirs?, files? }) -> { ok, text, call }
 * Only ever started by a user action in the UI (TRACE never calls AI in the background).
 */
const QUEUE_WAIT = Number(process.env.TRACE_AI_QUEUE_MS ?? 600000)
export async function runAI({ task, prompt, system = '', format = null, provider, model, step, readDirs = [], files = [], timeout = 240000, tools = ['Read'], onWait }) {
  const s = getSettings()
  provider = provider || s.provider || 'claude'
  if (!PROVIDERS[provider] && !LOCAL_PROVIDERS[provider]) return { ok: false, error: '不認得這個 AI 服務。' }
  model = model ?? (s[`model_${provider}_${step}`] || s['model_' + provider] || '')
  if (provider === 'ollama' && !model) model = (await ollamaStatus()).models[0]?.name || ''
  if (provider !== 'ollama' && system) { prompt = system + '\n' + prompt; system = '' } // the CLIs get one text; Ollama gets a real system message
  const hash = promptHash(provider, system + prompt)
  const blocked = preflight(hash)
  if (blocked) {
    const info = run(`INSERT INTO calls(task, provider, model, status, error, prompt_hash, flags) VALUES(?,?,?,?,?,?,?)`, task, provider, model || null, 'blocked', blocked, hash, JSON.stringify(['已暫停']))
    return { ok: false, error: blocked, callId: Number(info.lastInsertRowid) }
  }
  // one AI call at a time: a second job waits its turn (up to 10 minutes) instead of failing at once.
  // Found 2026-12-10: a deck and a 創作室 post started together, and the deck failed halfway with this message.
  // While it waits it is listed in waitingTasks() and onWait(text) tells the job's own screen (e.g. a deck card) who it waits for.
  if (running) {
    const me = { task, since: Date.now() }
    waiting.push(me)
    try {
      let last = ''
      for (const t0 = Date.now(); running && Date.now() - t0 < QUEUE_WAIT;) {
        const t = `排隊中：在等前一件「${running.task}」做完`
        if (t !== last) { last = t; try { onWait?.(t) } catch {} }
        await new Promise((r) => setTimeout(r, 1000))
      }
    } finally { waiting.splice(waiting.indexOf(me), 1); try { onWait?.(null) } catch {} }
  }
  if (running) return { ok: false, error: `TRACE 正在做「${running.task}」，等了 10 分鐘還沒做完，請等它完成再試。` }
  const acc = activeAccount(provider)
  // the call is written to the ledger BEFORE it starts, so a crash or forced close still leaves a trace
  const callId = Number(run(`INSERT INTO calls(task, provider, account, model, status, prompt_hash, files) VALUES(?,?,?,?,?,?,?)`, task, provider, acc ? acc.label : LOCAL_PROVIDERS[provider] ? '這台電腦' : '預設帳號', model || null, 'running', hash, JSON.stringify(files)).lastInsertRowid)
  running = { task, provider, startedAt: Date.now(), callId, pid: null }
  const spawned = (child) => { running.pid = child.pid; run(`UPDATE calls SET pid=? WHERE id=?`, child.pid, callId) }
  let r, parsed, error = ''
  try {
    if (provider === 'claude') {
      const args = ['-p', '--output-format', 'json', '--setting-sources', 'project', '--strict-mcp-config', '--mcp-config', MCP_EMPTY, '--no-session-persistence', '--tools', tools.join(','), '--allowedTools', tools.join(',')]
      for (const d of readDirs) args.push('--add-dir', d)
      if (model) args.push('--model', model)
      r = await exec('claude', args, { input: prompt, timeout, env: accountEnv(acc), onSpawn: spawned })
      try { parsed = parseClaude(r.out) } catch { error = (r.err || r.out || '').trim().slice(0, 600) || 'Claude 沒有回傳結果' }
    } else if (provider === 'ollama') {
      ({ r, parsed, error } = await runOllama({ system, prompt, format, model, timeout, abort: (fn) => (running.abort = fn) }))
    } else {
      // --search is a top-level codex option (before exec); live web search for 問答
      const args = [...(tools.includes('WebSearch') ? ['--search'] : []), 'exec', '--json', '--ignore-user-config', '--ignore-rules', '--ephemeral', '--skip-git-repo-check', '-C', WORK_DIR, '-s', 'read-only']
      if (model) args.push('-m', model)
      args.push('-')
      r = await exec('codex', args, { input: prompt, timeout, env: accountEnv(acc), onSpawn: spawned })
      parsed = parseCodex(r.out)
      if (parsed.isError || (!parsed.text && r.code !== 0)) error = parsed.error || (r.err || '').trim().slice(-600) || 'Codex 沒有回傳結果'
    }
    if (parsed?.isError && !error) error = parsed.text || 'AI 回報錯誤'
  } finally {
    running = null
  }
  const p = parsed || {}
  const flags = p.input ? flagsFor(provider, p.input, p.cacheRead) : []
  if (error && /usage limit|rate limit|quota|429|hit your .*limit/i.test(error)) {
    flags.push('額度用完或被限流')
    const when = error.match(/try again (?:at|in) ([^.)]+)/i)?.[1]
    error = `${(PROVIDERS[provider] || LOCAL_PROVIDERS[provider]).label} 的額度目前用完了${when ? `（服務商說可以在 ${when} 再試）` : ''}。可以到設定改用另一個 AI 服務。\n原始訊息：${error}`
  }
  run(`UPDATE calls SET model=?, input_tokens=?, output_tokens=?, cache_read=?, cache_write=?, cost_reported=?, duration_ms=?, status=?, error=?, flags=?, pid=NULL WHERE id=?`,
    p.model || model || null, p.input ?? null, p.output ?? null, p.cacheRead ?? null, p.cacheWrite ?? null, p.cost ?? null, r?.ms ?? null, error ? 'error' : 'ok', error || null, JSON.stringify(flags), callId)
  if (error) return { ok: false, error, callId }
  return { ok: true, text: p.text, callId, flags }
}

/** A longer job where Claude may change files: only inside `cwd`, only file tools and the commands in `allowBash`
 *  (e.g. 'node render.mjs:*'). No network tools, no other shell commands. Logged in the ledger like runAI; it does not
 *  take runAI's single slot, so chat and decks keep working while a film is drawn. Claude only (Codex has no such limit). */
export async function runAgent({ task, prompt, cwd, allowBash = [], model, timeout = 5400000, onSpawn }) {
  const acc = activeAccount('claude')
  const callId = Number(run(`INSERT INTO calls(task, provider, account, model, status, prompt_hash) VALUES(?,?,?,?,?,?)`, task, 'claude', acc ? acc.label : '預設帳號', model || null, 'running', promptHash('claude', prompt)).lastInsertRowid)
  const allowed = ['Read', 'Write', 'Edit', 'Glob', 'Grep', ...allowBash.map((b) => `Bash(${b})`)]
  const args = ['-p', '--output-format', 'json', '--setting-sources', 'project', '--strict-mcp-config', '--mcp-config', MCP_EMPTY, '--no-session-persistence',
    '--tools', 'Read,Write,Edit,Glob,Grep' + (allowBash.length ? ',Bash' : ''), '--allowedTools', ...allowed, '--permission-mode', 'acceptEdits']
  if (model) args.push('--model', model)
  const r = await exec('claude', args, { input: prompt, timeout, cwd, env: accountEnv(acc), onSpawn: (c) => { run(`UPDATE calls SET pid=? WHERE id=?`, c.pid, callId); onSpawn?.(c) } })
  let parsed = null, error = ''
  try { parsed = parseClaude(r.out) } catch { error = (r.err || r.out || '').trim().slice(-600) || 'Claude 沒有回傳結果' }
  if (parsed?.isError && !error) error = parsed.text || 'AI 回報錯誤'
  if (error && /usage limit|rate limit|quota|429|hit your .*limit/i.test(error)) error = `Claude 的額度目前用完了。\n原始訊息：${error}`
  const p = parsed || {}
  run(`UPDATE calls SET model=?, input_tokens=?, output_tokens=?, cache_read=?, cache_write=?, cost_reported=?, duration_ms=?, status=?, error=?, pid=NULL WHERE id=?`,
    p.model || model || null, p.input ?? null, p.output ?? null, p.cacheRead ?? null, p.cacheWrite ?? null, p.cost ?? null, r?.ms ?? null, error ? 'error' : 'ok', error || null, callId)
  return error ? { ok: false, error, callId } : { ok: true, text: p.text, callId }
}

/** Who is signed in? Asks the CLI with the account's own config folder (no dir = this PC's own login); TRACE never reads the credential files.
 *  `email` and `plan` are only what the CLI's status command reports: Claude reports them, Codex does not. */
export async function accountStatus(a) {
  const env = a.dir ? accountEnv(a) : {}
  if (a.provider === 'claude') {
    const r = await exec('claude', ['auth', 'status'], { timeout: 30000, env })
    try { const j = JSON.parse(r.out); return { loggedIn: !!j.loggedIn, email: j.email || '', plan: j.subscriptionType || '', note: j.email ? '' : (j.authMethod || '') } } catch { return { loggedIn: null, note: '無法讀取登入狀態' } }
  }
  const r = await exec('codex', ['login', 'status'], { timeout: 30000, env })
  const t = (r.out + r.err).trim()
  const loggedIn = /logged in/i.test(t) && !/not logged in/i.test(t)
  const who = loggedIn ? await codexAccount(env) : null
  return { loggedIn, email: who?.email || '', plan: who?.planType || '', note: /chatgpt/i.test(t) ? 'ChatGPT 帳號' : /api key/i.test(t) ? 'API Key' : '' }
}

/** Codex's own app-server tells which account is signed in (account/read). Only email and plan are kept; no AI call. */
function codexAccount(env) {
  return new Promise((resolve) => {
    const child = spawn(IS_WIN ? 'codex app-server' : 'codex', IS_WIN ? [] : ['app-server'], { shell: IS_WIN, windowsHide: true, env: { ...process.env, ...env } })
    let buf = '', done = false
    const end = (value) => { if (done) return; done = true; clearTimeout(timer); killTree(child.pid); resolve(value) }
    const timer = setTimeout(() => end(null), 15000)
    const send = (o) => child.stdin.write(JSON.stringify(o) + '\n')
    child.on('error', () => end(null)); child.on('close', () => end(null)); child.stdin.on('error', () => {})
    child.stdout.setEncoding('utf8').on('data', (d) => {
      buf += d
      for (const line of buf.split('\n')) { try { const j = JSON.parse(line); if (j.id === 2) return end(j.result?.account || null) } catch { /* not a whole line yet */ } }
    })
    send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'trace', version: '0.1' } } }); send({ method: 'initialized' }); send({ id: 2, method: 'account/read', params: {} })
  })
}

/** Stop the AI call in progress (used when TRACE is closed properly). */
export function stopRunning(reason) {
  if (!running) return false
  killTree(running.pid); running.abort?.()
  run(`UPDATE calls SET status='interrupted', error=?, pid=NULL WHERE id=?`, reason, running.callId)
  running = null
  return true
}
/** After a crash or forced close: calls still marked running never finished. End their CLI process and say so honestly. */
export function recoverCalls() {
  for (const c of all(`SELECT id, pid, created_at FROM calls WHERE status='running'`)) {
    const recent = Date.now() - new Date(c.created_at.replace(' ', 'T')).getTime() < 6 * 3600 * 1000 // an old pid may belong to another program by now
    if (c.pid && recent) killTree(c.pid)
    run(`UPDATE calls SET status='interrupted', error=?, pid=NULL WHERE id=?`, 'TRACE 被關掉時這次呼叫還在進行：用量不知道（CLI 沒有回報），背後的 AI 程式已經結束。', c.id)
  }
}

export function ledger(limit = 200) {
  return all(`SELECT * FROM calls ORDER BY id DESC LIMIT ?`, limit).map((c) => ({ ...c, flags: JSON.parse(c.flags || '[]'), files: JSON.parse(c.files || '[]') }))
}
