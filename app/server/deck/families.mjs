// Design families. A family decides structure (where the motif and panel go, type weights, motion feel);
// the deck's theme only supplies colours and fonts. Every value here is in 1920x1080 px.

export const FAMILIES = {
  // 舞台：深色背景、一頁一個焦點、光從中央亮起（星巴克方向 1）
  stage: {
    label: '舞台',
    theme: { bg: '#040a08', ink: '#ffffff', soft: '#cfe6dc', muted: '#6f9586', accent: '#5fd3a2', accent2: '#a8dcc6', brand: '#00754a', line: '#2e4d42', glow: '#1c5a46', panel: '#0e3328', onPanel: '#ffffff' },
    fonts: { zh: 'Noto Sans TC', num: 'Archivo', pptZh: 'Microsoft JhengHei', pptNum: 'Segoe UI Black' },
    weights: { hero: 900, title: 900, body: 400, light: 300 },
    gradientTitles: true,
    motif: 'glow',
  },
  // 色塊：滿版品牌色、巨字或數字佔半個版面、最多三色（星巴克方向 2）
  block: {
    label: '色塊',
    theme: { bg: '#ffffff', ink: '#111111', soft: '#444444', muted: '#666666', accent: '#006241', accent2: '#006241', brand: '#006241', line: '#111111', glow: '#006241', panel: '#006241', onPanel: '#ffffff', panelAccent: '#b9f0d2' },
    fonts: { zh: 'Noto Sans TC', num: 'Archivo', pptZh: 'Microsoft JhengHei', pptNum: 'Segoe UI Black' },
    weights: { hero: 900, title: 900, body: 400, light: 400 },
    gradientTitles: false,
    motif: 'panel',
  },
  // 留白：紙張底色、大量留白、物件本身就是主角（星巴克方向 3）
  paper: {
    label: '留白',
    theme: { bg: '#f4f1ea', ink: '#3a3a36', soft: '#5f5c55', muted: '#6f6b62', accent: '#006241', accent2: '#006241', brand: '#006241', line: '#cfc8ba', glow: '#7b5a3c', panel: '#e9e3d6', onPanel: '#3a3a36' },
    fonts: { zh: 'Noto Serif TC', num: 'Noto Serif TC', pptZh: 'Noto Serif TC', pptNum: 'Noto Serif TC' },
    weights: { hero: 400, title: 600, body: 400, light: 300 },
    gradientTitles: false,
    motif: 'ring',
  },
  // 瑞士：白底細格線、左對齊、紅色小方塊在頁與頁之間滑動；字從左邊切進來
  swiss: {
    label: '瑞士', base: 'stage',
    theme: { bg: '#f6f6f2', ink: '#111111', soft: '#3a3a3a', muted: '#5c5c5c', accent: '#e2231a', accent2: '#e2231a', brand: '#e2231a', line: '#d6d6d0', glow: '#e2231a', panel: '#e2231a', onPanel: '#ffffff', panelAccent: '#ffffff' },
    fonts: { zh: 'Noto Sans TC', num: 'Archivo', pptZh: 'Microsoft JhengHei', pptNum: 'Segoe UI Black' },
    weights: { hero: 900, title: 900, body: 400, light: 400 },
    gradientTitles: false,
    motif: 'grid', bgfx: 'grid',
    motion: { up: 'slideL', fade: 'slideL', pop: 'wipe' },
  },
  // 霓虹：近黑底、一條霓虹光帶在頁與頁之間移動；字由模糊變清楚、數字放大聚焦
  neon: {
    label: '霓虹', base: 'stage',
    theme: { bg: '#05060a', ink: '#f4f7ff', soft: '#b9c3d9', muted: '#8a95ad', accent: '#00e5ff', accent2: '#ff3df2', brand: '#00e5ff', line: '#1f2a3d', glow: '#00e5ff', panel: '#0b1020', onPanel: '#ffffff', panelAccent: '#00e5ff' },
    fonts: { zh: 'Noto Sans TC', num: 'Archivo', pptZh: 'Microsoft JhengHei', pptNum: 'Segoe UI Black' },
    weights: { hero: 900, title: 900, body: 400, light: 300 },
    gradientTitles: true,
    motif: 'scan', bgfx: 'dots',
    motion: { up: 'blur', pop: 'zoom', fade: 'blur' },
  },
  // 貼紙：粉彩底、圓角色塊像貼紙（有一點錯位的影子）；東西彈跳著出現
  pop: {
    label: '貼紙', base: 'block',
    theme: { bg: '#fff6e9', ink: '#2a1f3d', soft: '#54476a', muted: '#6a5e7e', accent: '#d6336c', accent2: '#d6336c', brand: '#ff5d8f', line: '#2a1f3d', glow: '#ffd166', panel: '#ffd166', onPanel: '#2a1f3d', panelAccent: '#c2185b' },
    fonts: { zh: 'Noto Sans TC', num: 'Archivo', pptZh: 'Microsoft JhengHei', pptNum: 'Segoe UI Black' },
    weights: { hero: 900, title: 900, body: 400, light: 400 },
    gradientTitles: false,
    motif: 'sticker',
    motion: { up: 'bounce', pop: 'bounce' },
  },
}
export const FAMILY_IDS = Object.keys(FAMILIES)
export const baseOf = (id) => FAMILIES[id]?.base || id

// Fonts a script may ask for, and what PowerPoint uses for each (Windows has no Noto Sans TC Black).
export const FONTS = { zh: ['Noto Sans TC', 'Noto Serif TC'], num: ['Archivo', 'Noto Sans TC', 'Noto Serif TC'] }
const PPT_FONT = { 'Noto Sans TC': 'Microsoft JhengHei', 'Noto Serif TC': 'Noto Serif TC', Archivo: 'Segoe UI Black' }

export function resolveTheme(familyId, theme = {}) {
  const fam = FAMILIES[familyId] || FAMILIES.stage
  const want = theme.fonts || {}
  const F = { ...fam.fonts }
  if (FONTS.zh.includes(want.zh)) { F.zh = want.zh; F.pptZh = PPT_FONT[want.zh] }
  if (FONTS.num.includes(want.num)) { F.num = want.num; F.pptNum = PPT_FONT[want.num] }
  const T = { ...fam.theme }
  for (const [k, v] of Object.entries(theme)) if (k !== 'fonts' && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(String(v))) T[k] = v
  return { fam, T, F }
}
