import { setLang, useLang } from './i18n'
import { Connect } from './connect'
import { Bgm } from './bgm'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, fmt, type State } from './api'
import { Scene, type PageKey } from './Scene'
import { Page } from './pages'
import { ChatDrawer, type Conv } from './chat'

const QUICK: { icon: string; label: string; page: PageKey }[] = [
  { icon: 'video', label: '做影片', page: 'videos' }, { icon: 'report', label: '做報告', page: 'studio' }, { icon: 'slides', label: '做簡報', page: 'decks' },
  { icon: 'sprout', label: '小工具', page: 'tools' }, { icon: 'gallery', label: '看成果', page: 'outputs' }, { icon: 'books', label: '能做什麼', page: 'knowledge' },
]

function useClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 10000); return () => clearInterval(t) }, [])
  return now
}

// screens the chat can open (keys match GO_KEYS on the server): page, and the tab inside it
const GO: Record<string, { page: PageKey; tab?: string }> = {
  decks: { page: 'decks' }, videos: { page: 'videos', tab: 'made' }, 'videos-styles': { page: 'videos', tab: 'styles' }, 'videos-anim': { page: 'videos', tab: 'made' }, 'videos-voice': { page: 'tools', tab: 'voice' },
  studio: { page: 'studio' }, 'studio-report': { page: 'studio' }, atlas: { page: 'knowledge', tab: 'atlas' }, models: { page: 'knowledge', tab: 'models' },
  skills: { page: 'knowledge', tab: 'book' }, handbook: { page: 'knowledge', tab: 'handbook' }, 'outputs-decks': { page: 'outputs', tab: 'decks' },
  'outputs-videos': { page: 'outputs', tab: 'videos' }, 'outputs-music': { page: 'outputs', tab: 'music' }, 'outputs-films': { page: 'outputs', tab: 'films' }, 'outputs-text': { page: 'outputs', tab: 'text' }, 'outputs-archive': { page: 'outputs', tab: 'archive' },
  tools: { page: 'tools', tab: 'voice' }, 'tools-voice': { page: 'tools', tab: 'voice' }, 'tools-music': { page: 'tools', tab: 'music' }, 'tools-image': { page: 'tools', tab: 'image' }, 'tools-ask': { page: 'tools', tab: 'ask' }, 'tools-sticker': { page: 'tools', tab: 'sticker' }, 'tools-text': { page: 'tools', tab: 'transcribe' },
  today: { page: 'today' }, look: { page: 'look' }, 'settings-ai': { page: 'settings', tab: 'ai' },
  'settings-accounts': { page: 'settings', tab: 'accounts' }, 'settings-pc': { page: 'settings', tab: 'pc' }, guide: { page: 'guide' },
}

export default function App() {
  const [state, setState] = useState<State | null>(null)
  const [page, setPage] = useState<PageKey | null>(null)
  // real sign-in state of each AI CLI, so the header badge never shows green for an AI that cannot work
  const [prov, setProv] = useState<Record<string, { installed: boolean; loggedIn: boolean | null; email?: string }> | null>(null)
  useEffect(() => { if (page === null) api<Record<string, { installed: boolean; loggedIn: boolean | null; email?: string }>>('/providers').then(setProv).catch(() => {}) }, [page])
  const [opened, setOpened] = useState(new URLSearchParams(location.search).has('skip'))
  const [curtain, setCurtain] = useState<'closed' | 'opening' | 'gone'>(opened ? 'gone' : 'closed')
  const [connect, setConnect] = useState(false)
  const [msg, setMsg] = useState('')
  const [sending, setSending] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [conv, setConv] = useState<Conv>(null)
  const [pending, setPending] = useState('')
  const [chatTick, setChatTick] = useState(0)
  // the chat is a drawer, not a page: opening one closes the other so they never overlap
  const openPage = useCallback((p: PageKey | null) => { if (p === 'chat') { setPage(null); setChatOpen(true) } else { setPage(p); if (p) setChatOpen(false) } }, [])
  const [atDesk, setAtDesk] = useState(false)
  const [sysDark, setSysDark] = useState(matchMedia('(prefers-color-scheme: dark)').matches)
  const sayRef = useRef<(t: string) => void>(() => {})
  const say = (t: string) => sayRef.current(t)
  const now = useClock()

  const refresh = useCallback(() => { api<State>('/state').then(setState).catch(() => {}) }, [])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => { const t = setInterval(refresh, state?.running || sending ? 1500 : 8000); return () => clearInterval(t) }, [refresh, state?.running, sending])
  useEffect(() => { const m = matchMedia('(prefers-color-scheme: dark)'); const f = () => setSysDark(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])

  const themePref = state?.settings.theme || 'auto'
  const dark = themePref === 'dark' || (themePref === 'auto' && sysDark)
  const lang = useLang()
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light' }, [dark])
  // animations: on by default (Windows 'Animation effects' off would otherwise freeze every page); 'system' follows Windows
  const motion = state?.settings.motion || 'on'
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => document.documentElement.classList.toggle('reduce-motion', motion === 'off' || (motion === 'system' && mq.matches))
    apply(); mq.addEventListener('change', apply); return () => mq.removeEventListener('change', apply)
  }, [motion])
  const setTheme = async (t: string) => { await api('/settings', { method: 'PUT', body: { theme: t } }); refresh() }

  const openCurtain = () => {
    if (curtain !== 'closed') return
    setCurtain('opening'); setTimeout(() => setOpened(true), 450)
    setTimeout(() => { setCurtain('gone'); try { if (!localStorage.getItem('trace-connected')) setConnect(true) } catch { /* private window */ } say(dark ? '晚安～還要一起努力嗎？' : '歡迎回來～☆') }, 1500)
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setPage(null); setChatOpen(false) } else if (curtain === 'closed') openCurtain() }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })

  const [goN, setGoN] = useState(0) // remounts the page so it starts on the tab that was asked for
  const goTo = (key: string) => {
    if (key === 'night' || key === 'day') { setTheme(key === 'night' ? 'dark' : 'light'); return }
    const g = GO[key]
    if (!g) return
    try {
      if (g.page === 'knowledge') sessionStorage.setItem('trace-go-tab', g.tab || 'atlas')
      else if (g.tab) localStorage.setItem('tab:' + g.page, g.tab)
      if (key === 'videos-voice') sessionStorage.setItem('trace-go-voice', '1')
      if (key === 'videos-anim') sessionStorage.setItem('trace-go-cut', 'anim')
      if (key === 'studio-report') sessionStorage.setItem('trace-studio-kind', '報告')
    } catch { /* private window: the page opens on its usual tab */ }
    setPage(g.page); setGoN((n) => n + 1)
  }

  // a page asked to open another one (問答 and back, see handoff.ts)
  useEffect(() => { const h = (e: Event) => goTo(String((e as CustomEvent).detail || '')); addEventListener('trace-go', h); return () => removeEventListener('trace-go', h) })

  const send = async () => {
    if (!msg.trim() || sending) return
    const text = msg; setMsg(''); setPending(text); setSending(true); openPage('chat'); say('嗯嗯，我想想…')
    const r = await api('/chat', { body: { message: text, conv } }).catch(() => null)
    setSending(false); setPending(''); setChatTick((n) => n + 1); refresh()
    if (r?.conv) setConv(r.conv)
    if (!r) setMsg(text)
    // she opened the screen for it: show that screen (not the chat drawer on top of it); her reply goes in her bubble
    if (r?.go) { goTo(r.go); setChatOpen(false); say(String(r.text || '幫你打開了～')); return }
    say(r?.ok ? '回好了，在右邊喔～' : r?.error || '連不到 TRACE，請再試一次。')
  }

  const working = !!state?.running || sending
  const t = state?.today
  const queued = state?.waiting || []
  const status = working ? ['TRACE 在電腦前工作', (state?.running?.task || '想一想你說的話…') + (queued.length ? `（排隊中：${queued.map((w) => `「${w.task}」`).join('、')}在等它做完）` : '')] : dark ? ['TRACE 在夜晚的客廳', '點她聊聊天，或點房間裡的東西'] : ['TRACE 在客廳', '點她聊聊天，或點房間裡的東西']
  const ctx = { state, refresh, say, close: () => setPage(null), open: (p: PageKey) => openPage(p), setTheme, setAtDesk }

  return (
    <div className={['app', opened ? 'ready' : '', page ? 'paged' : '', chatOpen ? 'chatting' : ''].join(' ')}>
      <div className="world">
        <div className="sky" />
        <Scene working={working} atDesk={atDesk} onOpen={openPage} sayRef={sayRef} active={page} />
      </div>

      <div className="ui">
        <header className="top">
          <div className="logo paper in"><div className="mark"><img src="/art/logo.png" alt="" /></div><div><b>TRACE</b><small>你的一人工作室</small></div></div>
          <div className="hud paper in">
            <div><div className="time">{now.toTimeString().slice(0, 5)}</div><div className="day">{now.toLocaleDateString(lang === 'en' ? 'en-US' : 'zh-TW', { month: 'long', day: 'numeric', weekday: 'short' })}</div></div>
            {/* the left card with 今天的 AI 用量 is covered while a page is open: the same numbers, small, up here */}
            {page && <button className="usage-mini" onClick={() => openPage('today')} title="今天的 AI 用量（CLI 回報的數字）。按這裡看用量帳本。">今天 AI：{t?.calls ? `${fmt(t.total)} tokens・${t.calls} 次` : '還沒用'}</button>}
            <button className="theme" onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label="切換白天／夜晚" title="切換白天／夜晚">{dark ? '🌙' : '☀️'}</button>
            <Bgm started={opened} />
            <button className="theme" onClick={() => openPage('guide')} aria-label="使用說明" title="使用說明">？</button>
            <button className="theme lang" onClick={() => setLang(lang === 'en' ? 'zh-TW' : 'en')} aria-label="切換語言" title="切換語言／Switch language" data-noi18n>{lang === 'en' ? '中' : 'EN'}</button>
            {(() => {
              const id = state?.settings.provider === 'codex' ? 'codex' : 'claude', name = id === 'codex' ? 'Codex' : 'Claude', ps = prov?.[id]
              const ready = !!ps?.loggedIn, known = !!ps
              const label = working ? 'AI 工作中' : !known ? name : ready ? (ps.email ? `${name} · ${ps.email.split('@')[0]}` : `${name} · 已登入`) : !ps.installed ? `${name} 未安裝` : `${name} 未登入`
              return <button className={'pill ' + (working ? 'busy' : known && !ready ? 'off' : '')} onClick={() => openPage('settings')} title={ready ? `${name} 已登入${ps?.email ? '：' + ps.email : ''}（按這裡看帳號）` : known ? `${name} 現在不能用。按這裡到「資源包與搬家」安裝或登入，或改用另一個 AI。` : name}><i />{label}</button>
            })()}
            <button className="ava" aria-label="帳號與設定" onClick={() => openPage('settings')}><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.2" /><path d="M3.8 20.5c.7-4.3 4-6.4 8.2-6.4s7.5 2.1 8.2 6.4z" /></svg></button>
          </div>
        </header>

        <aside className="left">
          <section className="card paper in"><span className="tape" />
            <h3 className="t">現在</h3>
            <div className="now"><div className="face"><img src={working ? "/art/mood/thinking.png" : "/art/trace.png"} alt="" /></div><div><b>{status[0]}</b><span>{status[1]}</span></div><img className="tea" src={`/art/icons/${working ? 'slides' : 'tea'}.png`} alt="" /></div>
            <div className="meter">今天的 AI 用量
              <div className="honest">{t?.calls ? `${fmt(t.total)} tokens·${t.calls} 次呼叫（CLI 回報）` : '今天還沒有呼叫 AI'}</div>
            </div>
          </section>
          <section className="card paper in"><span className="tape blue" />
            <h3 className="t">今日任務</h3>
            {working ? <div className="empty"><img src="/art/icons/slides.png" alt="" /><div><b>{state?.running?.task || '回覆你的訊息'}</b><br />進行中…{queued.map((w) => <small key={w.task + w.since} className="queued"><br />⏳ 排隊中：{w.task}（在等前一件做完）</small>)}</div></div>
              : <div className="empty"><img src="/art/icons/report.png" alt="" /><div>{state?.counts.outputs ? <>已經做好 {state.counts.outputs} 份成果～<br /><button className="link" onClick={() => openPage('today')}>看今日總結</button></> : <>還沒有任務～</>}</div></div>}
          </section>
        </aside>

        <aside className="right">
          <section className="card paper in"><span className="tape" />
            <h3 className="t">快速開始<span className="sub">也可以直接點房間裡的東西</span></h3>
            <div className="tiles">{QUICK.map((q) => <button key={q.label} className="tile" onClick={() => { if (q.label === '做報告') try { sessionStorage.setItem('trace-studio-kind', '報告') } catch { /* private mode */ } openPage(q.page) }}><img src={`/art/icons/${q.icon}.png`} alt="" /><b>{q.label}</b></button>)}</div>
          </section>
          <section className="card paper in"><span className="tape blue" />
            <h3 className="t">我的工作室</h3>
            <div className="counts">
              {([['knowledge', '圖鑑', 'books'], ['tools', '小工具做的', 'sprout'], ['outputs', '成果', 'gallery']] as const).map(([k, l, ic]) => (
                <button key={k} onClick={() => openPage(k)}><img src={`/art/icons/${ic}.png`} alt="" /><b>{state?.counts[k === 'knowledge' ? 'skills' : k] ?? '—'}</b><small>{l}</small></button>
              ))}
            </div>
          </section>
        </aside>

        {page && <Page key={goN} page={page} ctx={ctx} />}

        <form className="dock paper in" onSubmit={(e) => { e.preventDefault(); send() }}>
          <div className="who"><img src="/art/trace.png" alt="" /></div>
          <input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={sending ? 'TRACE 正在想…' : '輸入訊息'} disabled={sending} />
          <button className="send" aria-label="送出" disabled={sending}>➤</button>
          <button type="button" className="dockhist" onClick={() => openPage('chat')}>聊天紀錄</button>
        </form>
        {chatOpen && <ChatDrawer conv={conv} setConv={setConv} msg={msg} setMsg={setMsg} send={send} sending={sending} pending={pending} tick={chatTick} onClose={() => setChatOpen(false)} onOpenPage={openPage} onChanged={refresh} />}
        <div className="foot in"><button className="chip" onClick={() => { setPage(null); setOpened(false); setCurtain('closed') }}>↺ 重播開場</button></div>
      </div>

      {connect && <Connect onClose={() => { setConnect(false); try { localStorage.setItem('trace-connected', '1') } catch { /* private window */ } }} />}
      {curtain !== 'gone' && (
        <div className={'curtains' + (curtain === 'opening' ? ' open' : '')} onClick={openCurtain}>
          <div className="rod" />
          <div className="panel l"><div className="cloth" /><div className="tie" /></div>
          <div className="panel r"><div className="cloth" /><div className="tie" /></div>
          <div className="valance" /><div className="light" />
          <div className="plate">
            <img className="peek" src="/art/mood/wave.png" alt="" />
            <h1>TRACE</h1>
            <div className="rib">～ 你的一人工作室 ～</div>
            <div className="start">點一下·開始</div>
          </div>
        </div>
      )}
    </div>
  )
}
