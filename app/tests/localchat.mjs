// The chat on the local AI (Ollama): the fixed rules and the checks on what the small model fills in. No model is called.
// Run: node tests/localchat.mjs
import { CHAT_LIMITS, CHAT_PERSONA, APP_FACTS, APP_GUIDE, GO_KEYS } from '../server/prompts.mjs'
import { FILE_PROMPT } from '../server/fileops.mjs'
import { LOCAL_SCHEMA, localFileIntent, localMkdir, readLocalReply, toTraditional } from '../server/localchat.mjs'

let pass = 0, fail = 0
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  ok ? pass++ : fail++
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `\n  得到 ${JSON.stringify(got)}\n  應該 ${JSON.stringify(want)}`}`)
}

// 1. the simplified -> traditional table never changes correct traditional text, and fixes the slips seen in testing
const trad = [CHAT_PERSONA, CHAT_LIMITS, APP_FACTS, APP_GUIDE, FILE_PROMPT, '公里、皇后、余先生、范老師、准許、心臟'].join('')
eq('繁體字一個都不改', toTraditional(trad) === trad, true)
eq('簡體字改成繁體', toTraditional('把房间切换成白天模式来开灯吧，老师说这个视频的声音太小了'), '把房間切換成白天模式來開燈吧，老師說這個視頻的聲音太小了')

// 2. the model's form: only known screens and file actions get through
eq('認得的畫面', readLocalReply('{"reply":"好喔","open":"outputs-videos","files":[]}'), { text: '好喔', go: 'outputs-videos', actions: null })
eq('亂寫的畫面代號不打開', readLocalReply('{"reply":"好","open":".outputs-videos","files":[]}').go, null)
eq('不存在的檔案動作丟掉', readLocalReply('{"reply":"好","open":"none","files":[{"op":"list","root":"desktop"},{"op":"format"}]}').actions, [{ op: 'list', root: 'desktop' }])
eq('建資料夾的名字放錯欄位也接得住', readLocalReply('{"reply":"好","open":"none","files":[{"op":"mkdir","root":"desktop","newName":"期末專題"}]}').actions[0].path, '期末專題')
eq('沒送出動作卻說做好了：改成誠實的話', /卡片/.test(readLocalReply('{"reply":"我已經幫你在桌面上建立好了資料夾","open":"none","files":[]}').text), true)
eq('畫面清單和 app 一致', LOCAL_SCHEMA.properties.open.enum.slice(1), GO_KEYS)

// 3. clear file requests become the card without the model
eq('桌面有哪些檔案', localFileIntent('幫我看看桌面上有哪些檔案'), [{ op: 'list', root: 'desktop', path: '' }])
eq('整理下載', localFileIntent('幫我把下載資料夾整理一下'), [{ op: 'organize', root: 'downloads', path: '' }])
eq('文件裡有什麼', localFileIntent('文件裡有什麼'), [{ op: 'list', root: 'documents', path: '' }])
eq('講到檔名的交給模型', localFileIntent('把桌面的 a.png 搬到下載'), null)
eq('閒聊不當成檔案動作', localFileIntent('你覺得桌面桌布好看嗎'), null)
eq('建資料夾（引號）', localMkdir('在桌面建一個叫「期末專題」的資料夾'), [{ op: 'mkdir', root: 'desktop', path: '期末專題' }])
eq('建資料夾（叫）', localMkdir('幫我在文件裡開一個新資料夾叫 TRACE測試'), [{ op: 'mkdir', root: 'documents', path: 'TRACE測試' }])
eq('建資料夾（冒號）', localMkdir('在下載新增資料夾：素材'), [{ op: 'mkdir', root: 'downloads', path: '素材' }])
eq('沒說名字不猜', localMkdir('幫我建資料夾'), null)

console.log(`${pass} passed, ${fail} failed`)
process.exitCode = fail ? 1 : 0
