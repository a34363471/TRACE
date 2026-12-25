// 「我想做簡報」「怎麼錄音」「幫我生一張圖」: clear requests for a feature are answered on this PC (no AI call, no tokens)
// with two or three lines on what to press, and the app opens that screen. Anything vaguer, longer, or asking for ideas /
// opinions / content goes to the AI as before. Keys must match GO in app/src/App.tsx.

const WANT = /(我想|我要|想要|想做|想錄|想生|想剪|想寫|幫我|幫忙|麻煩|怎麼|如何|要怎|哪裡|在哪|可以|能不能|教我|打開|開啟|去|帶我|多少|查)/
// asking the character to think, write or advise: that is the AI's job, not a screen to open
const THINK = /(點子|靈感|題目|建議|意見|內容|想一下|想想|想個|覺得|為什麼|是什麼意思|比較好|推薦|聊|故事|翻譯|解釋|改寫|潤飾|幫我寫一|寫一段|寫一篇)/

export const INTENTS = [
  { go: 'decks', re: /簡報|投影片|ppt|slides?/i, say: '做簡報在這裡：按「＋ 做一份新簡報」，打主題、按「看全部風格」挑一個喜歡的（不挑就讓我挑），有照片或錄音可以拖進「參考檔案」。按開始後我先寫大綱給你看～' },
  { go: 'tools-text', re: /逐字稿|語音轉文字|轉成文字|轉文字|變成文字|聽打|字幕稿|(錄音|錄影|影片|訪談|錄的).{0,12}(文字|文字稿|打出來)/, say: '在「小工具 → 語音轉文字」：把錄音或影片拖進去，按「轉成文字」，好了可以直接複製～' },
  { go: 'tools-voice', re: /錄音|錄我的聲音|我的聲音|聲音模型|配音|旁白|唸稿|聲音複製/, say: '錄音在「小工具 → 錄我的聲音」：按「開始錄音」照著唸，不滿意可以再錄、刪掉，或拉波形把頭尾剪掉，最後按「這段當我的聲音」。可以存很多個聲音，做影片時再挑要用誰的～' },
  { go: 'tools-music', re: /配樂|背景音樂|bgm|作曲|做音樂|做歌|音樂/i, say: '配樂在「小工具 → AI 配樂」：點一個曲風（或自己寫描述）、選長度，按「做配樂」。在這台電腦做，不用 AI 額度，做好可以下載～' },
  { go: 'tools-image', re: /生圖|生.{0,8}圖|畫.{0,8}圖|畫一張|做圖|改圖|圖片|插畫|換背景|換畫風|p圖|修圖/i, say: '生圖在「小工具 → 生圖・改圖」：寫一句要畫什麼；要改圖就把圖拖進去，寫要怎麼改（換場景、換畫風、做成公仔…），按「開始畫」。第一次會自己開 ComfyUI，等一兩分鐘～' },
  { go: 'studio-report', re: /報告|word|論文|專題|作業|書面/i, say: '做報告在這裡：寫需求；有老師給的格式或範本 Word 就放進去，我會照它的字型和格式。先寫大綱給你看，同意後寫全文，可以下載 Word～' },
  { go: 'videos-anim', re: /動畫|卡通|動漫短片/, say: '動畫片在「做影片」：第 1 步寫一句故事點子、第 2 步選「動畫片」剪法，我先寫劇本和分鏡給你看（呼叫 AI 1 次）；你滿意了再按「畫成動畫」，Claude 會一個鏡頭一個鏡頭畫出來～' },
  { go: 'handbook', re: /剪輯手冊|招式庫|剪輯技巧|剪法|轉場|運鏡|卡點怎麼/, say: '招式庫在書櫃「能做什麼 → 招式庫」：TRACE 從參考影片學到的招、自己用過的畫面動作，還有你按過 👍／👎 的分數都在裡面～' },
  { go: 'videos', re: /影片|剪片|剪輯|短片|教學片|宣傳片|vlog|精華|卡點/i, say: '做影片在這裡：打一句主題，或把素材拖進去，選一種剪法，按「開始做」～' },
  { go: 'studio', re: /文章|貼文|腳本|社群|ig|文案/i, say: '在電腦桌的「做報告」：最下面按「社群貼文」或「影片腳本」，寫要講什麼，按「先寫大綱」～' },
  { go: 'outputs-decks', re: /(做好的|之前的|我的)(簡報|作品|成果)|成果展示|看成果/, say: '做好的東西都在電視（成果展示）這裡～' },
  { go: 'models', re: /ai ?模型|comfyui|ace-?step|模型/i, say: 'AI 模型在書櫃「能做什麼 → AI 模型」，每個都有「啟動」和「打開資料夾」～' },
  { go: 'today', re: /用量|額度|token|今天做了|(ai|AI).{0,6}(用了|花了)|用了多少|花了多少/i, say: '今天的 AI 用量和做了什麼，在床邊的「今日總結」～' },
  { go: 'settings-accounts', re: /帳號|登入|切換帳號/, say: '帳號在「帳號與設定 → 帳號」，登入會開官方的視窗，我看不到你的密碼～' },
  { go: 'look', re: /外觀|主題色|換顏色|換背景圖/, say: '外觀在衣櫃「外觀與主題」～' },
  { go: 'guide', re: /使用說明|說明書|怎麼用這個|新手|教學$/, say: '使用說明在右上角的「？」，我幫你打開～' },
]

/** Returns { go, text } for a short, clear request for one feature; null otherwise (the AI answers). */
export function routeIntent(message) {
  const t = String(message || '').trim()
  if (!t || t.length > 30 || t.includes('\n') || THINK.test(t)) return null
  if (!WANT.test(t) && !/^(做|錄|生|剪|寫|轉)/.test(t)) return null
  const hit = INTENTS.find((x) => x.re.test(t))
  return hit ? { go: hit.go, text: hit.say } : null
}
