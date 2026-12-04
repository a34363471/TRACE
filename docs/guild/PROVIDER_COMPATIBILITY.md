# 引擎相容表

測試日期 2026-11-15。✅ 實測通過｜🟡 程式已寫、未實測｜⛔ 官方不支援

| 能力 | Claude Code CLI 2.1.318 | Codex CLI 0.169.0 |
|---|---|---|
| 非互動執行 | ✅ `claude -p --output-format json` | ✅ `codex exec --json -o 檔案` |
| 指定帳號 | ✅ `CLAUDE_CONFIG_DIR` | ✅ `CODEX_HOME` |
| 驗證帳號身分 | ✅ `claude auth status`（JSON：email、方案） | ✅ `codex login status`＋auth.json 的 id_token（只讀 email／方案） |
| 官方登入 | 🟡 `claude auth login`（開新視窗，需老闆在瀏覽器操作） | 🟡 `codex login` |
| 模型清單 | 別名（fable / opus / sonnet，來自 `--help`；haiku 實測可用）＋實際呼叫回報的完整 ID | ✅ 帳號資料夾裡的 `models_cache.json` |
| 回報實際模型 | ✅ JSON `modelUsage`（實測 `claude-haiku-5-5`） | ✅ 指定時即為該模型；未指定時讀帳號 `config.toml`（實測 `gpt-6-luna`） |
| 投入程度 | ✅ `--effort low/medium/high/xhigh/max` | ✅ `model_reasoning_effort`，依模型不同（ultra 只有 GPT-5.6-Terra） |
| Token 用量 | ✅ input / output / cache read / cache write / 費用 | ✅ input / cached / output / reasoning |
| 官方額度百分比 | ✅ 5 小時、7 天（非公開介面） | ⛔ 無已確認的方式 |
| 額度用完的訊息 | ✅ 「You've hit your 5-hour limit · resets 7:40pm」「…weekly limit」 | 🟡 預期「You've hit your usage limit」（用假 CLI 測過判斷邏輯） |

## 員工等級在 Codex 上的對應

員工設定的是 Claude 等級（haiku / sonnet / opus）。交給 Codex 而且沒指定 Codex 模型時，換算成投入程度 low / medium / high。在「帳號」面板選了 Codex 模型或投入程度，就以老闆的選擇為準。
