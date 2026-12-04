// Narrative rules shared by every generator (decks, documents, video scripts, posts), so they are edited in one place.
// Flow: outline (one AI call, the user reads and edits it) -> full text written from that outline.

export const STORY_RULES = `## 敘事規則（不管做什麼都適用）
- 開場鉤子：第一句讓人想知道下去（一個具體場景、問題或反差），不要用「大家好」「隨著時代進步」開頭。
- 一段（一頁、一場）只講一個重點；每一段要接得上前一段（因為…所以…／但是…），不是並排的清單。
- 具體勝過形容詞：寫看得到的人、事、動作；沒有依據的事不要寫成事實。
- 使用者沒提供的場景、時間、人數，不可以寫得像真的發生過；要用場景開場，就明講是想像或用問句（例如「想像週末下午，門口排滿了人」）。虛構故事類的作品不受此限。
- 收尾呼應開場：回到開頭的畫面或問題，讓它有了新的答案，再給一個清楚的下一步。`

export const SKELETONS = {
  pitch: { label: '提案說服', beats: '現況裡的痛點 → 不處理會怎樣 → 我們的主張 → 具體做法 → 為什麼可行 → 要對方做的決定' },
  teach: { label: '教學說明', beats: '學了能解決什麼 → 常見的卡住點 → 一步一步（由淺到深）→ 一個完整例子 → 馬上可以試的練習' },
  report: { label: '匯報成果', beats: '一句話結論 → 原本的目標 → 做了什麼 → 結果與依據 → 學到什麼 → 下一步' },
  story: { label: '故事／短片', beats: '主角想要一個看得見的東西 → 阻礙出現 → 第一次嘗試失敗 → 換新方法或付出代價 → 成功，結尾畫面呼應開場' },
  social: { label: '社群貼文', beats: '第一行就是鉤子 → 一個小故事或一個觀點 → 讀者能帶走什麼 → 一個簡單的行動邀請' },
}
const BY_KIND = { 簡報: 'teach', 簡報大綱: 'teach', 報告: 'report', 影片腳本: 'story', 社群貼文: 'social' }
export const skeletonKey = (key, kind) => (SKELETONS[key] ? key : BY_KIND[kind] || 'report')
const skeletonText = (key, kind) => { const s = SKELETONS[skeletonKey(key, kind)]; return `故事骨架（${s.label}）：${s.beats}\n（骨架是順序的參考，不是標題；頁數或篇幅不合時可以合併或展開。）` }

// the writer checks its own work in the same call: no extra AI call
export const SELF_CHECK = `交稿前自己檢查一遍，沒通過就改好再輸出（檢查過程不要寫出來）：
1. 開頭有沒有鉤子？ 2. 每段是不是只有一個重點、而且接得上前一段？ 3. 有沒有空話或沒有依據的事實？ 4. 結尾有沒有呼應開場並給出下一步？`

const cardLines = (cards) => (cards?.length ? `\n要套用的做法（來自使用者的知識庫）：\n${cards.map((c) => `- ${c.title}：${c.rule || ''}`).join('\n')}\n` : '')

export const OUTLINE = ({ kind, brief, cards = [], skeleton }) => `你是 TRACE 的編劇。你只輸出 JSON，不寫任何說明文字、不寫程式碼區塊標記。一律用繁體中文（台灣用語），標點用全形。

${STORY_RULES}

## 這次的任務：只寫「${kind}」的大綱，不寫全文
${brief}
${skeletonText(skeleton, kind)}
${cardLines(cards)}
大綱會先給使用者看和修改，所以要短、白話。不得編造數字、引言或來源。
- hook：開場鉤子，一句（≤40 字）
- points：每段（每頁／每場）一個重點，每個一句（≤30 字），照順序
- closing：收尾怎麼呼應開場，一句（≤40 字）
輸出格式：
{"hook":"","points":["",""],"closing":""}`

/** What the AI or the user gave back, trimmed to a usable outline; null when a part is missing. */
export function cleanOutline(raw) {
  const line = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 120) : '')
  const hook = line(raw?.hook), closing = line(raw?.closing)
  const points = (Array.isArray(raw?.points) ? raw.points : []).map(line).filter(Boolean).slice(0, 16)
  return hook && closing && points.length >= 2 ? { hook, points, closing } : null
}

/** The part of a full-text prompt that carries the story: rules, skeleton, the approved outline and the self-check. */
export function storyBlock({ kind, skeleton, outline }) {
  const approved = outline
    ? `使用者看過並同意的大綱（照這個順序和重點寫，不要換主線；大綱裡的句子可以改得更好）：\n開場鉤子：${outline.hook}\n${outline.points.map((p, i) => `${i + 1}. ${p}`).join('\n')}\n收尾呼應：${outline.closing}`
    : skeletonText(skeleton, kind)
  return `${STORY_RULES}\n${approved}\n${SELF_CHECK}`
}

/** "I like this one": keep how it was told (order and moves) as a knowledge card. No AI call. */
export function likedCard({ title, kind, skeleton, outline }) {
  const label = SKELETONS[skeletonKey(skeleton, kind)].label
  return {
    title: `喜歡的寫法：${String(title || kind).slice(0, 30)}`,
    category: `敘事／${label}`,
    rule: `只學順序和手法，不要照抄裡面的內容或數字。開場像「${outline.hook}」；段落走法：${outline.points.join(' → ')}；收尾像「${outline.closing}」`.slice(0, 600),
  }
}
