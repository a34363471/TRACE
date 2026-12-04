---
name: worknest-hyperframes
description: WorkNest 員工共用的 HTML 動畫短片製作流程。使用者想把點子做成卡通、動畫或音樂短片，並提到 HyperFrames、GSAP、會動的 HTML、逐格本機渲染、MP4 或零影片點數時，必須使用本 Skill。依序完成故事與分鏡、HTML/GSAP、Studio 預覽、本機渲染和 MP4 檢查。
---

# WorkNest｜HyperFrames 動畫短片

依照「點子 → 故事與分鏡 → HTML/GSAP → Studio 預覽 → 本機逐格渲染 → MP4 檢查」製作原創短片。這是網頁動畫轉影片，不是 AI 影片生成。

## 使用時機與管線選擇

- 使用者要求把一句點子做成卡通、品牌短片、解說片、音樂短片或其他原創動畫。
- 使用者提到 HyperFrames、GSAP、`data-composition-id`、會動的 HTML、render local、0 video credits 或本機逐格輸出 MP4。
- 使用者要把這套流程反覆用在不同作品上。

只問概念或工具時，回答問題，不要自行建立影片專案。剪輯、修復或慢動作既有影片時，交由小紫影音剪輯流程處理。

使用者明確指定本教程／HyperFrames 管線時，使用本 Skill 的 HTML/GSAP 流程。若使用者只說「手繪卡通」或「Claude Animation Base」而未指定 HyperFrames，遵照 WorkNest `AGENTS.md` 的 ClaudeAnimationBase 原生流程，不混用兩套渲染器。

## 開工前

1. 新影片先讀 `工作素材/Codex桌面圖示宣傳片/成果.md`，只沿用可重用經驗，不照搬舊片情節。
2. 確認官方 HyperFrames Skills：`/hyperframes`、`/hyperframes-cli`、`/hyperframes-registry`、`/media-use`。有安裝時先讀 `/hyperframes`，再按任務需要讀其他 Skill。核心 Skill 缺少時，告知管理者可執行 `npx hyperframes skills update`；未獲授權不要自行改全域 Skills 環境。
3. 確認 Node.js 22 以上、HyperFrames CLI、本機 Chrome/Chromium 和 FFmpeg 可用；選本機渲染，不選雲端渲染或影片生成服務。
4. 只報告實際使用的工具與完成的檢查。

## 製作流程

### 一、點子、故事與分鏡

先抓出觀眾、主旨、平台與比例、長度、語言、旁白、音樂和音效需求。資訊不足時先採合適預設並標明；不要用一連串問題阻塞工作。

除非使用者已選定故事，或明確要求直接完成單一故事，先提出三個劇情真正不同的故事方向，讓使用者選。故事方向的差異要落在主角目標、阻礙或結局，不可只是換色和換背景。

選定後，先寫 `工作素材/<案例名稱>/STORYBOARD.md`，再交給使用者看。分鏡包括：

- 一句 logline、場景與色板、角色弧線、道具連續性。
- 每鏡時間、角色動作與表演、鏡位／構圖、觀眾閱讀順序、關鍵姿勢與轉場。
- 一般短片每鏡約 2–4 秒；每句字幕挑一個關鍵詞高亮，字幕與動作／語意同步。
- 主角和故事關鍵道具要大、清楚、位置連貫，並在結尾 payoff 看得見。

在使用者選定或確認前，不新增不同的故事節拍。已明確授權你自行定案時，先展示分鏡再繼續。

### 二、建立 HyperFrames 專案

- 可編輯專案放在 `工作素材/<案例名稱>/project/`；最終成片放 `成果/<日期>_<案例名稱>/`。成果資料夾只放最終交付物。
- 新專案可用 `npx hyperframes init <專案路徑>`；改既有專案前先讀現有檔案和時間軸，不覆蓋使用者內容。
- 根 composition 放 `index.html`；素材放 `assets/`，用相對路徑。避免執行時 CDN、遠端 API、未授權素材和不可重現的外部資源。
- Composition root 要有唯一 `data-composition-id`、`data-start="0"`、`data-duration`、`data-width`、`data-height`。
- 每個 composition 建立一個有限的 `gsap.timeline({ paused: true })`，在 `window.__timelines["<id>"]` 註冊；registry key 必須與 `data-composition-id` 完全相同。
- HyperFrames 會 seek 時間軸，所以每一幀都必須只由當下時間決定。禁止 `play()`、`Date.now()`、未固定亂數、計時器和無限循環；動畫使用明確 `fromTo()` 起始與結束狀態。
- 每個 `<audio>` 加唯一 `id`、`data-start`、`data-duration`、`data-track-index` 和本機相對 `src`。不要把同一音訊重複混入成片。
- 動畫必須呈現主角的目標、阻礙、主動行動和結果，不能只做標題淡入或動態海報。

### 三、音樂與音效

使用者要求原創音樂或短音效時，使用 `成果/ClaudeAnimationBase_本機音樂工作台/music_workbench.py` 離線合成。WAV 分軌放在 `工作素材/<案例名稱>/assets/`，cue 對應到看得見的動作；預設不加刷筆聲。讓使用者選情緒、速度、調性、音色和 cue；若對方要你直接決定，選清楚的暫定值並記錄。

不要冒用其他案例的音檔，不要稱用了 Suno 或 Concat（除非實際用過）。不要假設瀏覽器允許自動播放音訊；影片渲染時用 HyperFrames 管理媒體同步和混音。

### 四、Studio 預覽、修改與渲染

先執行並修正檢查結果：

```bash
npx hyperframes lint
npx hyperframes check
npx hyperframes preview
```

打開 Studio 預覽，核對故事方向、字幕、角色表演、動作因果、道具連續性、節奏和畫面裁切。使用者可按時間點要求修改。使用者批准預覽、明確要求 MP4，或要求不要停下詢問後，才輸出交付影片。

用本機 HyperFrames 渲染，例如：

```bash
npx hyperframes render --fps 30 --quality standard --output "<成果路徑>/<影片名稱>.mp4"
```

一般橫式短片預設 1920×1080、30 fps；依發布平台調整尺寸與比例。本機 Chromium 逐格渲染，FFmpeg 編碼／混音，不消耗影片生成點數。不要把即時螢幕錄製、雲端影片生成或 OpenCV/Pillow 輸出稱為 HyperFrames 本機渲染。

### 五、驗收

- 用 `ffprobe` 確認 MP4 解析度、時長、幀率、影片編碼和音訊串流。
- 抽取開場、每次轉場、關鍵動作、結尾畫格，製作聯絡表並實際觀看；必要時再看動作片段。修正裁切、遮擋、道具浮空、字幕太小、角色表演不清和聲畫不同步。
- 有音訊時確認音軌存在；有可用音訊播放工具才回報已實際聽過。沒聽過就明確標成未聽檢。
- 對照分鏡檢查成片；只回報實際跑過的檢查與仍未確認的項目。

## 交付與回收

- 最終 MP4 放在 `成果/`。使用者需要重用方法時，把 HTML/GSAP 專案和必要 WAV 素材保留在 `工作素材/<案例名稱>/`。
- 寫一份精簡 `工作素材/<案例名稱>/成果.md`：工具與版本、畫布與 fps、音樂設定與 cue、輸出規格、檢查結果和限制。
- 刪除可重建的暫存畫格、重複音檔、檢查報告和依賴資料夾；不要把工作區、素材或過程筆記放進成果資料夾。
- 只有實際完成本機渲染時才說零影片生成點數；簡短提供成片、可編輯專案和檢查摘要。
