export const names=['Air','Grass','Soil','Stone','Sand','Wood','Leaves','Blossom','Water','Lantern','Spruce','Moss','Slate','Planks','Wildflowers','Lily pad','Reeds','Mushroom','Pebbles','Spring','Clay','Snow','Bark','Granite']
export const colors=['000000','95ce47','995946','93959b','ffdc8d','ab6236','5aba51','ff93b5','34cfe2','ffbd42','258667','71b23b','5d6072','e09855','fff7df','aaca40','b6cb4a','f44738','c4b5a3','7feaff','d78664','fff8fc','653c37','b4b1ac']
export const key=(x,y,z)=>((y+1)<<12)+((z+32)<<6)+x+32
export const xyz=i=>[(i&63)-32,(i>>12)-1,((i>>6)&63)-32]
export const inside=(x,y,z)=>Math.abs(x)<31&&Math.abs(z)<31&&y>=0&&y<46
export const blocks=new Uint8Array(48*4096), water=new Float32Array(blocks.length)
export const dirs=[1,64,-1,-64],up=4096
// Water can fall and spread but never rises into a new layer on its own.
// Limit the fluid passes to occupied layers. New input, sand displacement
// and restores must expand the range before the next simulation tick.
export let waterEnd=water.length-up
function includeWater(i){
 waterEnd=Math.max(waterEnd,(i|4095)+1)
}
export const streams=new Set(), sand=new Set(),plants=new Set()
export const deco=b=>b>=14&&b<=18
export const solid=b=>b&&b!==8&&b!==19&&!deco(b)
export const leaf=b=>b===6||b===7||b===10
export const get=(x,y,z)=>inside(x,y,z)?blocks[key(x,y,z)]:0
export function write(i,b){
 let old=blocks[i]
 if(old===19)streams.delete(i)
 if(old===4)sand.delete(i)
 if(deco(old))plants.delete(i)
 if(b===19)streams.add(i)
 if(b===4)sand.add(i)
 if(deco(b))plants.add(i)
 blocks[i]=b===8?0:b
 water[i]=b===19||b===8?1:0
 if(water[i])includeWater(i)
}
function put(x,y,z,b){if(inside(x,y,z))write(key(x,y,z),b)}
export function hash(x,z=0,y=0){
 let a=Math.imul(x,13171)^Math.imul(z,421847)^Math.imul(y,196613)
 a=Math.imul(a^(a>>>16),0x45d9f3b)
 return ((a^(a>>>16))>>>0)/4294967296
}
export let pond=true
export function reset(mode){
 pond=mode
 waterEnd=water.length-up
 blocks.fill(0);water.fill(0);streams.clear();sand.clear();plants.clear()
}
export function generate(mode=true){
 tick=0
 reset(mode)
 const {abs,sin,cos,sqrt,round,max,min,hypot}=Math
 if(!mode){
  for(let x=-10;x<=10;x++)for(let z=-10;z<=10;z++)for(let y=0;y<3;y++)put(x,y,z,y===2?1:2)
  return
 }
 const heights=new Map(),height=(x,z)=>heights.get(key(x,0,z))??-1
 function pillar(x,z,h,b=1){
  for(let y=0;y<=h;y++)put(x,y,z,y===h?b:y<2?12:y<h-2&&hash(x,z,y)<.18?20:2)
  heights.set(key(x,0,z),h)
 }
 for(let x=-20;x<=20;x++)for(let z=-17;z<=17;z++){
  let a=hash(x,z),d=hypot((x+1+sin(z*.42)*.8)/14.8,(z-1.6+1.1*cos(x*.45))/11.5)+a*.055
  if(abs(x)+abs(z)>31+round(a*2)||abs(x)===20&&a<.32||abs(z)===17&&a<.44)continue
  let h=6+round(max(0,(d-1)*3+sin(z*.57)*.65+cos(x*.5)*.8+a*.6))
  if(d<1.01){
   h=d<.70?2:d<.87?3:d<.95?4:5
   pillar(x,z,h,23)
   for(let y=h+1;y<=6;y++)put(x,y,z,8)
  }else pillar(x,z,h,d<1.08&&a>.39?3:1)
 }
 function rock(x,z,h,r,b=3){
  for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){
   let X=x+u,Z=z+v,D=hypot(u,v)+hash(X,Z)*.9
   if(D>r+.25)continue
   let top=h-Math.floor(D*.88)
   for(let y=max(2,height(X,Z));y<=top;y++)put(X,y,Z,y===top?(hash(z+v,x+u)<.24?11:b):hash(X,Z,y)<.3?12:b)
   heights.set(key(X,0,Z),max(top,height(X,Z)))
  }
 }
 for(const p of [[-13,-12,13,4],[-8,-13,16,5],[-3,-14,16,4],[1,-12,13,4],[-11,-9,12,4],[-1,-10,11,4],[-10,-6,9,3],[0,-7,9,3],[14,-6,10,3],[12,-3,8,2],[-15,6,9,3],[-13,8,8,2],[8,11,7,2],[-6,13,7,2],[15,9,8,2],[4,-9,8,2],[-18,-5,9,2]])rock(...p)
 // Notch the rock face to make a source-fed cascade.
 for(let z=-14;z<=-6;z++)for(let x=-9;x<=-2;x++){
  let wall=(x< -7||x> -4||z===-14)
  let h=wall?(z< -8?14+round(hash(x,z)*2):z===-8?11:8):z<=-10?12:z<=-8?9:4
  if(wall&&z>=-7)continue
  for(let y=3;y<=17;y++)put(x,y,z,y>h?0:y===h&&wall&&hash(x,z)>.42?11:hash(x,z,y)<.34?12:3)
  heights.set(key(x,0,z),h)
  if(!wall)for(let y=h+1;y<=(z< -9?13:z===-9?13:z===-8?10:z===-7?10:6);y++)put(x,y,z,y===13&&z===-11?19:8)
 }
 for(let x=-2;x<=1;x++)for(let z=11;z<=17;z++){
  for(let y=0;y<=10;y++)put(x,y,z,y<6?y===5?3:y<2?12:2:y===6?8:0)
  heights.set(key(x,0,z),5)
 }

 function line(a,b,size=0){
  let n=max(...b.map((v,i)=>abs(v-a[i])))
  for(let j=0;j<=n;j++){
   let [x,y,z]=a.map((v,i)=>round(v+(b[i]-v)*j/n))
   for(let u=0;u<=size;u++)for(let v=0;v<=size;v++)put(x+u,y,z+v,22)
  }
 }
 function bunch(x,y,z,w,h,d,b){
  for(let u=-w;u<=w;u++)for(let v=-d;v<=d;v++)for(let j=-h;j<=h;j++){
   let dist=(u/w)**2+(v/d)**2+(j/h)**2
   if(dist<.78+hash(x+u,z+v,y+j)*.58)put(x+u,y+j,z+v,b)
  }
 }
 // A twisting old cherry with several tiers of flower-laden branches.
 for(let i=0;i<5;i++)line([-14,11,-1],[-14+round(3*sin(i*1.3)),7,-1+round(3*cos(i*1.3))])
 line([-15,7,-2],[-14,13,-2],1);line([-14,13,-2],[-16,18,-2],1)
 for(let [x,y,z,w,h,d] of [[-20,16,-1,4,2,4],[-17,18,3,5,3,4],[-12,16,2,4,2,3],[-9,18,-2,4,3,4],[-17,20,-5,5,3,4],[-12,21,-4,5,3,4],[-16,23,0,5,3,4],[-21,20,0,3,2,3],[-12,20,1,3,2,3]]){
  line([-14,13,-1],[x,y,z]);bunch(x,y,z,w,h,d,7)
 }
 function pine(x,z,h,w){
  let base=height(x,z)
  for(let y=base+1;y<=base+h;y++)put(x,y,z,22)
  for(let j=0;j<3;j++){
   let radius=w-j,level=base+h-3-3*(2-j)
   for(let y=0;y<=radius+1;y++)for(let u=-radius;u<=radius;u++)for(let v=-radius;v<=radius;v++){
    if(hypot(u,v)+.65*hash(x+u,z+v,y)<max(.5,radius+.64-y*.79)&&(!y?hash(x+u,z+v)>.08:true))put(x+u,level+y,z+v,10)
   }
  }
  put(x,base+h,z,10)
 }
 pine(6,-13,15,4);pine(12,-11,18,4);pine(17,-6,13,3);pine(3,-10,11,3);pine(-16,-11,14,3)
 for(let [x,z,r] of [[-17,3,3],[-12,-5,2],[-11,-10,2],[2,-13,2],[8,-9,3],[16,-2,3],[17,2,2],[14,11,2],[-13,10,2],[5,14,1],[-5,14,1],[-17,-7,3],[0,-11,2]])bunch(x,height(x,z)+1,z,r,2,r,6)
 // Wooden landing with thicker posts
 for(let x=7;x<=17;x++)for(let z=3;z<=7;z++){
  for(let y=7;y<=11;y++)put(x,y,z,y===7?13:0)
  if([7,12,17].includes(x)&&(z===3||z===7))for(let y=3;y<=8;y++)put(x,y,z,5)
 }
 for(let [x,z] of [[7,3],[17,7],[-12,6],[3,-7],[-4,14]]){
  let y=20;while(y>0&&!get(x,y,z))y--
  if(x<7){put(x,++y,z,5);put(x,++y,z,5)}
  put(x,y+1,z,9)
 }
 for(let x=-20;x<=20;x++)for(let z=-17;z<=17;z++){
  let y=height(x,z),b=get(x,y,z),a=hash(z+18,x)
  if(![1,3,11].includes(b)||get(x,y+1,z)||water[key(x,y+1,z)])continue
  if(y<=7&&dirs.some(d=>water[key(x,6,z)+d])&&a<.38)put(x,y+1,z,16)
  else if(b!==3&&a<.24)put(x,y+1,z,a<.045?17:14)
  else if(a>.92)put(x,y+1,z,18)
  if(b===1&&(abs(x)>16||abs(z)>14)&&hash(x+3,z)>.44)
   for(let d of dirs)for(let j=0;j<=round(hash(x,z,d)*4);j++){
    let i=key(x,y-j,z)+d
    if(!blocks[i]&&!water[i])write(i,11)
   }
 }
 for(let [x,z] of [[-10,3],[-9,5],[-7,6],[-9,2],[-6,7],[3,8],[4,9],[5,7],[7,-3],[6,-4],[4,-4],[-9,-3],[-2,-3]])if(water[key(x,6,z)])put(x,7,z,15)
 for(let i=7*up;i<8*up;i++)if(water[i])water[i]=.78
 for(let i=8*up;i<water.length;i++)if(water[i]&&water[i-up])water[i]=.16
 for(let t=0;t<18;t++)step()
}
// Level connected free surfaces, including pressure from the layer above.
const marked=new Uint8Array(blocks.length), pool=new Int32Array(blocks.length)
function balance(){
 marked.fill(0,0,waterEnd)
 for(let i=up*2;i<waterEnd;i++){
  if(marked[i]||water[i]<.08||water[i+up]>.995||(!solid(blocks[i-up])&&water[i-up]<.92))continue
  let size=1,vol=0
  pool[0]=i;marked[i]=1
  for(let n=0;n<size;n++){
   let k=pool[n]
   vol+=water[k]
   for(let d of dirs){
    let j=k+d
    if(marked[j]||water[j]<.08||(!solid(blocks[j-up])&&water[j-up]<.92))continue
    marked[j]=1;pool[size++]=j
   }
  }
  if(size<4)continue
  
  for(let n=0;n<size&&vol<size;n++){
   let j=pool[n]+up
   if(!water[j]||blocks[j]===19)continue
   let q=Math.min(size-vol,water[j]*.65)
   vol+=q;water[j]-=q
  }
  for(let n=0;n<size;n++){
   let k=pool[n]
   water[k]=vol/size
  }
 }
}
const exchange=new Float32Array(water.length)
let tick=0
export function step(){
 tick++
 let changed=false
 for(let i of [...sand]){
  let dst=i-up
  if(solid(blocks[dst])){
   dst=0
   for(let j=0;j<4;j++){
    let d=dirs[(j+tick+i)&3]
    if(!solid(blocks[i+d])&&!solid(blocks[i+d-up])&&inside(...xyz(i+d))){dst=i+d-up;break}
   }
   if(!dst)continue
  }
  let displaced=water[dst]
  write(i,0);water[i]=displaced
  if(displaced)includeWater(i)
  if(dst>=up)write(dst,4)
  changed=true
 }
 // Mass flows down first. Adjacent supported cells then equalise their heads.
 for(let i of streams)water[i]=1
 let peak=up
 for(let i=up;i<waterEnd;i++){
  if(!water[i])continue
  peak=i
  if(i<up*2){if(blocks[i]!==19)water[i]=0;continue}
  let j=i-up
  if(!solid(blocks[j])&&water[j]<1){
   let q=Math.min(water[i],1-water[j])
   water[j]+=q;water[i]-=q
  }
 }
 waterEnd=(peak|4095)+1
 balance()
 // All horizontal transfers use the same height field. Updating a cell in
 // place here made the direction of the sweep visible at each spillway.
 exchange.fill(0,0,waterEnd)
 for(let i=2*up;i<waterEnd;i++){
  const h=water[i]
  if(h<.006||(!solid(blocks[i-up])&&water[i-up]<.96))continue
  for(let d of dirs){
   const j=i+d
   if(solid(blocks[j]))continue
   const excess=h-water[j],bed=solid(blocks[j-up])
   if(excess<.003||water[j]<.01&&h<.15&&bed)continue
   const q=excess*.245
   if((j&63)>1&&(j&63)<63&&((j>>6)&63)>1&&((j>>6)&63)<63)exchange[j]+=q
   exchange[i]-=q
  }
 }
 for(let i=2*up;i<waterEnd;i++)if(exchange[i]){
  water[i]+=exchange[i]
  // Discharge into shallow water on a shelf before adding a second layer.
  if(exchange[i]>0 && !solid(blocks[i-up]) && solid(blocks[i-2*up])){
   const q=Math.min(1-water[i-up],water[i])
   water[i]-=q;water[i-up]+=q
  }
 }
 for(let i of streams)water[i]=1
 for(let i of [...plants]){
  if(blocks[i]===15){
   if(water[i]>.7&&!blocks[i+up]&&i<46*up){blocks[i]=0;plants.delete(i);blocks[i+up]=15;plants.add(i+up);changed=true}
   else if(!solid(blocks[i-up])&&water[i-up]<.26){
    blocks[i]=0;plants.delete(i)
    if(i>2*up&&!blocks[i-up]){blocks[i-up]=15;plants.add(i-up)}
    changed=true
   }
  }else if(!solid(blocks[i-up])){write(i,0);changed=true}
 }
 return changed
}
export function snapshot(){
 let a=[]
 for(let i=up;i<blocks.length-up;i++)if(blocks[i]||water[i]>.002)a.push(i,blocks[i],Math.round(water[i]*1000))
 return {format:'Ripple1',pond,cells:a}
}
export function restore(data){
 let a=data?.cells
 if(data?.format!=='Ripple1'||!Array.isArray(a)||a.length%3||a.length>blocks.length*3)throw Error()
 for(let j=0;j<a.length;j+=3){
  let i=a[j],b=a[j+1],w=a[j+2]
  if(!Number.isInteger(i)||i<up||i>=47*up||i!==key(...xyz(i))||!inside(...xyz(i))||!Number.isInteger(b)||!names[b]||!Number.isInteger(w)||w<0||w>1000)throw Error()
 }
 reset(!!data.pond)
 for(let j=0;j<a.length;j+=3){write(a[j],a[j+1]);water[a[j]]=a[j+2]/1000}
}
