// 貼圖工作台: the 40-sticker set lives inside TRACE. It keeps the recipe (fixed opening, reference picture,
// size, cut-out), each sticker's direction (meaning, mood, action, expression), the prompt that was really used,
// and the seed, so the set can be made again from the app. Pictures are made one at a time through the same
// image job as 生圖・改圖 (one job at a time on this PC).
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// the caption (meme name, pixel look A) is drawn by sticker_caption.py, never by the AI
const CAPTION_SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sticker_caption.py')
// the built-in characters' pictures ship with the app, so a new computer (empty 我的檔案) can still draw them;
// a copy the user keeps in 我的檔案 wins when it is there
const SHIPPED = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets')
const pickRef = (own, shipped) => fs.existsSync(own) || !fs.existsSync(path.join(SHIPPED, shipped)) ? own : path.join(SHIPPED, shipped)
export const PACK_PARENT = '4_做好的作品' // inside 我的檔案; each set of finished, captioned pictures is a folder in it
const DIGITS = '一二三四五六七八九'
export const chineseNumber = (n) => (n < 10 ? DIGITS[n - 1] : `${n < 20 ? '' : DIGITS[Math.floor(n / 10) - 1]}十${n % 10 ? DIGITS[(n % 10) - 1] : ''}`)

export const REFERENCE_NAME = '2_Q版原圖.png'
export const REFERENCE_DIR = ['4_做好的作品', 'TRACE角色素材'] // inside 我的檔案
// 黑髮男生: the same fixed-opening method as the TRACE character; his own first picture is the reference
export const BLACK_OPENING = '請畫附圖裡的同一個角色，不要改設計：黑色短髮微微蓬鬆，黑色大大的眼睛有白色高光，臉頰紅紅的；米白色寬鬆連帽外套，裡面是深灰色 T 恤；深藍色長褲；白色小球鞋。Q 版約 2 頭身（頭和身體差不多大）、短短的手腳。畫風：和附圖一模一樣的清楚方形像素風，格子大、深色清楚外框、白色和淡色平塗加少量高光。全身、置中、單一角色、純淺薄荷綠背景（#cdeed9）、腳下不要影子、畫面不要有文字、頭上不要有任何符號、背景不要有任何場景。這次的動作和表情是：'
export const NOSCENE = '背景只有純淺薄荷綠，不要畫門、牆、水盆、海灘、水或任何場景道具。'
export const RECIPE = { version: 'sticker-v2', size: 'square', pixels: 1024, steps: 4, cutout: { tol: 40, shadowTol: 70 } }

// The 40 stickers. Each row: id, name, where the meme comes from, meaning (null = 未確認, not written as fact),
// mood, action and expression. The character's fixed opening (CHARACTER_OPENING) is put in front of every prompt
// unchanged; only this part is different for each sticker.
const ROWS = [
 ['01', '來都來了', '2025 中期榜第一（TVBS）', '既然都來了，只好硬著頭皮做下去', '認命、無奈', '手拿行李箱，聳聳肩', '表情無奈又認命'],
 ['02', '從從容容游刃有餘', '王世堅質詢（TVBS）', '遇到難事也很從容、應付得來', '從容、自在', '坐著，手拿一杯茶', '表情很從容'],
 ['03', '大展鴻圖', '攬佬神曲（TVBS）', null, '亢奮、享受節奏', '雙手高舉，跟著節奏左右搖擺', '閉眼享受'],
 ['04', '真冰涼', '吃播台詞（TVBS）', null, '爽快、滿足', '捧著一碗冰，嘴巴鼓鼓的', '露出爽快的表情'],
 ['05', '露比醬嗨', '2025 冠軍（TVBS）', '來自 AiScReam 歌曲的互動喊話「露比醬，嗨！」，很嗨地打招呼', '熱情、有精神', '雙手舉起', '對著前方笑著大喊'],
 ['06', '信我是秦始皇', 'TVBS', '對離譜的說法表示「我才不信」，語氣調侃（源自秦始皇詐騙簡訊梗）', '調侃、自信', '雙手叉腰，挺起胸膛', '一臉很自信的樣子'],
 ['07', 'Look in my eyes', 'TVBS', null, '激動', '雙手抓著頭', '眼睛睜大，激動地大吼'],
 ['08', '義大利山海經', 'TVBS', '抱著一隻 AI 生成的怪獸（義大利腦腐迷因，內容荒誕、沒有實際意義）', '困惑', '抱著一隻奇怪的小怪獸', '歪著頭，表情困惑'],
 ['09', '建議手臂加強', 'TVBS', null, '得意', '舉起手臂做出肌肉的動作', '表情得意'],
 ['10', '上車舞', 'TVBS', '被點名跳「上車舞」：用手勢邀請上車，最後說「拜拜，下車嘍」（抖音團播梗）', '歡樂、起勁', '原地扭動身體跳舞，手舞足蹈', '笑得很開心'],
 ['11', '肯恰拿', 'NOWnews', null, '輕鬆、不在意', '比出 OK 手勢，揮揮手', '笑著，表示沒關係'],
 ['12', '你後面有車', 'NOWnews', null, '驚慌', '驚慌地回頭指著後面', '嘴巴張大大喊'],
 ['13', '沒出息', 'TVBS', null, '不好意思', '垂著頭，一手放在後腦', '表情有點不好意思'],
 ['14', '誰敢想', 'UDN', null, '驚訝', '雙手捂著嘴', '眼睛睜大，很驚訝'],
 ['15', '竟然／居然', 'NOWnews', null, '疑惑', '一手指著自己，一手指著旁邊', '歪著頭，表情疑惑'],
 ['16', '破大房', 'NOWnews', null, '崩潰', '雙手抱頭', '眼淚掉下來'],
 ['17', 'LKK', '死語復興（TVBS）', null, '懷念、吐槽', '舉手打招呼', '表情懷念又有點吐槽'],
 ['18', 'Orz', '死語復興（TVBS）', '雙膝跪地、雙手撐地，表示服了、無力', '無力、服了', '雙膝跪地、雙手撐地，整個人趴下去', '表情無力'],
 ['19', '阿娘喂', '死語復興（TVBS）', '驚嚇時的感嘆', '驚嚇', '雙手捧臉', '眼睛睜大，表情誇張'],
 ['20', '藍瘦香菇', '死語復興（TVBS）', '「難受想哭」的諧音梗', '難過', '低頭垂肩', '表情很難過，像要哭出來'],
 ['21', '江西小太陽', '死語復興（TVBS）', null, '溫暖', '雙手捧著一顆小太陽', '笑得很暖'],
 ['22', '羅漢腳', '死語復興（TVBS）', '單身、身邊沒有伴的人（台語詞）', '寂寞', '單身一個人站著，雙手插口袋', '表情有點寂寞'],
 ['23', '架恐怖', '死語復興（TVBS）', null, '誇張', '雙手抓著頭髮', '表情誇張地裝可怕'],
 ['24', '脆', 'Threads 暱稱（BNext／UDN）', 'Threads 在台灣的暱稱「脆」', '期待', '捧著手機', '眼睛發亮，很期待地往下滑'],
 ['25', '有事就問脆', '聯合新聞網', null, '認真', '一手舉著手機，一手比出提問的手勢', '表情認真'],
 ['26', '鏟子超人', '花蓮 2025 志工（聯合新聞網）', '2025 年花蓮的志工拿鏟子清淤，被稱為「鏟子超人」', '努力', '扛著一把大鏟子', '流著汗，表情很努力'],
 ['27', '海巡', '2025 網路行為（聯合新聞網）', null, '緊張', '站著，手扶額頭，往遠方看', '表情緊張'],
 ['28', '買菜脆友', 'Yahoo 新聞', '在 Threads 上買菜、分享買菜經驗的用戶', '開心', '抱著一大袋蔬菜', '笑得很開心，像在逛市場'],
 ['29', '跩個二五八萬', '死語（SETN 2026 專題）', null, '得意、很跩', '一手叉腰，下巴抬高', '表情很得意很跩'],
 ['30', '瞎趴', 'SETN 2026 專題', null, '無所謂', '雙手一攤', '表情無所謂，笑得很隨意'],
 ['31', '哇哩咧', 'SETN 2026 專題', null, '驚訝', '雙手抱頭，張大嘴', '表情很驚訝'],
 ['32', '詐', '2025 代表字（聯合報，不是迷因）', '詐騙、欺騙', '警覺', '雙手擋在胸前，身體往後縮', '表情警覺'],
 ['33', '淹', '2025 代表字（聯合報，不是迷因）', '淹水、淹沒', '慌張', '站著，雙手高舉', '表情慌張'],
 ['34', '挺', '2025 代表字（聯合報，不是迷因）', '支持、撐住', '有力', '豎起大拇指比讚', '表情有力地支持'],
 ['35', '災', '2025 代表字（聯合報，不是迷因）', '災害', '沮喪', '抱著頭蹲下', '表情很沮喪'],
 ['36', '鏟', '2025 代表字（聯合報，不是迷因）', '用鏟子用力鏟', '專注', '雙手握著鏟子，用力鏟東西', '表情專注'],
 ['37', '亂', '2025 代表字（聯合報，不是迷因）', '混亂、亂成一團', '慌亂', '頭髮亂翹，手舞足蹈', '表情慌亂'],
 ['38', '裂', '2025 代表字（聯合報，不是迷因）', '裂開、快撐不住', '快崩潰', '一手扶著臉頰', '表情崩開，像快裂開'],
 ['39', '稅', '2025 代表字（聯合報，不是迷因）', '稅、要繳的錢', '無奈', '手拿一張帳單，皺著眉頭', '表情無奈'],
 ['40', '韌', '2025 代表字（聯合報，不是迷因）', '有韌性，撐得住', '堅持', '雙手撐著，身體微彎但站得很穩', '表情堅持'],
]
// The category comes from the source written in each row (a fact, not a guess): the 2025 keyword list, the 死語 lists,
// chart or song or famous-line memes, and everything else that news outlets reported as a trend.
export const GROUP_ORDER = ['2025 代表字', '死語復興', '榜單・台詞・神曲', '新聞與網路流行', '我的梗']
export function groupOf(source) {
  if (/代表字/.test(source)) return '2025 代表字'
  if (/死語/.test(source)) return '死語復興'
  if (/榜|神曲|台詞|質詢|冠軍/.test(source)) return '榜單・台詞・神曲'
  return '新聞與網路流行'
}
// the expression is written after 「表情：」 in the prompt, so a leading 表情 is dropped here
export const ITEMS = ROWS.map(([id, name, source, meaning, mood, action, expression]) => ({ id, name, source, group: groupOf(source), meaning, mood, action, expression: expression.replace(/^表情/, '') }))
export const DIRECTION_FIELDS = ['meaning', 'mood', 'action', 'expression']

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 12)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }

/** The text added after the fixed opening. The meaning sentence is left out when it is 未確認 (never written as fact). */
export function directionText(d) {
  const meaning = d.meaning ? `梗的意思：${d.meaning}。` : ''
  return `（以下是這張的方向，不要把文字畫進圖裡）${meaning}${d.mood ? `情緒：${d.mood}。` : ''}動作：${d.action}。${d.expression ? `表情：${d.expression}。` : ''}`
}

export function makeStickers({ dataDir, myDir, toolJobs, opening }) {
  const root = path.join(dataDir, 'stickers'), customFile = path.join(root, 'custom.json'), charFile = path.join(root, 'characters.json')
  // The characters the studio can draw: the two built in, then the user's own (a picture, a name, optional looks).
  // Each keeps its own pictures and its own set.json. characters.json also keeps the names the user gave the built-in ones.
  const charData = () => ({ names: {}, custom: [], imported: {}, ...(readJSON(charFile, {}) || {}) })
  const saveCharData = (d) => { fs.mkdirSync(root, { recursive: true }); fs.writeFileSync(charFile, JSON.stringify(d, null, 2)) }
  const BUILTIN = [
    { id: 'trace', name: 'TRACE 小助手', opening, get ref() { return pickRef(path.join(myDir, ...REFERENCE_DIR, REFERENCE_NAME), 'char-trace.png') }, refLabel: path.join(...REFERENCE_DIR, REFERENCE_NAME), dir: root, legacy: true, builtin: true },
    { id: 'black', name: '小黑', opening: BLACK_OPENING, get ref() { return pickRef(path.join(myDir, PACK_PARENT, '角色-黑髮男生', '01_打招呼.png'), 'char-black.png') }, refLabel: path.join(PACK_PARENT, '角色-黑髮男生', '01_打招呼.png'), dir: path.join(root, 'black'), legacy: false, builtin: true },
  ]
  const ownOpening = (k) => k.style === 'from'
    ? `請畫圖1裡的同一個角色，臉、髮型、衣服、配件都照圖1，不要改設計${k.look ? '：' + k.look : ''}。畫風完全照圖2（另一個角色的貼圖）：同樣的像素格子大小、深色外框、上色方式、頭身比例和可愛程度，不要保留圖1原本的寫實質感。全身、置中、單一角色、純淺薄荷綠背景（#cdeed9）、腳下不要影子、畫面不要有文字、頭上不要有任何符號、背景不要有任何場景。這次的動作和表情是：`
    : `請畫附圖裡的同一個角色，不要改設計${k.look ? '：' + k.look : ''}。畫風：${k.style === 'own' ? '和附圖一模一樣的畫風' : '清楚方形像素風，格子大、深色清楚外框、平塗加少量高光'}。全身、置中、單一角色、純淺薄荷綠背景（#cdeed9）、腳下不要影子、畫面不要有文字、頭上不要有任何符號、背景不要有任何場景。這次的動作和表情是：`
  const chars = () => {
    const d = charData()
    return [
      ...BUILTIN.map((c) => ({ ...c, name: d.names[c.id] || c.name })),
      ...d.custom.filter((k) => /^k\d+$/.test(k.id)).map((k) => ({ id: k.id, name: k.name, look: k.look || '', style: k.style || 'pixel', styleFrom: k.styleFrom || '', opening: ownOpening(k),
        ref: path.join(root, k.id, k.ref || 'ref.png'), refLabel: `你放的參考圖（${k.name}）`, dir: path.join(root, k.id), legacy: false, builtin: false })),
    ]
  }
  /** 'pixel' | 'own' | 'from' (draw in the style of another character, whose id is styleFrom) */
  const styleKind = (style, styleFrom, selfId = '') => {
    if (style !== 'from') return { style: style === 'own' ? 'own' : 'pixel', styleFrom: '' }
    const s = chars().find((x) => x.id === styleFrom && x.id !== selfId)
    return s && fs.existsSync(s.ref) ? { style: 'from', styleFrom: s.id } : { error: '請選一個有參考圖的角色當風格。' }
  }
  const charOf = (id) => chars().find((c) => c.id === id) || chars()[0]
  const picsOf = (c) => path.join(c.dir, 'pics'), setFileOf = (c) => path.join(c.dir, 'set.json')
  const picName = (c, id) => (c.id === 'trace' ? '' : c.id + '__') + id + '.png'
  const legacyDir = path.join(myDir, PACK_PARENT, 'TRACE_LINE貼圖_2025迷因40') // made before the app kept the set
  for (const c of chars()) fs.mkdirSync(picsOf(c), { recursive: true })
  let run = { running: false, mode: '', char: 'trace', total: 0, done: 0, current: '', stop: false, error: '' }

  // stickers the user wrote themself (what the character does, optional expression and words). New ones belong to one
  // character (char); older ones written as 「我的梗」 have no char and are offered to every character, as before.
  const customs = (charId) => (readJSON(customFile, []) || []).filter((x) => /^c\d+$/.test(x.id) && (!x.char || !charId || x.char === charId))
    .map((x) => ({ id: x.id, name: x.name, source: x.char ? '自己寫的' : '我自己的梗', group: '我的梗', meaning: x.meaning || null, mood: x.mood || '', action: x.action, expression: x.expression || '', custom: true, own: !!x.char, caption: x.caption ?? x.name, legacyPic: !!x.legacyPic }))
  const allItems = (charId) => [...ITEMS, ...customs(charId)]
  // 黑髮男生's pictures were drawn before the studio kept them (我的檔案/4_做好的作品/角色-黑髮男生): taken in once as his
  // stickers, copied (the originals are not touched), with no prompt or seed because none was written down then.
  function importBlack() {
    const d = charData()
    if (d.imported.black) return
    const src = path.join(myDir, PACK_PARENT, '角色-黑髮男生')
    let names = []
    try { names = fs.readdirSync(src).filter((n) => /^\d+_.+\.png$/i.test(n)).sort() } catch { return }
    if (!names.length) return
    const list = readJSON(customFile, []) || []
    let next = Math.max(0, ...list.map((x) => Number(String(x.id).slice(1)) || 0))
    const c = BUILTIN[1], set = readJSON(setFileOf(c), null) || { recipe: RECIPE, items: {} }
    set.items = set.items || {}
    fs.mkdirSync(picsOf(c), { recursive: true })
    for (const n of names) {
      const id = 'c' + ++next, name = n.replace(/^\d+_/, '').replace(/\.png$/i, '')
      list.push({ id, char: 'black', name, caption: '', action: '（舊圖，當時沒有記下動作）', expression: '', mood: '', legacyPic: true })
      fs.copyFileSync(path.join(src, n), path.join(picsOf(c), id + '.png'))
      set.items[id] = { status: 'ready', seed: null, madeWith: '', madePrompt: '', error: '', at: fs.statSync(path.join(src, n)).mtime.toISOString(), legacy: true }
    }
    fs.writeFileSync(customFile, JSON.stringify(list, null, 2))
    fs.writeFileSync(setFileOf(c), JSON.stringify(set, null, 2))
    saveCharData({ ...d, imported: { ...d.imported, black: true } })
  }
  try { importBlack() } catch { /* the folder is optional */ }

  // the direction a sticker is drawn with: the default from ITEMS, unless the user changed it (saved in set.json)
  const directionOf = (item, over) => {
    const d = { ...item }
    if (over) for (const k of DIRECTION_FIELDS) if (k in over) d[k] = over[k] === '' ? null : over[k]
    return d
  }
  const promptOf = (c, d) => c.opening + directionText(d) + NOSCENE
  const recipeInfo = (c) => ({ ...RECIPE, opening: c.opening, openingHash: sha(c.opening), noScene: NOSCENE, reference: c.refLabel, referenceOk: fs.existsSync(c.ref), character: c.name })

  function load(c) {
    const saved = readJSON(setFileOf(c), null)
    const byId = saved?.items || {}
    const pics = picsOf(c)
    const items = allItems(c.id).map((base) => {
      const old = byId[base.id] || { status: 'todo', seed: null }
      const d = directionOf(base, old.dir)
      const prompt = promptOf(c, d)
      const made = old.madePrompt || ''
      return {
        id: base.id, name: base.name, source: base.source, group: base.group, custom: !!base.custom, own: !!base.own, legacyPic: !!base.legacyPic,
        // the words put on the picture when a set is made ('' = no words); the user may change them
        caption: old.caption ?? base.caption ?? base.name,
        meaning: d.meaning, mood: d.mood, action: d.action, expression: d.expression,
        meaningOk: !!d.meaning, edited: !!old.dir,
        prompt, status: old.status, seed: old.seed ?? null, madeWith: old.madeWith || '', madePrompt: made,
        error: old.error || '', at: old.at || '',
        // the picture was made with a prompt that is not the current one: make it again to change it
        stale: !!old.madeWith && old.madeWith !== sha(prompt),
        // a picture from before the app kept the set: its seed and prompt were not written down
        legacy: !!old.legacy,
      }
    })
    // a picture that is missing after a restart is not ready; an unfinished run is not running any more
    for (const it of items) {
      if (it.status === 'running' && !(run.running && run.char === c.id && run.current === it.id)) it.status = 'todo'
      if (it.status === 'ready' && !fs.existsSync(path.join(pics, it.id + '.png'))) it.status = 'todo'
    }
    // pictures made before the app kept the set: taken in once, with no seed (not recorded then); only the TRACE character has them
    if (c.legacy) for (const it of items) {
      if (it.custom || it.status !== 'todo' || fs.existsSync(path.join(pics, it.id + '.png'))) continue
      let names = []
      try { names = fs.readdirSync(legacyDir) } catch { names = [] }
      const f = names.filter((n) => n.startsWith(it.id + '_') && n.endsWith('.png')).map((n) => path.join(legacyDir, n))[0]
      if (f) { fs.copyFileSync(f, path.join(pics, it.id + '.png')); it.status = 'ready'; it.legacy = true; it.madeWith = '' }
    }
    save(c, items)
    return items
  }
  function save(c, items) {
    const prev = readJSON(setFileOf(c), null)?.items || {}
    const byId = Object.fromEntries(items.map((it) => [it.id, {
      status: it.status, seed: it.seed, madeWith: it.madeWith, madePrompt: it.madePrompt, error: it.error, at: it.at,
      legacy: it.legacy || false, ...(prev[it.id]?.dir ? { dir: prev[it.id].dir } : {}), ...(prev[it.id]?.caption !== undefined ? { caption: prev[it.id].caption } : {}),
    }]))
    fs.mkdirSync(c.dir, { recursive: true })
    fs.writeFileSync(setFileOf(c), JSON.stringify({ recipe: RECIPE, openingHash: sha(c.opening), items: byId }, null, 2))
  }
  const patch = (c, id, p) => { const items = load(c); const it = items.find((x) => x.id === id); if (!it) return null; Object.assign(it, p); save(c, items); return it }

  async function makeOne(c, id, mode) {
    const items = load(c), it = items.find((x) => x.id === id)
    if (!it) throw new Error('沒有這一張。')
    if (!fs.existsSync(c.ref)) throw new Error('找不到參考照片：' + c.refLabel)
    const ref = fs.readFileSync(c.ref)
    // a character drawn "in the style of" another one: that character's reference picture goes in as picture 2
    const styler = c.style === 'from' && c.styleFrom ? chars().find((x) => x.id === c.styleFrom) : null
    if (c.style === 'from' && !(styler && fs.existsSync(styler.ref))) throw new Error('找不到風格參考的角色圖，請在「改名字・換參考圖」重新選風格。')
    const inputs = [{ name: 'ref.png', buf: ref }, ...(styler ? [{ name: 'style.png', buf: fs.readFileSync(styler.ref) }] : [])]
    // 'reproduce' uses the prompt and seed this sticker was made with; with no saved seed a new one is drawn
    const reproduce = mode === 'reproduce' && it.seed !== null
    const prompt = reproduce && it.madePrompt ? it.madePrompt : it.prompt
    const brief = { prompt, size: RECIPE.size, count: 1, sticker: { char: c.id, id } } // marked so 成果展示 lists it under 貼圖, not 圖片
    if (reproduce) brief.seed = it.seed
    // one job at a time on this PC: wait while another tool is working
    let r = null
    for (let i = 0; i < 600 && !run.stop; i++) {
      r = toolJobs.start('image', brief, inputs)
      if (r.ok || !/另一個工具/.test(r.error || '')) break
      await sleep(3000)
    }
    if (!r?.ok) throw new Error(r?.error || '已停止。')
    patch(c, id, { status: 'running', error: '', at: new Date().toISOString() })
    for (;;) {
      await sleep(3000)
      if (run.stop && toolJobs.active === r.id) toolJobs.stop()
      const j = toolJobs.list().find((x) => x.id === r.id)
      if (!j || j.status === 'running') continue
      if (j.status !== 'ready') throw new Error(j.error || '這張沒有做出來。')
      const f = toolJobs.inside(j.id, j.files[0])
      fs.copyFileSync(f, path.join(picsOf(c), id + '.png'))
      const seed = (j.seeds || [])[0] ?? null
      return patch(c, id, { status: 'ready', seed, madePrompt: prompt, madeWith: sha(prompt), error: '', legacy: false, at: new Date().toISOString() })
    }
  }

  /** The recipe as one Markdown file: enough to make the set again by hand or with TRACE. */
  function markdown(c, items) {
    const q = (s) => String(s ?? '').replace(/\|/g, '｜').replace(/\n/g, ' ')
    const lines = [
      `# TRACE 貼圖配方（${c.name}，${items.length} 張）`, '',
      `配方版本：${RECIPE.version}　尺寸：${RECIPE.size}　步數：${RECIPE.steps}　參考照片：${c.refLabel}`, '',
      '## 固定開頭（每張都一樣，保持角色不變）', '', '```', c.opening, '```', '',
      '## 固定結尾（每張都一樣）', '', '```', NOSCENE, '```', '',
      '## 每張的方向與提示詞', '',
      '「梗的意思」寫「未確認」的，提示詞裡不寫梗的意思，只照情緒、動作、表情畫。', '',
      '| 編號 | 梗 | 來源 | 梗的意思 | 情緒 | 動作 | 表情 | seed | 狀態 |',
      '|---|---|---|---|---|---|---|---|---|',
      ...items.map((it) => `| ${it.id} | ${q(it.name)} | ${q(it.source)} | ${it.meaningOk ? q(it.meaning) : '未確認'} | ${q(it.mood)} | ${q(it.action)} | ${q(it.expression)} | ${it.seed ?? '沒有記錄'} | ${it.status === 'ready' ? (it.legacy ? '舊圖' : '已做') : '還沒做'}${it.stale ? '（方向改過，建議重做）' : ''} |`),
      '', '## 每張的完整提示詞', '',
      ...items.flatMap((it) => [`### ${it.id} ${it.name}`, '', '```', it.prompt, '```', '']),
      '## 怎麼照做', '',
      `1. 把參考照片放在：我的檔案／${c.refLabel}。`,
      '2. 在 TRACE 的「貼圖工作室」選角色，按「＋ 做一張新貼圖」或在貼圖上按「再畫一次」。每張用上面記錄的 seed（沒有記錄的會用新 seed）。',
      '3. 想重畫某一張：在那張下面按「重畫」。其他張不會跟著變。',
      '4. 同一批要完全照原樣重現，需要每張的提示詞和 seed 都記著（set.json 裡 madePrompt 與 seed）。舊圖沒有記錄，無法照原樣重現。', '',
    ]
    return lines.join('\n')
  }

  return {
    recipe: (char) => recipeInfo(charOf(char)),
    list(char) {
      const c = charOf(char)
      return { recipe: recipeInfo(c), character: c.id, characters: this.characters(), items: load(c), run: { ...run, stop: undefined } }
    },
    /** every character with how many stickers are drawn, for the shelf and for 成果展示 */
    characters() {
      return chars().map((x) => {
        const items = load(x).filter((it) => it.status === 'ready').sort((p, q) => String(q.at).localeCompare(String(p.at)))
        return { id: x.id, name: x.name, builtin: x.builtin, look: x.look || '', style: x.style || 'pixel', styleFrom: x.styleFrom || '', referenceOk: fs.existsSync(x.ref), reference: x.refLabel,
          count: items.length, last: items[0]?.at || '', pics: items.map((it) => ({ id: it.id, name: it.name, caption: it.caption, at: it.at, seed: it.seed })) }
      })
    },
    picPath(file) {
      const m = /^(?:([a-z][a-z0-9]*)__)?(\d\d|c\d+)\.png$/i.exec(String(file || ''))
      const c = m && chars().find((x) => x.id === (m[1] || 'trace'))
      return c ? path.join(picsOf(c), m[2] + '.png') : null
    },
    /** the reference picture of a character (shown as its face on the shelf) */
    refPath(id) { const c = chars().find((x) => x.id === id); return c && fs.existsSync(c.ref) ? c.ref : null },
    /** a new character: one picture (bytes) and a name; looks and style are optional */
    addCharacter({ name, look, style, styleFrom, ext, buf } = {}) {
      const n = String(name || '').trim().slice(0, 20), l = String(look || '').trim().slice(0, 200)
      if (!n) return { ok: false, error: '請幫角色取一個名字。' }
      if (!buf?.length) return { ok: false, error: '請放一張角色的圖。' }
      if (!/^\.(png|jpe?g|webp)$/.test(ext || '')) return { ok: false, error: '圖片要是 PNG、JPG 或 WEBP。' }
      const d = charData()
      if (chars().some((x) => x.name === n)) return { ok: false, error: '已經有同名的角色了。' }
      if (d.custom.length >= 30) return { ok: false, error: '角色最多 30 個。' }
      const id = 'k' + (Math.max(0, ...d.custom.map((x) => Number(String(x.id).slice(1)) || 0)) + 1)
      const dir = path.join(root, id)
      fs.mkdirSync(path.join(dir, 'pics'), { recursive: true })
      fs.writeFileSync(path.join(dir, 'ref' + ext), buf)
      const st = styleKind(style, styleFrom)
      if (st.error) return { ok: false, error: st.error }
      d.custom.push({ id, name: n, look: l, style: st.style, styleFrom: st.styleFrom, ref: 'ref' + ext, at: new Date().toISOString() })
      saveCharData(d)
      return { ok: true, id }
    },
    /** rename any character; for the user's own ones also change looks, style or the reference picture */
    updateCharacter(id, { name, look, style, styleFrom, ext, buf } = {}) {
      const d = charData(), c = chars().find((x) => x.id === id)
      if (!c) return { ok: false, error: '找不到這個角色。' }
      const n = name === undefined ? c.name : String(name).trim().slice(0, 20)
      if (!n) return { ok: false, error: '名字不能空白。' }
      if (chars().some((x) => x.id !== id && x.name === n)) return { ok: false, error: '已經有同名的角色了。' }
      if (c.builtin) {
        if (buf || look !== undefined || style !== undefined) return { ok: false, error: '內建角色只能改名字。' }
        d.names[id] = n; saveCharData(d); return { ok: true }
      }
      const k = d.custom.find((x) => x.id === id)
      k.name = n
      if (look !== undefined) k.look = String(look).trim().slice(0, 200)
      if (style !== undefined) {
        const st = styleKind(style, styleFrom, id)
        if (st.error) return { ok: false, error: st.error }
        k.style = st.style; k.styleFrom = st.styleFrom
      }
      let old = null
      if (buf?.length) {
        if (!/^\.(png|jpe?g|webp)$/.test(ext || '')) return { ok: false, error: '圖片要是 PNG、JPG 或 WEBP。' }
        const was = path.join(root, id, k.ref || 'ref.png'), next = 'ref-' + Date.now().toString(36) + ext
        fs.writeFileSync(path.join(root, id, next), buf)
        if (fs.existsSync(was)) old = was
        k.ref = next
      }
      saveCharData(d)
      return { ok: true, old }
    },
    /** a character of the user's own goes away with its pictures (the folder goes to the Recycle Bin; the UI asks first) */
    removeCharacter(id) {
      const d = charData(), k = d.custom.find((x) => x.id === id)
      if (!k) return { ok: false, error: '內建角色不能刪，只能改名字。' }
      if (run.running && run.char === id) return { ok: false, error: '這個角色正在畫，請先按停止。' }
      d.custom = d.custom.filter((x) => x.id !== id)
      saveCharData(d)
      const list = readJSON(customFile, []) || []
      fs.writeFileSync(customFile, JSON.stringify(list.filter((x) => x.char !== id), null, 2))
      return { ok: true, old: path.join(root, id) }
    },
    /** save a change to one sticker's direction; '' clears a field, meaning '' means 未確認. reset restores the default. */
    direction(id, body) {
      const c = charOf(body?.char)
      if (!allItems(c.id).some((x) => x.id === id)) return { ok: false, error: '沒有這一張。' }
      const file = readJSON(setFileOf(c), null) || { recipe: RECIPE, openingHash: sha(c.opening), items: {} }
      file.items = file.items || {}
      const entry = { ...(file.items[id] || { status: 'todo', seed: null }) }
      if (body?.reset) delete entry.dir
      else {
        const over = { ...(entry.dir || {}) }
        for (const k of DIRECTION_FIELDS) {
          if (!(k in (body || {}))) continue
          const v = String(body[k] ?? '').trim().slice(0, 160)
          if (k !== 'meaning' && !v) return { ok: false, error: '情緒、動作、表情不能空白（梗的意思可以留空，代表未確認）。' }
          over[k] = v
        }
        entry.dir = over
      }
      file.items[id] = entry
      fs.mkdirSync(c.dir, { recursive: true })
      fs.writeFileSync(setFileOf(c), JSON.stringify(file, null, 2))
      return { ok: true, item: load(c).find((x) => x.id === id) }
    },
    /** a sticker the user writes: what the character does (needed), the expression and the words on it (optional).
     *  With char it belongs to that character; without char (the old 「加我自己的梗」) it is offered to every character. */
    addCustom(body) {
      const clean = (v, n) => String(v ?? '').trim().slice(0, n)
      const action = clean(body?.action, 160), caption = clean(body?.caption, 20)
      const own = body?.char ? chars().find((x) => x.id === body.char) : null
      if (body?.char && !own) return { ok: false, error: '找不到這個角色。' }
      if (!action) return { ok: false, error: '請寫他在做什麼，例如「抱著珍珠奶茶開心地喝」。' }
      const list = readJSON(customFile, []) || []
      if (list.length >= 500) return { ok: false, error: '自己寫的貼圖最多 500 張。' }
      const name = own ? (caption || action.slice(0, 12)) : clean(body?.name, 20)
      if (!name) return { ok: false, error: '名字不能空白。' }
      if (!own && allItems().some((x) => x.name === name)) return { ok: false, error: '已經有同名的了。' }
      const id = 'c' + (Math.max(0, ...list.map((x) => Number(String(x.id).slice(1)) || 0)) + 1)
      list.push({ id, ...(own ? { char: own.id, caption } : {}), name, meaning: clean(body?.meaning, 160), mood: clean(body?.mood, 60), action, expression: clean(body?.expression, 60) })
      fs.mkdirSync(root, { recursive: true })
      fs.writeFileSync(customFile, JSON.stringify(list, null, 2))
      return { ok: true, id }
    },
    /** change a written sticker (action, expression, words); a picture already drawn keeps its look until drawn again */
    updateOwn(char, id, body) {
      const c = charOf(char), list = readJSON(customFile, []) || [], x = list.find((y) => y.id === id)
      const clean = (v, n) => String(v ?? '').trim().slice(0, n)
      if (!x) {
        // a built-in sticker: only its words can change (kept with this character)
        if (!ITEMS.some((y) => y.id === id) || body?.caption === undefined) return { ok: false, error: '這張只能改上面的字。' }
        const file = readJSON(setFileOf(c), null) || { recipe: RECIPE, items: {} }
        file.items = file.items || {}; file.items[id] = { ...(file.items[id] || { status: 'todo', seed: null }), caption: clean(body.caption, 20) }
        fs.writeFileSync(setFileOf(c), JSON.stringify(file, null, 2))
        return { ok: true }
      }
      if (body?.action !== undefined) { const a = clean(body.action, 160); if (!a) return { ok: false, error: '動作不能空白。' }; x.action = a; delete x.legacyPic }
      if (body?.expression !== undefined) x.expression = clean(body.expression, 60)
      if (body?.caption !== undefined) {
        const cap = clean(body.caption, 20)
        if (x.char) { x.caption = cap; x.name = cap || x.action.slice(0, 12) } else if (cap) x.name = cap
      }
      fs.writeFileSync(customFile, JSON.stringify(list, null, 2))
      return { ok: true }
    },
    /** take a sticker off a character's wall: its picture goes to the Recycle Bin (the route does it; the UI asks first).
     *  A sticker written for this character is removed; a built-in one only goes back to 「not drawn」. */
    drop(char, id) {
      const c = charOf(char)
      if (run.running && run.char === c.id && (run.current === id || run.queue?.includes(id))) return { ok: false, error: '這張正在畫，請先按停止。' }
      const it = load(c).find((x) => x.id === id)
      if (!it) return { ok: false, error: '找不到這張。' }
      const pic = path.join(picsOf(c), id + '.png'), old = fs.existsSync(pic) ? pic : null
      const list = readJSON(customFile, []) || []
      if (list.some((x) => x.id === id && x.char === c.id)) fs.writeFileSync(customFile, JSON.stringify(list.filter((x) => x.id !== id), null, 2))
      else patch(c, id, { status: 'todo', seed: null, madeWith: '', madePrompt: '', error: '', legacy: false })
      return { ok: true, old }
    },
    removeCustom(id) {
      const list = readJSON(customFile, []) || []
      if (!list.some((x) => x.id === id)) return { ok: false, error: '找不到這個梗。' }
      fs.writeFileSync(customFile, JSON.stringify(list.filter((x) => x.id !== id), null, 2))
      for (const c of chars()) try { fs.unlinkSync(path.join(picsOf(c), id + '.png')) } catch { /* no picture yet */ }
      return { ok: true }
    },
    markdown(char) { const c = charOf(char); return markdown(c, load(c)) },
    /** make one sticker: 'reproduce' uses its saved prompt and seed, 'new' draws a new seed */
    async one(char, id, mode = 'reproduce') {
      const c = charOf(char)
      if (run.running) return { ok: false, error: '貼圖正在一張一張做，請等它完成或按停止。' }
      run = { running: true, mode, char: c.id, total: 1, done: 0, current: id, stop: false, error: '' }
      try { await makeOne(c, id, mode); run.done = 1; return { ok: true } }
      catch (e) { run.error = String(e.message || e); patch(c, id, { status: 'error', error: run.error }); return { ok: false, error: run.error } }
      finally { run.running = false; run.current = '' }
    },
    /** make stickers in order (the listed ids, or all); 'reproduce' keeps every saved seed, 'new' draws new ones; 'unfinished' skips ready ones */
    async all(char, mode = 'reproduce', which = 'unfinished', only = null) {
      const c = charOf(char)
      if (run.running) return { ok: false, error: '貼圖正在做，請等它完成。' }
      const ids = load(c).filter((x) => (!only || only.includes(x.id)) && (which === 'all' || x.status !== 'ready')).map((x) => x.id)
      if (!ids.length) return { ok: false, error: '選的貼圖都已經畫好了。' }
      run = { running: true, mode, char: c.id, total: ids.length, done: 0, current: '', stop: false, error: '', queue: ids }
      ;(async () => {
        try {
          for (const id of ids) {
            if (run.stop) break
            run.current = id
            try { await makeOne(c, id, mode); run.done++ }
            catch (e) { run.error = `${id}：${e.message || e}`; patch(c, id, { status: 'error', error: String(e.message || e) }) }
          }
        } finally { run.running = false; run.current = ''; run.stop = false }
      })()
      return { ok: true, total: ids.length }
    },
    /** export the chosen ready stickers as captioned pictures into the pack folder; never overwrites (adds -2, -3…) */
    exportPack(char, ids) {
      const c = charOf(char), pics = picsOf(c)
      const items = load(c)
      const chosen = items.filter((x) => ids.includes(x.id))
      const ready = chosen.filter((x) => x.status === 'ready' && fs.existsSync(path.join(pics, x.id + '.png')))
      const skipped = chosen.filter((x) => !ready.includes(x)).map((x) => x.id)
      if (!ready.length) return { ok: false, error: '選取的貼圖還沒有做好的，先做好再輸出。' }
      // every pick becomes its own new set: 第一彈, 第二彈… (an existing folder is never touched)
      let no = 1, dir
      const prefix = c.id === 'trace' ? 'TRACE' : c.name.replace(/[\\/:*?"<>|.\s]/g, '') || '角色'
      do dir = path.join(myDir, PACK_PARENT, `${prefix}貼圖第${chineseNumber(no++)}彈`); while (fs.existsSync(dir))
      fs.mkdirSync(dir, { recursive: true })
      // the TRACE character's own memes keep their numbers; another character or a custom meme numbers the set 01, 02… in order
      const renumber = c.id !== 'trace' || ready.some((x) => x.custom)
      const fid = new Map(ready.map((x, i) => [x.id, renumber ? String(i + 1).padStart(2, '0') : x.id]))
      const made = [], failed = []
      for (const it of ready) {
        const base = `${fid.get(it.id)}_${it.name.replace(/[\\/:*?"<>|]/g, '．')}`
        let file = path.join(dir, base + '.png'), n = 2
        while (fs.existsSync(file)) file = path.join(dir, `${base}-${n++}.png`)
        try {
          // the words on the picture: the sticker's caption; '' (a sticker written without words) is copied as it is
          if (it.caption) execFileSync('python', [CAPTION_SCRIPT, path.join(pics, it.id + '.png'), file, it.caption], { stdio: 'pipe' })
          else fs.copyFileSync(path.join(pics, it.id + '.png'), file)
          made.push(path.basename(file))
          fs.mkdirSync(path.join(dir, 'assets'), { recursive: true })
          fs.copyFileSync(path.join(pics, it.id + '.png'), path.join(dir, 'assets', fid.get(it.id) + '.png'))
        } catch (e) { failed.push(it.id) }
      }
      // a note next to the pictures: which group each one is in, its meme meaning, and the prompt and seed it was made with
      // (a picture from before the app kept the set says so; its current prompt is only the current recipe)
      const manifest = `製作說明_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.md`
      const rows = ready.filter((x) => made.some((m) => m.startsWith(fid.get(x.id) + '_')))
      const q = (s) => String(s ?? '').replace(/\|/g, '｜').replace(/\n/g, ' ')
      const lines = [
        '# TRACE 貼圖：這一批的製作說明', '',
        `角色：${c.name}　輸出時間：${new Date().toLocaleString('zh-TW')}　張數：${made.length}`, '',
        '| 編號 | 梗名 | 分類 | 梗的意思 | 提示詞來源 | seed |', '|---|---|---|---|---|---|',
        ...rows.map((x) => `| ${fid.get(x.id)} | ${q(x.name)} | ${q(x.group)} | ${x.meaningOk ? q(x.meaning) : '未確認'} | ${x.madePrompt ? '有記錄' : '舊圖，沒有記錄'} | ${x.seed ?? '沒有記錄'} |`), '',
        '## 每張的提示詞', '',
        ...rows.flatMap((x) => [`### ${fid.get(x.id)} ${x.name}（${x.group}）`, '', '```', x.madePrompt || x.prompt, '```', x.madePrompt ? '' : '（舊圖沒有記下當初的提示詞，上面是現在的設定，不一定是當初做的）', '']),
      ]
      let manifestOk = true
      try { fs.writeFileSync(path.join(dir, manifest), lines.join('\n'), { flag: 'wx' }) } catch { manifestOk = false }
      return { ok: true, dir, made, skipped, failed, manifest: manifestOk ? manifest : null }
    },
    /** one picture of a set: 'cover' makes it the set's cover, 'rename' changes its name (and the words under it) */
    setEdit({ path: rel, action, name, anyway } = {}) {
      const parts = String(rel || '').split('/'), [folder, file] = parts
      if (parts.length !== 2 || !/貼圖第.+彈$/.test(folder) || path.basename(file) !== file || !/\.png$/i.test(file)) return { ok: false, error: '找不到這張貼圖。' }
      const dir = path.join(myDir, PACK_PARENT, folder), from = path.join(dir, file), assets = path.join(dir, 'assets'), coverFile = path.join(assets, '封面.txt')
      if (!fs.existsSync(from)) return { ok: false, error: '找不到這張貼圖。' }
      let cover = ''
      try { cover = fs.readFileSync(coverFile, 'utf8').trim() } catch { cover = '' }
      const setCover = (n) => { fs.mkdirSync(assets, { recursive: true }); fs.writeFileSync(coverFile, n) }
      if (action === 'cover') { setCover(file); return { ok: true, path: rel } }
      if (action !== 'rename') return { ok: false, error: '不知道要做什麼。' }
      const clean = String(name || '').trim().replace(/[\\/:*?"<>|]/g, '．').slice(0, 40)
      if (!clean) return { ok: false, error: '名字不能空白。' }
      const id = /^(\d\d)_/.exec(file)?.[1]
      const next = `${id ? id + '_' : ''}${clean}.png`, to = path.join(dir, next)
      if (next === file) return { ok: true, path: rel }
      if (fs.existsSync(to)) return { ok: false, error: '這一彈裡已經有同名的貼圖。' }
      // the words are part of the picture, so draw them again on the picture without words
      const kept = id && path.join(assets, id + '.png'), current = id && path.join(pics, id + '.png')
      const plain = kept && fs.existsSync(kept) ? kept : current && fs.existsSync(current) ? current : null
      if (!id) fs.renameSync(from, to)
      else {
        if (!plain) return { ok: false, error: '找不到這張沒加字的原圖，沒辦法換上面的字。' }
        if (plain === current && !anyway && fs.statSync(current).mtimeMs > fs.statSync(from).mtimeMs + 2000) return { ok: false, redrawn: true, error: '這張後來重畫過，改名會換成新畫的那張。' }
        try { execFileSync('python', [CAPTION_SCRIPT, plain, to, clean], { stdio: 'pipe' }) } catch { return { ok: false, error: '字沒有畫上去，原本的貼圖沒有動。' } }
        if (plain !== kept) { fs.mkdirSync(assets, { recursive: true }); fs.copyFileSync(plain, kept) }
      }
      if (cover === file) setCover(next)
      return { ok: true, path: `${folder}/${next}`, old: id ? from : null }
    },
    stop() { if (!run.running) return false; run.stop = true; if (toolJobs.active) toolJobs.stop(); return true },
  }
}
