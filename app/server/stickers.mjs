// 貼圖工作台: the 40-sticker set lives inside TRACE. It keeps the recipe (fixed opening, reference picture,
// size, cut-out), each sticker's full prompt, its seed and its picture, so the set can be made again from the app.
// Pictures are made one at a time through the same image job as 生圖・改圖 (one job at a time on this PC).
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

export const REFERENCE_NAME = '2_Q版原圖.png'
export const REFERENCE_DIR = ['4_做好的作品', 'TRACE角色素材'] // inside 我的檔案
export const NOSCENE = '背景只有純淺薄荷綠，不要畫門、牆、水盆、海灘、水或任何場景道具。'
export const RECIPE = { version: 'sticker-v1', size: 'square', pixels: 1024, steps: 4, cutout: { tol: 40, shadowTol: 70 } }

// the 40 stickers: the meme (2025 台灣), where it comes from, and the expression and action for the character
export const ITEMS = [
 ['01', '來都來了', '2025 中期榜第一（TVBS）', '手拿行李箱，聳聳肩，表情無奈又認命。'],
 ['02', '從從容容游刃有餘', '王世堅質詢（TVBS）', '坐著，手拿一杯茶，表情很從容。'],
 ['03', '大展鴻圖', '攬佬神曲（TVBS）', '雙手高舉，跟著節奏左右搖擺，閉眼享受。'],
 ['04', '真冰涼', '吃播台詞（TVBS）', '捧著一碗冰，嘴巴鼓鼓的，露出爽快的表情。'],
 ['05', '露比醬嗨', '2025 冠軍（TVBS）', '雙手舉起，對著前方笑著大喊。'],
 ['06', '信我是秦始皇', 'TVBS', '雙手叉腰，挺起胸膛，一臉很自信的樣子。'],
 ['07', 'Look in my eyes', 'TVBS', '雙手抓著頭，眼睛睜大，表情激動地大吼。'],
 ['08', '義大利山海經', 'TVBS', '抱著一隻奇怪的小怪獸，歪著頭，表情困惑。'],
 ['09', '建議手臂加強', 'TVBS', '舉起手臂做出肌肉的動作，表情得意。'],
 ['10', '上車舞', 'TVBS', '原地扭動身體跳舞，手舞足蹈，笑得很開心。'],
 ['11', '肯恰拿', 'NOWnews', '比出 OK 手勢，笑著揮揮手，表示沒關係。'],
 ['12', '你後面有車', 'NOWnews', '驚慌地回頭指著後面，嘴巴張大大喊。'],
 ['13', '沒出息', 'TVBS', '垂著頭，一手放在後腦，表情有點不好意思。'],
 ['14', '誰敢想', 'UDN', '雙手捂著嘴，眼睛睜大，表情很驚訝。'],
 ['15', '竟然／居然', 'NOWnews', '一手指著自己，一手指著旁邊，歪著頭，表情疑惑。'],
 ['16', '破大房', 'NOWnews', '情緒崩潰，雙手抱頭，眼淚掉下來。'],
 ['17', 'LKK', '死語復興（TVBS，意思待確認）', '舉手打招呼，表情懷念又有點吐槽。'],
 ['18', 'Orz', '死語復興（TVBS）', '雙膝跪地、雙手撐地，整個人趴下去，表情無力。'],
 ['19', '阿娘喂', '死語復興（TVBS）', '雙手捧臉，眼睛睜大，表情誇張地驚嚇。'],
 ['20', '藍瘦香菇', '死語復興（TVBS）', '低頭垂肩，表情很難過，像要哭出來。'],
 ['21', '江西小太陽', '死語復興（TVBS）', '雙手捧著一顆小太陽，笑得很暖。'],
 ['22', '羅漢腳', '死語復興（TVBS）', '單身一個人站著，雙手插口袋，表情有點寂寞。'],
 ['23', '架恐怖', '死語復興（TVBS）', '雙手抓著頭髮，表情誇張地裝可怕。'],
 ['24', '脆', 'Threads 暱稱（BNext／UDN）', '捧著手機，眼睛發亮，很期待地往下滑。'],
 ['25', '有事就問脆', '聯合新聞網', '一手舉著手機，一手比出提問的手勢，表情認真。'],
 ['26', '鏟子超人', '花蓮 2025 志工（聯合新聞網）', '扛著一把大鏟子，流著汗，表情很努力。'],
 ['27', '海巡', '2025 網路行為（聯合新聞網）', '站著，手扶額頭，表情緊張，往遠方看。'],
 ['28', '買菜脆友', 'Yahoo 新聞', '抱著一大袋蔬菜，笑得很開心，像在逛市場。'],
 ['29', '跩個二五八萬', '死語（SETN 2026 專題，意思待確認）', '一手叉腰，下巴抬高，表情很得意很跩。'],
 ['30', '瞎趴', 'SETN 2026 專題（意思待確認）', '雙手一攤，表情無所謂，笑得很隨意。'],
 ['31', '哇哩咧', 'SETN 2026 專題（意思待確認）', '雙手抱頭，張大嘴，表情很驚訝。'],
 ['32', '詐', '2025 代表字（聯合報，不是迷因）', '雙手擋在胸前，身體往後縮，表情警覺。'],
 ['33', '淹', '2025 代表字（聯合報，不是迷因）', '站著，雙手高舉，表情慌張。'],
 ['34', '挺', '2025 代表字（聯合報，不是迷因）', '豎起大拇指比讚，表情有力地支持。'],
 ['35', '災', '2025 代表字（聯合報，不是迷因）', '抱著頭蹲下，表情很沮喪。'],
 ['36', '鏟', '2025 代表字（聯合報，不是迷因）', '雙手握著鏟子，用力鏟東西，表情專注。'],
 ['37', '亂', '2025 代表字（聯合報，不是迷因）', '頭髮亂翹，手舞足蹈，表情慌亂。'],
 ['38', '裂', '2025 代表字（聯合報，不是迷因）', '一手扶著臉頰，表情崩開，像快裂開。'],
 ['39', '稅', '2025 代表字（聯合報，不是迷因）', '手拿一張帳單，皺著眉頭，表情無奈。'],
 ['40', '韌', '2025 代表字（聯合報，不是迷因）', '雙手撐著，身體微彎但站得很穩，表情堅持。'],
]

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 12)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }

export function makeStickers({ dataDir, myDir, toolJobs, opening }) {
  const root = path.join(dataDir, 'stickers'), pics = path.join(root, 'pics'), setFile = path.join(root, 'set.json')
  const refPath = path.join(myDir, ...REFERENCE_DIR, REFERENCE_NAME)
  const legacyDir = path.join(myDir, ...REFERENCE_DIR.slice(0, 1), 'TRACE_LINE貼圖_2025迷因40') // made before the app kept the set
  fs.mkdirSync(pics, { recursive: true })
  let run = { running: false, mode: '', total: 0, done: 0, current: '', stop: false, error: '' }

  const promptFor = (action) => opening + action + NOSCENE
  const recipeInfo = () => ({ ...RECIPE, opening, openingHash: sha(opening), noScene: NOSCENE, reference: REFERENCE_NAME, referenceOk: fs.existsSync(refPath) })

  function load() {
    const saved = readJSON(setFile, null)
    const byId = saved?.items || {}
    const items = ITEMS.map(([n, name, source, action]) => {
      const prompt = promptFor(action)
      const old = byId[n] || { status: 'todo', seed: null }
      return { id: n, name, source, action, prompt, status: old.status, seed: old.seed ?? null, madeWith: old.madeWith || '', error: old.error || '', at: old.at || '', stale: !!old.madeWith && old.madeWith !== sha(prompt), ...(old.legacy ? { legacy: true } : {}) }
    })
    // a picture that is missing after a restart is not ready; an unfinished run is not running any more
    for (const it of items) {
      if (it.status === 'running') it.status = 'todo'
      if (it.status === 'ready' && !fs.existsSync(path.join(pics, it.id + '.png'))) it.status = 'todo'
    }
    // pictures made before the app kept the set: taken in once, with no seed (not recorded then)
    for (const it of items) {
      if (it.status !== 'todo' || fs.existsSync(path.join(pics, it.id + '.png'))) continue
      let names = []
      try { names = fs.readdirSync(legacyDir) } catch { names = [] }
      const f = names.filter((n) => n.startsWith(it.id + '_') && n.endsWith('.png')).map((n) => path.join(legacyDir, n))[0]
      if (f) { fs.copyFileSync(f, path.join(pics, it.id + '.png')); it.status = 'ready'; it.legacy = true; it.madeWith = '' }
    }
    save(items)
    return items
  }
  function save(items) {
    const byId = Object.fromEntries(items.map((it) => [it.id, { status: it.status, seed: it.seed, madeWith: it.madeWith, error: it.error, at: it.at, legacy: it.legacy || false }]))
    fs.writeFileSync(setFile, JSON.stringify({ recipe: RECIPE, openingHash: sha(opening), items: byId }, null, 2))
  }
  const patch = (id, p) => { const items = load(); const it = items.find((x) => x.id === id); if (!it) return null; Object.assign(it, p); save(items); return it }

  async function makeOne(id, mode) {
    const items = load(), it = items.find((x) => x.id === id)
    if (!it) throw new Error('沒有這一張。')
    if (!fs.existsSync(refPath)) throw new Error('找不到參考照片：' + path.join(...REFERENCE_DIR, REFERENCE_NAME))
    const ref = fs.readFileSync(refPath)
    const brief = { prompt: it.prompt, size: RECIPE.size, count: 1 }
    if (mode === 'reproduce' && it.seed !== null) brief.seed = it.seed
    // one job at a time on this PC: wait while another tool is working
    let r = null
    for (let i = 0; i < 600 && !run.stop; i++) {
      r = toolJobs.start('image', brief, [{ name: 'ref.png', buf: ref }])
      if (r.ok || !/另一個工具/.test(r.error || '')) break
      await sleep(3000)
    }
    if (!r?.ok) throw new Error(r?.error || '已停止。')
    patch(id, { status: 'running', error: '', at: new Date().toISOString() })
    for (;;) {
      await sleep(3000)
      if (run.stop && toolJobs.active === r.id) toolJobs.stop()
      const j = toolJobs.list().find((x) => x.id === r.id)
      if (!j || j.status === 'running') continue
      if (j.status !== 'ready') throw new Error(j.error || '這張沒有做出來。')
      const f = toolJobs.inside(j.id, j.files[0])
      fs.copyFileSync(f, path.join(pics, id + '.png'))
      const seed = (j.seeds || [])[0] ?? null
      return patch(id, { status: 'ready', seed, madeWith: sha(it.prompt), error: '', legacy: false, at: new Date().toISOString() })
    }
  }

  return {
    recipe: recipeInfo,
    list() { return { recipe: recipeInfo(), items: load(), run: { ...run, stop: undefined } } },
    picPath(file) { const id = String(file || '').replace(/\.png$/i, ''); return /^\d\d$/.test(id) ? path.join(pics, id + '.png') : null },
    /** make one sticker: mode 'reproduce' uses its saved seed, 'new' draws a new seed */
    async one(id, mode = 'reproduce') {
      if (run.running) return { ok: false, error: '貼圖正在一張一張做，請等它完成或按停止。' }
      run = { running: true, mode, total: 1, done: 0, current: id, stop: false, error: '' }
      try { await makeOne(id, mode); run.done = 1; return { ok: true } }
      catch (e) { run.error = String(e.message || e); patch(id, { status: 'error', error: run.error }); return { ok: false, error: run.error } }
      finally { run.running = false; run.current = '' }
    },
    /** make all stickers in order; mode 'reproduce' keeps every saved seed, 'new' draws new ones; only 'todo'/'error' skips ready ones unless all */
    async all(mode = 'reproduce', which = 'unfinished') {
      if (run.running) return { ok: false, error: '貼圖正在做，請等它完成。' }
      const ids = load().filter((x) => which === 'all' || x.status !== 'ready').map((x) => x.id)
      run = { running: true, mode, total: ids.length, done: 0, current: '', stop: false, error: '' }
      ;(async () => {
        try {
          for (const id of ids) {
            if (run.stop) break
            run.current = id
            try { await makeOne(id, mode); run.done++ }
            catch (e) { run.error = `${id}：${e.message || e}`; patch(id, { status: 'error', error: String(e.message || e) }) }
          }
        } finally { run.running = false; run.current = ''; run.stop = false }
      })()
      return { ok: true, total: ids.length }
    },
    stop() { if (!run.running) return false; run.stop = true; if (toolJobs.active) toolJobs.stop(); return true },
  }
}
