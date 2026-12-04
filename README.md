# TRACE — 你的創作小屋（AI Creative Studio）

裝在自己電腦上的 AI 創作小屋：做簡報、寫報告、做影片、錄自己的聲音、配樂、生圖，都在同一個地方用點的完成，不用自己寫提示詞。

**要在新電腦（例如學校）展示：看 [`SETUP.md`](SETUP.md)，裡面有一段可以直接貼給 Claude 的話。**

## 怎麼裝

1. 綠色 **Code** 按鈕 → **Download ZIP**。
2. 在 ZIP 上按右鍵 →「內容」→ 勾 **解除封鎖** → 確定，再解壓縮（例如 `C:\TRACE`，不要放 OneDrive）。
3. 雙擊 **`安裝 TRACE.cmd`**（沒有 Node.js 會問你要不要自動安裝），再雙擊 **`啟動 TRACE.cmd`**。

## 怎麼開

雙擊 **`啟動 TRACE.cmd`**。第一次會自動安裝套件並建置畫面，接著用 Edge 的應用程式視窗開啟 TRACE（沒有網址列，像一般桌面程式）。
關掉視窗，背景伺服器會跟著停止；萬一沒停，雙擊 **`停止 TRACE.cmd`**。

需要：Windows、Node.js 22.5 以上、Microsoft Edge；要用 AI 功能時，還需要已安裝並登入 Claude Code 或 Codex CLI。

## 資源包（像遊戲一樣，要用哪個功能再裝哪一包）

「安裝 TRACE」只裝基本包。其他功能在 App 裡的 **帳號與設定 → 資源包與搬家** 一包一包裝，裝好那個功能就會打開。
小工具（配音、配樂、生圖、聽寫）一次只跑一個，做完一個才能開始下一個，不會同時開好幾個模型把電腦拖慢。

| 資源包 | 大小 | 裝了可以做 | 用到的程式／模型 |
|---|---|---|---|
| ⭐ 基本包（必裝） | 約 0.3 GB | 打開 TRACE、成果展示、Skill 圖鑑、使用說明、整理檔案 | Node.js、TRACE 本身 |
| 🧠 AI 大腦：Claude | 約 0.3 GB | 做簡報、寫報告、分析參考影片、評估作品、影片腳本、動畫分鏡、畫動畫短片 | [Claude Code](https://www.npmjs.com/package/@anthropic-ai/claude-code)（要 Claude 帳號） |
| 🧠 AI 大腦：Codex | 約 0.5 GB | 同上（動畫短片除外） | [Codex CLI](https://www.npmjs.com/package/@openai/codex)（要 ChatGPT Plus 以上或 OpenAI API Key） |
| 🎬 剪片工具 | 約 0.7 GB | 做影片、剪片、照腳本做片、自動卡點 | [FFmpeg](https://ffmpeg.org/) |
| 🌐 瀏覽器 | Windows 內建 | 簡報逐頁自動檢查、主題影片的畫面 | Microsoft Edge（或 Chrome） |
| 🔍 分析包 | 約 0.5–0.9 GB | 學影片風格、音樂節拍分析 | Python 3.12、librosa、numpy、Pillow |
| 👂 聽寫包 | 約 0.5 GB | 語音變文字、自動字幕、挑最清楚的配音（要先裝分析包，不需要顯示卡） | [faster-whisper](https://github.com/SYSTRAN/faster-whisper)（small 模型） |
| 📄 PDF 包 | 約 0.7 GB | 報告存成 PDF（保留學校樣板）、App 裡預覽 Word／PPT | [LibreOffice](https://www.libreoffice.org/) |
| 💬 本機聊天包 | 約 6.4 GB | 跟 TRACE 聊天（不花 Claude／Codex 額度，文字不送到雲端） | [Ollama](https://ollama.com/) ＋ qwen3.5:4b |
| 🎙️ 配音包 | 約 9.4 GB（顯示卡 6 GB） | 用存好的聲音唸稿、影片旁白 | [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) |
| 🎵 作曲包 | 約 16 GB（顯示卡 4 GB） | AI 配樂（選曲風和長度） | [ACE-Step 1.5](https://github.com/ACE-Step/ACE-Step-1.5) |
| 🖼️ 生圖包 | 約 34 GB（顯示卡 16 GB） | 一句話生圖、給一張圖叫它改 | [ComfyUI](https://docs.comfy.org/installation/comfyui_portable_windows) ＋ Qwen-Image-Edit |

- 大小是在作者電腦上量的，你的電腦可能不一樣。全部裝完約 70 GB。
- Claude 和 Codex 裝一個就能用，兩個都裝可以互相備援；在設定切換，之後的工作就換那個 AI 做。
- 配音、作曲、生圖三包目前要照連結裡的官方說明安裝，App 會告訴你放在哪個資料夾。
- 聲音樣本、帳號這些私人東西不在任何資源包裡，換電腦時用「搬家」帶過去。

### 附帶的 Skill（給 Claude Code／Codex 用）

`.agents/skills/` 是給 AI 助手讀的做事方法，App 本身不用另外裝。

| 用途 | Skill |
|---|---|
| 簡報、網頁設計 | `huashu-design`、`theme-factory`、`impeccable` |
| 影片、動畫 | `stage-tutorial-style`（介紹片）、`tutorial-editing-style`（直式短片）、`huashu-motion`、`huashu-art-motion`、`animation-screenwriter`、`claude-animation-base-native`、`video-research-and-skill-library` |
| 角色 | `spritfy-character`（小屋裡的像素角色） |
| 文件 | `docx`、`pptx`、`xlsx`、`pdf` |
| 3D | `threejs-*`（6 個） |
| 其他 | `prompt-master`（寫提示詞）、`find-skills`（找新的 Skill）、`skill-creator`（做 Skill） |

## 功能（都是真的功能，不是展示）

| 房間裡的東西 | 功能 |
|---|---|
| 收納櫃 | 做簡報：只要打主題；32 種風格（6 種版型）各有 10 頁樣張可以先看；可放照片、錄音、影片、Word 當參考；先看大綱，再做出 HTML（有動畫）＋ PPTX（可編輯），逐頁自動檢查；報告型有目錄、表格、甘特圖、架構圖；做好可換風格（不呼叫 AI） |
| 電腦桌 | 創作室：報告、影片腳本、社群貼文；放學校 Word 範本，下載的 Word 保留封面、摘要、目錄、分節頁碼和格式 |
| 大門 | 做影片：用主題做片、照腳本做片、剪自己的素材、學一支影片的剪法；剪法選「動畫片」：故事點子 → 分鏡 → Claude 照分鏡畫成手繪動畫（ClaudeAnimationBase） |
| 陽台花台 | 小工具（都在本機、不用 AI 額度）：錄自己的聲音（多段、刪除、剪頭尾）、用自己的聲音唸稿、AI 配樂、生圖改圖、語音轉文字 |
| 書櫃 | 能做什麼：成品範例、剪輯手冊、AI 模型用法、這台電腦的 Skill |
| 電視 | 成果展示：閱讀、修改、下載 .md 或 Word、請 AI 評估 |
| 床 | 今日總結＋用量帳本：每次 AI 呼叫的任務、服務、模型、tokens、秒數、錯誤 |
| 沙發／下方對話框 | 跟 TRACE 聊天：說「我想做簡報」「怎麼錄音」她會直接打開；也能幫忙整理桌面、下載的檔案（每個動作都要你按確認） |
| 衣櫃 | 外觀：白天、夜晚、跟著電腦 |
| 右上角 | 中／EN 切換、使用說明；頭像裡是帳號與設定：登入狀態、模型、每日用量上限、多帳號、搬家（匯出／匯入） |

**誠實原則**
- 所有用量數字都是 CLI 自己回報的；沒有回報的就顯示「—」。
- TRACE 不會自己在背景呼叫 AI。
- 用量到達每日上限，或 10 分鐘內同樣內容送出 3 次，會自動暫停。

## 架構

- `app/server/`：本機 Node 伺服器，只開在 `127.0.0.1:5320`，有防 DNS rebinding 和跨站請求的保護。
  - `db.mjs`：用 Node 內建的 SQLite。
  - `providers.mjs`：所有 AI 呼叫都經過這一層，Claude／Codex CLI 以隔離方式執行，每次呼叫都寫進帳本。
  - `index.mjs`：API 和檔案服務。
- `app/src/`：React 畫面。
  - `Scene.tsx`：小屋、熱點、角色。
  - `pages.tsx`：各功能頁。
  - `App.tsx`：主畫面、開場、深色模式。
- 資料放在 `%LOCALAPPDATA%\TRACE`（或搬過來後的 `data/`），不會上傳到 GitHub；使用者自己的檔案在 `我的檔案/`。
- 簡報版型：`app/server/deck/`（`layouts.mjs`、`layouts-rich.mjs` 報告頁、`styles.mjs` 32 種風格的配色）；樣張用 `node scripts/make-deck-samples.mjs` 重新產生。
- 小工具：`app/server/tools.mjs`；聊天打開功能：`app/server/intent.mjs`。
- 美術素材（`app/public/art/`）由本機 ComfyUI（Qwen-Image-Edit）依使用者的參考圖生成。
- 為什麼不是 Electron：這台電腦的 Windows 智慧型應用程式控制會擋下沒有簽章的 electron.exe。

開發模式：`cd app && npm run dev`（伺服器 5320＋Vite 5321）。

測試（不會呼叫 AI、不耗額度；先 `npm run build`）：`cd app` 後執行 `npm test`。它會自己開一個用暫存資料夾的測試伺服器，不會碰到你的資料。需要 Chrome 或 Edge；有 ffmpeg 才測影片上傳。共 12 組 374 項：Word 樣板 16、檔案操作 28、聊天意圖 28、本機 AI 17、簡報排版 81、簡報流程 27、主題影片 9、素材剪輯 11、主要 API 30、畫面操作 58、其他功能 69，外加 Word 讀取檢查。

畫質：房子 2274×1934、天空 3328×1856，用 Real-ESRGAN（動漫 6B，BSD-3）從 AI 原圖放大 2 倍後重新去背。

## 還沒做的

- （參考庫畫面已決定不放回；參考檔在「做簡報」「做影片」裡附上）
- 語意搜尋
- 給別人安裝用的安裝檔
- 正式的使用者測試

`prototypes/` 是之前的 3D 小屋和首頁樣張，留著參考。
