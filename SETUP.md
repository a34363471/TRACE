# 在新電腦上架設 TRACE（例如學校電腦）

> 給 Claude 的指示：照這份文件一步一步做，每一步做完都檢查結果，不要跳過；遇到需要使用者登入或同意的地方，停下來請使用者自己操作。

## 零、最快的做法（讓 Claude 幫你裝）

1. 下載程式（二選一）：
   - 網頁（不用登入、不用裝 Git）：開 `https://github.com/a34363471/TRACE` → 綠色 **Code** 按鈕 → **Download ZIP**。
     **解壓縮前**先在 ZIP 上按右鍵 →「內容」→ 勾選下方的 **解除封鎖** → 確定（不然 Windows 可能擋下 `.cmd`），再解壓縮到例如 `C:\TRACE`（不要放 OneDrive 裡）。
   - 有 Git：`git clone https://github.com/a34363471/TRACE.git`
2. 裝 Claude Code（在 PowerShell 貼上），再用自己的帳號登入：

```powershell
irm https://claude.ai/install.ps1 | iex
```

3. 在解壓縮出來的資料夾開 Claude Code，貼上這段話：

> 請照這個資料夾的 SETUP.md 幫我把 TRACE 裝好。缺什麼（Node.js、ffmpeg 等）先告訴我、等我同意再裝。裝好後在 app 資料夾執行 npm test，有失敗就修到好，然後幫我開啟 TRACE。最後告訴我哪些功能在這台電腦不能用。

## 一、需要準備的東西

| 東西 | 一定要 | 用途 |
|---|---|---|
| Node.js 22.5 以上（LTS） | ✅ | TRACE 本身（內建資料庫要 22.5 以上）；沒有的話「安裝 TRACE.cmd」會問你要不要用 winget 自動安裝 |
| Chrome 或 Edge | ✅（Windows 都有 Edge） | 打開 TRACE、簡報逐頁檢查 |
| Claude CLI，並用自己的帳號登入 | ✅ 做簡報要 | `npm install -g @anthropic-ai/claude-code`，再執行 `claude` 登入 |
| Codex CLI | 選用 | 第二個 AI 服務 |
| ffmpeg | 選用 | 影片縮圖、學影片風格 |
| Python ＋ faster-whisper、librosa、Pillow | 選用 | 學影片風格（口白節奏） |
| NVIDIA 顯示卡＋聲音模型 | 選用（學校電腦通常沒有） | 用錄好的聲音旁白；系統 Python 再裝 `opencc`（`pip install opencc-python-reimplemented`）發音比較準 |
| ClaudeAnimationBase（MIT） | 選用 | 動畫片：`git clone https://github.com/JohnHeibel/ClaudeAnimationBase` 到 `%LOCALAPPDATA%\WorkNest\ClaudeAnimationBase`，在裡面 `npm ci`；需要 Chrome 或 Edge 和 ffmpeg |
| Ollama（MIT）＋一個模型 | 選用 | 聊天改用本機 AI，不用額度：`winget install --id Ollama.Ollama -e`，再 `ollama pull qwen3.5:4b`（3.3 GB）；在「帳號與設定 → 聊天用的 AI」選它 |
| NVIDIA 顯示卡＋ACE-Step 1.5 | 選用 | 小工具的 AI 配樂（裝在 `C:\AI\tools\ace-step`） |
| NVIDIA 顯示卡（16 GB）＋ComfyUI＋Qwen-Image-Edit-2511 | 選用 | 小工具的生圖改圖（裝在 `C:\AI\ComfyUI_windows_portable`，TRACE 會自己啟動） |

TRACE 打開後，到「帳號與設定 → 資源包與搬家」：每個資源包寫了裝了能用什麼、多大、這台電腦能不能裝，大部分可以按「安裝」一鍵裝好。

## 二、安裝步驟

1. 下載程式：`git clone https://github.com/a34363471/TRACE.git`，或照上面「零」下載 ZIP（記得先解除封鎖）
2. 雙擊 **`安裝 TRACE.cmd`**：檢查 Node.js → 安裝套件 → 建置畫面 → 把 skill 連結給 Claude Code → 檢查 Claude CLI。
3. 如果還沒有 Claude CLI：`npm install -g @anthropic-ai/claude-code`，然後執行 `claude` 用自己的帳號登入。
4. （檢查用，不耗 AI 額度）在 `app` 資料夾執行 `npm test`，應該全部「通過」。
5. 雙擊 **`啟動 TRACE.cmd`** 打開 TRACE。關掉視窗就會停止；萬一沒停，雙擊 **`停止 TRACE.cmd`**。

## 展示前的提醒

- 前一天先在學校電腦裝一次。做簡報要等 AI 幾分鐘，也會用到你的額度，建議在家先做好一份，用「搬家」帶過去直接展示。
- 學校網路或權限擋住安裝時，帶自己的筆電最保險。

## 三、把家裡的資料帶過去（搬家）

1. 在家裡的 TRACE：「帳號與設定 → 搬家 → 匯出我的資料」，會得到一個 `TRACE資料_日期.zip`。
2. 用隨身碟或雲端硬碟帶到學校。
3. 在學校的 TRACE：「搬家 → 匯入資料」選那個 zip。已經有的同一份不會被覆蓋。

不會打包的東西：用量帳本、登入資料、參考影片原檔。

## 四、在學校電腦要注意

- **用完要登出 Claude**（在 Claude Code 裡輸入 `/logout`），不要把帳號留在公用電腦上。
- 有些學校電腦重開機就會還原：下次要重新執行 `安裝 TRACE.cmd`，資料也要重新匯入。
- 沒有管理員權限時，`npm install -g` 可能失敗；請改用學校允許的方式安裝，或只在自己的電腦上做需要 AI 的部分。
- 規則（`AGENTS.md`）和 skill（`.agents/skills/`）就在這個資料夾裡，直接改這裡。使用者自己的檔案在專案裡的「我的檔案」資料夾（第一次啟動自動建立），不在 GitHub 上，換電腦要自己複製。
