import { create } from 'zustand'

export type FurnitureId = 'desk' | 'bookshelf' | 'tv' | 'sofa' | 'fridge' | 'door' | 'bed' | 'wardrobe' | 'garden'

export interface FurnitureInfo {
  id: FurnitureId
  name: string
  feature: string
  description: string
  /** honest status of the feature behind this furniture */
  status: 'planned' | 'decor'
}

export const FURNITURE: Record<FurnitureId, FurnitureInfo> = {
  desk: { id: 'desk', name: '電腦桌', feature: '創作室', description: '用知識庫裡的做法產生新作品（簡報、報告、影片）。', status: 'planned' },
  bookshelf: { id: 'bookshelf', name: '書櫃', feature: '知識庫', description: '分析參考作品後整理出的可重用知識卡。', status: 'planned' },
  tv: { id: 'tv', name: '電視', feature: '成果展示', description: '看做好的作品與評估結果。', status: 'planned' },
  door: { id: 'door', name: '大門', feature: '匯入參考作品', description: '把 PPTX、PDF、圖片放進參考庫，交給 AI 分析。', status: 'planned' },
  sofa: { id: 'sofa', name: '沙發', feature: '休息區', description: '沒有任務時，助手會來這裡休息。', status: 'decor' },
  fridge: { id: 'fridge', name: '冰箱', feature: '奶茶補給', description: '助手休息時會來拿奶茶。功能用途待定。', status: 'decor' },
  bed: { id: 'bed', name: '床', feature: '今日總結', description: '規劃中：一天結束時整理今天做了什麼與用了多少額度。', status: 'planned' },
  wardrobe: { id: 'wardrobe', name: '衣櫃', feature: '助手造型', description: '規劃中：切換助手外觀。', status: 'planned' },
  garden: { id: 'garden', name: '花園陽台', feature: '專案總覽', description: '規劃中：每個專案像一盆植物，看得出進度。', status: 'planned' },
}

export type Activity = 'walk' | 'idle' | 'sit_sofa' | 'watch_tv' | 'drink_tea' | 'work' | 'read'

interface State {
  hovered: FurnitureId | null
  selected: FurnitureId | null
  demoTask: boolean
  activity: Activity
  menuOpen: boolean
  pixelMode: boolean
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  controls: any
  setPixelMode: (on: boolean) => void
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  setControls: (c: any) => void
  setHovered: (id: FurnitureId | null) => void
  setSelected: (id: FurnitureId | null) => void
  setDemoTask: (on: boolean) => void
  setActivity: (a: Activity) => void
  setMenuOpen: (o: boolean) => void
}

export const useStore = create<State>((set) => ({
  hovered: null,
  selected: null,
  demoTask: false,
  activity: 'idle',
  menuOpen: false,
  pixelMode: false,
  controls: null,
  setPixelMode: (pixelMode) => set({ pixelMode }),
  setControls: (controls) => set({ controls }),
  setHovered: (hovered) => set({ hovered }),
  // One sheet at a time in the right column: opening furniture details closes the account sheet and vice versa.
  setSelected: (selected) => set(selected ? { selected, menuOpen: false } : { selected }),
  setDemoTask: (demoTask) => set({ demoTask }),
  setActivity: (activity) => set({ activity }),
  setMenuOpen: (menuOpen) => set(menuOpen ? { menuOpen, selected: null } : { menuOpen }),
}))
