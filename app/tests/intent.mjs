// What the chat opens by itself (no AI call) for short, clear requests — and what it leaves to the AI. Run: node tests/intent.mjs
import { routeIntent } from '../server/intent.mjs'
import { GO_KEYS } from '../server/prompts.mjs'
import { INTENTS } from '../server/intent.mjs'

let pass = 0, fail = 0
const check = (text, want) => {
  const got = routeIntent(text)?.go || null
  if (got === want) { pass++; console.log(`PASS 「${text}」→ ${want || 'AI 回答'}`) } else { fail++; console.log(`FAIL 「${text}」→ ${got || 'AI 回答'}（應該是 ${want || 'AI 回答'}）`) }
}
check('我想做簡報', 'decks')
check('我要做一份關於手搖飲的簡報給老師看', 'decks')
check('ppt 怎麼做', 'decks')
check('怎麼錄音', 'tools-voice')
check('我想用我的聲音唸稿', 'tools-voice')
check('幫我做配樂', 'tools-music')
check('我要背景音樂', 'tools-music')
check('幫我生一張貓咪的圖', 'tools-image')
check('我想換背景', 'tools-image')
check('逐字稿怎麼弄', 'tools-text')
check('我有一段訪談錄音，可以幫我變成可以複製的文字嗎', 'tools-text')
check('影片裡講的話可以打出來嗎', 'tools-text')
check('我要做專題報告', 'studio-report')
check('Word 報告怎麼做', 'studio-report')
check('我想剪片', 'videos')
check('我今天想要生動畫片', 'videos-anim')
check('幫我剪一支 vlog', 'videos')
check('我要寫 IG 貼文', 'studio')
check('今天用了多少額度', 'today')
check('今天 AI 用了多少啊？', 'today')
check('剪輯手冊在哪', 'handbook')
check('我想學轉場', 'handbook')
// these need thinking, an opinion or small talk: the character answers with the AI
check('幫我想簡報題目', null)
check('你覺得簡報用什麼顏色好', null)
check('今天好累喔', null)
check('幫我寫一段自我介紹', null)
check('為什麼影片做很久', null)
// every screen the router opens is one the app knows
const bad = INTENTS.filter((x) => !GO_KEYS.includes(x.go))
if (bad.length) { fail++; console.log('FAIL 不認得的畫面：' + bad.map((x) => x.go).join('、')) } else { pass++; console.log('PASS 每個畫面代號 app 都認得') }
console.log(`${pass} passed, ${fail} failed`)
process.exitCode = fail ? 1 : 0
