// 問答・找梗: one box for both. A knowledge question gets a plain-text answer (with sources and what is a guess);
// a request for a picture gets a ready-to-paste image prompt built on the character's fixed opening.
// One AI call per question, started by the user. Web search only works with the Claude CLI (it is turned on there only).
import { getSettings, } from './db.mjs'
import { runAI, PROVIDERS } from './providers.mjs'

// the character's fixed opening from 角色提示詞 (same text every time, so the character stays the same)
export const CHARACTER_OPENING = '請畫附圖裡的同一個角色，不要改設計：淺天藍色鮑伯短髮、大大的藍色眼睛、臉頰紅紅的；白色連帽開襟外套，胸前一個天藍色大蝴蝶結，黑色高領；淺藍色百褶裙；白色短襪、深色小短靴。Q 版約 2 頭身（頭和身體差不多大）、短短的手腳。畫風：和附圖一模一樣的清楚方形像素風，格子大、深色清楚外框、白色和淺藍色的平塗加少量高光，臉是小嘴、紅臉頰、大眼睛有白色高光。全身、置中、單一角色、純淺薄荷綠背景（#cdeed9）、腳下不要影子、畫面不要有文字、頭上不要有任何符號、背景不要有任何場景。這次的動作和表情是：'

const SYSTEM = `你是 TRACE 的問答助手，使用者會輸入一句話。先判斷它是哪一種：
- "answer"：知識型問題（問事實、怎麼做、會怎樣、為什麼）。answer 要用純文字、簡短、直接回答。
- "image"：要做圖（貼圖、海報、插圖，例如「做一張…」「畫…」）。action 要寫成一句中文，描述角色的動作與表情，不要寫文字、不要寫背景。

回答知識問題前，請先用 WebSearch 搜尋（需要時用 WebFetch 讀頁面），盡量找 2026 年以內的資料。sources 只放你實際搜到或讀過的網址。只有在真的沒有搜尋工具可用時，才在 answer 說明「這次沒有上網查」。
facts 放查到的事實，guesses 放你的推測。兩者要分開。

只輸出一個 JSON 物件，不要加任何說明文字或程式碼框：
{"mode":"answer"|"image","answer":"","facts":[],"guesses":[],"sources":[{"title":"","url":"","date":""}],"action":""}`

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
  const mode = j.mode === 'image' ? 'image' : 'answer'
  const action = str(j.action).replace(/[。.]+$/, '')
  return {
    question,
    mode,
    answer: str(j.answer),
    facts: list(j.facts),
    guesses: list(j.guesses),
    sources,
    // only for picture requests: the fixed opening + this picture's action
    imagePrompt: mode === 'image' && action ? CHARACTER_OPENING + action + '。' : '',
  }
}

/** Ask once. Returns { ok, result } or { ok:false, error }. */
export async function askOnce(question) {
  const q = String(question || '').trim().slice(0, 600)
  if (q.length < 2) return { ok: false, error: '請先寫一句話。' }
  const provider = getSettings().provider || 'claude'
  // 問答・找梗 is only for the two online AIs; the local model is for chat and is not used to search
  if (!['claude', 'codex'].includes(provider)) return { ok: false, error: '問答・找梗要用 Claude 或 Codex。請到「帳號與設定」改選其中一個。' }
  const r = await runAI({
    task: 'ask', provider, system: SYSTEM, prompt: `使用者的話：${q}`,
    tools: ['WebSearch', 'WebFetch', 'Read'], // Claude: these tools; Codex: --search
    timeout: 240000,
  })
  if (!r.ok) return { ok: false, error: r.error }
  const j = parseAskJson(r.text)
  if (!j) return { ok: false, error: 'AI 這次沒有照格式回答，請再問一次。' }
  return { ok: true, result: { ...cleanAsk(j, q), provider: PROVIDERS[provider]?.label || provider, webSearched: true } }
}
