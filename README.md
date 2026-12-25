<div align="center">

<img src="app/public/art/logo.png" alt="TRACE" width="110">

# TRACE・你的一人工作室

**做簡報、寫報告、做影片、配樂、生圖，點一點就好，不用自己寫提示詞。**

裝在自己電腦上的 AI 一人工作室：文書自己來，影片也自己來

![Windows](https://img.shields.io/badge/Windows-10%20%2F%2011-5b8def?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-22.5%2B-6cc24a?style=flat-square)
![AI](https://img.shields.io/badge/AI-Claude%20%7C%20Codex-8a7bd8?style=flat-square)
![介面](https://img.shields.io/badge/介面-繁體中文%20%2F%20EN-f2b84b?style=flat-square)

[快速開始](#-快速開始) ・ [能做什麼](#-能做什麼) ・ [資源包](#-資源包) ・ [學校展示](SETUP.md)

<img src="docs/readme/home-day.jpg" alt="TRACE 一人工作室首頁" width="900">

*點房間裡的東西，就打開那個功能*

</div>

---

## 🚀 快速開始

| 1️⃣ 下載 | 2️⃣ 解除封鎖 | 3️⃣ 安裝並打開 |
|:---:|:---:|:---:|
| 綠色 **Code** 按鈕<br>→ **Download ZIP** | ZIP 按右鍵 →「內容」<br>勾 **解除封鎖**，再解壓縮 | 雙擊 **`安裝 TRACE.cmd`**<br>再雙擊 **`啟動 TRACE.cmd`** |

> [!TIP]
> 解壓縮到像 `C:\TRACE` 的位置，不要放 OneDrive。沒有 Node.js 時，安裝程式會問你要不要自動安裝。
> 要在學校的電腦展示：看 [`SETUP.md`](SETUP.md)，裡面有一段可以直接貼給 Claude 的話。

需要 Windows、Node.js 22.5 以上、Microsoft Edge；要用 AI 功能，還要裝好並登入 Claude Code 或 Codex CLI。
關掉視窗，背景伺服器會跟著停止；萬一沒停，雙擊 **`停止 TRACE.cmd`**。

## ✨ 能做什麼

| 房間裡的東西 | 功能 | 你會得到 |
|---|---|---|
| 🗄️ **收納櫃** | **做簡報** | 打主題、挑 32 種風格之一，先看大綱，再做出 HTML（有動畫）＋ PPTX（可編輯），逐頁自動檢查 |
| 🖥️ **電腦桌** | **做報告** | 說要寫什麼 → 看過大綱 → 下載 Word 或 PDF；可以套學校或公司的 Word 樣板。也能寫社群貼文和影片腳本 |
| 🚪 **大門** | **做影片** | 用主題做片、照腳本做片、剪自己的素材、學一支影片的剪法、畫手繪動畫短片 |
| 🌱 **陽台花台** | **小工具** | 錄自己的聲音、唸稿、AI 配樂、生圖改圖、貼圖、語音轉文字（在本機做，不花 AI 額度） |
| 📺 **電視** | **成果展示** | 看作品、下載；每個作品旁邊的「做法」記著提示詞和步驟 |
| 📚 **書櫃** | **能做什麼** | 成品範例、剪輯手冊、AI 模型用法、這台電腦的 Skill |
| 🛏️ **床** | **今日總結** | 用量帳本：每次 AI 呼叫的任務、模型、tokens、秒數、錯誤 |
| 🛋️ **沙發** | **聊天** | 說「我想做簡報」就直接打開；整理檔案時每個動作都要你按確認 |
| 👗 **衣櫃** | **外觀** | 白天、夜晚、跟著電腦 |

<div align="center">

### 32 種簡報風格，做之前就能先看樣張

<img src="docs/readme/deck-styles.jpg" alt="簡報風格樣張" width="900">

### 做影片：說一句話，選一個剪法

<img src="docs/readme/videos.jpg" alt="做影片畫面" width="900">

### 也有夜晚模式

<img src="docs/readme/home-night.jpg" alt="夜晚模式的一人工作室" width="900">

</div>

## 💰 一個月差多少

| 做法 | 每月 | 來源 |
|---|---:|---|
| 請一位行政助理（平均月薪） | NT$35,000 | [104 薪資情報](https://guide.104.com.tw/salary/cat/2002001000?type=catjobs&salary=monthly)（2026/12/21 更新） |
| 請一位剪輯師（平均月薪） | NT$41,000 | [104 薪資情報](https://guide.104.com.tw/salary/cat/2013002000?type=catjobs&salary=monthly)（2026/12/21 更新） |
| Claude Pro 月繳，搭配 TRACE | NT$630 | [Claude 定價頁](https://claude.com/pricing)（含稅，2026/12/26 查詢） |

這是用薪資行情做的估算，沒有算獎金、勞健保、勞退、電腦和電費。AI 做的是初稿和剪輯，確認內容、跟客戶溝通還是要人來。

## 🏗️ 系統架構

<div align="center"><img src="docs/readme/architecture.png" alt="TRACE 三層架構：畫面、本機伺服器、雲端 AI 與本機工具" width="760"></div>

寫字的工作交給雲端 AI（用你自己的帳號），配音、配樂、生圖、聽寫、剪輯都在自己的電腦上跑。

## 🤝 誠實原則

- 📊 用量數字都是 CLI 自己回報的；沒有回報的就顯示「—」。
- 🔕 TRACE 不會自己在背景呼叫 AI。
- ⏸️ 用量到達每日上限，或 10 分鐘內同樣內容送出 3 次，會自動暫停。
- 🔒 你的資料留在自己的電腦，不會上傳到 GitHub。

## 📦 資源包

像遊戲一樣：先裝基本包，要用哪個功能再裝哪一包。

<details>
<summary><b>看全部資源包和大小</b></summary>
<br>

「安裝 TRACE」只裝基本包。其他功能在 App 裡的 **帳號與設定 → 資源包與搬家** 一包一包裝，裝好那個功能就會打開。
小工具（配音、配樂、生圖、聽寫）一次只跑一個，做完一個才能開始下一個，不會同時開好幾個模型把電腦拖慢。

| 資源包 | 大小 | 裝了可以做 | 用到的程式／模型 |
|---|---|---|---|
| ⭐ 基本包（必裝） | 約 0.3 GB | 打開 TRACE、成果展示、Skill 圖鑑、使用說明、整理檔案 | Node.js、TRACE 本身 |
| 🧠 AI 大腦：Claude | 約 0.3 GB | 做簡報、寫報告、分析參考影片、影片腳本、動畫分鏡、畫動畫短片 | [Claude Code](https://www.npmjs.com/package/@anthropic-ai/claude-code)（要 Claude 帳號） |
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

</details>

<details>
<summary><b>附帶的 Skill（給 Claude Code／Codex 用）</b></summary>
<br>

`.agents/skills/` 是給 AI 助手讀的做事方法，App 本身不用另外裝。

| 用途 | Skill |
|---|---|
| 簡報、網頁設計 | `huashu-design`、`theme-factory`、`impeccable` |
| 影片、動畫 | `stage-tutorial-style`（介紹片）、`tutorial-editing-style`（直式短片）、`huashu-motion`、`huashu-art-motion`、`animation-screenwriter`、`claude-animation-base-native`、`video-research-and-skill-library` |
| 角色 | `spritfy-character`（工作室裡的像素角色） |
| 文件 | `docx`、`pptx`、`xlsx`、`pdf` |
| 3D | `threejs-*`（6 個） |
| 其他 | `prompt-master`（寫提示詞）、`find-skills`（找新的 Skill）、`skill-creator`（做 Skill） |

</details>

<details>
<summary><b>給開發者：程式架構、開發模式、測試</b></summary>
<br>

- `app/server/`：本機 Node 伺服器，只開在 `127.0.0.1:5320`，有防 DNS rebinding 和跨站請求的保護。
  - `db.mjs`：用 Node 內建的 SQLite。
  - `providers.mjs`：所有 AI 呼叫都經過這一層，Claude／Codex CLI 以隔離方式執行，每次呼叫都寫進帳本。
  - `index.mjs`：API 和檔案服務。
- `app/src/`：React 畫面。
  - `Scene.tsx`：首頁場景、熱點、角色。
  - `pages.tsx`：各功能頁。
  - `App.tsx`：主畫面、開場、深色模式。
- 資料放在 `%LOCALAPPDATA%\TRACE`（或搬過來後的 `data/`），不會上傳到 GitHub；使用者自己的檔案在 `我的檔案/`。
- 簡報版型：`app/server/deck/`（`layouts.mjs`、`layouts-rich.mjs` 報告頁、`styles.mjs` 32 種風格的配色）；樣張用 `node scripts/make-deck-samples.mjs` 重新產生。
- 小工具：`app/server/tools.mjs`；聊天打開功能：`app/server/intent.mjs`。
- 美術素材（`app/public/art/`）由本機 ComfyUI（Qwen-Image-Edit）依使用者的參考圖生成。
- 為什麼不是 Electron：這台電腦的 Windows 智慧型應用程式控制會擋下沒有簽章的 electron.exe。

開發模式：`cd app && npm run dev`（伺服器 5320＋Vite 5321）。

測試（不會呼叫 AI、不耗額度；先 `npm run build`）：`cd app` 後執行 `npm test`。它會自己開一個用暫存資料夾的測試伺服器，不會碰到你的資料。需要 Chrome 或 Edge；有 ffmpeg 才測影片上傳。

畫質：房子 2274×1934、天空 3328×1856，用 Real-ESRGAN（動漫 6B，BSD-3）從 AI 原圖放大 2 倍後重新去背。

</details>

## 🚧 還沒做的

- （參考庫畫面已決定不放回；參考檔在「做簡報」「做影片」裡附上）
- 語意搜尋
- 給別人安裝用的安裝檔
- 正式的使用者測試

`prototypes/` 是之前的 3D 首頁和樣張，留著參考。
