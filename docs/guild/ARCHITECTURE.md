# AI RPG GUILD 2.0 — 架構與命名

> 2026-11-19 更新：公會只有兩位全能 AI —— 小白（`xiaobai`，Codex）與小橘（`xiaocheng`，Claude）。下面第 1 節的七人名冊是舊版；那些 id 現在是「技能模組」（決定流程與 skill），真正做事的是委託的負責人 `task.agent`（`server/orchestrator.js` 的 `who()`、`performerOf()`）。世界配置見 `public/guild/plaza/layout.js` 開頭的說明，兩棟家在 `homes.js`。

更新：2026-11-15（Phase 2）

## 1. 兩層角色：冒險者 × 引擎

公會把「誰做這件事」和「用哪個 AI 來做」拆成兩層，互不綁定：

| 層 | 是什麼 | 例子 |
|---|---|---|
| 冒險者（員工） | 職務與工作流程：接什麼委託、交出什麼成果、遵守哪個 skill | 小紅＝書記官，負責 Word |
| 引擎＋帳號 | 實際執行的 AI：哪個 CLI、哪個登入帳號、哪個模型、投入程度 | Claude｜帳號 B｜opus｜high |

任何一位冒險者都能由任何一個引擎驅動。帳號額度用完時只換「引擎＋帳號」，冒險者和工作進度不變。

### 冒險者名冊（7 位，編號不變）

| id（程式用，永不改） | 名字 | 公會職業 | 負責 |
|---|---|---|---|
| xiaobai | 小白 | 公會會長 | 接委託、拆任務、分派、驗收 |
| xiaohei | 小黑 | 機關工匠 | 程式、網站、桌面程式、除錯 |
| xiaohong | 小紅 | 書記官 | Word、報告、比賽報名書 |
| xiaolan | 小藍 | 斥候學者 | 研究、查證、技術情報 |
| xiaolv | 小綠 | 帳房術士 | Excel、數據、圖表 |
| xiaozi | 小紫 | 影像吟遊詩人 | 影片、動畫、字幕 |
| xiaocheng | 小橘 | 紋章畫師 | 簡報、視覺設計 |

只改了「顯示的職稱」。員工 id、skill 資料夾（`worknest-xiaobai` …）、給 AI 的工作指示都沒改，因為 20 個 skill、已交付的影片與過去任務都靠這些名稱。

## 1.5 公會成員（引擎的呈現）

| 成員 | 職業 | 工作室 | 執行引擎 |
|---|---|---|---|
| Claude | AI 引擎 | 星塔書房 | claude（Claude Code CLI） |
| Codex | AI 引擎 | 齒輪工坊 | codex（Codex CLI） |

名冊在 `server/guild/roster.js`（可用 `data/guild/roster.json` 覆寫或新增）。名冊只管外觀與定位；新增成員要先在 config.json 有對應的 provider，名冊才會顯示它。7 位職員（小白…小橘）負責「做哪種工作」，由成員（引擎）驅動。

## 1.6 公會前端

`/` 是公會（`public/guild/index.html`），也是唯一的介面（舊的 3D 辦公室 2026-11-16 移除）。前端只讀伺服器推送的同一份 state，所以每個區域看到的資料一致。

整個網頁就是公會世界（3D 鋪滿視窗）；委託、紀錄、帳號這些功能用右側 RPG 面板疊在世界上面打開（網址 `#/quests` 等），`#/` 是只有世界。

```
public/guild/
  index.html       世界＋HUD＋名冊＋快捷列＋對話框＋面板＋選單（沒有網站框架）
  core.js          小工具、WebSocket 狀態、面板路由
  shell.js         世界外殼：HUD、名冊、快捷列、WASD、空白鍵對話與派工、Esc 選單、通知、腳步聲
  px.js            像素圖示、公會徽章、遊戲游標、滑鼠光點
  sound.js         環境音、介面音效（每類單獨音量，預設關）
  music.js         音樂播放器：多首背景音樂、自動依場合選歌、隨機／依序、淡入淡出、記住設定
  music/           音樂檔：day、night、work、event 四個資料夾＋playlist.json（曲名與授權）。放進去就會出現
  figures.js       頭像：用公會世界同一套 Q 版像素角色
  views/*.js       每個面板一個檔：quests、command、studio、archive、skills、accounts、members、bag、settings
  ui.css           統一的 RPG 介面（深紫藍、金框、像素字）
  views.css / guild.css   面板內各區的版面
  plaza/
    scene.js       3D 世界：光影、後製、水面、職員與老闆、鏡頭跟隨、畫質
    life.js        職員的大腦：A* 找路、Utility AI（喜好、精神、新鮮感、距離）、避讓、卡住重新找路
    layout.js      村莊配置：照名冊算房子方向、工作站、小路、躲雨點、障礙物（畫面與大腦共用）
    places.js      公會本部門前的會長室裝飾
    village.js     職員的家：用村莊組件（public/guild/assets/village）照名冊拼房子、招牌、柵欄、屋頂顏色、掛燈
    interiors.js   房子裡面：每棟一個房間（放在 x=300 以後很遠的地方），家具、工作桌、狀態看板；進出由 scene.js 的 enterHouse／leaveHouse
    chars3d.js     3D Q 版角色（KayKit）：外觀（LOOKS）、換顏色、手上的東西、動作
    artzone.js     自然景物（Quaternius Stylized Nature）：樹、草、花、圓石、踏腳石、木頭路燈、草坡、小水池；位置由 layout.js 的 planArt 算
    props.js / nature.js / textures.js   建築家具、草花粒子、像素材質（全部程式產生）
  pixel/chibi/     Q 版角色表（scripts/guild/build_chibi.py 產生）
  audio/           聲音（scripts/guild/build_sounds.py 在本機合成）
```

公會名冊（員工與建築）不寫死在程式裡：`server/guild/world.js` 管 `data/guild/world.json`，內建 7 位職員和 7 棟建築是第一次的預設，之後可以新增員工、新增建築、綁定／解除／換房子（`/api/guild/world/...`）。派工名單（`isWorker`）、員工的個性與想用的 AI 都從名冊讀。前端的建築畫面目前還是 `places.js` 裡的 7 棟，第五階段改成照名冊畫。

職員的動作只跟真實狀態：伺服器說「工作中」才會走去工作站工作；做完（狀態離開工作中）才歡呼。精神值只是遊戲裡的數值，不影響 AI 真正的工作。

## 2. 程式分層

```
public/               網頁（目前的 3D 辦公室 + 面板）
  guild/              ← 公會 2.0 的新介面，一個功能一個檔
    accounts.js       帳號與引擎面板
    guild.css
server/
  index.js            網址路由、WebSocket 推送（所有畫面共用同一份 state）
  orchestrator.js     原本的任務流程（規劃、派工、審核、影片、簡報…）— 保留
  providers.js        呼叫 AI 的唯一入口：callProvider / callProviderEx
  guild/              ← 公會 2.0 的新核心，一個責任一個檔
    accounts.js       帳號簿：新增、官方登入、驗證、輪替順序、冷卻
    usage-gate.js     各帳號官方用量；快用完就先跳過
    ledger.js         使用量帳本：每次呼叫的帳號、實際模型、token
    models.js         模型清單與投入程度（只列官方支援的）
tests/                自動測試（npm test，不花額度）
docs/guild/           公會 2.0 的文件
data/guild/           帳號清單、帳本、引擎設定（gitignore，不進版本庫）
%LOCALAPPDATA%\WorkNest\accounts\<id>\   新增帳號的官方登入資料夾（不放 OneDrive）
```

### 命名規則

- 新程式放在 `server/guild/`、`public/guild/`，檔名用英文小寫、一個檔一個責任（`accounts.js`、`ledger.js`）。
- 帳號 id：`<引擎>-main`（電腦原本的登入）或 `<引擎>-<5 碼>`（新增的），例如 `claude-main`、`codex-k3x9a`。
- API 一律在 `/api/guild/...` 底下。
- 舊檔案（`orchestrator.js` 等）先不搬家：等每一塊都有測試保護後，再逐步拆進 `server/guild/`。一次搬 30 個檔風險太高。

## 3. 一次 AI 呼叫的路徑

```
員工工作 → callAi（orchestrator）
         → chooseProvider：哪個引擎還有可用帳號（Claude 優先，其次 Codex）
         → callProviderEx（providers）
              → pickAccount：照順序挑第一個「已登入、沒冷卻、官方用量沒滿」的帳號
              → 把該帳號的資料夾交給子程序（CLAUDE_CONFIG_DIR / CODEX_HOME）
              → 成功：記帳本（實際模型、token、session）
              → 額度用完／登入失效：這個帳號進冷卻，換同引擎下一個帳號重跑同一步
         → 同引擎全部帳號都不行 → 回到 callAi，交給另一個引擎
         → 全部引擎都不行 → 任務暫停，到最早恢復的時間自動繼續
```

## 3.5 中斷與交接（第三階段）

```
暫停／取消／交接 → stopTask：先存檔點（誰、做到哪、檔案、Git、部分成果）
                → abortCalls：停掉這件委託所有正在跑的 AI 程序
交接            → 等舊程序與流程完全停下（最多 30 秒）→ 改委託的指定成員 → retryTask
接手的成員      → workPrompt 帶入 handoffText（存檔點內容），從中斷處接著做
```

## 4. 尚未做（後續 Phase）

- 委託中心：逐張委託指定引擎／帳號／模型／投入程度（目前是「引擎預設值」，所有員工共用）。
- 指揮中心、Skill 搜索所、冒險紀錄館、3D 公會場景。
