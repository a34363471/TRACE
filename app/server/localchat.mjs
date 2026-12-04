// Chat with the AI that runs on this PC (Ollama, a small model). The thinking is done here, in advance: the model only
// fills in a fixed form (Ollama structured output, a JSON schema), so it cannot invent screen names or file actions —
// `open` can only be one of the known screens and `files` only the file actions TRACE knows. Its words then go through
// a simplified -> traditional table, because small models slip into simplified characters.
import { GO_KEYS } from './prompts.mjs'

const OPS = ['list', 'organize', 'find', 'reveal', 'mkdir', 'rename', 'move', 'delete']
const ROOTS = ['desktop', 'documents', 'downloads', 'ai']
export const LOCAL_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    open: { type: 'string', enum: ['none', ...GO_KEYS] },
    files: { type: 'array', items: { type: 'object', properties: {
      op: { type: 'string', enum: OPS }, root: { type: 'string', enum: ROOTS }, path: { type: 'string' },
      toRoot: { type: 'string', enum: ROOTS.slice(0, 3) }, toPath: { type: 'string' }, newName: { type: 'string' },
    }, required: ['op'] } },
  },
  required: ['reply', 'open', 'files'],
}

export const LOCAL_RULES = `【回答格式】你只輸出一個 JSON：{"reply":"你要對使用者說的話","open":"畫面代號或 none","files":[檔案動作]}。
- reply：用台灣繁體中文，每個字都要是繁體，不能有簡體字。像朋友一樣自然地說。
- open：使用者想去某個畫面、問某個功能怎麼用、要切換白天夜晚時，填上面清單裡的一個代號（只填代號本身），reply 用兩三句說明按哪裡；閒聊時填 none。
- files：只有使用者明確要你看、整理、找、搬、改名、刪除「桌面、文件、下載」裡的東西時才填，照上面的檔案規則（同樣的欄位），其他時候填 []。填了以後 reply 只要說「我列好了，請在卡片上確認」，不要說已經做好。
- 你不知道的數字（例如今天用了多少 AI）不要自己編，open 填 today。`

// simplified characters that are never used in Taiwanese traditional text, so replacing them cannot break a correct word
const S2T = '们們这這说說为為时時会會过過还還对對开開关關么麼样樣个個来來见見没沒话話让讓认認题題师師应應该該发發经經实實现現问問间間东東点點钟鐘软軟绵綿头頭脑腦决決图圖书書档檔灯燈动動画畫视視频頻乐樂声聲录錄机機电電级級们們给給吗嗎吧吧呢呢觉覺从從两兩边邊学學习習写寫读讀听聽讲講记記忆憶请請谢謝欢歡爱愛气氣无無场場长長门門网網页頁帮幫办辦备備总總结結节節处處数數线線转轉换換运運远遠进進选選错錯钱錢买買卖賣热熱简簡单單难難虽雖岁歲双雙飞飛体體边邊尽盡众眾业業东東丝絲专專两兩严嚴丧喪个個临臨为為丽麗举舉义義乌烏乡鄉书書买買乱亂争爭亏虧亚亞产產亲親亿億仅僅从從仓倉仪儀们們价價众眾优優伤傷伦倫伟偉传傳体體佣傭侠俠侣侶侦偵侧側侨僑债債倾傾偿償储儲儿兒兑兌党黨兰蘭关關兴興兹茲养養兽獸内內冈岡册冊写寫军軍农農冯馮决決况況冻凍净淨凉涼减減凑湊凤鳳凭憑凯凱击擊凿鑿刍芻刘劉则則刚剛创創删刪别別刹剎剂劑剑劍剧劇劝勸办辦务務动動励勵劲勁劳勞势勢勋勳匀勻区區医醫华華协協单單卖賣卢盧卫衛却卻厂廠厅廳历歷压壓厌厭厕廁厢廂厦廈县縣参參双雙发發变變叙敘叠疊号號叹嘆叽嘰吓嚇吕呂吗嗎吨噸听聽启啟吴吳呐吶员員呜嗚咏詠哑啞响響哟喲唤喚啰囉啸嘯喷噴团團园園围圍国國图圖圆圓圣聖场場坏壞块塊坚堅坛壇坝壩坟墳坠墜垄壟垒壘垦墾埘塒堑塹墙牆壮壯声聲壳殼壶壺处處备備复復够夠头頭夸誇夹夾夺奪奋奮奖獎妆妝妇婦妈媽妩嫵姗姍娄婁娱娛婴嬰婶嬸孙孫学學宁寧宝寶实實宠寵审審宪憲宫宮宽寬宾賓对對寻尋导導寿壽将將尔爾尘塵尝嘗层層属屬岁歲岛島岭嶺岳嶽峡峽币幣帅帥师師帐帳帜幟带帶帮幫庄莊庆慶庐廬库庫应應庙廟废廢开開异異弃棄张張弥彌弯彎归歸当當录錄彻徹径徑忆憶忧憂怀懷态態怜憐总總恋戀恳懇恶惡恼惱悦悅悬懸惊驚惧懼惨慘惯慣愤憤愿願戏戲战戰户戶执執扩擴扫掃扬揚扰擾抚撫抢搶护護报報担擔拟擬拢攏拥擁择擇挂掛挡擋挤擠挥揮损損换換据據掷擲掸撣揽攬搀攙摄攝摆擺摇搖摊攤撑撐撵攆擞擻敌敵数數斋齋断斷无無旧舊时時旷曠昙曇显顯晋晉晒曬晓曉暂暫术術机機杀殺杂雜权權条條来來杨楊极極构構枪槍柜櫃标標栈棧栋棟栏欄树樹样樣桥橋梦夢检檢椭橢楼樓概概欢歡欧歐残殘殴毆毕畢毙斃毡氈气氣汇匯汉漢汤湯沟溝没沒沣灃沤漚泪淚泼潑泽澤洁潔浅淺浆漿测測济濟浑渾浓濃涂塗润潤涛濤涨漲渊淵渐漸渔漁温溫湾灣湿濕满滿滤濾滥濫潜潛灭滅灵靈灾災炉爐炼煉烂爛烛燭烟煙热熱焕煥爷爺牵牽犹猶狮獅独獨狭狹猎獵猪豬猫貓献獻环環现現玛瑪琐瑣电電画畫畅暢疗療疯瘋痒癢瘾癮盖蓋盗盜盘盤眯瞇睁睜矫矯础礎硕碩确確碍礙礼禮祢禰祸禍离離种種积積称稱稳穩穷窮窃竊竞競笔筆笋筍笼籠筑築签簽简簡粮糧紧緊纠糾红紅约約级級纪紀纯純纲綱纳納纵縱纷紛纸紙纹紋线線练練组組细細织織终終绍紹经經结結绕繞绘繪给給络絡绝絕统統继繼续續绩績绪緒绳繩维維综綜绿綠缓緩编編缘緣缩縮缺缺网網罗羅罚罰罢罷职職联聯聪聰肃肅肠腸肤膚肿腫胀脹胁脅胆膽胜勝脉脈脑腦脚腳腾騰舰艦艺藝节節芦蘆苏蘇荐薦药藥莱萊获獲萝蘿营營蓝藍虑慮虽雖虾蝦蚀蝕蛮蠻衅釁补補衬襯袜襪装裝见見观觀规規视視览覽觉覺触觸订訂认認讨討让讓训訓议議讯訊记記讲講许許论論设設访訪证證评評识識诉訴词詞译譯试試诗詩诚誠话話询詢该該详詳语語误誤说說请請诸諸读讀课課谁誰调調谈談谋謀谢謝谱譜贝貝负負贡貢财財责責败敗货貨质質贩販贪貪购購贯貫费費贴貼贵貴贷貸贸貿赏賞赔賠赖賴赚賺赛賽赞贊赠贈趋趨跃躍践踐踪蹤车車轨軌转轉轮輪软軟轻輕载載较較辅輔辆輛辈輩输輸辞辭边邊辽遼达達过過运運还還这這进進远遠违違连連迟遲适適选選递遞逻邏遗遺邓鄧邮郵邻鄰郑鄭酱醬释釋鉴鑑针針钟鐘钢鋼钥鑰钱錢铁鐵铃鈴银銀铺鋪链鏈销銷锁鎖锅鍋错錯键鍵镇鎮镜鏡长長门門闪閃闭閉问問闯闖闲閒间間闹鬧闻聞阅閱队隊阳陽阴陰阵陣阶階际際陆陸陈陳险險随隨隐隱难難雾霧静靜面面韩韓页頁顶頂项項顺順须須顾顧顿頓预預领領频頻题題颜顏额額风風飘飄饭飯饮飲饰飾饱飽馆館马馬驱驅驶駛驾駕验驗骂罵骑騎骗騙鱼魚鸟鳥鸡雞鸭鴨鹅鵝麦麥黄黃齐齊齿齒龙龍龟龜'
const MAP = new Map(); for (let i = 0; i + 1 < S2T.length; i += 2) if (S2T[i] !== S2T[i + 1]) MAP.set(S2T[i], S2T[i + 1])
export const toTraditional = (s) => String(s || '').replace(/[一-鿿]/g, (c) => MAP.get(c) || c)

/** The model's JSON -> { text, go, actions }. Anything off-form is dropped rather than trusted. */
export function readLocalReply(raw) {
  let j; try { j = JSON.parse(String(raw).trim().replace(/^```(?:json)?\s*|\s*```$/g, '')) } catch { return { text: toTraditional(raw), go: null, actions: null } }
  const go = GO_KEYS.includes(j.open) ? j.open : null
  const actions = Array.isArray(j.files) && j.files.length ? j.files.filter((a) => a && OPS.includes(a.op))
    // a small model often puts the new folder's name in the wrong field
    .map((a) => (a.op === 'mkdir' && !a.path ? { ...a, path: a.newName || a.toPath || '' } : a)) : null
  let text = toTraditional(j.reply || '').trim() || (go ? '好，幫你打開了。' : '')
  // it may say a file job is done without asking for it: nothing happens without a card, so say that instead
  if (!actions?.length && /(已經|已|幫你|這就).{0,6}(建立|建好|新增|搬|移動|改名|改好|刪除|刪掉|刪了|整理好|分好|放好)/.test(text))
    text = '這件事我要先列成卡片給你確認才會做，但我沒聽懂細節。請說在哪裡（桌面、文件、下載）、叫什麼名字，例如：在桌面建一個叫「期末專題」的資料夾。'
  return { text, go, actions: actions?.length ? actions : null }
}

// 「桌面有哪些檔案」「幫我整理下載」: clear enough to turn into the file card here, without asking the small model.
const PLACE = [[/桌面/, 'desktop'], [/下載/, 'downloads'], [/我的文件|文件資料夾|文件夾|文件裡|在文件|^文件|[看理]文件/, 'documents']]
export function localFileIntent(message) {
  const t = String(message || '').trim()
  if (t.length > 30 || /[\/]|\.\w{2,4}\b/.test(t)) return null // names a file or path: leave it to the model and the file rules
  const root = PLACE.find(([re]) => re.test(t))?.[1]
  if (!root) return null
  if (/整理|收一收|收拾|分類|歸類/.test(t)) return [{ op: 'organize', root, path: '' }]
  if (/有什麼|有哪些|有啥|看看|看一下|列出|列一下|清單/.test(t)) return [{ op: 'list', root, path: '' }]
  return null
}
// 「在桌面建一個叫「期末專題」的資料夾」
export function localMkdir(message) {
  const t = String(message || '').trim()
  const root = PLACE.find(([re]) => re.test(t))?.[1]
  const m = t.match(/(?:建|開|新增|做)(?:一個|個)?(?:新的?)?資料夾[，,：:\s]*(?:叫做?|名字是|命名為)?\s*[「『"]?([^「」『』"\\/:：*?<>|]{1,40}?)[」』"]?\s*$/)
    || t.match(/(?:建|開|新增|做)(?:一個|個)?(?:叫做?|名為)\s*[「『"]?([^「」『』"\\/:：*?<>|]{1,40}?)[」』"]?\s*的(?:新)?資料夾/)
  return root && m ? [{ op: 'mkdir', root, path: m[1].trim() }] : null
}
