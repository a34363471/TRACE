// 資源包架: like a game's resource packs. Each card says what it unlocks, how big it is and whether this computer can
// take it; nothing is downloaded until the user presses its button.
import { useEffect, useState } from 'react'
import { api } from './api'

type Pack = { id: string; icon: string; name: string; size: string; unlocks: string[]; note?: string; guide?: string; required?: boolean; group?: string
  have: boolean; state: string; login?: boolean; blocked: string; lowDisk: boolean; auto: boolean }
type Shelf = { packs: Pack[]; gpu: { name: string; gb: number } | null; freeGB: number | null }

export function PackShelf({ say }: { say: (t: string) => void }) {
  const [shelf, setShelf] = useState<Shelf | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  const load = (force = false) => { setShelf(null); api<Shelf>('/packs' + (force ? '?refresh' : '')).then(setShelf).catch(() => setMsg('讀不到資源包清單，請重開 TRACE 再試。')) }
  useEffect(() => { load() }, [])
  const install = async (p: Pack, login = false) => {
    if (!login && !confirm(`要安裝「${p.name}」嗎？\n大小：${p.size}\n會打開一個安裝視窗，跑完後回來按「重新檢查」。`)) return
    const r = await api(`/packs/${p.id}/install`, { body: { login } })
    if (!r.ok) return setMsg(r.error)
    setOpened(p.id); setMsg(`已經打開「${p.name}」的${login ? '登入' : '安裝'}視窗。跑完後按「重新檢查」。`); say('安裝視窗打開了～')
  }
  const guide = async (p: Pack) => { const r = await api(`/packs/${p.id}/guide`, { body: {} }); setMsg(r.ok ? `已在瀏覽器打開「${p.name}」的官方安裝說明。` : r.error) }
  if (!shelf) return <p className="hint">{msg || '檢查這台電腦有哪些資源包…（第一次大約 10 秒）'}</p>
  const ai = shelf.packs.filter((p) => p.group === 'ai'), hasAI = ai.some((p) => p.have)
  const done = shelf.packs.filter((p) => p.have).length
  return <div className="packs">
    <p className="hint"><span>像遊戲的資源包：裝了哪一包，就能用哪些功能。不用一次全裝，需要時再裝。</span><br />
      <span>{`已裝 ${done}／${shelf.packs.length} 包`}</span>・<span>顯示卡：</span><span>{shelf.gpu ? `${shelf.gpu.name}（${shelf.gpu.gb} GB）` : '沒有偵測到 NVIDIA 顯示卡'}</span>{shelf.freeGB != null && <>・<span>{`硬碟剩 ${shelf.freeGB} GB`}</span></>}</p>
    {!hasAI && <p className="err">還沒有 AI 大腦：Claude 或 Codex 至少要裝一個並登入，才能做簡報、報告和聊天。</p>}
    {msg && <p className="hint">{msg}</p>}
    <div className="packgrid">{shelf.packs.map((p) => <section key={p.id} className={'pack' + (p.have ? ' have' : '') + (p.blocked ? ' blocked' : '')}>
      <div className="packhead"><span className="packicon" aria-hidden="true">{p.icon}</span><b>{p.name}</b>
        <span className={'chip ' + (p.have ? 'ok' : 'unk')}>{p.have ? '已安裝' : p.login ? '還沒登入' : p.blocked ? '這台不能裝' : '未安裝'}</span></div>
      <small className="hint">{p.size}{p.state && !p.have ? `・${p.state}` : p.have && p.state ? `・${p.state}` : ''}</small>
      <ul className="unlocks">{p.unlocks.map((u) => <li key={u}>{p.have ? '✅' : '🔒'} {u}</li>)}</ul>
      {p.note && <small className="hint">{p.note}</small>}
      {p.blocked && <small className="err">{p.blocked}</small>}
      {p.lowDisk && !p.blocked && <small className="err">硬碟空間可能不夠（剩 {shelf.freeGB} GB），先清一些再裝。</small>}
      {!p.have && !p.blocked && <div className="row">
        {p.login ? <button className="btn small" onClick={() => install(p, true)}>登入</button>
          : p.auto ? <button className="btn small" onClick={() => install(p)}>{opened === p.id ? '再開一次安裝視窗' : '安裝'}</button> : null}
        {p.guide && <button className="btn small ghost" onClick={() => guide(p)}>{p.auto ? '官方網站' : '安裝說明（目前不能一鍵裝）'}</button>}
      </div>}
    </section>)}</div>
    <button className="link" onClick={() => load(true)}>重新檢查</button>
  </div>
}
