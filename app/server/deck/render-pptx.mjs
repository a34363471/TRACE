// Element list -> editable PPTX (JSZip on top of a blank 16:9 base file, no extra dependencies).
// Native entrance animations follow the HTML timing; every slide gets a Morph transition with a Fade fallback,
// and the family's motif is named "!!motif" on every slide so Morph glides it between slides.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import JSZip from 'jszip'

const BASE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'base.pptx')
const PX = 6350 // EMU per px at 1920 wide
const E = (v) => Math.round(v * PX)
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function color(c) {
  if (!c || c === 'transparent') return null
  const h = c.replace('#', '')
  const rgb = h.slice(0, 6).toUpperCase(), a = h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1
  return `<a:srgbClr val="${rgb}">${a < 1 ? `<a:alpha val="${Math.round(a * 100000)}"/>` : ''}</a:srgbClr>`
}
const solid = (c) => (color(c) ? `<a:solidFill>${color(c)}</a:solidFill>` : '<a:noFill/>')
const xfrm = (e) => `<a:xfrm${e.rot ? ` rot="${Math.round((((e.rot % 360) + 360) % 360) * 60000)}"` : ''}><a:off x="${E(e.x)}" y="${E(e.y)}"/><a:ext cx="${E(Math.max(1, e.w))}" cy="${E(Math.max(1, e.h))}"/></a:xfrm>`

function textXml(e, id, F) {
  const face = e.font === 'num' ? F.pptNum : F.pptZh
  const sz = Math.round(e.size * 50) // px -> 1/100 pt (1px = 0.5pt)
  const rPr = (col) => `<a:rPr lang="zh-TW" sz="${sz}"${e.weight >= 700 ? ' b="1"' : ''}${e.spacing ? ` spc="${Math.round(e.spacing * 50)}"` : ''} dirty="0">${solid(col)}<a:latin typeface="${x(face)}"/><a:ea typeface="${x(face)}"/><a:cs typeface="${x(face)}"/></a:rPr>`
  const algn = { l: 'l', c: 'ctr', r: 'r' }[e.align]
  const paras = String(e.text).split('\n').map((line) => {
    const parts = e.grad ? [[line.replace(/[{}]/g, ''), e.color]] : line.split(/(\{[^}]*\})/).filter(Boolean).map((p) => (p.startsWith('{') ? [p.slice(1, -1), e.accent] : [p, e.color]))
    const rs = parts.map(([t, c]) => `<a:r>${rPr(c)}<a:t>${x(t)}</a:t></a:r>`).join('')
    return `<a:p><a:pPr algn="${algn}"><a:lnSpc><a:spcPts val="${Math.round(e.size * 0.5 * e.lh * 100)}"/></a:lnSpc></a:pPr>${rs}<a:endParaRPr lang="zh-TW" sz="${sz}" dirty="0"/></a:p>`
  }).join('')
  const anchor = { t: 't', m: 'ctr', b: 'b' }[e.valign]
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${x(e.name || 'Text ' + id)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(e)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>` +
    `<p:txBody><a:bodyPr${e.vert ? ' vert="eaVert"' : ''} wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${anchor}"><a:noAutofit/></a:bodyPr><a:lstStyle/>${paras}</p:txBody></p:sp>`
}

function shapeXml(e, id, name) {
  const prst = e.type === 'oval' ? 'ellipse' : e.radius ? 'roundRect' : 'rect'
  const adj = prst === 'roundRect' ? `<a:gd name="adj" fmla="val ${Math.min(50000, Math.round(e.radius / Math.min(e.w, e.h) * 100000))}"/>` : ''
  const fill = e.gradFill || (e.fill2 ? `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0">${color(e.fill)}</a:gs><a:gs pos="100000">${color(e.fill2)}</a:gs></a:gsLst><a:lin ang="${Math.round(((e.angle ?? 90) - 90 + 360) % 360 * 60000)}" scaled="0"/></a:gradFill>` : solid(e.fill))
  const ln = e.stroke ? `<a:ln w="${E(e.sw)}">${solid(e.stroke)}</a:ln>` : '<a:ln><a:noFill/></a:ln>'
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${x(name || 'Shape ' + id)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(e)}<a:prstGeom prst="${prst}"><a:avLst>${adj}</a:avLst></a:prstGeom>${fill}${ln}</p:spPr>` +
    `<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="zh-TW"/></a:p></p:txBody></p:sp>`
}

function motifXml(m, T, id) {
  if (m.kind === 'glow') {
    const g = `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0">${color(T.glow)}</a:gs><a:gs pos="30000">${color(T.panel)}</a:gs><a:gs pos="66000">${color(T.bg + '00')}</a:gs><a:gs pos="100000">${color(T.bg + '00')}</a:gs></a:gsLst><a:path path="circle"><a:fillToRect l="50000" t="50000" r="50000" b="50000"/></a:path></a:gradFill>`
    return shapeXml({ ...m, type: 'oval', gradFill: g }, id, '!!motif')
  }
  if (m.kind === 'grid') return shapeXml({ ...m, type: 'rect', fill: T.accent }, id, '!!motif')
  if (m.kind === 'scan') return shapeXml({ ...m, type: 'rect', fill: T.accent }, id, '!!motif')
  if (m.kind === 'sticker') return shapeXml({ ...m, type: 'rect', radius: 56, fill: T.panel, stroke: T.ink, sw: 4 }, id, '!!motif')
  if (m.kind === 'ring') return shapeXml({ ...m, type: 'oval', fill: null, stroke: T.glow + '8c', sw: Math.max(3, m.w * 0.024) }, id, '!!motif')
  return shapeXml({ ...m, type: 'rect', fill: T.panel }, id, '!!motif')
}

// a photo, cropped (not stretched) to fill its box like CSS object-fit: cover
function picXml(e, id, rid) {
  const img = e.iw / e.ih, box = e.w / e.h
  const cut = img > box ? { lr: Math.round((1 - box / img) / 2 * 100000), tb: 0 } : { lr: 0, tb: Math.round((1 - img / box) / 2 * 100000) }
  const geom = e.radius ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${Math.min(50000, Math.round(e.radius / Math.min(e.w, e.h) * 100000))}"/></a:avLst></a:prstGeom>` : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'
  return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Photo ${id}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    `<p:blipFill><a:blip r:embed="${rid}"/><a:srcRect l="${cut.lr}" t="${cut.tb}" r="${cut.lr}" b="${cut.tb}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xfrm(e)}${geom}</p:spPr></p:pic>`
}

// ---------- animations ----------
const tgt = (spid) => `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`
function effect(nid, spid, k, dur, node) {
  const show = `<p:set><p:cBhvr><p:cTn id="${nid()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${tgt(spid)}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`
  const filt = (f) => `<p:animEffect transition="in" filter="${f}"><p:cBhvr><p:cTn id="${nid()}" dur="${dur}"/>${tgt(spid)}</p:cBhvr></p:animEffect>`
  const anim = (attr, from, to) => `<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base"><p:cTn id="${nid()}" dur="${dur}" fill="hold"/>${tgt(spid)}<p:attrNameLst><p:attrName>${attr}</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst><p:tav tm="0"><p:val><p:strVal val="${from}"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="${to}"/></p:val></p:tav></p:tavLst></p:anim>`
  let preset, sub, body
  const id = nid()
  if (k === 'wipe') { preset = 22; sub = 8; body = show + filt('wipe(left)') }
  else if (k === 'wipeUp') { preset = 22; sub = 4; body = show + filt('wipe(up)') }
  else if (k === 'up') { preset = 42; sub = 0; body = show + filt('fade') + anim('ppt_x', '#ppt_x', '#ppt_x') + anim('ppt_y', '#ppt_y+.04', '#ppt_y') }
  else if (k === 'slideL') { preset = 2; sub = 8; body = show + filt('fade') + anim('ppt_x', '#ppt_x-.06', '#ppt_x') + anim('ppt_y', '#ppt_y', '#ppt_y') }
  else if (k === 'zoom') { preset = 53; sub = 16; body = show + anim('ppt_w', '#ppt_w*1.22', '#ppt_w') + anim('ppt_h', '#ppt_h*1.22', '#ppt_h') + filt('fade') }
  else if (k === 'bounce') { preset = 53; sub = 16; body = show + anim('ppt_w', '#ppt_w*0.55', '#ppt_w') + anim('ppt_h', '#ppt_h*0.55', '#ppt_h') + filt('fade') }
  else if (k === 'wheel') { preset = 21; sub = 1; body = show + filt('wheel(1)') } // the paper ring draws itself round
  else if (k === 'pop') { preset = 53; sub = 16; body = show + anim('ppt_w', '#ppt_w*0.88', '#ppt_w') + anim('ppt_h', '#ppt_h*0.88', '#ppt_h') + filt('fade') }
  else { preset = 10; sub = 0; body = show + filt('fade') }
  return `<p:par><p:cTn id="${id}" presetID="${preset}" presetClass="entr" presetSubtype="${sub}" fill="hold" grpId="0" nodeType="${node}"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${body}</p:childTnLst></p:cTn></p:par>`
}
function timingXml(fx) {
  if (!fx.length) return ''
  fx.sort((a, b) => a.d - b.d)
  let n = 3
  const nid = () => ++n
  const wraps = fx.map((f, i) => {
    const w = nid()
    return `<p:par><p:cTn id="${w}" fill="hold"><p:stCondLst><p:cond delay="${Math.round(f.d * 1000)}"/></p:stCondLst><p:childTnLst>${effect(nid, f.spid, f.k, Math.round(f.t * 1000), i ? 'withEffect' : 'afterEffect')}</p:childTnLst></p:cTn></p:par>`
  }).join('')
  const blds = fx.filter((f) => f.kind === 'sp').map((f) => `<p:bldP spid="${f.spid}" grpId="0"${f.hasText ? '' : ' animBg="1"'}/>`)
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>` +
    `<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>${wraps}</p:childTnLst></p:cTn></p:par>` +
    `</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>` +
    (blds.length ? `<p:bldLst>${[...new Set(blds)].join('')}</p:bldLst>` : '') + '</p:timing>'
}
const MORPH = '<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159">' +
  '<p:transition xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" spd="slow" p14:dur="1600"><p159:morph option="byObject"/></p:transition></mc:Choice>' +
  '<mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>'

function slideXml(s, ctx, index = 1, media = []) {
  const { T, F } = ctx
  let id = 1
  const shapes = [motifXml(s.motif, T, ++id)]
  const fx = []
  if (index === 0 && s.motif.kind === 'ring') fx.push({ spid: 2, k: 'wheel', d: 0.3, t: 2.6, kind: 'sp', hasText: false }) // first slide only: later slides Morph it
  for (const e of s.els) {
    const sid = ++id
    if (e.type === 'text') shapes.push(textXml(e, sid, F))
    else if (e.type === 'group') {
      const xs = e.children.map((c) => c.x), ys = e.children.map((c) => c.y)
      const g = { x: Math.min(...xs), y: Math.min(...ys) }
      g.w = Math.max(...e.children.map((c) => c.x + c.w)) - g.x; g.h = Math.max(...e.children.map((c) => c.y + c.h)) - g.y
      const kids = e.children.map((c) => shapeXml(c, ++id)).join('')
      shapes.push(`<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${sid}" name="Group ${sid}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="${E(g.x)}" y="${E(g.y)}"/><a:ext cx="${E(g.w)}" cy="${E(g.h)}"/><a:chOff x="${E(g.x)}" y="${E(g.y)}"/><a:chExt cx="${E(g.w)}" cy="${E(g.h)}"/></a:xfrm></p:grpSpPr>${kids}</p:grpSp>`)
    } else if (e.type === 'img') {
      const rid = `rId${10 + media.length}`
      media.push({ rid, file: e.file })
      shapes.push(picXml(e, sid, rid))
    } else shapes.push(shapeXml(e, sid))
    if (e.anim) fx.push({ spid: sid, k: e.anim.k, d: e.anim.d, t: e.anim.t, kind: e.type === 'group' || e.type === 'img' ? 'grp' : 'sp', hasText: e.type === 'text' })
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ${NS}><p:cSld><p:bg><p:bgPr>${solid(T.bg)}<a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
    `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes.join('')}</p:spTree></p:cSld>` +
    `<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${MORPH}${timingXml(fx)}</p:sld>`
}

export async function renderPPTX(deck, slides, ctx) {
  const zip = await JSZip.loadAsync(fs.readFileSync(BASE))
  let pres = await zip.file('ppt/presentation.xml').async('string')
  let rels = await zip.file('ppt/_rels/presentation.xml.rels').async('string')
  let types = await zip.file('[Content_Types].xml').async('string')
  const ids = []
  slides.forEach((s, i) => {
    const n = i + 1, rid = `rId${100 + n}`
    const media = []
    zip.file(`ppt/slides/slide${n}.xml`, slideXml(s, ctx, i, media))
    const pics = media.map((m, k) => { const name = `trace-s${n}-${k + 1}.jpg`; zip.file(`ppt/media/${name}`, fs.readFileSync(m.file)); return `<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${name}"/>` }).join('')
    zip.file(`ppt/slides/_rels/slide${n}.xml.rels`, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout7.xml"/>' + pics + '</Relationships>')
    rels = rels.replace('</Relationships>', `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${n}.xml"/></Relationships>`)
    types = types.replace('</Types>', `<Override PartName="/ppt/slides/slide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>`)
    ids.push(`<p:sldId id="${255 + n}" r:id="${rid}"/>`)
  })
  if (!/Extension="jpg"/i.test(types)) types = types.replace('<Default ', '<Default Extension="jpg" ContentType="image/jpeg"/><Default ')
  pres = pres.replace('</p:sldMasterIdLst>', `</p:sldMasterIdLst><p:sldIdLst>${ids.join('')}</p:sldIdLst>`).replace(/<p:sldSz cx="\d+" cy="\d+"[^/]*\/>/, `<p:sldSz cx="${E(1920)}" cy="${E(1080)}"/>`)
  zip.file('ppt/presentation.xml', pres)
  zip.file('ppt/_rels/presentation.xml.rels', rels)
  zip.file('[Content_Types].xml', types)
  zip.remove('docProps/thumbnail.jpeg')
  zip.file('_rels/.rels', (await zip.file('_rels/.rels').async('string')).replace(/<Relationship[^>]*thumbnail[^>]*\/>/, ''))
  zip.file('docProps/core.xml', (await zip.file('docProps/core.xml').async('string')).replace(/<dc:title>[^<]*<\/dc:title>|<dc:title\/>/, `<dc:title>${x(deck.title)}</dc:title>`))
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
