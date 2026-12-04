---
name: quota
description: 查看 Claude Pro 額度電量表（估計剩餘百分比、消耗速度、還能用多久、重置時間）。當使用者問「額度」「還剩多少」「電量」「quota」「usage」「多久重置」時使用。
---

# 🔋 Claude 額度電量表

這個 Skill 讀取本機 Claude Code 的使用紀錄，估算目前 5 小時時段的額度狀況，就像筆電的電池健康工具。

## 執行步驟

1. 在 WorkNest 專案資料夾執行：

   ```bash
   node server/usage.js
   ```

   如果 `node` 找不到，Windows 上可改用完整路徑 `"C:\Program Files\nodejs\node.exe" server/usage.js`。

2. 把輸出原封不動貼給使用者（它已經是排好的電量表），然後用一兩句白話補充：
   - 剩餘低於 20%：建議先做重要的事，或等重置。
   - 顯示「校正中」：代表還沒有足夠的歷史資料估上限，用一陣子或碰到一次上限後就會準。
   - 想要更精確的數字，可以在 `config.json` 的 `usage.blockTokenLimit` 手動填上限。

3. 如果使用者要原始數據，執行 `node server/usage.js --json`。

## 注意

- 優先使用 Anthropic 官方的用量數字（跟 Claude Code 的 `/usage` 同一個來源，包含 claude.ai 網頁的用量）。
- 讀不到官方數字時（例如沒登入、網路不通），才改用本機紀錄**估算**，這時 claude.ai 網頁聊天的用量算不到。
- 不要修改任何檔案，這個 Skill 只負責讀取和回報。
