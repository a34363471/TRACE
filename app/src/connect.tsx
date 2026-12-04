// First visit: connect Claude and/or Codex. TRACE only asks the CLIs whether they are signed in.
import { useEffect, useState } from 'react'
import { api } from './api'

type P = { id: string; label: string; installed: boolean; loggedIn: boolean | null }
const INSTALL: Record<string, string> = { claude: 'npm install -g @anthropic-ai/claude-code', codex: 'npm install -g @openai/codex' }
const NAME: Record<string, string> = { claude: 'Claude（Anthropic）', codex: 'Codex（OpenAI）' }

export function Connect({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<P[] | null>(null)
  const [msg, setMsg] = useState('')
  const check = (fresh = false) => { setList(null); api<Record<string, P>>('/providers' + (fresh ? '?refresh=1' : '')).then((r) => setList(Object.values(r))).catch(() => { setList([]); setMsg('問不到狀態，請按「重新檢查」。') }) }
  useEffect(() => { check() }, [])
  const login = async (id: string) => { const r = await api('/providers/' + id + '/login', { body: {} }); setMsg(r.ok ? '已經打開登入視窗，登入好之後回來按「重新檢查」。' : r.error) }
  const any = !!list?.some((p) => p.installed && p.loggedIn)
  return (
    <div className="connect" role="dialog" aria-label="連接你的 AI">
      <div className="connectbox paper">
        <img src="/art/trace.png" alt="" />
        <h2>先連接你的 AI</h2>
        <p>用你自己的帳號。有一個就可以開始，兩個都連也行。</p>
        {!list ? <p className="hint">正在檢查這台電腦…</p> : list.map((p) => (
          <div key={p.id} className="connectrow">
            <b>{NAME[p.id] || p.label}</b>
            {p.installed && p.loggedIn ? <span className="chip ok">已連接</span>
              : p.installed ? <button className="btn small" onClick={() => login(p.id)}>登入</button>
                : <span className="hint">還沒安裝。在 PowerShell 貼上：<code>{INSTALL[p.id]}</code></span>}
          </div>
        ))}
        {msg && <p className="hint">{msg}</p>}
        {list && !any && <p className="hint">沒有帳號也能先用：小工具（錄音、配樂、生圖、語音轉文字）都在這台電腦做；聊天固定用這台電腦的本機 AI，不用帳號。</p>}
        <div className="row"><button className="btn small ghost" onClick={() => check(true)}>重新檢查</button><button className="btn" onClick={onClose}>{!list ? '先略過' : any ? '開始使用' : '之後再連'}</button></div>
        <p className="hint">之後可以在右上角頭像的「帳號與設定」更換。密碼只打在官方的登入視窗，TRACE 看不到。</p>
      </div>
    </div>
  )
}
