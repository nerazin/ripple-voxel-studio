import {generate,step,water,blocks,xyz,key,inside,write,snapshot,restore,pond,names,solid,deco,up} from './world.js'
import {accelerated,waterChanged,resize,render,rebuild,view,pick,hover,disturb,floorPoint} from './render.js'
import {mount,tools,$,cube,svg,times,icons} from './ui.js'
mount()
const canvas=$('scene'),hot=[1,2,3,4,5,6,7,8,9],offset=[0,1,up,64,-1,-up,-64]
let tool='add',material=1,paused=false,dirty=true,time=0,last=0,acc=0,toastTimer,prevHover=null
let behind=[],ahead=[]
function toast(msg){
 clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').className='visible'
 toastTimer=setTimeout(()=>$('toast').className='',1800)
}
function history(){
 $('undo').disabled=!behind.length;$('redo').disabled=!ahead.length
 $('name').textContent=pond?'Sakura Pond':'Flat World'
}
function cameraState(){
 return {sky:view.sky,wind:view.wind,clarity:view.clarity,rot:view.rot,angle:view.angle,zoom:view.zoom,panX:view.panX/innerWidth,panY:view.panY/innerHeight}
}
function loadView(c){
 home()
 if(!c||typeof c!=="object")return
 for(let [k,min,max] of [['rot',-1e4,1e4],['angle',.06,1.54],['zoom',.35,6],['panX',-2,2],['panY',-2,2],['wind',0,2],['clarity',0,1]]){
  if(Number.isFinite(c[k]))view[k]=Math.max(min,Math.min(max,c[k]))*(k==='panX'?innerWidth:k==='panY'?innerHeight:1)
 }
 $('clarity').value=Math.round(view.clarity*100);$('visibility').value=$('clarity').value+'%'
 $('wind').value=view.wind*100;$('force').value=Math.round(view.wind*100)+'%'
 if([0,1,2].includes(c.sky))lighting(c.sky)
}
function remember(){
 behind.push(snapshot());if(behind.length>36)behind.shift()
 ahead.length=0;history()
}
function changed(){rebuild();dirty=true;hover(null);history()}
function travel(src,dest){
 if(!src.length)return
 dest.push(snapshot());restore(src.pop());changed()
}
$('undo').onclick=()=>travel(behind,ahead)
$('redo').onclick=()=>travel(ahead,behind)
function closeMenus(){
 for(let node of document.querySelectorAll('.popup'))node.hidden=true
 for(let b of document.querySelectorAll('[aria-expanded]'))b.setAttribute('aria-expanded','false')
}
function menu(trigger,id){
 $(trigger).onclick=()=>{
  let was=$(id).hidden;closeMenus()
  if(was){$(id).hidden=false;$(trigger).setAttribute('aria-expanded','true')}
 }
 $(trigger).setAttribute('aria-expanded','false')
}
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('.popup, [aria-expanded]'))closeMenus()
})
$('closeHelp').onclick=$('closeMaterials').onclick=closeMenus
menu('title','scenes');menu('day','lighting');menu('export','download');menu('help','controls')
function palette(){
 $('bar').innerHTML=hot.map((b,j)=>'<button aria-label="'+names[b]+'" class="material '+(b===material?'active':'')+'" data-tip="'+names[b]+'"><small>'+(j+1)+'</small>'+cube(b)+'</button>').join('')+'<i></i><button id="more" aria-label="All materials" data-tip="All materials (M)">'+svg('more')+'</button>'
 Array.from($('bar').querySelectorAll('.material')).forEach((el,j)=>{
  el.onclick=()=>select(hot[j]);el.setAttribute('aria-pressed',hot[j]===material)
 })
 $('all').innerHTML=names.map((label,j)=>j?'<button class="'+(j===material?'active':'')+'">'+cube(j)+label+'</button>':'').join('')
 Array.from($('all').children).forEach((el,j)=>el.onclick=()=>select(j+1))
 menu('more','materials')
}
function select(b){
 if(!b)return
 material=b
 if(!hot.includes(b))hot[8]=b
 if(['pick','erase','hand'].includes(tool))setTool('add')
 palette();closeMenus();toast(names[b])
}
function tips(){
 let touch=matchMedia('(pointer:coarse)').matches
 let hint=tool==='hand'?'Drag to pan':(touch?'Tap':'Click')+' to '+(tool==='pick'?'pick':tools[tool].toLowerCase())
 $('tips').innerHTML=[['click',hint],['orbit',tool==='hand'?'H to exit':'Drag to orbit'],['mouse',touch?'Pinch to zoom':'Scroll to zoom']].map(([icon,s])=>'<span>'+svg(icon)+s+'</span>').join('<b></b>')
}
function setTool(k){
 tool=k;hover(null);dirty=true
 for(let n in tools){
  $(n).classList.toggle('active',n===k);$(n).setAttribute('aria-pressed',n===k)
 }
 canvas.style.cursor=k==='hand'?'grab':'crosshair'
 tips()
}
for(let n in tools)$(n).onclick=()=>{setTool(n);closeMenus()}
function lighting(j){
 view.sky=j;document.body.classList.toggle("night",j===2)
 $('day').innerHTML=svg(icons[j])+'<span>'+times[j]+'</span>'+svg('down')
 $('day').className='sky'+j;$('day').setAttribute('aria-label',times[j]+', wind and water clarity')
 for(let i=0;i<3;i++)$('sky'+i).classList.toggle('selected',j===i)
 closeMenus();changed()
}
for(let j=0;j<3;j++)$('sky'+j).onclick=()=>lighting(j)
$('clarity').oninput=e=>{view.clarity=e.target.value/100;$('visibility').value=e.target.value+'%';dirty=true}
$('wind').oninput=e=>{view.wind=e.target.value/100;$('force').value=e.target.value+'%';dirty=true}
$('play').onclick=()=>{
 paused=!paused;resetSample();stats.textContent=paused?'Paused':'Measuring FPS…';$('play').classList.toggle('active',paused)
 $('play').innerHTML=svg(paused?'play':'pause')
 $('play').dataset.tip=(paused?'Resume':'Pause')+' simulation (Space)'
 $('play').setAttribute('aria-label',$('play').dataset.tip)
 toast(paused?'Simulation paused':'Simulation running')
}
function home(){
 Object.assign(view,{rot:.53,angle:.55,panX:0,panY:0,zoom:1});dirty=true;hover(null)
}
function zoom(f){
 view.zoom=Math.min(6,Math.max(.35,view.zoom*f));dirty=true;hover(null)
}
$('fit').onclick=home
$('plus').onclick=()=>zoom(1.2)
$('minus').onclick=()=>zoom(1/1.2)
function switchWorld(demo){
 remember();generate(demo);home();closeMenus();changed();toast(demo?'Pond restored · Undo available':'Flat world · Undo available')
}
$('reset').onclick=()=>switchWorld(true)
$('fresh').onclick=()=>switchWorld(false)
$('open').onclick=()=>{closeMenus();$('file').click()}
$('file').onchange=async e=>{
 let file=e.target.files[0];if(!file)return
 try{
  if(file.size>5000000)throw Error()
  let data=JSON.parse(await file.text()),before=snapshot()
  restore(data);behind.push(before);ahead=[];loadView(data.view);changed();toast('Scene opened')
 }catch{toast('Choose a Ripple scene file')}
 e.target.value=''
}
function download(blob,ext){
 if(!blob){toast('Export failed');return}
 let a=document.createElement('a');a.href=URL.createObjectURL(blob)
 a.download=(pond?'sakura-pond':'flat-world')+'.'+ext
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);closeMenus()
}
$('save').onclick=()=>download(new Blob([JSON.stringify({...snapshot(),view:cameraState()})],{type:'application/json'}),'json')
$('photo').onclick=()=>{hover(null);render(time);canvas.toBlob(blob=>download(blob,'png'))}
function target(x,y,mode){
 let tag=pick(x,y),i=tag>>3,n=tag&7
 if(!i){
  if(mode==='add'&&!blocks.some(Boolean)&&!water.some(Boolean)){
   let point=floorPoint(x,y)
   return inside(...point)?key(...point):0
  }
  return 0
 }
 if(mode==='add'){
  if(deco(blocks[i])&&material!==15)return i
  if(water[i]>.018&&material!==8&&material!==15&&material!==19)return i
  return i+offset[n]
 }
 return i
}
function edit(x,y,mode){
 if(mode==='hand')return
 let i=target(x,y,mode)
 if(!i||!inside(...xyz(i))){if(i)toast('World edge reached');return}
 let b=blocks[i]|| (water[i]>.018?8:0),[X,Y,Z]=xyz(i)
 if(mode==='pick'){select(b);return}
 let next=mode==='erase'?0:material
 if(next===b&&next!==8)return
 if(mode==='add'&&solid(blocks[i])){toast('Occupied · Use Paint to replace');return}
 if(next===15&&!water[i-up]){toast('Place lily pads on water');return}
 if(deco(next)&&next!==15&&!solid(blocks[i-up])){toast('Plants and pebbles need a solid base');return}
 remember();write(i,next);disturb(X,Z,Y);changed()
}
const points=new Map()
let drag=false,px,py,span,mode,button,startX,startY
function center(){
 let [a,b]=points.values()
 return b?[(a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(a.x-b.x,a.y-b.y)]:[a.x,a.y,0]
}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId)
 points.set(e.pointerId,{x:e.clientX,y:e.clientY})
 ;[px,py,span]=center()
 startX=px;startY=py;button=e.button
 mode=e.shiftKey||button===1?'hand':button===2?'erase':e.altKey?'pick':tool
 drag=points.size>1;hover(null);dirty=true
}
canvas.onpointermove=e=>{
 let x=e.clientX,y=e.clientY
 if(!points.has(e.pointerId)){
  if(e.pointerType==='touch'||tool==='hand')return
  let i=target(x,y,tool)
  if(i===prevHover)return
  prevHover=i;hover(i&&inside(...xyz(i))?[...xyz(i),tool==='erase']:null);dirty=true
  return
 }
 points.set(e.pointerId,{x,y})
 let [mx,my,dist]=center(),dx=mx-px,dy=my-py
 if(!drag&&Math.hypot(mx-startX,my-startY)<5)return
 drag=true;dirty=true;canvas.style.cursor='grabbing'
 if(points.size>1||mode==='hand'||button===2){
  if(span&&dist)zoom(dist/span)
  view.panX+=dx;view.panY+=dy
 }else{
  view.rot-=dx*.008
  view.angle=Math.max(.06,Math.min(1.54,view.angle+dy*.007))
 }
 px=mx;py=my;span=dist
}
canvas.onpointerup=e=>{
 if(!points.delete(e.pointerId))return
 if(!drag&&button!==1)edit(e.clientX,e.clientY,mode)
 if(points.size){[px,py,span]=center();drag=true}
 else{prevHover=null;canvas.style.cursor=tool==='hand'?'grab':'crosshair'}
}
canvas.onpointercancel=()=>{points.clear();drag=false}
canvas.onpointerleave=()=>{hover(null);dirty=true;prevHover=null}
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.0016))}
function hide(){
 closeMenus();$('show').hidden=!$('ui').classList.toggle('clean')
}
$('show').onclick=hide
window.onkeydown=e=>{
 let k=e.key.toLowerCase(),ctrl=e.metaKey||e.ctrlKey
 if(k==='escape'){closeMenus();if(!$('show').hidden)hide();return}
 if(ctrl&&k==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();return}
 if(ctrl&&k==='y'){e.preventDefault();$('redo').click();return}
 if(ctrl||e.altKey||e.target.tagName==='INPUT')return
 if(k==='g'){e.preventDefault();if(!e.repeat)toggleStats();return}
 if(k==='v'){e.preventDefault();hide();return}
 if(k===' '){e.preventDefault();$('play').click();return}
 if(/^[1-9]$/.test(k))select(hot[+k-1])
 let id={b:'add',e:'erase',p:'paint',i:'pick',h:'hand',m:'more',f:'fit','?':'help','+':'plus','=':'plus','-':'minus'}[k]
 if(id)$(id).click()
}
// Measure actual rendered frames. Pausing, background tabs and time spent
// opening a file must not trigger resolution changes.
const stats=$('stats'),meter=$('meter')
let start=0,frames=0,slow=0,fast=0,quality=0,limit=0,busy=0,pendingScale=0
const scales=accelerated?[1,.86,.73,.61]:[1,.83,.68,.56]
function resetSample(){
 start=frames=busy=slow=fast=0
}
function toggleStats(){
 stats.hidden=!stats.hidden
 meter.setAttribute('aria-pressed',String(!stats.hidden))
 meter.textContent=stats.hidden?'Show FPS (G)':'Hide FPS (G)'
 closeMenus()
}
meter.onclick=toggleStats
function report(now,cost){
 if(!start){start=now;return}
 busy+=cost;frames++
 const elapsed=now-start
 if(elapsed<1000)return
 const fps=1000*frames/elapsed
 stats.textContent=Math.round(fps)+' FPS · '+(accelerated?'GPU':'CPU')
 // Prefer Retina detail. Back off only for sustained misses, then probe
 // upwards cautiously. A failed probe backs off for the next minute.
 if(fps<55){slow++;fast=0}
 else if(fps>=58&&busy/frames<11){fast++;slow=0}
 else{slow=fast=0}
 if(slow>=2&&quality<scales.length-1){
  quality++;limit=now+60000;pendingScale=scales[quality];resetSample()
 }else if(fast>=8&&quality>0&&now>limit){
  quality--;pendingScale=scales[quality];resetSample()
 }
 frames=busy=0;start=now
}
document.addEventListener('visibilitychange',()=>{last=0;resetSample();dirty=true})
window.onresize=()=>{quality=limit=0;pendingScale=1;tips();resetSample();dirty=true}
generate();resize();palette();setTool('add');lighting(0)
function animate(now){
 const dt=last?Math.min(.12,(now-last)*.001):0
 last=now
 if(!document.hidden&&(dirty||!paused)){
  const begin=performance.now()
  // Resizing clears the drawing buffer. Always paint before presenting.
  if(pendingScale){resize(pendingScale);pendingScale=0}
  dirty=false
  if(!paused){
   time+=dt;acc+=dt
   let solidChange=false
   while(acc>=.064){
    acc-=.064
    if(step())solidChange=true
    waterChanged()
   }
   if(solidChange)rebuild()
  }
  render(time)
  if(!paused)report(now,performance.now()-begin)
 }
 requestAnimationFrame(animate)
}
requestAnimationFrame(animate)
