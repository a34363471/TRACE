# HyperFrames 在 WorkNest 的用法（這份優先於其他手冊）

`_hf/` 裡的手冊是 HyperFrames 官方內容，用來學方法。手冊提到 `/hyperframes-cli`、`/hyperframes-registry`、`/media-use` 時，指的就是這份文件。

## 指令

都用 `npx hyperframes <指令>`。

| 工作 | 指令 |
|---|---|
| 找現成元件（查詢要用英文，本機搜尋） | `catalog --query "<這一拍要做什麼>" --json` |
| 裝元件 | `add <名稱> --json --no-clipboard` |
| 寫完先檢查 | `lint`，再 `check --json`，錯誤全部修掉 |
| 看定格畫面 | `snapshot --at 1.5,4.2 --no-end`，再用 Read 打開 PNG |
| 成片自我審查 | `snapshot --review`，依 `_hf/references/review.md` 檢查 |
| 看動作軌跡 | `snapshot --range 3,5 --frames 8` |
| 看時間軸、改時間 | `timeline --json`、`timeline move/trim/set` |
| 調整實拍素材色彩 | `media-treatment --selector '#hero' --analyze --json`，方法在 `_hf/media/local.md` |
| 音量 | `normalize-audio --target <id> --lufs=-14 --write`，混音方法在 `_hf/media/mixing.md` |
| 音樂節拍 | `beats --json` |

元件掛載方式在 `_hf/registry/wiring-blocks.md` 和 `wiring-components.md`。動手寫具名效果、圖表、字卡、瀏覽器框、游標前，先查元件庫。常用：`browser-device-stage`、`agent-cursor`、`app-showcase`、`data-chart`、`animated-bar-chart`、`lt-clean-bar`。元件要改成這支片的字體和顏色，不要原樣放上去。

## 不可以做

- 不要執行 `events`、`auth`、`preview`、`render`、`init`、`publish`、`cloud`、`lambda`、`upgrade`、`feedback`、`open`、`catch-up`、`usage`、`tts`、`media-use`。預覽和輸出由程式負責。
- 不使用 HeyGen、付費點數或任何需要登入的服務。素材只用 `assets/` 裡現有的和程式產生的。
- 手冊叫你先問老闆或先停下來時，以這次提示詞的步驟為準。

## 素材規則

- 影片裡宣稱是產品的畫面，只能用 `assets/media/` 的真實截圖或錄影。不可以自己畫一個假介面、假儀表板或假數據。缺畫面時停下來在回覆中說明缺什麼，不要用佔位框進入成片。
- 所有事實、數字、名稱都要能在 `brief.md` 找到出處。
- 中文字型一定要用 `@font-face` 指向 `assets/fonts/NotoSansTC-VF.ttf`。
- 開工前小橘會把關素材，只能用 `ASSET_REVIEW.md` 通過的檔案。
- `assets/cast/` 是員工的去背圖。講到哪位員工，畫面就要有他，不可以只用文字帶過，也不可以用佔位框代替。介紹多位員工時，小白先出場，可以從左到右逐一放大介紹。
- 旁白檔在 `assets/voice/`，時間在 `assets/timing.json`，不要自己改旁白時間。
- 音效在 `assets/sfx/`，只放在畫面真的有動作的地方，音量要比旁白小很多。
- 沒有 `assets/music/` 就是沒有配樂，不要假裝有。

## 畫面標準

- 內容在 90% 安全區內，字幕和重點文字在 80% 安全區內。
- 手機寬度 360 也要讀得到重點文字，文字不小於畫面短邊的 2.6%。
- 一格畫面一個重點。產品畫面要放大到看得清楚的部分，不要整頁縮小放在中間。
