// Element list -> one self-contained HTML deck (1920x1080 stage, keyboard/click navigation, entrance animations,
// a persistent motif that glides between slides like PowerPoint's Morph, number count-up).

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const runs = (t, accent) => esc(t).replace(/\{([^}]*)\}/g, (_, x) => `<em style="color:${accent}">${x}</em>`)

function fontStack(F, kind) {
  return kind === 'num' ? `'${F.num}','${F.zh}','Microsoft JhengHei',sans-serif` : `'${F.zh}','Microsoft JhengHei',sans-serif`
}

function el(e, ctx) {
  const { T, F } = ctx
  const pos = `left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px`
  const an = e.anim ? ` a ${e.anim.k}" style="--d:${e.anim.d}s;--t:${e.anim.t}s;${pos}` : `" style="${pos}`
  if (e.type === 'text') {
    const inner = e.grad
      ? `<span class="grad" style="background-image:linear-gradient(180deg,${e.color} 35%,${T.accent2} 100%)">${esc(e.text).replace(/\{([^}]*)\}/g, '$1')}</span>`
      : runs(e.text, e.accent)
    const st = `font-family:${fontStack(F, e.font)};font-size:${e.size}px;font-weight:${e.weight};color:${e.color};text-align:${{ l: 'left', c: 'center', r: 'right' }[e.align]};` +
      (e.vert ? 'writing-mode:vertical-rl;' : '') + (e.shadow ? `text-shadow:${e.shadow};` : '') +
      `justify-content:${{ t: 'flex-start', m: 'center', b: 'flex-end' }[e.valign]};line-height:${e.lh};letter-spacing:${e.spacing}px`
    const count = e.count != null ? ` data-count="${esc(e.count)}"` : ''
    if (e.rot) return `<div class="t${an};${st}"${count}><div style="transform:rotate(${e.rot}deg)">${inner}</div></div>`
    return `<div class="t${an};${st}"${count}><div>${inner}</div></div>`
  }
  if (e.type === 'rect' || e.type === 'oval') {
    const r = e.type === 'oval' ? '50%' : (e.radius ? e.radius + 'px' : '0')
    const bg = e.fill2 ? `linear-gradient(${e.angle}deg,${e.fill},${e.fill2})` : (e.fill || 'transparent')
    const st = `background:${bg};border-radius:${r};${e.stroke ? `border:${e.sw}px solid ${e.stroke};` : ''}`
    if (e.rot) return `<div class="s${an}"><i style="position:absolute;inset:0;transform:rotate(${e.rot}deg);${st}"></i></div>`
    return `<div class="s${an};${st}"></div>`
  }
  if (e.type === 'img') { // embedded, so the HTML stays one file
    const src = ctx.photoData?.[e.photo] || ''
    return `<div class="s${an};overflow:hidden;border-radius:${e.radius || 0}px"><img alt="" src="${src}" style="width:100%;height:100%;object-fit:cover;display:block"></div>`
  }
  if (e.type === 'group') {
    const xs = e.children.map((c) => c.x), ys = e.children.map((c) => c.y)
    const x0 = Math.min(...xs), y0 = Math.min(...ys)
    const x1 = Math.max(...e.children.map((c) => c.x + c.w)), y1 = Math.max(...e.children.map((c) => c.y + c.h))
    const kids = e.children.map((c) => `<i style="left:${c.x - x0}px;top:${c.y - y0}px;width:${c.w}px;height:${c.h}px;background:${c.fill}"></i>`).join('')
    const g = { ...e, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
    const gp = `left:${g.x}px;top:${g.y}px;width:${g.w}px;height:${g.h}px`
    return `<div class="g${e.anim ? ` a ${e.anim.k}" style="--d:${e.anim.d}s;--t:${e.anim.t}s;${gp}` : `" style="${gp}`}">${kids}</div>`
  }
  return ''
}

function motifCss(kind, T) {
  if (kind === 'grid') return `background:${T.accent}`
  if (kind === 'scan') return `background:linear-gradient(90deg,transparent,${T.accent} 20%,${T.accent2} 80%,transparent);box-shadow:0 0 28px ${T.accent},0 0 60px ${T.accent2}66;border-radius:3px`
  if (kind === 'sticker') return `background:${T.panel};border-radius:56px;box-shadow:18px 18px 0 ${T.ink}`
  if (kind === 'glow') return `background:radial-gradient(circle,${T.glow} 0%,${T.panel} 30%,transparent 66%)`
  if (kind === 'panel') return `background:${T.panel}`
  return ''
}

// a quiet background texture for families that have one
function bgfx(kind, T) {
  if (kind === 'grid') return `background-image:linear-gradient(${T.line} 1px,transparent 1px),linear-gradient(90deg,${T.line} 1px,transparent 1px);background-size:160px 160px;background-position:180px 120px;opacity:.55`
  if (kind === 'dots') return `background-image:radial-gradient(${T.line} 2px,transparent 2.5px);background-size:48px 48px;opacity:.8`
  return 'display:none'
}

export function renderHTML(deck, slides, ctx, opts = {}) {
  const { T, F } = ctx
  const kind = slides[0]?.motif.kind
  const fams = [...new Set([F.zh, F.num])].filter((f) => /^Noto|^Archivo/.test(f))
  const gf = fams.map((f) => `family=${f.replace(/ /g, '+')}:wght@300;400;600;700;900`).join('&')
  // the paper ring is a coffee-cup mark that draws itself (as in the first hand-made deck), then two faint echoes fade in
  const ring = kind === 'ring'
    ? `<svg viewBox="0 0 100 100" width="100%" height="100%"><defs><filter id="rough"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="1.4"/></filter></defs><g filter="url(#rough)" transform="rotate(-100 50 50)"><circle class="rd" pathLength="100" cx="50" cy="50" r="46" fill="none" stroke="${T.glow}" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/><circle class="r2" cx="50" cy="50" r="43.5" fill="none" stroke="${T.glow}" stroke-opacity=".16" stroke-width="1"/><circle class="r2" cx="50.4" cy="49.6" r="47.6" fill="none" stroke="${T.glow}" stroke-opacity=".10" stroke-width=".6"/></g></svg>`
    : ''
  const sections = slides.map((s, i) => `<section class="slide" data-m="${s.motif.x},${s.motif.y},${s.motif.w},${s.motif.h}"${s.motif.draw ? ' data-draw' : ''} aria-label="第 ${i + 1} 頁">${s.els.map((e) => el(e, ctx)).join('')}</section>`).join('\n')
  return `<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(deck.title)}</title>
${gf ? `<link href="https://fonts.googleapis.com/css2?${gf}&display=swap" rel="stylesheet">` : ''}
<style>
*{margin:0;padding:0;box-sizing:border-box}html,body{width:100%;height:100%;background:#000;overflow:hidden}
body{font-family:${fontStack(F, 'zh')};color:${T.ink}}
#vp{position:fixed;inset:0;display:flex;align-items:center;justify-content:center}
#stage{width:1920px;height:1080px;position:relative;overflow:hidden;background:${T.bg};flex:none}
#bgfx{position:absolute;inset:0;pointer-events:none;${bgfx(ctx.fam?.bgfx, T)}}
#motif{position:absolute;${motifCss(kind, T)};transition:left 1.6s cubic-bezier(.2,.8,.2,1),top 1.6s cubic-bezier(.2,.8,.2,1),width 1.6s cubic-bezier(.2,.8,.2,1),height 1.6s cubic-bezier(.2,.8,.2,1)}
.slide{position:absolute;inset:0;visibility:hidden}.slide.on{visibility:visible}
.t,.s,.g{position:absolute}.t{display:flex;flex-direction:column}.t>div{white-space:pre-wrap;word-break:break-word}
.t em{font-style:normal}.grad{-webkit-background-clip:text;background-clip:text;color:transparent}
.g i{position:absolute;border-radius:50%}
.a{opacity:0}.slide.on .a{animation-duration:var(--t);animation-timing-function:cubic-bezier(.2,.8,.2,1);animation-fill-mode:forwards;animation-delay:var(--d)}
.slide.on .fade{animation-name:fade}.slide.on .up{animation-name:up}.slide.on .pop{animation-name:pop}
.slide.on .wipe{animation-name:wipe;transform-origin:left}.slide.on .wipeUp{animation-name:wipeUp}
@keyframes fade{to{opacity:1}}@keyframes up{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
@keyframes pop{from{opacity:0;transform:scale(.88)}to{opacity:1;transform:none}}
.slide.on .slideL{animation-name:slideL}.slide.on .blur{animation-name:blur}.slide.on .zoom{animation-name:zoom}.slide.on .bounce{animation-name:bounce;animation-timing-function:cubic-bezier(.34,1.56,.64,1)!important}
@keyframes slideL{from{opacity:0;transform:translateX(-90px)}to{opacity:1;transform:none}}
@keyframes blur{from{opacity:0;filter:blur(18px);transform:scale(1.04)}to{opacity:1;filter:none;transform:none}}
@keyframes zoom{from{opacity:0;transform:scale(1.22)}to{opacity:1;transform:none}}
@keyframes bounce{0%{opacity:0;transform:scale(.55)}55%{opacity:1;transform:scale(1.07)}78%{transform:scale(.97)}100%{opacity:1;transform:none}}
@keyframes wipe{from{opacity:1;transform:scaleX(0)}to{opacity:1;transform:scaleX(1)}}
@keyframes wipeUp{from{opacity:1;clip-path:inset(100% 0 0 0)}to{opacity:1;clip-path:inset(0 0 0 0)}}
#hud{position:fixed;right:20px;bottom:14px;font:14px/1 "Segoe UI",sans-serif;color:#7a8a84;user-select:none}
#hint{position:fixed;left:20px;bottom:14px;font:14px/1 sans-serif;color:#55625d;transition:opacity 1s;user-select:none}
.static .slide.on .a{animation:none!important;opacity:1!important}.static #motif{transition:none!important}

.static #hint,.static #hud{display:none}#motif .rd{stroke-dasharray:100;stroke-dashoffset:100}#motif .r2{opacity:0}
#motif.draw .rd{animation:draw 2.6s cubic-bezier(.45,0,.2,1) .3s forwards}#motif.draw .r2{animation:fade 2s ease 2.2s forwards}#motif.drawn .rd{stroke-dashoffset:0}#motif.drawn .r2{opacity:1}
@keyframes draw{to{stroke-dashoffset:0}}.static #motif .rd{stroke-dashoffset:0!important;animation:none!important}.static #motif .r2{opacity:1!important;animation:none!important}
</style></head><body>
<div id="vp"><div id="stage"><div id="bgfx"></div><div id="motif">${ring}</div>
${sections}
</div></div>${opts.embed ? '' : '<div id="hint">← → 換頁　F 全螢幕　M 關掉／打開動畫</div><div id="hud"></div>'}
<script>
(function(){
var stage=document.getElementById('stage'),motif=document.getElementById('motif'),hud=document.getElementById('hud')||{},EMBED=${opts.embed ? 'true' : 'false'};
var slides=[].slice.call(document.querySelectorAll('.slide')),KEY='trace-deck-'+${JSON.stringify(deck.title)},cur=0;
if(!EMBED)try{var v=parseInt(localStorage.getItem(KEY),10);if(v>=0&&v<slides.length)cur=v}catch(e){}
var drawn=false;
function fit(){var s=Math.min(innerWidth/1920,innerHeight/1080);stage.style.transform='scale('+s+')'}addEventListener('resize',fit);fit();
var STATIC=new URLSearchParams(location.search).has('static');if(STATIC)document.documentElement.classList.add('static');
function counters(sl){if(STATIC)return;[].forEach.call(sl.querySelectorAll('[data-count]'),function(el){
  var raw=el.getAttribute('data-count'),m=raw.match(/^([^\\d]*)([\\d,.]+)(.*)$/);if(!m)return;
  var to=parseFloat(m[2].replace(/,/g,'')),dec=(m[2].split('.')[1]||'').length,comma=m[2].indexOf(',')>=0,box=el.firstChild,tgt=box.querySelector('.grad')||box;
  var d=parseFloat(getComputedStyle(el).getPropertyValue('--d'))||0,t0=performance.now()+d*1000;
  (function tick(t){var k=Math.min(1,Math.max(0,(t-t0)/1400)),x=to*(1-Math.pow(1-k,3)),s=dec?x.toFixed(dec):String(Math.round(x));
    if(comma)s=Number(s).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec});tgt.textContent=m[1]+s+m[3];if(k<1)requestAnimationFrame(tick)})(performance.now());
})}
function show(i){cur=Math.max(0,Math.min(slides.length-1,i));
  slides.forEach(function(s,j){s.classList.remove('on');if(j===cur){void s.offsetWidth;s.classList.add('on')}});
  var m=slides[cur].getAttribute('data-m').split(',');motif.style.left=m[0]+'px';motif.style.top=m[1]+'px';motif.style.width=m[2]+'px';motif.style.height=m[3]+'px';
  if(!drawn||slides[cur].hasAttribute('data-draw')){drawn=true;motif.classList.remove('draw','drawn');void motif.offsetWidth;motif.classList.add('draw')}
  counters(slides[cur]);hud.textContent=(cur+1)+' / '+slides.length;try{localStorage.setItem(KEY,cur)}catch(e){}}
if(!EMBED)addEventListener('keydown',function(e){
  if(['ArrowRight','ArrowDown','PageDown',' ','Enter'].indexOf(e.key)>=0){e.preventDefault();show(cur+1)}
  else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].indexOf(e.key)>=0){e.preventDefault();show(cur-1)}
  else if(e.key==='Home')show(0);else if(e.key==='End')show(slides.length-1);
  else if(e.key==='m'||e.key==='M'){document.documentElement.classList.toggle('static');show(cur)}
  else if(e.key==='f'||e.key==='F'){if(!document.fullscreenElement)document.documentElement.requestFullscreen().catch(function(){});else document.exitFullscreen()}});
if(!EMBED)addEventListener('click',function(e){show(e.clientX<innerWidth*0.25?cur-1:cur+1)});
// TRACE's in-app viewer turns pages with messages (keyboard focus stays in the app)
addEventListener('message',function(e){if(e.data==='trace-next')show(cur+1);else if(e.data==='trace-prev')show(cur-1)});
if(!EMBED)setTimeout(function(){document.getElementById('hint').style.opacity=0},5000);
var q=new URLSearchParams(location.search).get('slide');if(q)cur=(+q)-1;show(cur);window.__deck={show:show,count:slides.length};
})();
</script></body></html>`
}
