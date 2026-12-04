# AI RPG GUILD 2.0 — Phase 1 專案現況盤點

盤點日期：2026-11-15　盤點者：Claude Code（Opus 5.5）
範圍：WorkNest 現有程式、Claude／Codex 整合、帳號、模型、投入程度、任務、交接、使用量、Skills、MCP、介面。
原則：只寫實際打開程式碼或實際執行過的結果；沒測到的標「未測試」。

---

## 0. 備份

| 項目 | 結果 |
|---|---|
| 備份分支 | `backup/2026-11-15-before-guild`（commit `25ea052`） |
| 內容 | 盤點當下整個資料夾的樣子，包含 **861 個尚未保存的修改**（含 Codex 接手功能、新 skills、工作素材） |
| 對原專案的影響 | 無。`master` 分支、暫存區、工作資料夾都沒有被改動 |
| 不在備份內 | `.gitignore` 排除的東西：`config.json`（含 Discord webhook）、`data/*`（任務資料庫）、`成果/`、`node_modules/`。這些要另外複製保存 |
| 還原方式 | `git checkout backup/2026-11-15-before-guild -- .` |

> 注意：`master` 上目前有 861 個修改從未 commit（包含 `server/providers.js` 的 Codex 整合）。進入 Phase 2 前，建議先把這些修改正式 commit 成一個版本，否則之後很難分辨哪些是舊的、哪些是新改的。

---

## 1. 技術架構（實際看到的）

| 層 | 技術 | 位置 |
|---|---|---|
| 伺服器 | Node.js 26 + Express + `ws` WebSocket，純 ES module，無 TypeScript | `server/index.js`（286 行） |
| 核心流程 | 單一大檔，任務規劃、派工、審核、交接、影片、簡報都在裡面 | `server/orchestrator.js`（**2,080 行**） |
| AI 呼叫 | Provider 層：claude（CLI）、codex（CLI）、ollama、mock | `server/providers.js`（272 行） |
| 資料庫 | 一個 JSON 檔 `data/db.json`（員工、任務、使用紀錄） | `server/store.js` |
| 設定 | `config.json`（gitignore，含通知密鑰） | 根目錄 |
| 前端 | 原生 JS（無 React／無打包工具），Three.js 等角視角 3D 辦公室 | `public/office.js`、`public/app.js`、`public/index.html` |
| 即時推送 | WebSocket `/ws`，狀態變動 150ms 內廣播、每 30 秒刷新使用量 | `server/index.js:256` |
| 啟動 | `start-worknest.bat` → `node server/index.js`，port 3939，只聽 127.0.0.1 | |

程式碼規模：server 31 檔、public 7 檔，約 9,000 行 JS。

---

## 2. 實際測試紀錄（2026-11-15 本次執行）

| 測試 | 指令／方法 | 結果 |
|---|---|---|
| Claude CLI 版本 | `claude --version` | 2.1.318 ✅ |
| Codex CLI 版本 | `codex --version` | 0.169.0 ✅ |
| Claude 登入 | `claude auth status` | 已登入，claude.ai 帳號，Pro 訂閱 ✅ |
| Codex 登入 | `codex login status` | 已用 ChatGPT 帳號登入 ✅ |
| Claude 真實呼叫 | `claude -p --model haiku --effort low --output-format json` | 回傳正確，6.3 秒；JSON 內含**實際模型 ID `claude-haiku-5-5`**、input/output/cache token、費用 ✅ |
| Codex 真實呼叫 | `codex exec --json -c model_reasoning_effort="low"` | 回傳正確，4.2 秒；JSON 事件內含 token 用量（input 19,180／cached 12,160／output 8）✅ |
| 伺服器啟動 | 用預覽啟動 `node server/index.js` | 正常開門，無錯誤 ✅ |
| 前端 3D 辦公室 | 瀏覽器開 localhost:3939 | 正常顯示 7 位員工與導覽教學，主控台無錯誤 ✅ |
| `/api/state`、`/api/usage` | 瀏覽器內 fetch | 正常回傳；使用量來源為 `official`，5 小時用 13%、週用 8% ✅ |
| 完整任務流程（發任務→完成） | — | **未測試**（會花真實額度，留到 Phase 2 驗收測試 A） |
| Claude→Codex 自動接手 | 只讀程式碼 + 用真實錯誤訊息測正規表達式 | **發現錯誤，見 §5** ❌ |

---

## 3. 功能逐項盤點

狀態標記：✅ 已完成且測試通過｜🟡 已完成但未測試｜🟠 部分完成｜⬜ 尚未完成｜⛔ 官方限制

### 3-1. AI Provider

| 功能 | 狀態 | 實際情況 |
|---|---|---|
| Claude Code CLI 整合 | ✅ | `runCli`：`claude -p --output-format json`，精簡模式（自訂系統提示、預設不給工具）每次呼叫開銷約 700 token |
| Codex CLI 整合 | ✅ | `runCodex`：`codex exec --ephemeral -s read-only/workspace-write -o 檔案` |
| 統一 Provider 介面 | 🟠 | 有 `callProvider(p, prompt, opts)` 一個入口，但**沒有統一的能力描述、模型清單、帳號、狀態回報、中斷**；每種 provider 各寫一個函式 |
| Ollama | 🟡 | 程式在，config 沒啟用 |
| 示範模式（mock） | ✅ | 回傳假資料，不花額度；**與真實執行同一條流程**，需在新介面清楚區分 |

### 3-2. 帳號管理（最高優先級）

| 功能 | 狀態 | 實際情況 |
|---|---|---|
| 多帳號 | ⬜ | **完全沒有**。程式裡沒有「帳號」這個概念，Claude、Codex 都只用電腦上目前登入的那一個 |
| 帳號切換 | ⬜ | 沒有。盤點前以為有「初步機制」，實際只有 `usage.js` 會讀 `CLAUDE_CONFIG_DIR` 環境變數 |
| 帳號身分驗證 | ⬜（可做） | `claude auth status` 會回 JSON（email、訂閱類型、組織、到期日）；`codex login status` 回登入方式 |
| 官方多帳號機制 | 已確認可行 | **Claude**：`CLAUDE_CONFIG_DIR` 指向不同資料夾＝不同登入（官方環境變數）。**Codex**：`CODEX_HOME` 指向不同資料夾＝不同 `auth.json`（`codex exec --help` 寫明「auth still uses CODEX_HOME」）。兩者都能**每次呼叫指定帳號**，不需要改全域登入、不需破解 |
| 憑證安全 | ✅（目前） | 憑證留在 CLI 自己的資料夾，前端拿不到；`/api/settings` 只回 `discordSet: true/false`，不回 webhook |

### 3-3. 模型與投入程度

| 功能 | 狀態 | 實際情況 |
|---|---|---|
| Claude 模型選擇 | 🟠 | 只有 `config.json` 的 `models.manager/research/worker` 三個固定欄位，值為 `haiku/sonnet/opus` 別名；使用者無法逐任務選 |
| Claude 實際模型回報 | ⬜（可做） | CLI JSON 的 `modelUsage` 會給真實 ID（測到 `claude-haiku-5-5`），目前程式沒讀 |
| Claude 投入程度 | ⬜ | CLI 支援 `--effort`（測試通過），程式沒用 |
| Codex 模型選擇 | 🟠 | 只能在 config 設一個固定 `p.model`，否則用 `~/.codex/config.toml` 的預設（目前 `gpt-6-luna`） |
| Codex 模型清單 | ⬜（可做） | `~/.codex/models_cache.json` 有官方快取：gpt-6-luna、gpt-5.6-terra、gpt-5.6-luna（另有隱藏的），每個都列出支援的投入程度（low～max，terra 多一個 ultra）與 context 272k |
| Codex 投入程度 | 🟠 | 有傳 `model_reasoning_effort`，但是是把 Claude 的 haiku/sonnet/opus **硬對應**成 low/medium/high，使用者不能自己選 |
| 「最後實際使用的模型」 | ⬜ | Claude 回報有資料但沒存；Codex 用 `-o` 純文字輸出，模型與 token 都沒拿到（改用 `--json` 就有） |

### 3-4. 任務系統

| 功能 | 狀態 | 實際情況 |
|---|---|---|
| 建立任務 | ✅（前次已用） | 對話式接案（小白問清楚）→ 派工單 → 子任務分給 7 位員工 |
| 任務狀態 | 🟠 | queued / running / paused / awaiting_approval / done / failed / cancelled；子任務另一套 |
| 資料庫現況 | — | `db.json` 裡 3 筆任務，全部 done |
| 指定工作目錄 | ⬜ | 任務只會在 `data/工作檔/<任務>` 裡工作；**不能指定使用者自己的專案資料夾**（小黑寫程式也是隔離資料夾） |
| 指定 AI／帳號／模型 | ⬜ | 由系統依優先順序自動挑 |
| 驗收標準 | 🟠 | 有 QA 審核（`qaCheck`）和交叉檢查（`crossCheck`），但不是使用者寫的驗收條件 |
| 停止任務 | 🟠 | `cancelTask` 只把狀態改成 cancelled，**不會結束正在跑的 claude/codex 程序**（沒有程序登記表），AI 會繼續跑到逾時 |
| 暫停／恢復 | 🟠 | 有額度暫停與重置後自動繼續（`startScheduler`），沒有使用者手動暫停 |
| 防止重複執行 | 🟡 | 有 `running` 旗標，未壓力測試 |
| 檔案鎖（兩個 AI 改同檔） | ⬜ | 沒有 |

### 3-5. Claude → Codex 交接

| 功能 | 狀態 | 實際情況 |
|---|---|---|
| 額度用完換 AI | ❌ **有錯誤** | 見 §5-1。Claude 現在的額度訊息「You've hit your 5-hour limit」**不會被判定為額度問題**，所以不會交給 Codex |
| 電量太低改用 Codex | 🟡 | `callAi`：剩餘 ≤ 3% 時排除 Claude 改用 Codex；邏輯正確，未實測 |
| 未登入換 AI | 🟡 | auth 錯誤會換下一個 provider |
| Checkpoint | 🟠 | 沒有正式 Checkpoint。中斷時只把「哪次嘗試、哪個 AI、錯誤訊息、先前輸出前 2000 字」塞進下一個 prompt。沒有存：已修改檔案、Git 狀態、驗收條件、已完成／未完成清單 |
| 交接紀錄 | 🟠 | 子任務 `attempts[]` 有記錄 provider 與錯誤，任務 log 有一行文字 |
| 手動指定接手 AI | ⬜ | 沒有 |
| 從中間繼續（不重做） | ⬜ | 實際上是「把舊輸出給新 AI 參考後重做整個子任務」，不是真正接續 |

### 3-6. 使用量監控

| 功能 | 狀態 | 實際情況 |
|---|---|---|
| Claude 用量 | ✅ | `server/usage.js`：優先讀**官方用量**（和 Claude Code `/usage` 同來源，非公開介面，失敗時退回讀 `~/.claude/projects/**/*.jsonl` 估算）。本次實測 source=official |
| 5 小時／週額度與重置時間 | ✅ | 有，`resetAt`、`weekly.used` |
| Codex 用量 | ⬜ | 完全沒有。`--json` 事件有每次的 token，但程式沒讀；Codex 的訂閱額度百分比目前沒有已確認的官方讀取方式 |
| 每任務消耗紀錄 | ⬜ | 沒有存每次呼叫的 token |
| 依帳號區分 | ⬜ | 沒有帳號概念 |
| 顯示方式 | 🟠 | 電池圖示（使用者要求改掉） |
| 資料來源標示 | 🟠 | 後端有 `source: official/estimate`，前端沒清楚顯示 |
| 錯誤分類問題 | ❌ | Claude provider 目前 `lastError` 是 5 小時額度訊息，但 `lastErrorKind` 被記成 `error`（應為 quota） |

### 3-7. Skills

| 功能 | 狀態 | 實際情況 |
|---|---|---|
| 單一來源 | ✅ | `.agents/skills/`（20 個），`.claude/skills` 是 junction 指向它；AGENTS.md 是規則唯一來源，CLAUDE.md 只 import |
| 員工 skill 自動帶入 | ✅ | `staffSkillBlock(agentId)` 把 `worknest-workflow` + 員工自己的 skill 放進 prompt |
| 依任務自動挑 skill | 🟠 | 是寫死的「員工 ↔ skill」對應，不是依任務內容挑選 |
| 外部 skill 來源紀錄 | ✅ | `skills-lock.json` 記錄 6 個 GitHub 來源 skill 與 hash |
| 搜尋 GitHub skill | 🟠 | 有 `find-skills` skill（vercel-labs），沒有介面 |
| 安裝／移除／啟停介面 | ⬜ | 沒有 |
| Git 狀態異常 | ⚠️ | `.claude/skills/*` 在 git 裡顯示為「已刪除」（因為改成 junction 後被 gitignore），新 skills 都在 `.agents/skills` 未 commit |

現有 skills：animation-screenwriter、claude-animation-base-native、find-skills、huashu-art-motion、huashu-design、huashu-motion、pptx、prompt-master、quota、theme-factory、video-research-and-skill-library、worknest-hyperframes、worknest-workflow、7 個員工 skill（xiaobai / xiaohei / xiaohong / xiaolan / xiaolv / xiaozi / xiaocheng）。

### 3-8. MCP

| 環境 | 實測結果 |
|---|---|
| Claude Code（你平常用的） | markitdown ✅ Connected、Claude Docs ✅、Google Drive ✅ |
| Codex | markitdown、trail、node_repl、cua_repl 啟用；codex_app 停用 |
| 辦公室員工呼叫 Claude 時 | 刻意加 `--strict-mcp-config`，**員工拿不到任何 MCP**（為了省 token）；只有宣傳片流程會掛 Concat MCP |
| 辦公室員工呼叫 Codex 時 | 會載入 `~/.codex/config.toml` 全部 MCP 與外掛（可能是 Codex 每次 19k input token 的原因之一，未證實） |

### 3-9. 介面（現有 AI Office）

| 項目 | 狀態 |
|---|---|
| 3D 等角辦公室（Three.js 正交相機） | ✅ 可旋轉、縮放，7 位 Q 版員工 |
| 員工狀態動畫（工作中／閒置） | ✅ 由後端 `agent.status` 驅動（真實狀態） |
| 左側選單：首頁／任務／成果／格式／設定／改進／教學 | ✅ |
| 「我想要…」快捷派工列 | ✅ |
| 深淺色主題、背景音樂 | ✅ |
| 電池式用量表 | ✅（要被取代） |
| 指揮中心、委託中心、Skill 搜索所、冒險紀錄館、工作室 | ⬜ 都沒有；「任務」面板與「作品集 portfolio」是最接近的雛形 |

### 3-10. 其他既有能力（必須保留）

Word 格式範本與排版檢查、Excel、PPT（含 Huashu Design 簡報）、圖表、網站、影片（剪輯、字幕、TTS、導演流程、ClaudeAnimationBase 動畫）、Discord 通知、作品集評分、偏好學習、自動改進（小黑在額度快重置時用剩餘額度改網站）、桌面捷徑產生器。

---

## 4. 與 GUILD 2.0 需求的差距總表

| 需求 | 現況 | 差距 |
|---|---|---|
| 委託中心發任務並選 AI／帳號／模型／投入 | 對話接案，系統自動挑 AI | 大 |
| 真正多帳號與切換 | 無 | **最大**（但官方機制可行，見 §3-2） |
| 模型清單（不寫死） | 寫死別名 | 中（Codex 有快取可讀；Claude 用別名＋回報實際 ID） |
| 投入程度 | Claude 無、Codex 硬對應 | 小（兩個 CLI 都有官方參數） |
| 使用量依帳號、依任務 | 只有 Claude 整體 | 中 |
| Checkpoint 與接續 | 只有文字提示 | 大 |
| 停止正在跑的 AI | 無 | 中 |
| 指定工作目錄＋檔案鎖 | 無 | 中 |
| Skill 搜索所 | skill 檔在，無介面 | 中 |
| 冒險紀錄館 | 任務紀錄＋作品集 | 中 |
| 指揮中心 | 無 | 中 |
| 3D 公會世界 | 3D 辦公室 | 外觀與導覽重做，但技術可沿用 |

---

## 5. 發現的問題（依嚴重度）

1. **❌ Claude 額度用完不會交給 Codex**（`server/providers.js:8`）。`QUOTA_PATTERNS` 只認 `hit your limit`，實際訊息是 `You've hit your 5-hour limit` 和 `You've hit your weekly limit`，兩者都判定為一般錯誤 → 進入「重試 2 次後失敗」，而不是交接。資料庫裡 Claude 的最後錯誤正是這句、被記成 `error`。修法很小（改正規表達式＋加測試），但它是「交接」這個核心賣點的直接破口。
2. **⚠️ 861 個修改未 commit**。包含 Codex 整合本身；已用備份分支保存，但 master 歷史看不到。
3. **⚠️ 取消任務不會停掉 AI 程序**：AI 會繼續跑、繼續花額度直到逾時（10～18 分鐘）。
4. **⚠️ Codex 的 token 用量完全沒記錄**（沒用 `--json`）。
5. **⚠️ `orchestrator.js` 2,080 行單一檔案**：任務、交接、影片、簡報、學習全混在一起，Phase 2 加帳號／Checkpoint 時風險高，應先抽出 provider／task 執行層，不要動影片與文件流程。
6. **ℹ️ 使用量官方來源是非公開介面**：Anthropic 隨時可能改，程式已有退回估算的機制，介面上要標清楚「官方／估算」。
7. **ℹ️ 只有 3 筆任務紀錄**：冒險紀錄館初期內容很少，需要從 `成果/` 資料夾補建索引才有東西看。

---

## 6. 結論

- 真正能工作的核心（Claude／Codex 實際執行、員工 skill、文件／簡報／影片流程、官方使用量）**都在而且能跑**，可以直接沿用，不需要重寫。
- 帳號管理是零，但**兩個 CLI 都有官方、每次呼叫就能指定的帳號隔離方式**（`CLAUDE_CONFIG_DIR`、`CODEX_HOME`），不需要任何破解，這是好消息。
- 第一個里程碑（委託 → 選 AI／帳號／模型 → 執行 → 接手 → 紀錄館看到成果）要補的是**後端執行層**，前端可以先用簡單的 2D 面板，3D 公會放到後面。

Phase 2 的建議做法另見對話中的提案，等老闆確認後才動手。
