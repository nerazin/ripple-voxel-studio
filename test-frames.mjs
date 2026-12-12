// This is a scheduling and command submission test, not a graphics benchmark.
// Provide synthetic requestAnimationFrame timestamps and count submitted scenes.
import assert from 'node:assert/strict'
let tick,frames=0,sceneUploads=0,skies=0
const noop=()=>{}
const gl=new Proxy({
 isContextLost:()=>false,getProgramParameter:()=>true,getUniformLocation:()=>1,
 drawArrays(){frames++},texSubImage3D(){sceneUploads++},texImage2D(...args){if(args.length===6)skies++}
},{get:(o,k)=>o[k]??(k===k.toUpperCase()?1:noop)})
const sky=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop})
const el=()=>({
 hidden:true,addEventListener:noop,classList:{toggle:noop},style:{},setAttribute:noop,dataset:{},querySelectorAll:()=>[],children:[],
 getContext:k=>k==='2d'?sky:gl,cloneNode:el,replaceWith(e){elements.scene=e},
})
const elements={}
const $=id=>elements[id]??=el()
Object.assign(globalThis,{
 window:globalThis,innerWidth:1728,innerHeight:1000,devicePixelRatio:2,
 setTimeout:noop,requestAnimationFrame:fn=>{tick=fn},matchMedia:()=>({matches:false}),
 document:{getElementById:$,createElement:el,addEventListener:noop,querySelectorAll:()=>[],body:el()}
})
await import('./src/main.js')
const {pick,project,view}=await import('./src/render.js')
const {key}=await import('./src/world.js')
let t=100
tick(t)
// The water and the moving geometry share the same picking path as terrain.
const width=elements.scene.width
function pickAt(x,y,z){
 const p=project(x,y,z)
 const ratio=elements.scene.width/innerWidth
 return pick(p[0]/ratio,p[1]/ratio)
}
assert.equal(pickAt(.5,6.85,.5)>>3,key(0,6,0))
assert.equal(pick(0,0),0)

for(const hz of [60,120,60,30]){
 const before=frames
 view.rot+=.05
 for(let i=0;i<hz*3;i++){t+=1000/hz;tick(t)}
 console.log('Simulated Hz',hz,'drawn frames',frames-before,'FPS display',elements.stats.textContent,'width',elements.scene.width)
 assert.equal(frames-before,hz*3)
 assert.equal(elements.stats.textContent,hz+' FPS · GPU')
 if(hz>=60)assert.equal(width,elements.scene.width)
 else assert.ok(width>elements.scene.width)
}
assert.equal(sceneUploads,1)
assert.ok(skies>=2)
elements.play.onclick()
const before=frames
for(let i=0;i<60;i++)tick(t+=1000/60)
assert.equal(frames,before)
elements.plus.onclick();tick(t+=1000/60)
assert.equal(frames,before+1)
assert.equal(sceneUploads,1)
elements.fresh.onclick();tick(t+=1000/60)
assert.equal(sceneUploads,2)
assert.equal(frames,before+2)
assert.equal(pickAt(.5,3,.5)>>3,key(0,2,0))
console.log('Pause, picking, camera movement, static geometry cache and new scene passed.')
