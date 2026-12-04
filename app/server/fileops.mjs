// Chat file actions on this PC (desktop, documents, downloads). The AI only turns the user's sentence into a small
// JSON request; names are looked up here (no file list is sent to the cloud) and nothing changes until the user
// presses the button on the card. Deleting computer files goes to the Windows Recycle Bin.
// (TRACE's own items are a different thing: their delete buttons stay permanent.)
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const ZH = { desktop: '桌面', documents: '文件', downloads: '下載', ai: 'AI 工具' }
const LOOK_ONLY = ['ai'] // C:\AI (image / music tools): find and show where, never move, rename, create or delete
const FOLDERS = { desktop: ['桌面', 'Desktop'], documents: ['文件', 'Documents'], downloads: [null, 'Downloads'] }

/** The three places the chat may touch. TRACE_FILE_ROOTS (JSON) replaces them in tests. */
export function defaultRoots(env = process.env) {
  if (env.TRACE_FILE_ROOTS) return JSON.parse(env.TRACE_FILE_ROOTS)
  const home = os.homedir(), drive = path.join(home, 'OneDrive')
  const roots = Object.fromEntries(Object.entries(FOLDERS).map(([key, [zh, en]]) => {
    const found = [zh && path.join(drive, zh), key !== 'downloads' && path.join(drive, en), path.join(home, en)].filter(Boolean).find((p) => fs.existsSync(p))
    return [key, found || path.join(home, en)]
  }))
  if (fs.existsSync('C:/AI')) roots.ai = path.resolve('C:/AI')
  return roots
}

export const FILE_PROMPT = `你可以幫使用者整理這台電腦「桌面、文件、下載」裡的檔案和資料夾。只有當使用者明確要你看資料夾裡有什麼、整理、找、打開所在位置、建立資料夾、改名、搬移或刪除時，整個回覆只輸出一行 JSON，不要加任何其他文字：
{"actions":[{"op":"list|organize|find|reveal|mkdir|rename|move|delete","root":"desktop|documents|downloads|ai","path":"名稱或相對路徑","toRoot":"desktop|documents|downloads","toPath":"目的地資料夾的相對路徑（根目錄就留空）","newName":"新名稱"}]}
使用者問某個地方有什麼用 list（path 留空就是整個桌面／文件／下載）；要你整理、收一收、分類用 organize，不用先問怎麼分（TRACE 會依類型分好給使用者確認）。
檔名不用先確認：TRACE 在這台電腦比對名稱，直接照使用者講的名稱輸出 JSON（可以沒有副檔名）。
move 要有 toRoot；rename 要有 newName；mkdir 的 path 是新資料夾的路徑；不知道東西在哪個位置時省略 root。使用者沒說清楚是哪一個或要搬到哪裡，就先用一般文字問。要先給使用者看清單時直接輸出 list 的 JSON；使用者說「全部刪掉／清空」時用 list 並加 "then":"delete"（TRACE 會接著問要刪哪幾個）。整理時有不要動的東西，用 organize 加 "skip":["圖片" 之類的類型或檔名]。不要只用嘴巴說「我列給你看」。同一句還要打開某個畫面時，在 JSON 下一行加 <go>代號</go>。
ai 是 C:/AI（生圖、配樂等工具，例如生圖的 ComfyUI 用 run_nvidia_gpu.bat 開啟），只能 find 和 reveal。使用者想開生圖工具時，用 reveal、root 用 ai、path 用 run_nvidia_gpu.bat。
TRACE 會把清單做成卡片，使用者按確認後才真的執行，所以不要說「已經做好了」。其他情況照常用文字回覆。你看不到檔案內容，也不能執行程式或操作畫面。`

class Refusal extends Error {}
const no = (msg) => { throw new Refusal(msg) }
const low = (p) => path.resolve(p).toLowerCase()
const within = (child, parent) => low(child) === low(parent) || low(child).startsWith(low(parent) + path.sep)
const isLink = (p) => { try { return fs.lstatSync(p).isSymbolicLink() } catch { return false } }
const BAD_NAME = /[<>:"|?*\u0000-\u001f]|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i

function parts(rel) {
  const list = String(rel || '').split(/[\\/]+/).filter(Boolean)
  for (const x of list) if (x === '.' || x === '..' || BAD_NAME.test(x)) no(`「${x}」這個名稱不能用。`)
  return list
}

export function makeFileOps({ roots = defaultRoots(), protectedPaths = [], recycle = recycleBin } = {}) {
  const label = (full) => {
    for (const [key, root] of Object.entries(roots)) if (within(full, root)) return [ZH[key], path.relative(root, full)].filter(Boolean).join('\\')
    return path.basename(full)
  }
  // every path that is read or written must pass here, at planning time and again when it runs
  function check(full, { allowRoot = false } = {}) {
    const root = Object.values(roots).find((r) => within(full, r))
    if (!root) no('只能動桌面、文件、下載裡面的東西。')
    if (!allowRoot && low(full) === low(root)) no('不能對整個「桌面／文件／下載」動手。')
    // a junction or shortcut folder inside a root must not lead outside it
    let deep = path.resolve(full)
    while (!fs.existsSync(deep) && path.dirname(deep) !== deep) deep = path.dirname(deep)
    if (!within(fs.realpathSync(deep), fs.realpathSync(root))) no('這個位置實際上指到桌面、文件、下載以外的地方，我不碰。')
    if (isLink(full)) no('這是連結（捷徑式資料夾），我不碰。')
    return path.resolve(full)
  }
  const lookOnly = (full) => LOOK_ONLY.some((k) => roots[k] && within(full, roots[k]))
  function writable(full) { if (lookOnly(full)) no('「AI 工具」資料夾我只能找和打開位置，不會改裡面的東西。') }
  function guard(full) { // things TRACE itself needs: never move, rename or delete them
    writable(full)
    if (protectedPaths.some((p) => within(full, p) || within(p, full))) no(`「${label(full)}」是 TRACE 自己在用的資料夾（或裡面包含它），搬走或刪掉會讓 TRACE 壞掉，所以我不做。`)
  }

  const bare = (s) => String(s).toLowerCase().replace(/[\s_\-.]+/g, '')
  function search(term, rootKeys, limit = 200) {
    const want = bare(term), hits = []
    let seen = 0
    const walk = (dir, depth) => {
      let list = []
      try { list = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
      for (const e of list) {
        if (++seen > 20000 || hits.length >= limit) return
        if (e.name.startsWith('.') || e.name.startsWith('~$') || e.name === 'node_modules' || e.name === 'desktop.ini' || e.isSymbolicLink()) continue
        const full = path.join(dir, e.name), name = bare(e.name), stem = bare(path.parse(e.name).name)
        if (name.includes(want)) hits.push({ full, depth, dir: e.isDirectory(), exact: name === want || stem === want })
        if (e.isDirectory() && depth < 2) walk(full, depth + 1)
      }
    }
    if (want) for (const k of rootKeys) walk(roots[k], 0)
    return hits.sort((a, b) => Number(b.exact) - Number(a.exact) || a.depth - b.depth)
  }

  const keysFor = (root) => (root ? (roots[root] ? [root] : no('只能動桌面、文件、下載裡面的東西。')) : Object.keys(roots))
  // one existing item from what the user said; asks again instead of guessing
  function locate(a) {
    const rel = parts(a.path)
    if (!rel.length) no('要先說是哪一個檔案或資料夾。')
    const keys = keysFor(a.root)
    const direct = keys.map((k) => path.join(roots[k], ...rel)).filter((p) => fs.existsSync(p))
    if (direct.length === 1) return check(direct[0])
    let hits = direct.map((full) => ({ full }))
    if (!hits.length) {
      const all = search(rel.at(-1), keys)
      const exact = all.filter((h) => h.exact)
      const best = exact.filter((h) => h.depth === exact[0]?.depth)
      if (best.length === 1) return check(best[0].full)
      hits = best.length ? best : all
    }
    const err = new Refusal(hits.length ? `「${rel.at(-1)}」找到不只一個或名稱不完全一樣，我不亂猜。請打完整名稱，並說在桌面、文件還是下載。` : `在${keys.map((k) => ZH[k]).join('、')}裡找不到「${rel.at(-1)}」。`)
    err.found = hits.slice(0, 8).map((h) => h.full)
    throw err
  }
  const free = (to) => { if (fs.existsSync(to)) no(`「${label(to)}」已經有同名的東西，我不會蓋掉它。要換個名字，還是先不動？`); return to }

  function step(a, coming = new Set()) { // coming: folders this same request will create first
    if (a.op === 'mkdir') {
      const rel = parts(a.path)
      if (!rel.length) no('要先說新資料夾叫什麼。')
      const [key] = keysFor(a.root || 'desktop')
      const to = free(check(path.join(roots[key], ...rel)))
      writable(to)
      coming.add(low(to))
      return { op: 'mkdir', to }
    }
    const from = locate(a)
    if (a.op === 'reveal') return { op: 'reveal', from }
    guard(from)
    if (a.op === 'delete') return { op: 'delete', from }
    if (a.op === 'rename') {
      let name = parts(a.newName)
      if (name.length !== 1) no('新名稱不能空白，也不能包含資料夾路徑。')
      name = name[0]
      if (fs.statSync(from).isFile() && !path.extname(name)) name += path.extname(from) // keep the file type
      return { op: 'rename', from, to: free(check(path.join(path.dirname(from), name))) }
    }
    if (a.op === 'move') {
      if (!a.toRoot) no('要先說搬到桌面、文件還是下載。')
      const [key] = keysFor(a.toRoot)
      let dir = check(path.join(roots[key], ...parts(a.toPath)), { allowRoot: true })
      if (!fs.existsSync(dir) && a.toPath) {
        const found = search(parts(a.toPath).at(-1), [key]).filter((h) => h.exact && h.dir)
        if (found.length === 1) dir = check(found[0].full)
      }
      if (!coming.has(low(dir)) && (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory())) no(`目的地「${label(dir)}」不存在。要先建這個資料夾，還是搬到別的地方？`)
      writable(dir)
      if (within(dir, from)) no('不能把資料夾搬進它自己裡面。')
      return { op: 'move', from, to: free(check(path.join(dir, path.basename(from)))) }
    }
    return no('這個動作我還不會。')
  }

  const view = (s) => ({ op: s.op, from: s.from ? label(s.from) : null, to: s.to ? label(s.to) : null, folder: !!(s.from && fs.existsSync(s.from) && fs.statSync(s.from).isDirectory()) })

  // tidy loose files into folders by type. Only files lying directly in the folder; folders, shortcuts and programs stay.
  const KINDS = [['圖片', 'jpg jpeg png gif webp heic bmp'], ['影片', 'mp4 mov mkv avi webm'], ['音樂', 'mp3 wav m4a flac ogg'],
    ['文件', 'doc docx pdf txt md ppt pptx xls xlsx csv'], ['壓縮檔', 'zip rar 7z']].map(([name, ext]) => [name, new Set(ext.split(' '))])
  const entries = (dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith('.') && !e.name.startsWith('~$') && e.name.toLowerCase() !== 'desktop.ini' && !e.isSymbolicLink())
  function folderOf(a) {
    const [key] = keysFor(a.root || 'desktop')
    const dir = parts(a.path).length ? locate({ ...a, root: key }) : check(roots[key], { allowRoot: true })
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) no(`「${label(dir)}」不是資料夾。`)
    return dir
  }
  function listDir(a) {
    const dir = folderOf(a), all = entries(dir).sort((x, y) => Number(y.isDirectory()) - Number(x.isDirectory()) || x.name.localeCompare(y.name, 'zh-TW'))
    if (!all.length) return { text: `${label(dir)}是空的。`, plan: null }
    const shown = all.slice(0, 40)
    // 「全部刪掉」: show what is there first, then ask which ones; nothing is planned yet
    const ask = a.then === 'delete' ? '我不會一次全刪。要刪哪幾個？打名稱給我就好；之後還要按確認，刪掉的會進資源回收筒。' : ''
    return { text: `${label(dir)}有 ${all.length} 個項目${all.length > shown.length ? `，先列出 ${shown.length} 個` : ''}。${ask}`,
      plan: { status: 'list', found: shown.map((e) => ({ full: path.join(dir, e.name), show: label(path.join(dir, e.name)) + (e.isDirectory() ? '\\' : '') })) } }
  }
  function organize(a) {
    const dir = folderOf(a)
    writable(dir)
    const moves = [], folders = new Map()
    let left = 0
    const skip = (Array.isArray(a.skip) ? a.skip : []).map(bare).filter(Boolean) // 「照片不要動」: a type or part of a name
    const skipped = (name, kind) => skip.some((x) => bare(name).includes(x) || (kind && (kind.includes(x) || x.includes(kind) || (kind === '圖片' && x.includes('照片')))))
    for (const e of entries(dir)) {
      if (!e.isFile()) continue
      const kind = KINDS.find(([, set]) => set.has(path.extname(e.name).slice(1).toLowerCase()))?.[0]
      const from = path.join(dir, e.name), to = kind && path.join(dir, kind, e.name)
      const taken = kind && fs.existsSync(path.join(dir, kind)) && !fs.statSync(path.join(dir, kind)).isDirectory()
      if (!kind || skipped(e.name, kind) || taken || fs.existsSync(to) || protectedPaths.some((p) => within(from, p)) || moves.length >= 200) { left++; continue }
      if (!fs.existsSync(path.join(dir, kind))) folders.set(kind, { op: 'mkdir', to: check(path.join(dir, kind)) })
      moves.push({ op: 'move', from: check(from), to: check(to) })
    }
    if (!moves.length) return { text: `${label(dir)}沒有需要分類的檔案。`, plan: null }
    const steps = [...folders.values(), ...moves]
    return { text: `${label(dir)}的 ${moves.length} 個檔案可以依類型分好${left ? `，另外 ${left} 個（捷徑、程式、認不出、同名或你說不要動的）不動` : ''}。按「確認」之前什麼都不會動。`,
      plan: { status: 'waiting', steps: steps.map((s) => ({ ...s, view: view(s) })), done: 0 } }
  }

  /** AI request -> { text, plan }. File names live only in the plan (shown on the card), not in the reply text. */
  function plan(actions) {
    const list = Array.isArray(actions) ? actions.filter((a) => a && typeof a === 'object') : []
    if (!list.length || list.length > 10) return { text: '一次最多做 10 個動作，請說清楚要處理哪些。', plan: null }
    const first = list[0]
    try {
      if (first.op === 'list') return listDir(first)
      if (first.op === 'organize') return organize(first)
      if (first.op === 'find') {
        const term = parts(first.path).at(-1)
        const hits = term ? search(term, keysFor(first.root), 12).map((h) => h.full) : []
        if (!hits.length) return { text: '找不到名稱符合的檔案或資料夾（只找桌面、文件、下載和 AI 工具資料夾，往下三層）。', plan: null }
        return { text: `找到 ${hits.length} 個，列在下面。`, plan: { status: 'list', found: hits.map((full) => ({ full, show: label(full) })) } }
      }
      const coming = new Set()
      const steps = list.map((a) => step(a, coming))
      if (steps.every((s) => s.op === 'reveal')) return { text: '找到了，按按鈕打開它的位置。', plan: { status: 'list', found: steps.map((s) => ({ full: s.from, show: label(s.from) })) } }
      const touched = steps.flatMap((s) => [s.from, s.to]).filter(Boolean).map(low)
      if (new Set(touched).size !== touched.length) no('這幾個動作互相牽連，請分開一次做一個。')
      return { text: '我打算這樣做，請看下面的卡片。按「確認」之前什麼都不會動。', plan: { status: 'waiting', steps: steps.map((s) => ({ ...s, view: view(s) })), done: 0 } }
    } catch (e) {
      if (!(e instanceof Refusal)) throw e
      return { text: e.message, plan: e.found?.length ? { status: 'list', found: e.found.map((full) => ({ full, show: label(full) })) } : null }
    }
  }

  const move = (from, to) => {
    free(to)
    try { fs.renameSync(from, to) } catch (e) {
      if (e.code === 'EXDEV') no('兩個位置在不同磁碟，我目前搬不了。')
      if (['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) no(`「${label(from)}」正在被其他程式使用，關掉那個程式再試一次。`)
      throw e
    }
  }
  /** Run a confirmed plan, re-checking every path. Stops at the first problem and says how far it got. */
  function execute(p) {
    if (p.status !== 'waiting') return { plan: p, error: '這張卡片已經處理過了。' }
    let done = 0
    try {
      for (const s of p.steps) {
        if (s.from) { check(s.from); guard(s.from); if (!fs.existsSync(s.from)) no(`「${label(s.from)}」已經不在原本的位置了。`) }
        if (s.to) { check(s.to); writable(s.to) }
        if (s.op === 'mkdir') { free(s.to); fs.mkdirSync(s.to, { recursive: true }) }
        else if (s.op === 'delete') recycle(s.from)
        else move(s.from, s.to)
        done++
      }
    } catch (e) {
      return { plan: { ...p, status: done ? 'partial' : 'failed', done, error: e.message }, error: e.message }
    }
    return { plan: { ...p, status: 'done', done }, error: null }
  }
  /** Put moved / renamed items back and remove folders it created (only while still empty). Deletes: use the Recycle Bin. */
  function undo(p) {
    if (!['done', 'partial'].includes(p.status)) return { plan: p, error: '這張卡片沒有可以復原的動作。' }
    const todo = p.steps.slice(0, p.done).filter((s) => s.op !== 'delete').reverse()
    if (!todo.length) return { plan: p, error: '刪除的東西請到資源回收筒按「還原」。' }
    try {
      for (const s of todo) {
        check(s.to)
        if (s.op === 'mkdir') {
          if (fs.existsSync(s.to) && fs.readdirSync(s.to).length) no(`「${label(s.to)}」裡面已經有東西，不會刪掉它。`)
          if (fs.existsSync(s.to)) fs.rmdirSync(s.to)
        } else {
          if (!fs.existsSync(s.to)) no(`「${label(s.to)}」已經不在了，沒辦法復原。`)
          guard(s.to); check(s.from); move(s.to, s.from)
        }
      }
    } catch (e) {
      return { plan: p, error: e.message }
    }
    return { plan: { ...p, status: 'undone' }, error: null }
  }

  return { plan, execute, undo, check }
}

/** Windows Recycle Bin via .NET. The path travels in an environment variable, never inside the command text. */
function recycleBin(full) {
  const script = "Add-Type -AssemblyName Microsoft.VisualBasic; $p=$env:TRACE_RECYCLE; $fs=[Microsoft.VisualBasic.FileIO.FileSystem]; "
    + "if (Test-Path -LiteralPath $p -PathType Container) { $fs::DeleteDirectory($p,'OnlyErrorDialogs','SendToRecycleBin') } else { $fs::DeleteFile($p,'OnlyErrorDialogs','SendToRecycleBin') }"
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop'; " + script], { env: { ...process.env, TRACE_RECYCLE: full }, windowsHide: true, timeout: 120000 })
  if (r.status !== 0 || fs.existsSync(full)) throw new Error(`「${path.basename(full)}」沒有刪除成功，可能正在被其他程式使用。`)
}
