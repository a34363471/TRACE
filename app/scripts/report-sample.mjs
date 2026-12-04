// The report pages of the style samples (same story as the talk pages in make-deck-samples.mjs: a campus
// second-hand book platform). Every number is an example and the pages say so.
export const REPORT = {
  agenda: { layout: 'agenda', tag: '目錄', title: '今天報告的五個部分', items: [{ title: '問題：書沒人接手', page: 3 }, { title: '需求調查', page: 4 }, { title: '背景、動機與目的', page: 5 }, { title: '預算與時程', page: 6 }, { title: '系統架構與做法', page: 8 }] },
  cards: { layout: 'cards', tag: '01 專案背景', title: '為什麼要做：讓舊課本找到下一位讀者', items: [
    { glyph: '景', title: '背景', text: '課本一學期只用幾次，學期末就被放在角落或回收。' },
    { glyph: '機', title: '動機', text: '學長姐想賣、學弟妹想買，卻找不到彼此。' },
    { glyph: '的', title: '目的', text: '依課號配對，讓交換在校內十分鐘內完成。' }], conclusion: '小規模、做得到、成果可以量化', source: '示意內容' },
  table: { layout: 'table', tag: '02 預算', title: '預算表：試辦一學期 12,000 元', columns: ['項目', '說明', '數量', '金額（元）'], rows: [
    ['網站主機', '雲端主機一學期', '1', '3,000'], ['宣傳海報', 'A2 海報與桌卡', '30', '2,500'], ['代收櫃台', '圖書館櫃台工讀', '40 小時', '4,000'],
    ['活動贈品', '交換達人小禮物', '50', '1,500'], ['備用金', '突發支出', '—', '1,000'], ['合計', '', '', '12,000']], highlight: 6, source: '示意數字' },
  gantt: { layout: 'gantt', tag: '03 時程', title: '時程：3 月啟動、5 月試辦、6 月結案', tasks: [
    { name: '需求問卷', owner: '組員 1', start: '03/01', end: '03/14', critical: true }, { name: '網站雛型', owner: '組員 2', start: '03/15', end: '04/10', critical: true },
    { name: '宣傳與招募', owner: '組員 3', start: '04/01', end: '04/30' }, { name: '試辦交換', owner: '全組', start: '05/01', end: '05/31', critical: true },
    { name: '成效分析', owner: '組員 4', start: '06/01', end: '06/15', critical: true }],
    milestones: [{ date: '03/14', label: '問卷完成' }, { date: '04/10', label: '網站上線' }, { date: '06/15', label: '結案' }], source: '示意時程' },
  tree: { layout: 'tree', tag: '04 系統架構', title: '平台分成四塊，每塊都有負責人', root: '校園二手書交換平台', branches: [
    { title: '上架', items: ['拍照與課號', '書況分級'] }, { title: '配對', items: ['依課號推薦', '到貨通知'] },
    { title: '交換', items: ['櫃台代收', '取書碼'] }, { title: '回饋', items: ['評價', '每月報表'] }], source: '示意結構' },
}
// kept for the earlier test script
export const REPORT_SLIDES = [REPORT.agenda, REPORT.cards, REPORT.table, REPORT.gantt, REPORT.tree]
