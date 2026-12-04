import { useEffect, useRef, useState } from 'react'

export type PageKey = 'guide' | 'decks' | 'videos' | 'studio' | 'knowledge' | 'outputs' | 'refs' | 'tools' | 'today' | 'settings' | 'chat' | 'look'

// Hotspots in % of the house illustration. `page` opens a real feature; `fun` is a small interaction.
type Spot = { k: string; x: number; y: number; w: number; h: number; label: string; sub: string; page?: PageKey }
export const SPOTS: Spot[] = [
  { k: 'desk', x: 67.1, y: 23.3, w: 16.7, h: 12.8, label: '電腦桌', sub: '創作室', page: 'studio' },
  { k: 'shelf', x: 9.0, y: 16.4, w: 5.1, h: 21.2, label: '書櫃', sub: '能做什麼', page: 'knowledge' },
  { k: 'tv', x: 31.8, y: 49.0, w: 12.3, h: 12.6, label: '電視', sub: '成果展示', page: 'outputs' },
  { k: 'door', x: 52.6, y: 52.9, w: 7.8, h: 15.3, label: '大門', sub: '做影片', page: 'videos' },
  { k: 'garden', x: 70.2, y: 72.9, w: 17.4, h: 13.8, label: '陽台花台', sub: '小工具', page: 'tools' },
  { k: 'bed', x: 15.3, y: 26.1, w: 29.5, h: 15.5, label: '床', sub: '今日總結', page: 'today' },
  { k: 'wardrobe', x: 36.3, y: 13.9, w: 6.0, h: 14.8, label: '衣櫃', sub: '外觀與主題', page: 'look' },
  { k: 'sofa', x: 9.9, y: 64.3, w: 20.3, h: 15.1, label: '沙發', sub: '聊天紀錄', page: 'chat' },
  { k: 'cabinet', x: 48.8, y: 7.5, w: 5.2, h: 25.2, label: '收納櫃', sub: '做簡報', page: 'decks' },
  { k: 'clock', x: 37.0, y: 6.7, w: 5.2, h: 6.4, label: '時鐘', sub: '看時間' },
  { k: 'clock2', x: 47.3, y: 45.5, w: 4.2, h: 6.4, label: '掛畫', sub: '看一看' },
  { k: 'win', x: 17.3, y: 9.0, w: 14.0, h: 16.3, label: '窗戶', sub: '看天氣' },
  { k: 'win2', x: 12.2, y: 45.5, w: 12.5, h: 17.3, label: '窗戶', sub: '看天氣' },
  { k: 'lamp', x: 45.5, y: 59.2, w: 3.8, h: 7.1, label: '檯燈', sub: '開／關' },
  { k: 'desklamp', x: 80.1, y: 27.5, w: 3.3, h: 6.4, label: '檯燈', sub: '開／關' },
  { k: 'plantL', x: 32.5, y: 7.0, w: 4.3, h: 7.4, label: '盆栽', sub: '澆水' },
  { k: 'plantR', x: 86.0, y: 18.4, w: 4.5, h: 9.4, label: '盆栽', sub: '澆水' },
  { k: 'figs', x: 71.0, y: 13.2, w: 13.4, h: 11.5, label: '公仔櫃', sub: '收藏' },
  { k: 'blinds', x: 61.5, y: 12.4, w: 8.9, h: 12.6, label: '百葉窗', sub: '拉一拉' },
  { k: 'poster', x: 43.1, y: 7.5, w: 5.0, h: 20.2, label: '海報', sub: '看一看' },
  { k: 'chair', x: 63.5, y: 26.5, w: 6.9, h: 12.4, label: '椅子', sub: '轉一圈' },
  { k: 'table', x: 20.6, y: 62.8, w: 16.5, h: 7.7, label: '茶几', sub: '奶茶點心' },
  { k: 'stairplant', x: 53.4, y: 45.8, w: 6.8, h: 6.7, label: '盆栽', sub: '澆水' },
]

// Where the assistant stands (feet position, % of the house image)
const SPOT_POS = { idle: { x: 41.6, y: 76.1 }, working: { x: 74.7, y: 41.6 } }
// Route between the living room and the desk, by the stairs (so she does not walk through the floor)
const ROUTE_UP = [{ x: 51.5, y: 73.4 }, { x: 63.5, y: 76.4 }, { x: 71.8, y: 61.6 }, { x: 79.9, y: 46.2 }, SPOT_POS.working]
const ROUTE_DOWN = [{ x: 79.9, y: 46.2 }, { x: 71.8, y: 61.6 }, { x: 63.5, y: 76.4 }, { x: 51.5, y: 73.4 }, SPOT_POS.idle]

export function Scene({ working, atDesk = false, onOpen, sayRef, active }: { working: boolean; atDesk?: boolean; onOpen: (p: PageKey) => void; sayRef: React.MutableRefObject<(t: string) => void>; active: PageKey | null }) {
  const [bubble, setBubble] = useState<string | null>(null)
  const [hop, setHop] = useState(0)
  const [lamps, setLamps] = useState({ lamp: true, desklamp: true })
  const [sparks, setSparks] = useState<{ id: number; x: number; y: number }[]>([])
  const timer = useRef<number>(0)
  const wantDesk = working || atDesk
  const [pos, setPos] = useState(wantDesk ? SPOT_POS.working : SPOT_POS.idle)
  const [walking, setWalking] = useState(false)
  const [faceLeft, setFaceLeft] = useState(false)
  const walkTimers = useRef<number[]>([])
  useEffect(() => { // walk the route step by step instead of sliding through the house
    walkTimers.current.forEach(clearTimeout); walkTimers.current = []
    const route = wantDesk ? ROUTE_UP : ROUTE_DOWN
    const goal = route[route.length - 1]
    if (pos.x === goal.x && pos.y === goal.y) return
    setWalking(true)
    let prev = pos
    route.forEach((p, i) => walkTimers.current.push(window.setTimeout(() => { setFaceLeft(p.x < prev.x); prev = p; setPos(p) }, i * 480)))
    walkTimers.current.push(window.setTimeout(() => { setWalking(false); setFaceLeft(false) }, route.length * 480 + 150))
    return () => walkTimers.current.forEach(clearTimeout)
  }, [wantDesk]) // eslint-disable-line react-hooks/exhaustive-deps

  const say = (t: string) => {
    setBubble(t); setHop((h) => h + 1)
    clearTimeout(timer.current); timer.current = window.setTimeout(() => setBubble(null), 3400)
  }
  sayRef.current = say
  useEffect(() => { if (working) say('我去電腦前工作囉！') }, [working]) // eslint-disable-line react-hooks/exhaustive-deps

  const fun: Record<string, () => string> = {
    clock: () => `現在是 ${new Date().toTimeString().slice(0, 5)} 喔！`, clock2: () => '這張是我最喜歡的畫！',
    win: () => '今天天氣真好～', win2: () => '外面的雲好可愛！', plantL: () => '幫植物澆水 💧', plantR: () => '葉子長好大了！', stairplant: () => '澆水完成～',
    figs: () => '這些是我的收藏！', blinds: () => '陽光透進來了～', poster: () => '這張是我最喜歡的畫！', chair: () => '轉～一～圈～', table: () => '奶茶還是溫的！',
    lamp: () => { setLamps((l) => ({ ...l, lamp: !l.lamp })); return lamps.lamp ? '燈關掉了' : '燈打開了！' },
    desklamp: () => { setLamps((l) => ({ ...l, desklamp: !l.desklamp })); return lamps.desklamp ? '燈關掉了' : '燈打開了！' },
  }
  const click = (s: Spot) => {
    const id = Date.now()
    setSparks((a) => [...a, { id, x: s.x + s.w / 2, y: s.y + s.h / 2 }])
    setTimeout(() => setSparks((a) => a.filter((p) => p.id !== id)), 950)
    if (s.page) onOpen(s.page); else say(fun[s.k]?.() || '嗯？')
  }

  return (
    <div className="stage">
      <div className="ground" />
      <div className="house" />
      <div className={lamps.lamp ? 'lampglow' : 'lampglow off'} style={{ left: '42.4%', top: '56.3%', width: '10%', height: '10%' }} />
      <div className={lamps.desklamp ? 'lampglow' : 'lampglow off'} style={{ left: '77.3%', top: '24.9%', width: '9%', height: '9%', animationDelay: '1.2s' }} />
      {wantDesk && <div className="lampglow screen" style={{ left: '66.4%', top: '21.7%', width: '14%', height: '12%' }} />}
      {SPOTS.map((s) => (
        <button key={s.k} className={active && s.page === active ? 'spot on' : 'spot'} style={{ left: s.x + '%', top: s.y + '%', width: s.w + '%', height: s.h + '%' }} onClick={() => click(s)} aria-label={`${s.label}：${s.sub}`}>
          <span className="tag">{s.label}<small>{s.sub}</small></span>
        </button>
      ))}
      {sparks.map((p) => Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * 6.28 + p.id, r = 22 + (i % 3) * 12
        return <i key={p.id + '-' + i} className="spark" style={{ left: p.x + '%', top: p.y + '%', ['--dx' as string]: Math.cos(a) * r + 'px', ['--dy' as string]: Math.sin(a) * r + 'px' }} />
      }))}
      <div key={hop} className={'trace' + (walking ? ' walking' : hop ? ' hop' : '') + (working && !walking ? ' busy' : '') + (atDesk && !working && !walking ? ' present' : '') + (faceLeft ? ' flip' : '')} style={{ left: pos.x - 2.7 + '%', bottom: 100 - pos.y + '%' }}
        onClick={() => say(working ? '我在努力工作中！' : ['嗨嗨！', '今天想做什麼呢？', '奶茶好好喝～', '點房間裡的東西看看！', '有什麼都可以跟我說喔'][Math.floor(Math.random() * 5)])} />
      {bubble && <div className="bubble" style={{ left: pos.x + '%', top: pos.y - 13.5 + '%' }}>{bubble}</div>}
    </div>
  )
}
