// 問答: one box. A question about the world gets a plain-text answer (with sources and what is a guess);
// a request for an image or music prompt gets a ready prompt for 生圖・改圖 or AI 配樂;
// One AI call per question, started by the user. Web search: Claude CLI tools, Codex --search; webSearched is true only when sources came back.
import { getSettings, } from './db.mjs'
import { runAI, PROVIDERS } from './providers.mjs'

// the character's fixed opening from 角色提示詞 (same text every time, so the character stays the same)
export const CHARACTER_OPENING = '請畫附圖裡的同一個角色，不要改設計：淺天藍色鮑伯短髮、大大的藍色眼睛、臉頰紅紅的；白色連帽開襟外套，胸前一個天藍色大蝴蝶結，黑色高領；淺藍色百褶裙；白色短襪、深色小短靴。Q 版約 2 頭身（頭和身體差不多大）、短短的手腳。畫風：和附圖一模一樣的清楚方形像素風，格子大、深色清楚外框、白色和淺藍色的平塗加少量高光，臉是小嘴、紅臉頰、大眼睛有白色高光。全身、置中、單一角色、純淺薄荷綠背景（#cdeed9）、腳下不要影子、畫面不要有文字、頭上不要有任何符號、背景不要有任何場景。這次的動作和表情是：'

const SYSTEM = `你是 TRACE 的問答助手。使用者會輸入一句話，可能想查真實資訊，也可能不知道提示詞怎麼下。先判斷是哪一種：
- "answer"：想知道事情（新聞、價格、股價、天氣、怎麼做、為什麼、比較）。answer 用純文字、簡短、直接回答，有數字就寫數字和日期。
- "image"：想做圖，或問「圖的提示詞怎麼下」。prompt 寫成一段可以直接拿去生圖的中文提示詞：主角、動作、場景、構圖、光線、畫風、色調都寫清楚，不寫畫面上的文字。tips 放 2～4 個「想改效果時可以換哪個詞」。如果使用者說的是 TRACE 角色或貼圖，character 設 true，prompt 只寫角色的動作和表情。
- "music"：想做音樂，或問「音樂的提示詞怎麼下」。prompt 用英文寫：曲風、樂器、速度感、情緒、用途（本機音樂模型英文最穩）。seconds 填建議長度（5～240）。tips 用中文說明可以換哪些詞。

answer 類一定先用 WebSearch 搜尋（需要時用 WebFetch 讀頁面），找最新的資料，sources 只放你實際搜到或讀過的網址，date 寫資料的日期。價格、股價這類會變的數字，要寫是哪一天、哪個時間的資料。真的沒有搜尋工具時，answer 開頭寫「這次沒有上網查」。
facts 放查到的事實，guesses 放你的推測，兩者分開。image 和 music 類不用上網。

只輸出一個 JSON 物件，不要加任何說明文字或程式碼框：
{"mode":"answer"|"image"|"music","answer":"","facts":[],"guesses":[],"sources":[{"title":"","url":"","date":""}],"prompt":"","character":false,"seconds":30,"tips":[]}`

/** Pull the JSON object out of an AI reply (the reply may still come wrapped in text or a code fence). */
export function parseAskJson(text) {
  const s = String(text || '')
  const a = s.indexOf('{'), b = s.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  try { return JSON.parse(s.slice(a, b + 1)) } catch { return null }
}

/** Keep only what the page needs, with safe types. */
export function cleanAsk(j, question) {
  const str = (v) => (typeof v === 'string' ? v.trim().slice(0, 2000) : '')
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 300)).slice(0, 12) : [])
  const sources = (Array.isArray(j.sources) ? j.sources : []).filter((x) => x && /^https?:\/\//.test(String(x.url || ''))).slice(0, 12)
    .map((x) => ({ title: str(x.title).slice(0, 200) || String(x.url), url: String(x.url), date: str(x.date).slice(0, 40) }))
  const mode = ['image', 'music'].includes(j.mode) ? j.mode : 'answer'
  const prompt = str(j.prompt || j.action).replace(/[。.]+$/, '')
  return {
    question,
    mode,
    answer: str(j.answer),
    facts: list(j.facts),
    guesses: list(j.guesses),
    sources,
    tips: list(j.tips).slice(0, 4),
    // a picture of the TRACE character starts with its fixed opening, so it stays the same character
    imagePrompt: mode === 'image' && prompt ? (j.character === true ? CHARACTER_OPENING + prompt + '。' : prompt) : '',
    musicPrompt: mode === 'music' ? prompt : '',
    seconds: Math.min(240, Math.max(5, Math.round(Number(j.seconds)) || 30)),
  }
}

// asked from 貼圖工作室: the same one call also gives ideas ready to become stickers
const STICKER_EXTRA = `

這次是幫使用者做貼圖找靈感。mode 一定是 "answer"，先上網查現在真的在流行的說法，另外輸出 ideas（最多 8 個）：
"ideas":[{"caption":"貼圖上的字（≤8 字）","meaning":"意思（≤30 字，查不到就寫「未確認」）","action":"角色在做什麼，含表情（≤40 字，只寫動作，不寫字）"}]
只放真的查到在流行的；不確定的不要放進 ideas。`

/** Ask once. Returns { ok, result } or { ok:false, error }. purpose 'sticker' also asks for sticker ideas. */
export async function askOnce(question, purpose = '') {
  const q = String(question || '').trim().slice(0, 600)
  if (q.length < 2) return { ok: false, error: '請先寫一句話。' }
  const provider = getSettings().provider || 'claude'
  // 問答 is only for the two online AIs; the local model is for chat and is not used to search
  if (!['claude', 'codex'].includes(provider)) return { ok: false, error: '問答要用 Claude 或 Codex。請到「帳號與設定」改選其中一個。' }
  const r = await runAI({
    task: purpose === 'sticker' ? '問答：貼圖靈感' : '問答', provider, system: SYSTEM + (purpose === 'sticker' ? STICKER_EXTRA : ''), prompt: `使用者的話：${q}`,
    tools: ['WebSearch', 'WebFetch', 'Read'], // Claude: these tools; Codex: --search
    timeout: 240000,
  })
  if (!r.ok) return { ok: false, error: r.error }
  const j = parseAskJson(r.text)
  if (!j) return { ok: false, error: 'AI 這次沒有照格式回答，請再問一次。' }
  const s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
  const ideas = purpose === 'sticker' && Array.isArray(j.ideas) ? j.ideas.map((x) => ({ caption: s(x?.caption, 12), meaning: s(x?.meaning, 60), action: s(x?.action, 80) })).filter((x) => x.caption && x.action).slice(0, 8) : []
  return { ok: true, result: { ...cleanAsk(j, q), ideas, provider: PROVIDERS[provider]?.label || provider, webSearched: cleanAsk(j, q).sources.length > 0 } }
}
