// 資源包: like the resource packs of a game. Each pack says what it unlocks, how big it is (measured on the home PC
// on 2026-12-04 unless marked otherwise), what the computer needs, and whether this computer has it. Nothing is
// installed until the user presses the pack's button; installing opens a visible PowerShell window that runs fixed
// commands (never text sent by the page), so the user sees every step and any question Windows asks.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile, spawn } from 'node:child_process'
import { MODELS } from './models.mjs'

const IS_WIN = process.platform === 'win32'
const SOFFICE = ['C:/Program Files/LibreOffice/program/soffice.exe', 'C:/Program Files (x86)/LibreOffice/program/soffice.exe']
const OLLAMA_MODEL = 'qwen3.5:4b' // the small chat model tried on the home PC
const WINGET = '--exact --accept-package-agreements --accept-source-agreements'

/** Run a program and collect its output; never throws. `shell` is needed for npm's .cmd shims (claude, codex). */
const run = (cmd, args, { timeout = 30000, shell = false } = {}) => new Promise((ok) =>
  execFile(cmd, args, { windowsHide: true, timeout, shell }, (e, out, err) => ok({ ok: !e, out: String(out || '').trim(), err: String(err || '').trim() })))
const where = async (cmd) => IS_WIN ? (await run('where.exe', [cmd])).ok : (await run('which', [cmd])).ok

/** A program installed a moment ago is on the PATH Windows keeps, not on the one TRACE started with: read it again. */
async function refreshPath() {
  if (!IS_WIN) return
  const r = await run('powershell.exe', ['-NoProfile', '-Command', "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"])
  if (r.ok && r.out) {
    const have = new Set((process.env.PATH || '').split(';').map((x) => x.toLowerCase()))
    process.env.PATH = [process.env.PATH, ...r.out.split(';').filter((x) => x && !have.has(x.toLowerCase()))].join(';')
  }
}

const model = (id) => MODELS.find((m) => m.id === id)

// what each pack unlocks is written for the user; `check` looks at this computer
export const PACKS = [
  { id: 'base', icon: '⭐', name: '基本包', size: '約 0.3 GB', sizeGB: 0.3, measured: true, required: true,
    unlocks: ['打開 TRACE、看成果展示', 'Skill 圖鑑、使用說明', '放參考檔、整理檔案'],
    note: '「安裝 TRACE」已經裝好了（Node.js 和 TRACE 本身）。' },
  { id: 'claude', icon: '🧠', name: 'AI 大腦：Claude', group: 'ai', size: '約 0.3 GB', sizeGB: 0.33, measured: true,
    unlocks: ['做簡報、寫報告、問答', '分析參考影片', '寫影片腳本、動畫分鏡'],
    note: '和 Codex 裝一個就能用，兩個都裝可以互相備援。要有 Claude 帳號（訂閱或 API）。',
    script: ['npm.cmd install -g @anthropic-ai/claude-code', 'Update-Path'], login: ['Say "瀏覽器會打開 Claude 的官方登入頁，密碼只打在那裡，TRACE 看不到。"', 'claude.cmd auth login'] },
  { id: 'codex', icon: '🧠', name: 'AI 大腦：Codex', group: 'ai', size: '約 0.5 GB', sizeGB: 0.5, measured: true,
    unlocks: ['做簡報、寫報告、問答', '分析參考影片', '寫影片腳本、動畫分鏡'],
    note: '和 Claude 裝一個就能用。要有 ChatGPT 帳號（Plus 以上）或 OpenAI API Key。',
    script: ['npm.cmd install -g @openai/codex', 'Update-Path'], login: ['Say "瀏覽器會打開 OpenAI 的官方登入頁，密碼只打在那裡，TRACE 看不到。"', 'codex.cmd login'] },
  { id: 'ffmpeg', icon: '🎬', name: '剪片工具（FFmpeg）', size: '約 0.7 GB', sizeGB: 0.7, measured: true,
    unlocks: ['做影片、剪片、照腳本做片', '自動卡點剪輯', '影片縮圖和長度'],
    script: [`winget install --id Gyan.FFmpeg ${WINGET}`] },
  { id: 'browser', icon: '🌐', name: '瀏覽器（Edge 或 Chrome）', size: 'Windows 內建', sizeGB: 0, measured: true,
    unlocks: ['簡報逐頁自動檢查', '主題影片的畫面'],
    note: 'Windows 本來就有 Edge，通常不用裝。', guide: 'https://www.microsoft.com/edge' },
  { id: 'python', icon: '🔍', name: '分析包（Python）', size: '約 0.5–0.9 GB', sizeGB: 0.9, measured: true,
    unlocks: ['學影片風格（本機分析）', '音樂節拍分析、卡點剪輯'],
    note: '大小是家裡電腦量的（含其他套件，新電腦通常比較小）。',
    script: ['if (-not (Get-Command python -ErrorAction SilentlyContinue) -or -not (python -c "print(1)" 2>$null)) {', `  winget install --id Python.Python.3.12 ${WINGET}`, '  Update-Path', '}',
      'python -m pip install --upgrade librosa numpy pillow'] },
  { id: 'whisper', icon: '👂', name: '聽寫包（faster-whisper）', size: '約 0.5 GB', sizeGB: 0.5, measured: true, needs: ['python'],
    unlocks: ['語音變文字、自動字幕', '口白節奏分析', '配音時挑最清楚的一次'],
    note: '不需要顯示卡。要先裝「分析包」。',
    script: ['python -m pip install --upgrade faster-whisper opencc-python-reimplemented', 'Say "下載語音辨識模型（small，約 0.5 GB）…"', "python -c \"from faster_whisper import WhisperModel; WhisperModel('small')\""] },
  { id: 'pdf', icon: '📄', name: 'PDF 包（LibreOffice）', size: '約 0.7 GB', sizeGB: 0.75, measured: true,
    unlocks: ['報告存成 PDF，保留學校樣板格式', '在 App 裡預覽 Word、PPT'],
    script: [`winget install --id TheDocumentFoundation.LibreOffice ${WINGET}`] },
  { id: 'ollama', icon: '💬', name: '本機聊天包（Ollama）', size: '約 6.4 GB', sizeGB: 6.4, measured: true,
    unlocks: ['聊天不花 Claude／Codex 額度', '文字不送到雲端'],
    note: '程式約 3.3 GB，聊天模型約 3.1 GB。沒有顯示卡也能跑，只是比較慢。',
    script: [`winget install --id Ollama.Ollama ${WINGET}`, 'Update-Path', 'Start-Process ollama -ArgumentList serve -WindowStyle Hidden -ErrorAction SilentlyContinue', 'Start-Sleep 5', `ollama pull ${OLLAMA_MODEL}`] },
  { id: 'tts', icon: '🎙️', name: '配音包（Qwen3-TTS）', size: '約 9.4 GB', sizeGB: 9.4, measured: true, gpuGB: 6,
    unlocks: ['用存好的聲音（或你自己的）唸稿', '影片旁白配音'],
    note: '聲音樣本不在包裡：用「搬家」帶過來，或在小工具重新錄。目前要照官方說明安裝到 C:/AI/tools/qwen-tts。', guide: model('qwen-tts').guide },
  { id: 'ace', icon: '🎵', name: '作曲包（ACE-Step）', size: '約 16 GB', sizeGB: 16, measured: true, gpuGB: 4,
    unlocks: ['AI 配樂（選曲風和長度）', '剪片時用 AI 配樂'],
    note: '目前要照官方說明安裝到 C:/AI/tools/ace-step。', guide: model('ace-step').guide },
  { id: 'comfyui', icon: '🖼️', name: '生圖包（ComfyUI）', size: '約 34 GB', sizeGB: 34, measured: true, gpuGB: 16,
    unlocks: ['一句話生圖', '給一張圖叫它改（換場景、換畫風）'],
    note: '最大的一包。目前要照官方說明安裝到 C:/AI/ComfyUI_windows_portable，並下載 Qwen-Image-Edit 模型。', guide: model('comfyui').guide },
]

/** What this computer has, pack by pack. `ctx` gives the checks that live in the server (browser finder, AI login state). */
export async function packStatus(ctx, force = false) {
  if (force) await refreshPath()
  const prov = await ctx.detect(force)
  const [ff, py, ol, gpuQ] = await Promise.all([where('ffmpeg'), run('python', ['-c', "import importlib.util as u;print(','.join(m for m in ['librosa','numpy','PIL','faster_whisper'] if u.find_spec(m)))"]),
    where('ollama'), run('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'])])
  const mods = new Set(py.ok ? py.out.split(',').filter(Boolean) : [])
  const olm = ol ? await ctx.ollamaStatus() : { models: [] }
  const [gName, gMB] = gpuQ.ok ? gpuQ.out.split('\n')[0].split(',').map((x) => x.trim()) : []
  const gpu = gpuQ.ok ? { name: gName, gb: Math.round(Number(gMB) / 1024) } : null
  let freeGB = null
  try { const s = fs.statfsSync(os.homedir()); freeGB = Math.round((s.bavail * s.bsize) / 1e9 * 10) / 10 } catch { /* older Node */ }
  // A CLI installed from inside the Claude desktop app (a Store app) lands in that app's private copy of AppData, which
  // programs started from the desktop cannot see: say so instead of a bare "not installed" (found 2026-12-04).
  const hidden = (cmd) => IS_WIN && !!process.env.LOCALAPPDATA && (() => { try { return fs.readdirSync(path.join(process.env.LOCALAPPDATA, 'Packages')).some((d) => /^Claude_/.test(d) && fs.existsSync(path.join(process.env.LOCALAPPDATA, 'Packages', d, 'LocalCache', 'Roaming', 'npm', cmd + '.cmd'))) } catch { return false } })()
  const ai = (p, cmd) => (!p?.installed ? { have: false, state: hidden(cmd) ? '只裝在 Claude App 裡面，TRACE 看不到。按「安裝」裝到這台電腦' : '沒有安裝' } : p.loggedIn ? { have: true, state: `已登入${p.email ? '・' + p.email : ''}` } : { have: false, state: '已安裝，還沒登入', login: true })
  const have = {
    base: { have: true, state: `Node.js ${process.version}` },
    claude: ai(prov.claude, 'claude'), codex: ai(prov.codex, 'codex'),
    ffmpeg: { have: ff, state: ff ? '已安裝' : '沒有安裝' },
    browser: { have: !!ctx.findBrowser(), state: ctx.findBrowser() ? path.basename(ctx.findBrowser()) : '找不到' },
    python: { have: py.ok && mods.has('librosa') && mods.has('numpy') && mods.has('PIL'), state: !py.ok ? '沒有 Python' : mods.has('librosa') ? '已安裝' : '有 Python，缺分析套件' },
    whisper: { have: mods.has('faster_whisper') && model('whisper').installed(), state: !mods.has('faster_whisper') ? '沒有安裝' : model('whisper').installed() ? '已安裝' : '缺語音辨識模型' },
    pdf: { have: SOFFICE.some((x) => fs.existsSync(x)), state: SOFFICE.some((x) => fs.existsSync(x)) ? '已安裝' : '沒有安裝' },
    ollama: { have: ol && olm.models.length > 0, state: !ol ? '沒有安裝' : olm.models.length ? `模型：${olm.models.map((m) => m.name).join('、')}` : '已安裝，還沒有模型（或 Ollama 沒在執行）' },
    tts: { have: !!model('qwen-tts').installed(), state: model('qwen-tts').installed() ? '已安裝' : '沒有安裝' },
    ace: { have: !!model('ace-step').installed(), state: model('ace-step').installed() ? '已安裝' : '沒有安裝' },
    comfyui: { have: !!model('comfyui').installed(), state: model('comfyui').installed() ? '已安裝' : '沒有安裝' },
  }
  const packs = PACKS.map(({ script, login, ...p }) => {
    const h = have[p.id] || { have: false, state: '' }
    let blocked = ''
    if (!h.have && p.gpuGB && !gpu) blocked = `需要 NVIDIA 顯示卡（${p.gpuGB} GB 以上），這台電腦沒有偵測到`
    else if (!h.have && p.gpuGB && gpu && gpu.gb < p.gpuGB) blocked = `需要 NVIDIA 顯示卡 ${p.gpuGB} GB 以上，這台是 ${gpu.gb} GB`
    else if (!h.have && p.needs?.some((n) => !have[n]?.have)) blocked = `要先裝「${PACKS.find((x) => x.id === p.needs.find((n) => !have[n]?.have)).name}」`
    const lowDisk = !h.have && freeGB != null && p.sizeGB > 0 && freeGB < p.sizeGB * 1.5
    return { ...p, ...h, blocked, lowDisk, auto: !!script }
  })
  return { packs, gpu, freeGB, at: new Date().toISOString() }
}

const SCRIPT_HEAD = `$ErrorActionPreference = 'Continue'
function Say($t) { Write-Host ''; Write-Host $t -ForegroundColor Cyan }
function Update-Path { $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') }
`

/** The install script of one pack. BOM: Windows PowerShell 5.1 reads a .ps1 without one as ANSI and breaks the Chinese. */
export function packScript(p, steps) {
  return '﻿' + [SCRIPT_HEAD, `Say "=== TRACE 資源包：${p.name}（${p.size}）==="`, 'Say "安裝中，視窗裡的字跑完之前請不要關掉。Windows 問你要不要允許時，按「是」。"', ...steps,
    'Say "跑完了。回到 TRACE 按「重新檢查」，看這個資源包有沒有變成「已安裝」。有紅字的話，把這個視窗拍給 AI 看。"', "Read-Host '按 Enter 關閉這個視窗'"].join('\r\n')
}

/** Open a visible window that installs one pack. Only the fixed script above ever runs. */
export function installPack(id, workDir, { loginOnly = false } = {}) {
  const p = PACKS.find((x) => x.id === id)
  if (!p) return { ok: false, error: '沒有這個資源包。' }
  if (!p.script) return { ok: false, error: '這個資源包目前不能一鍵安裝，請按「安裝說明」。' }
  const steps = loginOnly ? p.login || [] : [...p.script, ...(p.login || [])]
  if (!steps.length) return { ok: false, error: '這個資源包不用登入。' }
  if (!IS_WIN) return { ok: false, error: '一鍵安裝只支援 Windows。' }
  fs.mkdirSync(workDir, { recursive: true })
  const f = path.join(workDir, `install-${p.id}.ps1`)
  fs.writeFileSync(f, packScript(p, steps), 'utf8')
  spawn('cmd.exe', ['/c', `start "TRACE 資源包" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${f}"`], { detached: true, stdio: 'ignore', windowsHide: false, windowsVerbatimArguments: true }).unref()
  return { ok: true }
}

/** The official install guide of a pack that cannot be installed with one button (fixed URLs only). */
export const packGuide = (id) => PACKS.find((x) => x.id === id)?.guide || null
