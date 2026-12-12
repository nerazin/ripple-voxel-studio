import {names,colors} from './world.js'
const paths={
 water:'<path d="M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12Z"/><path d="M9 15q.25 2 2 2.5"/>',
 add:'<path d="m11 2 9 5-9 5-9-5zM2 7v10l9 5V12m9-5v4M16 17h7m-3.5-3.5v7"/>',
 erase:'<path d="m4 18-2-2a2 2 0 0 1 0-3L13 2a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3L12 21H7zm2-9 10 9M12 21h10"/>',
 paint:'<path d="M10 15c2 2 1 6-7 6 3-3-1-6 4-7 1-.2 2 .2 3 1Zm-2-1c2-4 11-13 13-12 3 2-7 12-10 14"/>',
 pick:'<path d="m14 6 3-3a2.8 2.8 0 0 1 4 4l-3 3m-7-5 8 8M12 7l-9 9v3l-1 3 3-1h3l9-9"/>',
 hand:'<path d="M7.5 13V5a1.7 1.7 0 0 1 3.4 0v6-8a1.7 1.7 0 0 1 3.4 0v8-6a1.7 1.7 0 0 1 3.4 0v7-4a1.7 1.7 0 0 1 3.4 0v6c0 5-3 8-8 8-3 0-5-1-7-4l-4-6c-1-2 1-3 2.5-2z"/>',
 undo:'<path d="M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2"/>',
 redo:'<path d="m15 5 6 6-6 6m6-6H10a6 6 0 0 0-6 6v2"/>',
 pause:'<rect x="5.5" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14.5" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
 play:'<path d="M6 4v16l14-8z" fill="currentColor"/>',
 sun:'<circle cx="12" cy="12" r="4.3" fill="currentColor"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4"/>',
 sunset:'<path d="M2 17h20M6 21h12m-12-8a6 6 0 1 1 12 0M12 1v2M3 6l1.5 1.5M21 6l-1.5 1.5"/>',
 moon:'<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/><path d="M17 3v6m-3-3h6"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 save:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
 open:'<path d="M3 18V5h7l3 3h7v3M3 20l3-9h16l-3 9z"/>',
 reset:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
 new:'<path d="m12 3 10 5-10 5L2 8zM2 13l10 5 10-5M2 17l10 5 10-5"/>',
 photo:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
 fit:'<path d="M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3M8 21H5q-2 0-2-2v-3"/><path d="m12 7 4.5 2.5v5L12 17l-4.5-2.5v-5z"/>',
 more:[3,14].map(x=>[3,14].map(y=>'<rect x="'+x+'" y="'+y+'" width="7" height="7" rx="1.5"/>').join('')).join(''),
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.8 2.4Q12 12.5 12 14m0 3h.01"/>',
 click:'<path d="m5 3 15 10-7 1-3 7z"/>',
 mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
 orbit:'<path d="M5 7c-7 4-2 10 7 10s14-6 7-10M9 14l3 3-3 3"/><circle cx="12" cy="8" r="3"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 check:'<path d="m4 13 5 5L20 6"/>',wind:'<path d="M3 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h10a3 3 0 1 1-3 3"/>'
}
export const svg=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+paths[k]+'</svg>'
const logo='<svg class="logo" viewBox="0 0 48 48"><path fill="#077b81" d="M3 17 24 6l21 11v19L24 47 3 36Z"/><path fill="#16b3b0" d="m3 17 21 10v20L3 36Z"/><path fill="#64dccc" d="M3 17 24 6l21 11-21 11Z"/><path fill="#c8f6df" d="m10 17 11-6 6 3-11 6zm10 5 11-6 5 2-11 6z"/><path fill="#16885d" d="M22 18v-7l5-3v10l-3 2Z"/><path fill="#54b749" d="M23 13 12 9V2l11 4Z"/><path fill="#8ad33f" d="m24 13 12-6V0L24 6Z"/></svg>'
export const tools={add:'Place',erase:'Erase',paint:'Paint',pick:'Pick material',hand:'Pan'}
const shortcuts=['B','E','P','I','H']
export const $=id=>document.getElementById(id)
export function cube(b){
 let c='#'+colors[b]
 let extra=''
 if(b===1)extra='<path d="m4 14 20 10v9L4 23" fill="#75ba35"/><path d="m24 24 20-10v9L24 33" fill="#469443"/>'
 if(b===5)extra='<path d="m10 18 0 15m5-12v11m4-4v9m10-11v11m5-15v10m5-14v9" stroke="#743d2b" stroke-width="2"/><path d="M12 14 24 8l12 6-12 6Z" fill="#ffe2a5" stroke="#b17443" stroke-width="2"/>'
 if(b===8||b===19)extra='<path d="m10 15 10-5m0 8 7-3m2-2 6-3M8 23l8 4m15 1 8-4" stroke="#e0ffff" stroke-width="2.4"/>'
 if(b===9)extra='<path d="M4 14 24 4l20 10v4L24 28 4 18zM4 30l20 10 20-10v4L24 44 4 34Z" fill="#76503c"/><path d="m10 21 9 4v10l-9-4zm19 5 9-5v10l-9 4z" fill="#fff3a0"/>'
 let pat=''
 for(let i=0;i<8;i++){
  let x=(i*17+3)%14+1,y=(i*7+6)%12+1
  pat+='<rect x="'+x+'" y="'+y+'" width="'+(i%4+3)+'" height="'+(i%3+2)+'" fill="'+(i%2?'#fff':'#241735')+'" opacity=".22"/>'
 }
 return '<svg class="cube" viewBox="0 0 48 48"><path d="M4 14 24 4l20 10v20L24 44 4 34Z" fill="'+(b===1?'#b16f46':c)+'"/><path d="m4 14 20 10v20L4 34" fill="#34122a" opacity=".13"/><path d="m24 24 20-10v20L24 44" fill="#14142c" opacity=".33"/><path d="M4 14 24 4l20 10-20 10Z" fill="'+c+'"/><path d="M4 14 24 4l20 10-20 10Z" fill="white" opacity=".17"/>'+extra+(b===9||b===5||b===8?'':'<g transform="matrix(1 .5 0 1 4 14)">'+pat+'</g><g transform="matrix(1 -.5 0 1 24 24)">'+pat+'</g><g transform="matrix(1 .5 -1 .5 24 4)">'+pat+'</g>')+'</svg>'
}
const btn=(id,k,title,body='')=>'<button id="'+id+'" aria-label="'+title+'" data-tip="'+title+'">'+svg(k)+body+'</button>'
const row=(id,k,text)=>'<button id="'+id+'">'+svg(k)+text+'</button>'
export const times=['Daylight','Sunset','Moonlight'],icons=['sun','sunset','moon']
export function mount(){
 $('ui').innerHTML=`
 <div id="stats" hidden>Measuring FPS…</div>
 <div id="brand" class="panel">${logo}<strong>Ripple</strong><i></i><button id="title"><span id="name">Sakura Pond</span>${svg('down')}</button></div>
 <div id="actions"><div class="panel">${btn('play','pause','Pause simulation (Space)')}<i></i><button id="day"></button></div><button id="export" aria-label="Export" class="panel">${svg('save')}<span>Export</span></button></div>
 <div id="left"><div class="panel stack">${Object.keys(tools).map((k,j)=>btn(k,k,tools[k]+' ('+shortcuts[j]+')')).join('')}</div>
 <div class="panel stack">${btn('undo','undo','Undo (⌘ Z)')}${btn('redo','redo','Redo (⇧ ⌘ Z)')}</div></div>
 <div id="right" class="panel stack">${btn('plus','plus','Zoom in')}${btn('minus','minus','Zoom out')}<i></i>${btn('fit','fit','Reset view (F)')}</div>
 <div id="bottom"><div class="panel" id="bar"></div><div id="tips"></div></div>
 <div class="panel" id="guide">${btn('help','help','Controls (?)')}</div>
 <section class="panel popup" id="scenes" hidden>${row('reset','reset','Reset Sakura Pond')}${row('fresh','new','New flat world')}${row('open','open','Open file')}</section>
 <section class="panel popup" id="download" hidden>${row('save','save','Scene file (.json)')}${row('photo','photo','Image (.png)')}</section>
 <section class="panel popup" id="lighting" hidden>${times.map((label,j)=>row('sky'+j,icons[j],label)).join('')}<hr><label for="wind">${svg('wind')}Wind <output id="force">100%</output></label><input id="wind" type="range" min="0" max="200" value="100" step="10"><label for="clarity">${svg('water')}Water clarity <output id="visibility">83%</output></label><input id="clarity" aria-label="Water clarity" type="range" min="0" max="100" value="83" step="1"></section>
 <section class="panel popup" id="materials" hidden><header>Materials${btn('closeMaterials','close','Close')}</header><div id="all"></div><p>Water spreads and falls. Springs keep producing water until erased. Sand tumbles downhill.</p></section>
 <section class="panel popup" id="controls" hidden><header>Controls${btn('closeHelp','close','Close')}</header>
 <dl><dt>Edit a block</dt><dd>Click or tap</dd><dt>Erase</dt><dd>Right click</dd><dt>Orbit</dt><dd>Drag</dd><dt>Pan</dt><dd>Shift + drag or two fingers</dd><dt>Zoom</dt><dd>Scroll or pinch</dd><dt>Reset view</dt><dd>F</dd><dt>Materials</dt><dd>1 – 9 or M</dd><dt>Pause simulation</dt><dd>Space</dd><dt>Hide controls</dt><dd>V</dd></dl>
 <button id="meter" aria-pressed="false">Show FPS (G)</button>
 <p>Place adds to the face you click. Paint replaces a block. Choose a spring to start a waterfall, or try a lily pad on water.</p></section>
 <button id="show" class="panel" hidden>${svg('more')} Show controls</button>`
}
