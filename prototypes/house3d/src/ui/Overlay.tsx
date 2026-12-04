import { useEffect, useRef, useState, type ComponentType } from 'react'
import { BookOpen, ChevronRight, Clapperboard, Cloud, FileText, FolderOpen, Images, Import, LogIn, Presentation, RotateCcw, Send, Settings, Sparkles, UserRound, X } from 'lucide-react'
import { FURNITURE, useStore, type Activity, type FurnitureId } from '../store'
import { BEAT, replayIntro, skipIntro, useIntro } from '../intro'

type Icon = ComponentType<{ size?: number; strokeWidth?: number }>
const QUICK: { icon: Icon; title: string; sub: string; target: FurnitureId }[] = [
  { icon: Clapperboard, title: '製作影片', sub: '剪輯與生成', target: 'desk' },
  { icon: FileText, title: '製作報告', sub: 'Word 文件', target: 'desk' },
  { icon: Presentation, title: '製作簡報', sub: 'PPT 設計', target: 'desk' },
  { icon: Import, title: '匯入參考', sub: 'PPTX・PDF・圖片', target: 'door' },
  { icon: BookOpen, title: '查知識', sub: '知識卡搜尋', target: 'bookshelf' },
  { icon: Images, title: '看成果', sub: '作品與評估', target: 'tv' },
]

const ACTIVITY_TEXT: Record<Activity, string> = {
  walk: '正在走動', idle: '站著發呆', sit_sofa: '在沙發上休息', watch_tv: '在看電視',
  drink_tea: '去冰箱拿奶茶', read: '在書櫃前翻書', work: '在電腦前工作（展示用）',
}

export function Overlay() {
  const { selected, setSelected, demoTask, setDemoTask, activity, menuOpen, setMenuOpen, controls } = useStore()
  const p = useIntro()
  const uiIn = p >= BEAT.ui
  const onResetView = () => controls?.reset()
  const [settings, setSettings] = useState(false)
  const [tab, setTab] = useState<'ai' | 'look' | 'upload' | 'data'>('ai')
  const [toast, setToast] = useState<string | null>(null)
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(null), 2600) }
  const info = selected ? FURNITURE[selected] : null
  const sheetOpen = !!info || menuOpen
  const rightRef = useRef<HTMLElement>(null)
  useEffect(() => { if (sheetOpen) rightRef.current?.scrollTo({ top: 0, behavior: 'smooth' }) }, [sheetOpen, selected])
  useEffect(() => {
    // Esc closes the top-most layer only: settings → account / furniture sheet
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (settings) setSettings(false)
      else if (menuOpen) setMenuOpen(false)
      else if (selected) setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [settings, menuOpen, selected, setMenuOpen, setSelected])

  return (
    <div className={uiIn ? 'ui in' : 'ui'}>
      {p < BEAT.titleOut + 0.08 && (
        <div className={p < BEAT.titleOut ? 'title-card' : 'title-card out'}>
          <div className="title-logo">{'TRACE'.split('').map((ch, i) => <span key={i} style={{ animationDelay: `${0.08 * i}s` }}>{ch}</span>)}</div>
          <div className="title-sub">Your AI Creative Studio</div>
        </div>
      )}
      {p < 1 && <button className="skip" onClick={skipIntro}>略過開場<ChevronRight size={15} /></button>}
      <header className="top glass-strip">
        <div className="brand">
          <div className="logo"><Sparkles size={20} strokeWidth={2} /></div>
          <div><b>TRACE</b><small>Your AI Creative Assistant</small></div>
        </div>
        <div className="right">
          <span className="chip status" title="樣品階段還沒有接上 Claude 或 Codex"><i className="dot" />AI 未連線（樣品）</span>
          <button className={menuOpen ? 'avatar on' : 'avatar'} aria-label="帳號選單" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            <img src="/assistant/idle.png" alt="" />
          </button>
        </div>
      </header>

      <aside className="left">
        <section className="card glass now">
          <h3><span className="live" />現在</h3>
          <p className="now-text">助手{ACTIVITY_TEXT[activity]}</p>
          <p className="hint">{demoTask ? '這是展示用的模擬任務，沒有真的呼叫 AI。' : '目前沒有進行中的任務。'}</p>
          <button className={demoTask ? 'btn ghost' : 'btn'} onClick={() => setDemoTask(!demoTask)}>
            {demoTask ? '結束模擬任務' : '模擬任務（展示用）'}
          </button>
        </section>
        <section className="card glass help">
          <b>操作</b>
          <span>拖曳旋轉 · 滾輪縮放 · 點家具開功能</span>
          <div className="links">
            <button className="link" onClick={onResetView}><RotateCcw size={14} />回到預設視角</button>
            <button className="link" onClick={() => { setSelected(null); replayIntro() }}><Sparkles size={14} />重播開場</button>
          </div>
        </section>
      </aside>

      <aside className="rightcol" ref={rightRef}>
        {menuOpen && (
          <section className="card glass sheet" aria-label="帳號">
            <div className="sheet-head"><h3>帳號</h3><button className="x" aria-label="關閉" onClick={() => setMenuOpen(false)}><X size={16} /></button></div>
            <div className="menu-item disabled"><UserRound size={16} />尚未設定任何帳號</div>
            <button className="menu-item" onClick={() => { setMenuOpen(false); say('切換帳號：樣品階段尚未開放') }}><LogIn size={16} />切換帳號</button>
            <div className="sep" />
            <button className="menu-item" onClick={() => { setMenuOpen(false); setSettings(true) }}><Settings size={16} />設定</button>
          </section>
        )}
        {info && (
          <section className="card glass sheet" aria-label={info.feature}>
            <div className="sheet-head">
              <div><small>{info.name}</small><h2>{info.feature}</h2></div>
              <button className="x" aria-label="關閉" onClick={() => setSelected(null)}><X size={16} /></button>
            </div>
            <p className="sheet-text">{info.description}</p>
            <span className={`badge ${info.status}`}>{info.status === 'planned' ? '規劃中：樣品階段尚未開放' : '裝飾：目前沒有對應功能'}</span>
          </section>
        )}
        <section className="card glass hello">
          <img src="/assistant/idle.png" alt="" />
          <div>
            <b>嗨！我是 TRACE</b>
            <span>告訴我你想做什麼～</span>
          </div>
        </section>
        <section className="card glass">
          <div className="row"><h3>快速開始</h3><span className="sub-h">點一下前往對應的房間</span></div>
          <div className="grid">
            {QUICK.map((q) => (
              <button key={q.title} className="tile" onClick={() => setSelected(q.target)}>
                <span className="ico"><q.icon size={22} strokeWidth={1.75} /></span><b>{q.title}</b><small>{q.sub}</small>
              </button>
            ))}
          </div>
        </section>
        <section className={sheetOpen ? 'card glass folded' : 'card glass'}>
          <div className="row"><h3>專案總覽</h3></div>
          <div className="empty"><FolderOpen size={22} strokeWidth={1.5} /><p>還沒有專案。匯入第一份參考作品後，專案會出現在這裡。</p></div>
        </section>
      </aside>

      <div className="ask-wrap">
        {toast && <div className="toast glass" role="status">{toast}</div>}
        <form className="ask glass" onSubmit={(e) => { e.preventDefault(); say('樣品階段還沒有接上 AI，訊息不會送出') }}>
          <span className="ask-ico"><Sparkles size={18} strokeWidth={1.75} /></span>
          <input placeholder="輸入你的需求，例如：幫我做一份手搖飲產業簡報" />
          <button className="send" aria-label="送出"><Send size={17} strokeWidth={2} /></button>
        </form>
      </div>

      {settings && (
        <div className="modal-bg" onClick={() => setSettings(false)}>
          <div className="modal glass" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head"><h2>設定</h2><button className="x" aria-label="關閉" onClick={() => setSettings(false)}><X size={16} /></button></div>
            <div className="settings">
              <div className="tabs">
                {([['ai', 'AI 服務'], ['look', '外觀'], ['upload', '上傳確認'], ['data', '資料位置']] as const).map(([k, l]) => (
                  <button key={k} className={tab === k ? 'tab on' : 'tab'} onClick={() => setTab(k)}>{l}</button>
                ))}
              </div>
              <div className="tabbody">
                {tab === 'ai' && (
                  <>
                    {['Claude', 'Codex'].map((p) => (
                      <div key={p} className="provider">
                        <div className="row"><b><Cloud size={16} /> {p}</b><span className="chip status"><i className="dot" />未偵測（樣品）</span></div>
                        <label>模型
                          <select disabled><option>連線後由 {p} CLI 回報可用模型</option></select>
                        </label>
                        <button className="btn ghost" onClick={() => say(`測試連線：Phase 1 才會實作`)}>測試連線</button>
                      </div>
                    ))}
                    <p className="hint">模型清單只會顯示 CLI 實際回報的結果，不會寫死猜測的名稱。</p>
                  </>
                )}
                {tab === 'look' && (
                  <>
                    <p className="hint">深色主題與助手造型切換：規劃中。</p>
                  </>
                )}
                {tab === 'upload' && <p className="hint">預設：任何檔案要送到雲端 AI 前都會先問你。這個規則在正式版不能關閉略過。</p>}
                {tab === 'data' && <p className="hint">正式版資料會放在本機「文件」資料夾。樣品階段沒有儲存任何資料。</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="proto-tag">3D 小屋樣品 · 尚未接 AI 與資料庫</div>
    </div>
  )
}
