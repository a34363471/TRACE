// Style catalog: the 32 deck-relevant styles from huashu-design (20 slide styles + 12 Chinese/East Asian),
// condensed to one line each and mapped to the renderer family that can carry it.
// Each style also has its own colours and fonts (THEMES below), so a deck made in a style looks like that style's
// sample in public/deck-samples/ without an AI call. Only 「讓 TRACE 挑」 asks the AI (to pick a style and colour it from the topic).

export const STYLES = [
  // ---- stage family (dark stage) ----
  { id: 'p02', family: 'stage', name: '黑底巨型數字劇場', look: '純黑底、純白巨字，一頁一個超大數字，全場只用一個強調色', fit: '產品發表、主題演講、年度回顧' },
  { id: 'p04', family: 'stage', name: '全幅漸層宣言', look: '深色底上大片暖色或冷色光暈，反白宣言大字', fit: '品牌宣言、願景、轉折頁' },
  { id: 'p05', family: 'neon', name: '糖果色單概念舞台', look: '深黑底，高飽和糖果色大字（品紅、青、明黃），一頁一個概念', fit: '課程、技術講座、概念解說' },
  { id: 'p10', family: 'neon', name: '暗色細線終端', look: '近黑底、細線網格、單一紫藍強調，冷靜精準', fit: '科技產品、開發工具、工程報告' },
  { id: 'p14', family: 'neon', name: '敘事波形', look: '深底，數據像一條起伏的線，用橘色標出轉折點', fit: '變革故事、前後對比、數據故事' },
  { id: 'p20', family: 'stage', name: '純文字宣言', look: '純黑底、白色閱讀級字體，只用一個紅色做唯一強調', fit: '文化價值、宣言、深度主張' },
  { id: 'e04', family: 'stage', name: '上海摩登裝飾藝術', look: '深墨綠底配金色與朱紅，對稱幾何，復古華麗', fit: '咖啡茶飲、復古品牌、節慶活動' },
  { id: 'e06', family: 'neon', name: '香港街招夜色', look: '深夜底色，高飽和霓虹招牌色（紅黃藍綠）帶發光', fit: '餐飲零售、夜生活、城市活動' },
  { id: 'e08', family: 'stage', name: '杉浦康平資訊曼荼羅', look: '近黑暖底，金色與朱紅，同心環的秩序感', fit: '年度週期、科普、總覽' },
  // ---- block family (colour panel + giant glyph) ----
  { id: 'p01', family: 'swiss', name: '新瑞士大字報', look: '白底加一個高飽和強調色色塊，標題佔半屏的超大粗體', fit: '募資、業務回顧、趨勢報告' },
  { id: 'p03', family: 'block', name: '單色品牌撞色', look: '品牌主色滿版鋪底，黑或白反差巨字，字就是主視覺', fit: '品牌行銷、活動主視覺' },
  { id: 'p06', family: 'pop', name: '玩味大膽編輯', look: '螢光黃大面積配黑，圓潤標題，有態度不死板', fit: '創意提案、有個性的品牌' },
  { id: 'p07', family: 'pop', name: '玩梗流行版', look: '橘紅撞色、口語標題，有趣和嚴肅數據交替', fit: 'Z 世代品牌、社群行銷' },
  { id: 'p08', family: 'pop', name: 'Y2K 膨脹大字', look: '高飽和撞色背景，巨型數字，情緒外放', fit: '年度回顧、個人化數據、分享卡' },
  { id: 'e05', family: 'block', name: '中文實驗字體海報', look: '一個漢字放大佔半個畫面，黑、紙白加一抹朱紅', fit: '展覽、宣言、課程封面' },
  { id: 'e09', family: 'block', name: '田中一光幾何構成', look: '米紙底上的紅色幾何色塊，粗宋體標題，日式現代', fit: '展演、文化機構、品牌宣言' },
  { id: 'e10', family: 'pop', name: '服部一成玩味錯位', look: '巨字配黃、黑、珊瑚紅色塊，玩味集中在一處', fit: '生活、媒體、輕鬆的主題' },
  { id: 'e11', family: 'block', name: '佐藤可士和極簡符號', look: '一個字或符號佔半版，純色滿鋪，整頁最多三色', fit: '品牌發表、產品介紹、新創' },
  // ---- paper family (paper, white space, quiet) ----
  { id: 'p09', family: 'paper', name: '便當格模組', look: '淺灰或奶白底，品牌色加一兩個強調色，清楚分區', fit: '功能總覽、數據匯報、成果頁' },
  { id: 'p11', family: 'paper', name: '雙字體諮詢版', look: '白底深藍字，襯線大標題配黑體內文，權威穩重', fit: '顧問報告、高管匯報、產業研究' },
  { id: 'p12', family: 'paper', name: '企業流程圖譜', look: '白底企業藍，流程與架構清楚', fit: '平台架構、客戶旅程、方法論' },
  { id: 'p13', family: 'paper', name: '單一母圖概念', look: '極簡白底、黑字加一個強調色，一張幾何圖講一個概念', fit: '理論框架、TED 式演講' },
  { id: 'p15', family: 'swiss', name: '斷言與證據', look: '白底黑字，整句話當標題，下面一張證據圖，克制的深藍或磚紅', fit: '學術、工程、政策報告' },
  { id: 'p16', family: 'swiss', name: '瑞士機構極簡', look: '純白底、黑灰字、單一品牌強調色，短句大間距', fit: '商業提案、問題與解法' },
  { id: 'p17', family: 'paper', name: '雜誌長文', look: '米白底、深墨字、品牌色點睛，出版物的閱讀節奏', fit: '年度信、復盤、深度內容' },
  { id: 'p18', family: 'paper', name: '人文圓角', look: '米白底配森林綠，溫暖柔和的襯線標題', fit: '教育、公益、溫暖品牌' },
  { id: 'p19', family: 'swiss', name: '研報密集圖表', look: '白底亮藍單色高亮，其餘灰化，結論句標題', fit: '趨勢研報、市場數據' },
  { id: 'e01', family: 'paper', name: '呂敬人書籍設計', look: '暖紙色底、深墨字，朱砂紅只用一處，慢讀的留白', fit: '年報、文化、深度專題' },
  { id: 'e02', family: 'paper', name: '宋刻本版式', look: '微黃紙色配墨黑，朱批紅字點睛，古籍氣質', fit: '文獻、研究紀錄、文化品牌' },
  { id: 'e03', family: 'paper', name: '民國書衣', look: '低飽和土黃或灰綠紙色，墨黑加一點朱紅，大量留白', fit: '文化、旅行、復古主題' },
  { id: 'e07', family: 'paper', name: '節氣色譜', look: '暖紙色底，用中國傳統色名組織配色，節令感', fit: '節慶、文旅、時間主題' },
  { id: 'e12', family: 'paper', name: '日式生活雜誌', look: '白紙黑字的高密度圖解，黃色重點標記，紅藍手寫註解', fit: '城市生活、攻略、數據專題' },
]

// colours (#RRGGBB) and fonts per style; keys the family does not use are ignored. Checked for contrast by tests/deck-samples.mjs.
const SANS = { zh: 'Noto Sans TC', num: 'Archivo' }, SERIF = { zh: 'Noto Serif TC', num: 'Noto Serif TC' }
export const THEMES = {
  // stage (dark stage, light from the centre)
  p02: { bg: '#000000', ink: '#ffffff', soft: '#d9d9d9', muted: '#8c8c8c', accent: '#ff4d2e', accent2: '#bdbdbd', brand: '#ff4d2e', line: '#2a2a2a', glow: '#1c1c1c', panel: '#0a0a0a', fonts: SANS },
  p04: { bg: '#0b0716', ink: '#fff7f0', soft: '#f1d9cf', muted: '#b49aa6', accent: '#ff8a5c', accent2: '#ffb38a', brand: '#ff6a3d', line: '#3a2540', glow: '#4a1a33', panel: '#1d0f26', fonts: SANS },
  p20: { bg: '#0a0a0a', ink: '#f5f5f0', soft: '#cfcfc8', muted: '#8a8a85', accent: '#e0322b', accent2: '#f5f5f0', brand: '#e0322b', line: '#262626', glow: '#161616', panel: '#0d0d0d', fonts: SERIF },
  e04: { bg: '#0d2620', ink: '#f6ecd2', soft: '#e2d2a8', muted: '#a9a07e', accent: '#d4a64a', accent2: '#e8c873', brand: '#c0392b', line: '#2f5246', glow: '#1a4236', panel: '#12302a', fonts: SERIF },
  e08: { bg: '#120c08', ink: '#f7ead0', soft: '#e0cfae', muted: '#a8957a', accent: '#d9a441', accent2: '#e05a3a', brand: '#c8452f', line: '#3a2a1d', glow: '#2e1c10', panel: '#1c130d', fonts: SERIF },
  // neon (near-black, a light bar that travels)
  p05: { bg: '#0a0a0f', ink: '#ffffff', soft: '#d6d6e6', muted: '#9a9ab0', accent: '#ff2fb3', accent2: '#19e3ff', brand: '#ffe600', line: '#23233a', panel: '#14141f', fonts: SANS },
  p10: { bg: '#07080c', ink: '#e8ecff', soft: '#b4bbd6', muted: '#8089a8', accent: '#7c6cff', accent2: '#4fb4ff', brand: '#7c6cff', line: '#1b1f2e', panel: '#0e1018', fonts: SANS },
  p14: { bg: '#0c1117', ink: '#f2f4f7', soft: '#c2c9d3', muted: '#8a94a3', accent: '#ff8a2a', accent2: '#ffc46b', brand: '#ff8a2a', line: '#1f2a36', panel: '#121a23', fonts: SANS },
  e06: { bg: '#0b0710', ink: '#fff4e6', soft: '#e6d3c8', muted: '#a8939c', accent: '#ff3b3b', accent2: '#ffd400', brand: '#19d3a2', line: '#2a1830', panel: '#170e1e', fonts: SANS },
  // swiss (white, fine grid, one accent square)
  p01: { bg: '#f4f4f0', ink: '#0f0f0f', soft: '#333333', muted: '#5a5a5a', accent: '#e63600', brand: '#e63600', line: '#d9d9d2', glow: '#e63600', panel: '#e63600', onPanel: '#ffffff', panelAccent: '#ffffff', fonts: SANS },
  p15: { bg: '#fbfaf7', ink: '#1a1a1a', soft: '#3d3d3d', muted: '#5e5e5e', accent: '#b5452b', brand: '#b5452b', line: '#dcd8cf', glow: '#b5452b', panel: '#b5452b', onPanel: '#ffffff', panelAccent: '#ffffff', fonts: SANS },
  p16: { bg: '#ffffff', ink: '#111111', soft: '#444444', muted: '#6b6b6b', accent: '#0047ff', brand: '#0047ff', line: '#e3e3e3', glow: '#0047ff', panel: '#0047ff', onPanel: '#ffffff', panelAccent: '#ffffff', fonts: SANS },
  p19: { bg: '#f7f9fc', ink: '#14202e', soft: '#3a4757', muted: '#5f6b7a', accent: '#1f62e0', brand: '#1f62e0', line: '#d7dde6', glow: '#1f62e0', panel: '#1f62e0', onPanel: '#ffffff', panelAccent: '#ffffff', fonts: SANS },
  // block (a saturated panel with a giant glyph)
  p03: { bg: '#ffffff', ink: '#111111', soft: '#444444', muted: '#666666', accent: '#c8290f', accent2: '#c8290f', brand: '#c8290f', line: '#111111', glow: '#c8290f', panel: '#c8290f', onPanel: '#ffffff', panelAccent: '#ffe0d6', fonts: SANS },
  e05: { bg: '#f3efe6', ink: '#111111', soft: '#3c3c3c', muted: '#5f5b55', accent: '#c8261e', accent2: '#c8261e', brand: '#c8261e', line: '#111111', glow: '#c8261e', panel: '#111111', onPanel: '#f3efe6', panelAccent: '#e2483d', fonts: SERIF },
  e09: { bg: '#efe9dc', ink: '#1d1d1d', soft: '#3f3b35', muted: '#615b52', accent: '#c23526', accent2: '#c23526', brand: '#c23526', line: '#1d1d1d', glow: '#c23526', panel: '#c23526', onPanel: '#ffffff', panelAccent: '#ffe7a8', fonts: SERIF },
  e11: { bg: '#ffffff', ink: '#111111', soft: '#444444', muted: '#666666', accent: '#0068b7', accent2: '#0068b7', brand: '#0068b7', line: '#111111', glow: '#0068b7', panel: '#0068b7', onPanel: '#ffffff', panelAccent: '#9fe0ff', fonts: SANS },
  // pop (pastel, sticker panels that bounce in)
  p06: { bg: '#fff9d6', ink: '#111111', soft: '#3a3a3a', muted: '#5c5a4a', accent: '#c4006a', brand: '#ffe600', line: '#111111', glow: '#ffe600', panel: '#ffe600', onPanel: '#111111', panelAccent: '#c4006a', fonts: SANS },
  p07: { bg: '#fff1e8', ink: '#2b1a12', soft: '#5a3a2c', muted: '#6e5246', accent: '#c9420f', brand: '#ff6a2b', line: '#2b1a12', glow: '#ff7a3d', panel: '#ff7a3d', onPanel: '#2b1a12', panelAccent: '#ffffff', fonts: SANS },
  p08: { bg: '#f3ecff', ink: '#1e0b3a', soft: '#43306a', muted: '#5f4f80', accent: '#7a2cff', brand: '#ff4fd8', line: '#1e0b3a', glow: '#b8ff3d', panel: '#b8ff3d', onPanel: '#1e0b3a', panelAccent: '#6a1fe6', fonts: SANS },
  e10: { bg: '#fbf6ea', ink: '#1a1a1a', soft: '#3d3d3d', muted: '#5e5a52', accent: '#c4402a', brand: '#f2c200', line: '#1a1a1a', glow: '#f2c200', panel: '#f2c200', onPanel: '#1a1a1a', panelAccent: '#b03520', fonts: SANS },
  // paper (paper colour, white space, a hand-drawn ring)
  p09: { bg: '#f2f2ef', ink: '#1f2328', soft: '#444b54', muted: '#5f6670', accent: '#2f5fe0', accent2: '#2f5fe0', brand: '#2f5fe0', line: '#d5d7d9', glow: '#2f5fe0', panel: '#e6e7e8', fonts: SANS },
  p11: { bg: '#ffffff', ink: '#0f2a4a', soft: '#354a66', muted: '#5b6b80', accent: '#1d5fa8', accent2: '#1d5fa8', brand: '#0f2a4a', line: '#d6dde6', glow: '#1d5fa8', panel: '#eef2f7', fonts: SERIF },
  p12: { bg: '#fafbfd', ink: '#10233f', soft: '#33465f', muted: '#5a6a80', accent: '#0a5bd3', accent2: '#0a5bd3', brand: '#0a5bd3', line: '#d3dbe6', glow: '#0a5bd3', panel: '#e8eef7', fonts: SANS },
  p13: { bg: '#ffffff', ink: '#111111', soft: '#3d3d3d', muted: '#666666', accent: '#e04a12', accent2: '#e04a12', brand: '#e04a12', line: '#dddddd', glow: '#e04a12', panel: '#f2f2f2', fonts: SANS },
  p17: { bg: '#f6f1e7', ink: '#26221d', soft: '#4a443b', muted: '#6b6458', accent: '#9b2c1f', accent2: '#9b2c1f', brand: '#9b2c1f', line: '#d9cfbd', glow: '#9b2c1f', panel: '#ece4d4', fonts: SERIF },
  p18: { bg: '#f5f1e6', ink: '#2c3a2e', soft: '#4b5a4d', muted: '#5f6a60', accent: '#2f6b45', accent2: '#2f6b45', brand: '#2f6b45', line: '#d6d0bf', glow: '#2f6b45', panel: '#e8e2d2', fonts: SERIF },
  e01: { bg: '#efe7d8', ink: '#2a2622', soft: '#4b453d', muted: '#655d52', accent: '#b0302a', accent2: '#b0302a', brand: '#b0302a', line: '#cdbfa6', glow: '#6b5a45', panel: '#e4dac6', fonts: SERIF },
  e02: { bg: '#f1e6c8', ink: '#1f1b16', soft: '#433c31', muted: '#5f5544', accent: '#a8261c', accent2: '#a8261c', brand: '#a8261c', line: '#cbb98d', glow: '#8a6d3b', panel: '#e8dbb6', fonts: SERIF },
  e03: { bg: '#e3dcc3', ink: '#23211c', soft: '#45413a', muted: '#58534a', accent: '#9a2e1c', accent2: '#9a2e1c', brand: '#4d6b5a', line: '#c3b99b', glow: '#4d6b5a', panel: '#d8d0b4', fonts: SERIF },
  e07: { bg: '#f4ece0', ink: '#2b2a26', soft: '#4a463f', muted: '#655f55', accent: '#b04c33', accent2: '#4f7d66', brand: '#4f7d66', line: '#d8cbb5', glow: '#b04c33', panel: '#ebe0cf', fonts: SERIF },
  e12: { bg: '#ffffff', ink: '#141414', soft: '#3a3a3a', muted: '#5f5f5f', accent: '#d03a25', accent2: '#1d4fa0', brand: '#1d4fa0', line: '#e2e2e2', glow: '#e8b800', panel: '#fff4b8', fonts: SANS },
}

export const byId = (id) => STYLES.find((s) => s.id === id)
/** A ready direction for a style the user picked: its own colours, no AI call. */
export const directionFor = (id, glyph = null) => {
  const s = byId(id); if (!s) return null
  return { family: s.family, style: s.id, styleName: s.name, name: s.name, idea: s.look, glyph, theme: structuredClone(THEMES[s.id] || {}) }
}

/** Three DIFFERENT families (favouring ones not used recently), two candidate styles in each. */
export function pickCandidates(recent = [], rnd = Math.random) {
  const recentFams = recent.slice(0, 6).map((id) => STYLES.find((x) => x.id === id)?.family).filter(Boolean)
  const fams = [...new Set(STYLES.map((x) => x.family))]
    .map((f) => ({ f, k: recentFams.filter((x) => x === f).length + rnd() * 0.9 }))
    .sort((a, b) => a.k - b.k).slice(0, 3).map((x) => x.f)
  const out = []
  for (const fam of fams) {
    const pool = STYLES.filter((x) => x.family === fam)
    const fresh = pool.filter((x) => !recent.slice(0, 6).includes(x.id))
    const from = fresh.length >= 2 ? fresh : pool
    out.push(...[...from].sort(() => rnd() - 0.5).slice(0, 2))
  }
  return out
}
