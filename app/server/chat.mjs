// Chat file commands: 「找 …」/「刪除 …」 are answered on this PC (no AI call). Nothing here deletes: the chat only lists
// items, and the user deletes one with its own button and confirmation (through the normal DELETE routes).

const VERB = '(找|搜尋|查找|刪除|刪掉|刪|移除|砍掉|砍)'
const LEAD = '^\\s*(?:請|麻煩)?\\s*(?:可以)?\\s*(?:幫我|幫忙|我要|我想要|我想)?\\s*'
const FRONT = new RegExp(LEAD + VERB + '(?:一下)?([\\s\\S]*)$')
const BA = new RegExp(LEAD + '把([\\s\\S]+?)(刪除|刪掉|刪了|移除|砍掉|砍了)(?:吧|好嗎|可以嗎)?[\\s。！？!?]*$')
const KINDS = [['videos', /影片|短片|片子|宣傳片|教學片/], ['decks', /簡報|投影片|ppt/i], ['styles', /風格/], ['refs', /參考(?:檔|作品|資料)?/], ['outputs', /文章|報告|文字/]]
const GENERIC = /^(影片|短片|片子|簡報|投影片|pptx?|風格|學到的風格|參考|參考檔|參考作品|參考資料|知識卡|圖鑑|文章|報告|文字|檔案|檔|東西|成果|作品)$/i
const FILLER = /一下|那[個支份張]|這[個支份張]|所有的?|全部的?|在哪裡?|有沒有|給我|幫我|我的|舊的|舊|之前的|學到的|檔案|[的嗎吧呢啊「」『』"“”。，,！!？?：:]/g

const norm = (s) => String(s || '').toLowerCase().replace(/[\s_\-.]+/g, '')

export function parseFileCommand(message) {
  const text = String(message || '').trim()
  if (text.length > 80 || text.includes('\n')) return null
  const ba = BA.exec(text), front = ba ? null : FRONT.exec(text)
  if (!ba && !front) return null
  const verb = ba ? ba[2] : front[1], rest = (ba ? ba[1] : front[2]).trim()
  const kinds = KINDS.filter(([, re]) => re.test(rest)).map(([k]) => k)
  let term = rest.replace(FILLER, ' ').replace(/\s+/g, ' ').trim()
  if (GENERIC.test(term)) term = ''
  // 「找 xxx」/「刪除 xxx」 with a space is an explicit command, even when nothing matches
  const explicit = /^\s*(找|搜尋|刪除)\s+\S/.test(text) || /檔/.test(rest)
  return { action: /找|搜尋/.test(verb) ? 'find' : 'delete', kinds, term, explicit }
}

/** items: [{ kind, id, title }] — returns null when this is ordinary talk (「幫我找靈感」) and the AI should answer. */
export function fileReply(cmd, items) {
  const pool = cmd.kinds.length ? items.filter((x) => cmd.kinds.includes(x.kind) || (x.kind === 'archive' && cmd.kinds.includes(x.as))) : items
  const term = norm(cmd.term)
  let hits = term ? pool.filter((x) => norm(x.title).includes(term)) : pool
  // 「示範影片」: the type word may be part of the question, not of the title
  if (term && !hits.length) {
    const bare = norm(cmd.term.replace(/影片|簡報|風格|參考|文章|報告|知識卡/g, ''))
    if (bare) hits = pool.filter((x) => norm(x.title).includes(bare))
  }
  if (!hits.length && !cmd.explicit && !cmd.kinds.length) return null
  if (!term && !cmd.kinds.length && !cmd.explicit) return null
  const shown = hits.slice(0, 12)
  let text
  if (!hits.length) text = `在 TRACE 裡找不到${cmd.term ? `「${cmd.term}」` : '符合的檔案'}。我只能找 TRACE 管理的影片、簡報、風格、參考檔、文字和「之前的成果」。`
  else text = `找到 ${hits.length} 個${hits.length > shown.length ? `，先列出 ${shown.length} 個` : ''}。`
    + (cmd.action === 'delete' ? '要刪哪一個，請按它的「刪除」並再確認一次；刪掉後無法復原。「之前的成果」只能看，不能在這裡刪。' : '')
  return { text, items: shown.map(({ kind, id, title }) => ({ kind, id: String(id), title })) }
}
