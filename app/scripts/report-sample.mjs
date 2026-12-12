// The report pages of the style samples (same story as the talk pages in make-deck-samples.mjs: the TRACE
// AI creative studio project). Every number is an example and the pages say so.
export const REPORT = {
  agenda: { layout: 'agenda', tag: '目錄', title: '今天報告的五個部分', items: [{ title: '問題：工具太分散', page: 3 }, { title: '使用情況', page: 4 }, { title: '背景、動機與目的', page: 5 }, { title: '預算與時程', page: 6 }, { title: '系統架構與做法', page: 8 }] },
  cards: { layout: 'cards', tag: '01 專案背景', title: '為什麼要做：把創作工具收進一間小屋', items: [
    { glyph: '景', title: '背景', text: '做簡報、報告、影片，各要開不同的 AI 和軟體。' },
    { glyph: '機', title: '動機', text: '每次重新說明需求，學到的做法也沒有留下來。' },
    { glyph: '的', title: '目的', text: '一個地方從輸入做到成品，做法越用越準。' }], conclusion: '小規模、做得到、成果可以量化', source: '示意內容' },
  table: { layout: 'table', tag: '02 預算', title: '預算表：開發一學期 12,000 元', columns: ['項目', '說明', '數量', '金額（元）'], rows: [
    ['AI 訂閱', '一學期的 AI 方案', '1', '6,000'], ['外接硬碟', '放素材和備份', '1', '2,500'], ['麥克風', '錄自己的聲音', '1', '1,500'],
    ['測試印刷', '海報與書面報告', '10', '1,000'], ['備用金', '突發支出', '—', '1,000'], ['合計', '', '', '12,000']], highlight: 6, source: '示意數字' },
  gantt: { layout: 'gantt', tag: '03 時程', title: '時程：9 月啟動、11 月試用、12 月結案', tasks: [
    { name: '需求整理', owner: '組員 1', start: '09/01', end: '09/20', critical: true }, { name: '小屋雛型', owner: '組員 2', start: '09/21', end: '10/31', critical: true },
    { name: '功能串接', owner: '組員 3', start: '10/15', end: '11/15' }, { name: '同學試用', owner: '全組', start: '11/16', end: '11/30', critical: true },
    { name: '成果整理', owner: '組員 4', start: '12/01', end: '12/15', critical: true }],
    milestones: [{ date: '09/20', label: '需求確定' }, { date: '10/31', label: '雛型完成' }, { date: '12/15', label: '結案' }], source: '示意時程' },
  tree: { layout: 'tree', tag: '04 系統架構', title: '小屋分成四塊，每塊都有負責人', root: 'TRACE AI 創作小屋', branches: [
    { title: '輸入', items: ['主題與對象', '參考檔案'] }, { title: '產生', items: ['先寫大綱', '同意才寫全文'] },
    { title: '輸出', items: ['網頁與 PPTX', 'Word 與影片'] }, { title: '學習', items: ['招式庫', '用量紀錄'] }], source: '示意結構' },
}
// kept for the earlier test script
export const REPORT_SLIDES = [REPORT.agenda, REPORT.cards, REPORT.table, REPORT.gantt, REPORT.tree]
