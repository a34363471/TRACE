// Prompts for the deck generator. GUIDE + SCHEMA are a fixed prefix shared by every call, word for word,
// so the provider can reuse its prompt cache; only the task part at the end changes.
import { STYLES } from './styles.mjs'
import { FONTS } from './families.mjs'
import { STORY_RULES, storyBlock } from '../story.mjs'

export const GUIDE = `你是 TRACE 的簡報設計師。你只輸出 JSON，不寫任何說明文字、不寫程式碼區塊標記。

## TRACE 設計守則（濃縮自 huashu-design）
1. 每頁只有一個角色（封面、數據、宣言、比較、時間軸、結語…），版型跟著角色選。整份簡報要有起伏：數據頁之後接一句話的宣言頁，不要連續三頁同版型。
2. 每頁先想清楚：這頁在故事裡做什麼？觀眾要記住哪一句？
3. 數據頁先問數字之間的關係：比例用 bars 或 dots，規模用 bigNumber，多個指標用 kpis，變化用 timeline。不要每次都用同一種。沒有真的數字（或明確的目標數字）就不要用 bars、dots、bigNumber、kpis，改用 statement、pillars、list。
4. 不要模板裝飾：標題上方的英文小標、沒有順序卻編 01/02/03、emoji、口號式的空話。
5. 字要少：照每個欄位的字數上限寫；寧可多一頁也不要塞滿。
6. 誠實：不得編造真實世界的數字、排名、引言或來源。使用者沒給的數據，不要寫成事實；可以寫成「提案目標」或改寫成不需要數字的觀點、做法。**投影片上絕對不可以出現「待補」「○○」「XX」「TBD」「需查證」這類占位字**（台下的人會看到）；缺少的資料改寫進最外層的 missing 陣列（每項 ≤20 字，例如「門市數量的來源」），TRACE 會提醒使用者補上。使用者有給的數據，在 source 寫出處。用使用者的數字算出來的新數字（例如 3,200 × 130），要寫「推算」並在 source 寫出算式。
7. 強調：在文字裡用 {大括號} 包住要強調的詞，一行最多一處。
9. 節奏：每一頁可以加 "pace"："slow"（要讓觀眾停下來的頁：宣言、數字揭曉、轉折）或 "snappy"（清單、過場、補充），其他頁不寫。整份要有快有慢，不要全部一樣。
8. 全部用繁體中文（台灣用語）；品牌、人名可保留原文。不使用任何品牌的商標。

## 版型與欄位（字數是中文字上限）
- cover：title≤10、subtitle≤24、note≤30、glyph=1 個代表字（色塊家族的封面巨字）
- statement：lines=1～2 行（每行≤14，第 2 行會被強調）、chips=0～4 個（每個≤4）、conclusion≤14、note≤30
- quote：lines=2 行（每行≤12），note≤20
- bigNumber：value=數字（≤6 字元）、unit≤12、line≤20、source≤40
- bars：big={value,label≤12}（可省略）、highlight={value,label≤6}（色塊家族左側大字，可省略）、items=2～4 個 {label≤6, value=數字, display≤6 可省略}、conclusion≤16、source≤40
- dots：title=2 行用 \\n 分隔（每行≤22）、items=2～3 個 {label≤6, value=數字≤3000, display 可省略}、highlight={index,count}（把第 index 個的最後 count 點標成強調色，可省略）、source≤40
- twoCol：title≤14、cols=2 個 {title≤10, sub≤10 可省略, bullets=2～4 條(每條≤14) 或 text≤40}、note≤30
- pillars：title≤12、items=3 個 {glyph=1 字, title≤8, desc≤24 可用 \\n 分兩行}、note≤30
- timeline：title≤14、steps=3～5 個 {tag≤4, title≤5, desc≤20 可用 \\n}、note≤30
- kpis：title≤12、warning≤24（數字是目標時必填，例如「以下都是提案目標，不是實際數據」）、highlight={value,label≤6} 可省略、items=2～4 個 {value≤6, unit≤4, label≤6}、note≤30
- list：big=年份、數字或一個詞（≤6，可省略）、title≤16、lead≤40、items=2～4 個 {title≤10, desc≤18}、source≤40
- photo：photo=照片代號（只有使用者提供照片時才可以用，例如 photo1）、title≤14、caption≤40、note≤30
- 報告型的頁（資訊完整，像專題、專案計畫書；每頁都有 tag=章節小標≤10，例如「01 專案背景」，和 title=一句寫出結論的標題≤26）：
  - agenda：目錄，items=3～8 個 {title≤14, page=頁碼數字}
  - cards：items=2～4 張卡片 {glyph=1 字, title≤8, text≤40}、conclusion≤24、source≤40
  - table：columns=2～7 欄（每欄名≤8）、rows=2～12 列（每格≤16，數字照原樣）、highlight=要強調的第幾列（可省略，例如合計列）、conclusion≤30、source≤40
  - gantt：tasks=3～10 個 {name≤12, owner≤6, start="MM/DD", end="MM/DD", critical=true 表示要徑}、milestones=0～6 個 {date="MM/DD", label≤6}、source≤40
  - tree：root≤14、branches=2～5 個 {title≤10, items=1～5 條(每條≤14)}、source≤40
- closing：lines=2 行（每行≤12）、thanks≤8、sources≤80（列出全部資料來源；沒有就寫「本簡報數據皆為提案假設」）
`

// Said on every deck: what separates a thoughtful deck from a tidy but thin one.
const DEPTH = `## 內容深度（比好看更重要）
- 先想清楚聽眾原本以為什麼，這份簡報要讓他改觀的是哪一點。
- 至少一頁講「為什麼會這樣」的原因或機制，不只講「有什麼」。
- 至少一頁正面回應反對意見、風險或取捨。
- 每頁要有具體的人、情境或做法；刪掉換一個主題也成立的句子。
- 主題很難或有爭議時，寫清楚哪些是事實、哪些是主張、哪些還不知道。`

export const CONTENT = (b, cards = [], outline = null, recent = []) => `${GUIDE}
## 這次的任務：寫簡報內容劇本
主題：${b.topic}
給誰看：${b.audience || '（未指定，依主題判斷）'}
目的：${b.purpose || '（未指定）'}
頁數：正好 ${b.pages || 10} 頁（使用者指定的，連封面和結語一起算；第 1 頁必須是 cover，最後一頁必須是 closing。內容多就合併，內容少就展開，不要多也不要少）
使用者提供的內容與數據（只有這些可以當成事實）：
${b.must?.trim() || '（沒有提供，所以不要寫任何真實數據，只寫觀點、提案與目標）'}
${cards.length ? `\n要套用的做法（來自使用者的知識庫，請在內容或結構上用上它們）：\n${cards.map((c) => `- ${c.title}：${c.rule}`).join('\n')}\n` : ''}

${storyBlock({ kind: '簡報', skeleton: b.skeleton, outline })}
${DEPTH}
${b.like ? `\n這次要和使用者喜歡的一份做得一樣：版型照這個順序與節奏（內容全部換成新主題；沒有真數字的地方，數據版型改用 statement、pillars 或 list）：${b.like.layouts.map((x) => x.layout + (x.pace ? '(' + x.pace + ')' : '')).join(' → ')}\n` : recent.length ? `\n最近幾份簡報的版型順序如下，這次換一種安排，不要照抄：\n${recent.join('\n')}\n` : ''}
${b.detail === 'rich' ? `
## 這份是「報告型」簡報（使用者選的）：要像一份做得很完整的專題／專案計畫書
- 第 2 頁放 agenda（目錄，寫上頁碼）。之後的內容頁大多用報告型的頁（cards、table、gantt、tree），每頁都要有 tag 和一句寫出結論的 title。
- 資訊要完整、具體：使用者給的資料裡有的數字、日期、名單、預算、分工、時程，全部整理進 table、gantt 或 tree，不要只挑一兩個。
- 一頁一個主題，但這一頁的資訊要給足：table 可以到 12 列，gantt 可以到 10 個工作。
- 中間仍可以穿插 1～2 頁 statement 或 bigNumber 當節奏（例如目標、最重要的數字），但不要超過 3 頁。
- 使用者沒給的數字不可以編；沒有就改用 cards 寫做法，或寫進 missing。` : `
## 這份是「上台演講型」簡報：一頁一個重點、字少、畫面大；需要列細節（預算、分工、時程）時才用 table、gantt、tree。`}
（封面放主題，開場鉤子放在${b.detail === 'rich' ? '目錄之後' : '第 2 頁'}；結語頁呼應它：closing 的 lines 第一行要帶回開場的畫面或問題，不可以只寫行動呼籲。）

輸出格式：
{"title":"簡報標題","missing":["還缺的資料（沒有就給空陣列）"],"slides":[{"layout":"cover", ...欄位}, ...]}`

export const DIRECTIONS = (title, outline, candidates, pickOne = false) => `${GUIDE}
## 這次的任務：${pickOne ? '從風格庫挑一個最適合這份內容的風格，並設計它的配色' : candidates.length === 1 ? '為同一份內容設計一個方向（使用者指定了風格）' : '為同一份內容設計三個方向'}
簡報標題：${title}
內容摘要：${outline}

${pickOne ? '風格庫（只挑一個；看主題、聽眾和氣氛選，不要每次都選同一種）：' : candidates.length === 1 ? '指定風格（只做這一個方向）：' : '候選風格（程式已經挑好三個不同的家族，每個家族兩個；你在每個家族各選一個最適合這個主題的，共三個方向，三個方向的家族一定不同）：'}
${candidates.map((s) => `- ${s.id}｜家族 ${s.family}｜${s.name}：${s.look}（適合：${s.fit}）`).join('\n')}

每個方向要設定的顏色（#RRGGBB）：
- stage（深色舞台）：bg 很深、ink 很亮、soft 次要字、muted 註腳、accent 強調、accent2 標題漸層的終點、brand 長條主色、line 細線、glow 中央光暈、panel 光暈外圈（比 bg 稍亮）
- block（色塊）：bg 很淺、ink 很深、soft、muted、accent 強調、brand、line、panel 色塊主色（要飽和）、onPanel 色塊上的字、panelAccent 色塊上的強調字（和 panel 對比要夠）
- paper（留白）：bg 紙色、ink 深墨、soft、muted、accent 強調、brand、line 淺細線、glow 杯痕或圓圈的顏色
- swiss（瑞士）：bg 近白、ink 近黑、soft、muted、accent 唯一的強調色（紅、藍或品牌色）、brand、line 細格線（很淡）
- neon（霓虹）：bg 近黑、ink 很亮、soft、muted、accent 霓虹主色、accent2 霓虹第二色（漸層終點）、brand、line 暗色細線、panel 比 bg 稍亮
- pop（貼紙）：bg 粉彩淺色、ink 深色、soft、muted、accent、brand、line 和 ink 同色系、panel 貼紙主色（粉彩但要飽和）、onPanel 貼紙上的字、panelAccent 貼紙上的強調字
字和背景的對比要至少 4.5:1。字型只能從這裡選：zh=${FONTS.zh.join(' / ')}；num=${FONTS.num.join(' / ')}。
顏色要從主題本身推導（例如咖啡就從咖啡、杯子、店裡的光找），不要套用預設的紫色或藍色。

輸出格式：
{"directions":[{"style":"候選 id","family":"候選的家族 id","name":"方向名稱≤8","idea":"一句話說這個方向的感覺≤30","glyph":"色塊家族封面用的 1 個字","theme":{"bg":"#...", ...,"fonts":{"zh":"...","num":"..."}}}, ...${pickOne || candidates.length === 1 ? '只要一個' : '共三個，三個家族各一'}]}`

export const STYLE_IDS = STYLES.map((s) => s.id)

// Only the slides that failed the page check are sent back, with what was wrong.
export const FIX = (items) => `${GUIDE}
## 這次的任務：修正檢查沒通過的頁面
下面每一頁都附上「檢查發現的問題」。請只修這些問題：通常是把文字改短、拆成兩行、或把內容搬到字數上限更寬的欄位。
不要改版型（layout）、不要新增數據、不要改變意思；沒有問題的欄位保持原樣。

${items.map((it) => `### 第 ${it.page} 頁\n問題：${it.issues.map((x) => `「${x.text.slice(0, 30)}」${x.detail}`).join('；')}\n目前內容：${JSON.stringify(it.slide)}`).join('\n\n')}

輸出格式：
{"slides":[{"page":頁碼,"slide":{...修正後的完整一頁}}, ...]}`
