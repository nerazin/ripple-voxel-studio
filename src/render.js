import {startGPU} from './gpu.js'
import {falling,falls,wet,pool,findSpills} from './spill.js'
import {key,xyz,get,blocks,water,waterEnd,pond,colors,solid,leaf,deco,up,dirs,hash} from './world.js'
const {cos,sin,floor,ceil,round,max,min,abs,sqrt,PI}=Math
const TAU=2*PI
export const view={rot:.53,angle:.55,zoom:1,panX:0,panY:0,sky:0,wind:1,clarity:.83}
const original=document.getElementById('scene'),device=startGPU(original)
const canvas=device?.canvas||original
let gpu=device?.renderer,batch
export const accelerated=!!gpu
const skyCanvas=gpu?original:canvas,ctx=skyCanvas.getContext('2d',{alpha:false})
if(gpu)canvas.addEventListener('webglcontextrestored',()=>{
 gpu=device.restore();resize();rebuild();render(t)
})
const layer=document.createElement('canvas'),out=layer.getContext('2d')
let w,h,S,cx,cy,co,si,ca,sa,frame,depth,id,buf,back,staticDepth,staticId,cache='',unit,t=0
let beds=[]
let fixed=[],moving=[],lights=[],flowers=[],decor=[],focus=0,shake=0,sx=0,sz=0
const rgb=(r,g,b)=>(255<<24)|(min(255,b|0)<<16)|(min(255,g|0)<<8)|min(255,r|0)
const col=str=>rgb(parseInt(str.slice(0,2),16),parseInt(str.slice(2,4),16),parseInt(str.slice(4),16))
const palette=colors.map(col)
const mix=(a,b,f)=>rgb((a&255)*(1-f)+(b&255)*f,((a>>8)&255)*(1-f)+((b>>8)&255)*f,((a>>16)&255)*(1-f)+((b>>16)&255)*f)
const shade=(c,f)=>rgb((c&255)*f,((c>>8)&255)*f,((c>>16)&255)*f)
function tone(c,f,glow=false){
 let r=(c&255)*f,g=((c>>8)&255)*f,b=((c>>16)&255)*f
 if(glow)return rgb(r,g,b)
 let shadow=max(0,1-f)
 if(view.sky===1)return rgb(r*1.12+9,g*.77+6,b*.75+21)
 if(view.sky===2)return rgb(r*.39+5,g*.52+7,b*.78+24)
 return rgb(r+shadow*12,g+shadow*12,b+shadow*34)
}
let resolution=1
export function resize(ratio=resolution){
 resolution=ratio
 let W=innerWidth,H=innerHeight
 unit=min(max(devicePixelRatio,gpu?1.5:1.2),sqrt((gpu?4600000:1680000)/(W*H)),6144/max(W,H))*resolution
 if(gpu){
  w=canvas.width=skyCanvas.width=round(W*unit);h=canvas.height=skyCanvas.height=round(H*unit)
  gpu.resize(w,h)
  return
 }
 w=canvas.width=layer.width=round(W*unit);h=canvas.height=layer.height=round(H*unit)
 frame=out.createImageData(w,h);buf=new Uint32Array(frame.data.buffer)
 depth=new Float32Array(w*h);id=new Int32Array(w*h)
 staticDepth=new Float32Array(w*h);staticId=new Int32Array(w*h);back=new Uint32Array(w*h)
 cache=''
}
export const project=(x,y,z)=>[cx+S*(x*co-z*si),cy+S*((x*si+z*co)*sa-y*ca),(x*si+z*co)*ca+y*sa]
export const pick=(x,y)=>gpu?gpu.pick(x*unit,y*unit,sway):max(0,id[floor(y*unit)*w+floor(x*unit)]||0)
export function floorPoint(x,y){
 let a=(x*unit-cx)/S,b=(y*unit-cy)/S/sa
 return [floor(a*co+b*si),0,floor(-a*si+b*co)]
}
export function disturb(x,z,y){
 let i=key(x,y,z)
 if([0,1,-1,64,-64,up,-up].some(d=>wet(i+d)))splash(x,z)
 sx=x;sz=z;shake=t+1.5}
// Screen-space orthographic rasteriser. The fourth interpolant carries corner occlusion.
function halfTriangle(a,b,c,base,tag){
 let ax=a[0],ay=a[1],bx=b[0],by=b[1],cx=c[0],cy=c[1]
 let det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
 if(abs(det)<.001)return
 let dzx=((b[2]-a[2])*(cy-ay)-(c[2]-a[2])*(by-ay))/det
 let dzy=((c[2]-a[2])*(bx-ax)-(b[2]-a[2])*(cx-ax))/det
 let dfx=((b[3]-a[3])*(cy-ay)-(c[3]-a[3])*(by-ay))/det
 let dfy=((c[3]-a[3])*(bx-ax)-(b[3]-a[3])*(cx-ax))/det
 if(ay>by){let p=a;a=b;b=p}
 if(b[1]>c[1]){let p=b;b=c;c=p}
 if(a[1]>b[1]){let p=a;a=b;b=p}
 let slope=(c[0]-a[0])/(c[1]-a[1])
 let top=(b[0]-a[0])/(b[1]-a[1]),bottom=(c[0]-b[0])/(c[1]-b[1])
 let r=base&255,g=(base>>8)&255,bl=(base>>16)&255
 let end=min(h,ceil(c[1]))
 for(let y=max(0,ceil(a[1]));y<end;y++){
  let left=a[0]+slope*(y-a[1]),right=y<b[1]?a[0]+top*(y-a[1]):b[0]+bottom*(y-b[1])
  if(left>right){let k=left;left=right;right=k}
  let x=max(0,ceil(left)),last=min(w,ceil(right)),p=y*w+x
  let z=a[2]+(x-a[0])*dzx+(y-a[1])*dzy,f=a[3]+(x-a[0])*dfx+(y-a[1])*dfy
  for(;x<last;x++,p++,z+=dzx,f+=dfx)if(z>=depth[p]){
   depth[p]=z;if(tag>0)id[p]=tag;else if(tag< -8)id[p]=-1
   buf[p]=f>.999?base:0xff000000|((bl*f|0)<<16)|((g*f|0)<<8)|(r*f|0)
  }
 }
}
const scale=[[0,1,0,0,0,1],[1,0,0,0,0,1],[1,0,0,0,1,0]]
function face(x,y,z,X,Y,Z,axis,c,tag,ao,motion=false){
 if(gpu)return batch.face(x,y,z,X,Y,Z,axis,c,tag,ao,motion)
 let p=motion?breeze:project,a=p(x,y,z),d=p(X,Y,Z),q=scale[axis]
 let b=p(x+(X-x)*q[0],y+(Y-y)*q[1],z+(Z-z)*q[2])
 let e=p(X-(X-x)*q[0],Y-(Y-y)*q[1],Z-(Z-z)*q[2])
 a[3]=ao?ao[0]:1;b[3]=ao?ao[1]:1;d[3]=ao?ao[2]:1;e[3]=ao?ao[3]:1
 halfTriangle(a,b,d,c,tag);halfTriangle(a,d,e,c,tag)
}
function box(x,y,z,dx,dy,dz,c,i=0,lit=1,glow=false){
 let X=x+dx,Y=y+dy,Z=z+dz,A=si>0?X:x,B=co>0?Z:z,tag=i*8
 face(x,Y,z,X,Y,Z,1,tone(c,lit*1.07,glow),tag+2)
 if(!dy)return
 if(gpu&&batch===gpu.land){
  face(x,y,z,x,Y,Z,0,tone(c,lit*.88,glow),tag+4)
  face(X,y,z,X,Y,Z,0,tone(c,lit*.71,glow),tag+1)
  face(x,y,z,X,Y,z,2,tone(c,lit*.74,glow),tag+6)
  face(x,y,Z,X,Y,Z,2,tone(c,lit*.9,glow),tag+3)
  return
 }
 face(A,y,z,A,Y,Z,0,tone(c,lit*(si>0?.71:.88),glow),tag+(si>0?1:4))
 face(x,y,B,X,Y,B,2,tone(c,lit*(co>0?.9:.74),glow),tag+(co>0?3:6))
}
const normals=[1,up,64,-1,-up,-64]
const occ=i=>solid(blocks[i])?1:0
function corner(i,d,e){
 let j=occ(i+d),k=occ(i+e)
 return 1-.108*(j+k+(j&&k?1:occ(i+d+e)))
}
function shadow(x,y,z){
 let s=1
 for(let u=1;u<25;u++){
  let b=get(x-round(u*.65),y+u,z+round(u*.37))
  if(solid(b)){s*=leaf(b)?.88:.77;if(s<.68)return .68}
 }
 return s
}
const rose=col('f25e92'),pink=col('ffb8ce'),lime=col('c5e74b'),mint=col('5bb66a')
const deep=col('285d50'),bark=col('854c37'),brown=col('603940')
export function rebuild(){
 cache='';liquidDirty=true;beds=[];fixed=[];moving=[];lights=[];flowers=[];decor=[]
 for(let i=up;i<blocks.length-up;i++){
  let b=blocks[i]
  if(!b||b===19)continue
  let [x,y,z]=xyz(i)
  if(deco(b)||b===9){decor.push([x,y,z,b,i,shadow(x,y,z)]);if(b===9)lights.push([x+.5,y+.5,z+.5]);continue}
  let a=hash(x,y,z),v=hash(z,x,y),rnd=hash(i),C=palette[b],F=1+(a-.5)*.11
  let wind=leaf(b),dest=wind?moving:fixed
  if(pond&&b===23&&!solid(blocks[i+up])){
   // Include distinct sand, slate and moss patches on the mineral bed.
   let channel=sin(.61*x+.31*z)+cos(z*.78-.4*x)+.66*(rnd-.5)
   C=channel>.75?col('e8d5a5'):channel<-.95?col('738b82'):col('a6b8ad')
   F*=.85+.29*v
   beds.push([x,y+1,z,i,shadow(x,y,z)])
  }
  if(b===1)C=mix(C,lime,v*.42)
  if(b===2){C=mix(brown,bark,min(1,y*.22));F*=.88+v*.21}
  if(b===3||b===12||b===23)F*=.9+v*.23
  if(b===7){
   C=mix(rose,pink,min(1,max(0,(y-15)*.086+v*.48-.12)))
   if(!blocks[i+up]&&a<.065)flowers.push([x,y,z])
  }
  if(b===6)C=mix(deep,col('9add43'),.28+v*.47)
  if(b===10)C=mix(col('0f5850'),mint,min(.92,.08+(y-8)*.026+v*.26))
  if(b===11)C=mix(col('479344'),palette[b],v)
  let sun
  for(let n=0;n<6;n++){
   if(n===4)continue
   let j=i+normals[n],other=blocks[j]
   if(solid(other)&&leaf(other)===wind&&other!==9)continue
   let k=n%3,s=n<3?1:-1
   let [d,e]=[[up,64],[1,64],[1,up]][k]
   let ao=[corner(j,-d,-e),corner(j,d,-e),corner(j,d,e),corner(j,-d,e)]
   if(sun===undefined)sun=shadow(x,y,z)
   let l=[.69,1.065,.89,.92,.6,.73][n]*F*sun
   let c=C
   if(b===5&&k===1)c=col('e8aa6d')
   if(b===13){l*=.94+hash(x)*.13;if(k===1)ao[0]*=.8,ao[3]*=.8}
   if(b===1&&k!==1)c=col('70a63a')
   if(b===7&&k===1)c=mix(c,col('ffe4d8'),.22)
   if(b===10&&k===1)c=mix(c,col('b8df65'),.19)
   let ox=x+(k===0&&s>0?1:0),oy=y+(k===1?1:0),oz=z+(k===2&&s>0?1:0)
   let f=[ox,oy,oz,ox+(k!==0?1:0),oy+(k!==1?1:0),oz+(k!==2?1:0),k,tone(c,l),i*8+n+1,ao,n]
   dest.push(f)
   if(b===1&&k===1&&!other&&a>.45)decor.push([x,y+1,z,24,i,sun])
   if(b===1&&k!==1&&blocks[i-up]===2){
    let edge=[...f];edge[1]-=.13+.22*v;edge[4]=y;edge[9]=null;edge[k]+=.012*s;edge[k+3]+=.012*s;dest.push(edge)
   }
  }
 }
}
function sway(x,y,z){
 let wind=.10*sin(x*.69+z*.46+t*2.7)+.13*sin(z*.3+t*1.65+y*.28)
 if(shake>t)wind+=.48*(shake-t)*sin(20*t+y)*max(0,1-Math.hypot(sx-x,sz-z)*.16)
 return wind*view.wind
}
function breeze(x,y,z){return project(x+sway(x,y,z),y,z)}
function drawFaces(list,motion){
 for(let f of list){
  let n=f[10];if(!gpu&&(n===0&&si<=0||n===3&&si>0||n===2&&co<=0||n===5&&co>0))continue
  face(f[0],f[1],f[2],f[3],f[4],f[5],f[6],f[7],f[8],f[9],motion)
 }
}
const yellow=col('ffbd26'),white=col('fff8ed'),grass=col('6ba729'),red=col('fa4533'),dark=col('48373c'),green=col('519a3d')
// Low relief bed details are tied to the granite cells. Removing a cell
// removes its stones too. They render in the solid pass, below the fish.
const gravel=['465967','d0c595','a3ab90','687986','ede1b5','858871'].map(col)
const fronds=['5a994d','43784c','94ba51'].map(col)
function bedDetails(){
 if(!pond)return
 for(let [x,y,z,i,sun] of beds){
  let r=hash(i,8)
  if(r<.34){
   const count=3+floor(hash(i,17)*4)
   for(let j=0;j<count;j++){
    let width=.15+hash(i,j)*.3,height=width*(.32+hash(j,i)*.32)
    let X=x+hash(i,j,7)*(1-width),Z=z+hash(i,j,9)*(1-width)
    let c=gravel[floor(hash(i,j,28)*gravel.length)]
    box(X-.035,y,Z-.04,width+.07,.018,width+.07,gravel[0],i,sun*.89)
    box(X,y+.012,Z,width,height,width*.84,c,i,sun)
   }
  }
  if(r>.93&&y<=5){
   for(let j=0;j<5;j++){
    let h=.24+.62*hash(j,i),X=x+.42+.29*cos(j*2.4),Z=z+.42+.27*sin(j*2.4)
    box(X,y,Z,.135,h*.56,.135,fronds[j%2],i,sun)
    box(X+.075*cos(j*2.4),y+h*.56,Z+.055*sin(j*2.4),.11,h*.44,.11,fronds[1+j%2],i,sun)
   }
  }
 }
}

function details(){
 for(let [x,y,z,b,i,s] of decor){
  let a=hash(i),v=hash(x,z),dx=sway(x,y,z),u=x+.46+dx*.42,w=z+.45
  if(b===9){
   box(x-.04,y,z-.04,1.08,.16,1.08,dark,i)
   box(x+.07,y+.15,z+.07,.86,.92,.86,col('ffaf28'),i,1.28,true)
   box(x+.15,y+.28,z+.04,.7,.62,.92,col('fff485'),i,1,true)
   for(let p of [.05,.84])for(let q of [.05,.84])box(x+p,y+.1,z+q,.11,1,.11,bark,i)
   box(x-.16,y+1.06,z-.16,1.32,.19,1.32,dark,i)
   box(x+.1,y+1.25,z+.1,.8,.18,.8,brown,i)
   box(x+.38,y+1.43,z+.38,.24,.22,.24,yellow,i)
  }
  if(b===18){
   box(x+.08,y,z+.23,.52,.24,.55,palette[18],i,s)
   box(x+.64,y,z+.5,.31,.16,.28,palette[3],i,s)
  }
  if(b===15){
   y=(wet(i)?y+level(i):y-1+level(i-up))+.05+.035*sin(t*2+x)
   box(x-.21,y,z+.12,1.45,.09,.79,green,i)
   box(x+.07,y,z-.16,.86,.1,1.33,green,i)
   box(x-.08,y+.085,z+.15,1.13,.052,.74,col('8acc36'),i)
   box(x+.08,y+.09,z-.05,.7,.05,1.1,col('99d83b'),i)
   if(a<.6||x===-9){
    for(let k=0;k<4;k++)box(x+.34+.29*cos(k*1.57),y+.15,z+.34+.29*sin(k*1.57),.32,.22,.32,pink,i,1.1)
    box(x+.29,y+.16,z+.29,.42,.33,.42,white,i)
    box(x+.4,y+.45,z+.4,.22,.13,.22,yellow,i)
   }
  }
  if(b===17){
   box(x+.33,y,z+.33,.34,.54,.34,white,i,s)
   box(x+.1,y+.46,z+.1,.8,.29,.8,red,i,s)
   box(x+.23,y+.75,z+.23,.54,.17,.54,red,i,s)
   box(x+.28,y+.85,z+.29,.16,.08,.17,white,i,s)
   box(x+.63,y+.66,z+.73,.12,.13,.18,white,i,s)
  }
  if(b===24&&water[i+up]>.035)continue
  if(b===14||b===24||b===16){
   let reed=b===16
   for(let k=0;k<(reed?5:3);k++){
    let h=(reed?1.5:b===24?.4:.72)*(.45+hash(i,k)*1.13),X=u+.31*cos(k*2+a),Z=w+.31*sin(k*2+a)
    box(X,y,Z,.12,h,.12,k===1?lime:grass,i,s)
    if(reed&&k%2===0)box(X-.04,y+h-.09,Z-.04,.2,.52,.2,col('aa532a'),i,s)
    if(b===14&&k<2){
     const c=[white,yellow,col('ff634c'),col('bf85ff'),pink][floor(v*5)]
     box(X-.15,y+h,Z-.15,.42,.23,.42,c,i,max(.92,s))
     box(X-.04,y+h+.22,Z-.04,.2,.12,.2,c===yellow?red:yellow,i)
    }
   }
  }
 }
}
const shallows=col('5ce4cf'),lagoon=col('13bcca'),deepWater=col('09639b')
const foam=col('e8ffff'),drop=col('64dbfa')
const sheen=[col('e5ffff'),col('ffdbac'),col('b3dcff')]
const skyTint=[col('91e8ff'),col('ffc8a7'),col('7cacff')]
const orange=col('ffab52')
function level(i){return pool(i+up)?1:.06+.9*sqrt(water[i])}
const heights=new Float32Array(water.length), light=new Float32Array(water.length)
const cornerLevel=new Float32Array(water.length), cornerLight=new Float32Array(water.length)
const cornerDepth=new Float32Array(water.length)
const deepness=new Float32Array(water.length)
const rippleEvents=[]
function splash(x,z){
 rippleEvents.push([x+.5,z+.5,t])
 if(rippleEvents.length>6)rippleEvents.shift()
}
// One shared vertex for each meeting of four water cells. Dry neighbours
// contribute no height, so the waterline stays level against a vertical bank.
function sampleCorner(i){
 let h=0,l=0,d=0,count=0,above=false,below=false
 for(let k of [i,i-1,i-64,i-65]){
  if(!heights[k]){
   if(heights[k+up]>0&&heights[k+up]<.55&&water[k]>.9)above=true
   if(heights[k-up]>.88)below=true
   continue
  }
  count++;h+=heights[k];l+=light[k];d+=deepness[k]
 }
 // Join shallow overflows at the common edge between two voxel layers.
 cornerLevel[i]=above&&h/count>.88?1:below&&h/count<.55?0:h/count
 cornerLight[i]=l/count
 cornerDepth[i]=d/count
}
function bilinear(a,i,u,v){
 return (a[i]*(1-u)+a[i+1]*u)*(1-v)+(a[i+64]*(1-u)+a[i+65]*u)*v
}
// Texture coordinates are affine because this is an orthographic camera.
// The same depth and picking buffers are used for liquid and solid faces.
let tiles=10
const texels=new Int32Array(400)
const clarityMask=new Float32Array(400)
const caustics=new Float32Array(400)
const refract=new Int32Array(400)
let sheet=false
// The Z buffer measures distance along the viewing ray. Attenuate colour
// along the entire water path instead of clipping the bed at a fixed depth.
function underGlass(p,z,c,sample){
 let old=buf[p],tag=id[p]
 if(sheet){
  // Where a stream hangs over the edge of the island, the background
  // is the sky gradient drawn underneath this transparent scene layer.
  if(!old)return (c&0xffffff)|((255*(1-.76*clarityMask[sample])|0)<<24)
  return mix(c,old,clarityMask[sample])
 }
 if(!old||tag<=0&&tag!==-1||tag>0&&wet(tag>>3))return c
 let dist=max(0,z-depth[p])
 const fish=tag===-1
 if(fish){
  // Fins remain below surface highlights and foam.
  return mix(c,shade(old,caustics[sample]),min(.91,1.15*view.clarity*clarityMask[sample])/(1+dist*.072))
 }
 let q=p+refract[sample]
 if(q!==p&&back[q]&&staticDepth[q]<z-.04&&abs(staticDepth[q]-depth[p])<1.6){
  old=back[q]
 }
 let vertical=dist*sa
 let optical=.65*vertical+.35*dist
 let scatter=1/(1+optical*.089)
 let clear=view.clarity*clarityMask[sample]*scatter
 // Red light is absorbed sooner, leaving pale jade shelves and a blue basin.
 let r=(old&255)*caustics[sample]/(1+optical*.40)
 let g=((old>>8)&255)*caustics[sample]/(1+optical*.039)
 let b=min(255,((old>>16)&255)*caustics[sample]*(1+.018*optical))
 return mix(c,rgb(r,g,b),min(.96,clear))
}

function waterTri(a,b,c,tag,flat){
 if(b[1]<a[1]){let tmp=a;a=b;b=tmp}
 if(c[1]<a[1]){let tmp=a;a=c;c=tmp}
 if(c[1]<b[1]){let tmp=b;b=c;c=tmp}
 let ax=a[0],ay=a[1],bx=b[0]-ax,by=b[1]-ay,cx=c[0]-ax,cy=c[1]-ay
 let det=bx*cy-cx*by
 if(abs(det)<.001)return
 let dz=((b[2]-a[2])*cy-(c[2]-a[2])*by)/det
 let du=((b[3]-a[3])*cy-(c[3]-a[3])*by)/det
 let dv=((b[4]-a[4])*cy-(c[4]-a[4])*by)/det
 let zy=((c[2]-a[2])*bx-(b[2]-a[2])*cx)/det
 let uy=((c[3]-a[3])*bx-(b[3]-a[3])*cx)/det
 let vy=((c[4]-a[4])*bx-(b[4]-a[4])*cx)/det
 for(let y=max(0,ceil(ay));y<min(h,ceil(c[1]));y++){
  let py=y-ay,left=ax+cx*py/cy,right=py<by?ax+bx*py/by:b[0]+(cx-bx)*(py-by)/(cy-by)
  if(left>right){let swap=left;left=right;right=swap}
  let x=max(0,ceil(left)),end=min(w,ceil(right)),p=y*w+x,px=x-ax
  let z=a[2]+px*dz+py*zy,u=a[3]+px*du+py*uy,v=a[4]+px*dv+py*vy
  for(;x<end;x++,p++,u+=du,v+=dv,z+=dz){
   if(z<depth[p])continue
   let sample=flat?0:min(tiles-1,max(0,u|0))+tiles*min(tiles-1,max(0,v|0))
   let c=texels[sample]
   if(!c)continue
   c=underGlass(p,z,c,sample)
   depth[p]=z;id[p]=tag;buf[p]=c
  }
 }
}
function patch(a,b,c,d,tag,flat=false){
 if(gpu)return gpu.liquid.sheet(a,b,c,d,tag,texels[0],clarityMask[0])
 a[3]=0;a[4]=0;b[3]=tiles;b[4]=0;c[3]=tiles;c[4]=tiles;d[3]=0;d[4]=tiles
 waterTri(a,b,c,tag,flat);waterTri(a,c,d,tag,flat)
}
function movement(x,z,y){
 let phase=x*.96+z*1.63+t*1.8
 return (.019*sin(phase)+.013*sin(2.4*x-.85*z-t*1.37))*(.4+.6*view.wind)
}
function surfaceVertex(i,x,y,z){
 return project(x,y+cornerLevel[i]+movement(x,z,y),z)
}
// Cache the reflected scene at four samples per block edge. The animated
// wave normals distort the lookup independently of lighting and depth.
const mirrors=new Map()
function reflection(X,Y,Z,bend,base){
 let px=floor((X+co*bend)*4),pz=floor((Z-si*bend)*4)
 let key=(Y<<18)+((px+160)<<9)+pz+160
 let ref=mirrors.get(key)
 if(ref===undefined){
  ref=trace((px+.5)*.25,Y,(pz+.5)*.25)
  if(mirrors.size<60000)mirrors.set(key,ref)
 }
 if(!ref)return mix(base,skyTint[view.sky],.06+.21*ca**4)
 let b=ref&31,r=ref>>5
 let c=b===9?orange:b===7?pink:leaf(b)?deep:palette[b]
 return mix(base,c,b===9?.68:(.26+.12*ca)*(1-r*.026))
}
function trace(X,Y,Z){
 let slope=ca/max(.28,sa)
 for(let r=1;r<=16;r++){
  let f=r*slope
  let b=get(floor(X-f*si),Y+r,floor(Z-f*co))
  if(solid(b))return (r<<5)+b
 }
 return 0
}
function surface(i,x,y,z,glitter){
 sheet=false
 let left=solid(blocks[i-1]),right=solid(blocks[i+1]),back=solid(blocks[i-64]),front=solid(blocks[i+64])
 let source=blocks[i]===19&&!dirs.some(d=>blocks[i+d]===19)
 const downstream=dirs.find(d=>falling[i+d]===d)
 if(gpu){
  const flags=left+2*right+4*back+8*front+16*source+32*(downstream===1?1:downstream===-1?2:downstream===64?3:downstream===-64?4:0)
  gpu.liquid.surface(x,y,z,i*8+2,flags,cornerLevel,cornerDepth,cornerLight,movement)
  if(hash(i)<.067)glitter.push([x+.5,y+heights[i]+.08,z+.5,hash(x,z)])
  return
 }
 const jets=[]
 for(let fall of falls){
  if(!fall.into||abs(fallBase(fall)-y-.6)>1)continue
  let X=fall.x+.5+fall.dx*.45-x,Z=fall.z+.5+fall.dz*.45-z
  if(abs(X-.5)<2&&abs(Z-.5)<2)jets.push([X,Z])
 }
 // Disturbances that intersect this tile, in world coordinates.
 let events=[]
 for(let e of rippleEvents){
  let r=(t-e[2])*4.1
  if(abs(Math.hypot(x+.5-e[0],z+.5-e[1])-r)<2)events.push(e)
 }
 const nearest=lights.filter(([X,Y,Z])=>abs(X-x)<5&&abs(Z-z)<5&&Y-y<7)
 let best=0,bx,bz
 for(let j=0;j<tiles;j++)for(let k=0;k<tiles;k++){
  let u=(k+.5)/tiles,v=(j+.5)/tiles,X=x+u,Z=z+v
  let depth=bilinear(cornerDepth,i,u,v),lit=bilinear(cornerLight,i,u,v)
  let a=X*co-Z*si,b=X*si+Z*co
  let wave=sin(a*1.37+b*4.82-t*1.78)+.61*sin(b*8.15+t*2.7+sin(a*1.95))+.39*sin(b*14.1-a*3.3-t*3.8)
  let bend=wave*.43+sin(b*3.22+a+t)*.3
  let base=depth<2?mix(shallows,lagoon,max(0,depth-1)):mix(lagoon,deepWater,min(1,(depth-2)*.34))
  let reflected=reflection(X,y,Z,bend,base)
  let caustic=abs(sin(X*3.1+sin(Z*3.5+t*.8))+cos(Z*3.25+sin(X*2.7-t*.85)))
  let shine=max(0,1-caustic*6)*.17
  let c=tone(reflected,lit*(1+.042*wave+shine))
  let edge=min(left?u:1,right?1-u:1,back?v:1,front?1-v:1)
  if(edge<.35)c=mix(c,tone(shallows,.96),.34*(1-edge/.35))
  let rim=0
  if(edge<.055+.045*wave)rim=.68
  if(downstream){
   const approach=downstream===1?u:downstream===-1?1-u:downstream===64?v:1-v
   const velocity=sin(approach*8-t*8+wave)
   c=mix(c,tone(drop,1),approach*approach*(.35+.08*velocity))
   rim=max(rim,max(0,velocity-.7)*approach)
  }
  for(let [jx,jz] of jets){
   let dist=sqrt((u-jx)**2+(v-jz)**2)
   rim=max(rim,min(.96,1.5-dist*1.62+wave*.25))
   if(dist>1&&dist<1.6)rim=max(rim,.36*(1-(dist-1)*1.6)*sin(dist*16-t*6))
  }
  for(let e of events){
   let age=t-e[2],dr=Math.hypot(X-e[0],Z-e[1])-age*4.1
   let f=max(0,1-age*.52)
   if(abs(dr)<.085||abs(dr+.58)<.055)rim=max(rim,(.57+.14*wave)*f)
   else if(dr<0&&dr>-.7)c=shade(c,1-.16*f)
  }
  if(source&&abs(Math.hypot(u-.5,v-.5)-(.13+.29*((t*.9+hash(i))%1)))<.065)rim=.43
  if(wave>1.51)rim=max(rim,min(.96,(wave-1.51)*2.25))
  let glow=0
  for(let [lx,ly,lz] of nearest){
   let dx=X-lx,dz=Z-lz,along=dx*si+dz*co,across=dx*co-dz*si+bend*.52
   let amount=max(0,1-abs(across)*1.6)*max(0,1-abs(along-1.4)*.35)
   if(amount){c=mix(c,orange,amount*(view.sky===0?.34:.9));glow=max(glow,amount)}
  }
  if(rim>0)c=mix(c,sheen[view.sky],rim)
  if(wave>best){best=wave;bx=X;bz=Z}
  let sample=k+j*tiles
  texels[sample]=c
  caustics[sample]=1+(.74*shine+.022*wave)*(view.sky===2?.34:lit)
  clarityMask[sample]=(1-.94*rim)*(1-.68*glow)*(.77+.24*sa)
  refract[sample]=round(S*.034*bend)+w*round(S*.027*wave)
 }
 if(best>1.88&&hash(i)<.18)glitter.push([bx,y+heights[i]+.08,bz,hash(x,z)])
 patch(surfaceVertex(i,x,y,z),surfaceVertex(i+1,x+1,y,z),
  surfaceVertex(i+65,x+1,y,z+1),surfaceVertex(i+64,x,y,z+1),i*8+2)
}
// Exposed sides of pools and isolated falling droplets.
function waterSide(i,x,y,z,n){
 const other=i+normals[n]
 if(solid(blocks[other])||pool(other)&&(!heights[other]||heights[i]))return
 if(falling[other]===normals[n])return
 const across=n%3===2,a=x+(n===0?1:0),b=z+(n===2?1:0)
 const A=a+(across?1:0),B=b+(across?0:1)
 const j=key(a,y,b),J=key(A,y,B)
 const lo=heights[other]?y+cornerLevel[j]+movement(a,b,y):y
 const low=heights[other]?y+cornerLevel[J]+movement(A,B,y):y
 const hi=heights[i]?y+cornerLevel[j]+movement(a,b,y):y+1
 const high=heights[i]?y+cornerLevel[J]+movement(A,B,y):y+1
 if(hi-lo<.001&&high-low<.001)return
 sheet=true
 const tint=tone(drop,across?.96:.81)
 if(gpu)return gpu.liquid.sheet([a,lo,b],[A,low,B],[A,high,B],[a,hi,b],i*8+n+1,mix(tint,tone(lagoon,.93),.23),view.clarity*.48)
 for(let m=0;m<tiles;m++){
  const c=mix(tint,tone(lagoon,.93),.48*(1-m/tiles))
  for(let k=0;k<tiles;k++){
   texels[m*tiles+k]=c
   clarityMask[m*tiles+k]=view.clarity*.48
  }
 }
 patch(project(a,lo,b),project(A,low,B),project(A,high,B),project(a,hi,b),i*8+n+1)
}

const riverBlue=col('138eb9'),riverMint=col('72e0e5')
function fallBase(f){
 if(f.into)return (f.into>>12)-1+level(f.into)
 return f.open?-.5:(f.base>>12)-1
}
// Ballistic sheets. The travel parameter is elapsed fall time, so height
// accelerates quadratically and a streak speeds up as it approaches the pool.
function cascade(f){
 const {x,y,z,dx,dz,top,base,dir}=f
 const a=x+(dx<0?1:0),b=z+(dz<0?1:0),tx=abs(dz),tz=abs(dx)
 const cross=tx+64*tz
 const start=key(a,y,b),end=start+cross
 const l=y+(cornerLevel[start]||heights[f.lip]||.6)+movement(a,b,y)
 const r=y+(cornerLevel[end]||heights[f.lip]||.6)+movement(a+tx,b+tz,y)
 const land=fallBase(f)
 const height=max(.3,(l+r)*.5-land)
 const seconds=sqrt(height/16)
 const strands=min(12,max(6,ceil(S*.22))),rows=min(49,max(19,ceil(height*6.8)))
 const tag=dx?(dx>0?1:4):(dz>0?3:6)
 const sideways=tx*x+tz*z
 const left=falling[top-cross]!==dir,right=falling[top+cross]!==dir
 const baseNoise=hash(a*dx,b*dz,dir)*19
 const hue=tone(riverBlue,.96),glow=tone(riverMint,1.08)
 const white=tone(foam,1)
 sheet=true
 function strip(u,q,backFace=false){
  const U=sideways+u,v=q*q
  const edge=(left&&u===0)?1:(right&&u===1)?-1:0
  const pinch=edge*(.024+.018*sin(t*5+U))*q
  const drift=.045*sin(3*U+t*3.1+q*7)+.035*sin(U*8-t*2+q*6)
  let distance=q*(.96+.48*(1-q)+drift)
  if(f.open)distance+=.28*v
  let Y=(l+(r-l)*u)*(1-v)+land*v
  if(f.open)Y+=q**5*(1.09*hash(round(U*strands),dir)+.26*sin(9*U+t*7))
  if(backFace){
   // The underside peels off the rock at the sill. The flow contracts
   // along its normal as gravity increases the speed of the stream.
   const lipDepth=(l-y)*(1-u)+(r-y)*u
   const thickness=lipDepth/sqrt(1+12*v)
   const slope=q*height*1.6
   const vertical=thickness/sqrt(1+slope*slope)
   Y-=vertical
   distance=max(0,distance-slope*vertical)
  }
  const X=a+tx*(u+pinch)+dx*distance,Z=b+tz*(u+pinch)+dz*distance
  return gpu?[X,Y,Z]:project(X,Y,Z)
 }
 // Join both rims to the underside so a side view shows the thickness
 // of the current, including the first curved section over the rock.
 const facing=si*tx+co*tz
 function flank(u){
  let f0=strip(u,0),b0=strip(u,0,true)
  const normal=tx?(u?1:4):(u?3:6)
  for(let m=1;m<=rows;m++){
   let q=m/rows,f1=strip(u,q),b1=strip(u,q,true)
   let i=top-min((top-base)/up,max(0,ceil(q*q*height-(l-y))))*up
   texels[0]=mix(hue,glow,.26+.16*sin(phaseFor(u,q)))
   clarityMask[0]=view.clarity*.36
   patch(f0,f1,b1,b0,i*8+normal,true)
   f0=f1;b0=b1
  }
 }
 function phaseFor(u,q){return (t-q*seconds)*14+sideways+u}
 if(facing<=0&&left)flank(0)
 if(facing>=0&&right)flank(1)
 let previous=[]
 for(let k=0;k<=strands;k++)previous.push(strip(k/strands,0))
 for(let m=0;m<rows;m++){
  const q=(m+.5)/rows,travel=q*seconds
  const next=[]
  for(let k=0;k<=strands;k++)next.push(strip(k/strands,(m+1)/rows))
  for(let k=0;k<strands;k++){
   const u=(k+.5)/strands,U=sideways+u
   const seed=hash(floor(U*strands),dir),phase=t-travel
   const bands=.5+.3*sin(U*5.2+baseNoise+phase*1.35)+.2*sin(U*12.6-phase*2.35)
   const shining=max(0,sin(phase*14.5+baseNoise+seed*11+sin(U*3.5+t*2)))**4
   const streak=max(0,sin(phase*29+U*2.6+seed*4.1))**5
   const edge=(left&&k===0||right&&k===strands-1)
   const crest=max(0,1-abs(q-.18)*8)
   const impact=f.open?0:max(0,1-(1-q)*height*4)
   const gleam=min(.96,.36*shining+.22*streak+.23*crest+.73*impact+(edge?.14:0))
   let c=mix(hue,glow,.24+.35*bands+.18*seed)
   texels[0]=mix(c,white,gleam)
   clarityMask[0]=(.19+.31*seed)*view.clarity*(1-gleam)*(.72+.28*bands)
   let i=top-min((top-base)/up,max(0,ceil(q*q*height-(l-y))))*up
   // Use a single material sample for this strip.
   patch(previous[k],previous[k+1],next[k+1],next[k],i*8+tag,true)
  }
  previous=next
 }
}
function mist(f){
 const {dx,dz,x,z,top}=f
 let land=fallBase(f)
 if(!f.into&&!f.open)return
 const count=f.open?22:14
 for(let k=0;k<count;k++){
  const s=hash(top,k),ph=(s+t*(1.32+hash(k,top)*.72))%1
  const r=hash(top,k,7)-.5
  const across=r*(.96+ph*.28),speed=.42+.59*hash(k,top,7)
  const u=(1-ph*.82)*(.068+.16*hash(k,top,5))
  const distance=f.open?.68+.35*ph:.44+speed*ph
  const X=x+.5+dx*distance+abs(dz)*across,Z=z+.5+dz*distance+abs(dx)*across
  const Y=f.open?land+1.12-ph*(2+ph):land+4*ph*(1-ph)*(.16+.48*hash(k,top,6))
  box(X-u*.5,Y,Z-u*.5,u,u*(f.open?1.8:1),u,k%3?foam:drop,-1)
 }
}

let liquidDirty=true
const cells=[],visibleWater=[],impacts=[]
export function waterChanged(){liquidDirty=true}
function prepareWater(){
 liquidDirty=false
 cells.length=visibleWater.length=impacts.length=0
 heights.fill(0)
 for(let i=up;i<waterEnd;i++)if(wet(i)){
  cells.push(i)
 }
 findSpills(cells)
 for(let i of cells){
  if(falling[i]||pool(i+up))continue
  let [x,y,z]=xyz(i),d=0
  while(d<6&&wet(i-d*up))d++
  heights[i]=level(i)
  deepness[i]=d
  light[i]=shadow(x,y,z)
 }
 for(let i of cells)if(heights[i]){
  sampleCorner(i);sampleCorner(i+1);sampleCorner(i+64);sampleCorner(i+65)
 }
 for(const f of falls)if(f.into)impacts.push([f.x+.5+f.dx*.45,fallBase(f),f.z+.5+f.dz*.45])
 for(const i of cells){
  if(falling[i])continue
  if(!heights[i]&&dirs.every(d=>solid(blocks[i+d])||pool(i+d)&&!heights[i+d]))continue
  visibleWater.push(i)
 }
}
function fluid(){
 let glitter=[]
 tiles=min(8,max(4,round(S*.23)))
 while(rippleEvents.length&&t-rippleEvents[0][2]>1.96)rippleEvents.shift()
 if(liquidDirty)prepareWater()
 fish()
 for(let i of visibleWater){
  let [x,y,z]=xyz(i)
  if(falling[i])continue
  let screenX=cx+S*(x*co-z*si),screenY=cy+S*((x*si+z*co)*sa-y*ca)
  if(screenX<-2*S||screenX>w+2*S||screenY<-2*S||screenY>h+2*S)continue
  if(heights[i])surface(i,x,y,z,glitter)
  waterSide(i,x,y,z,si>0?0:3)
  waterSide(i,x,y,z,co>0?2:5)
 }
 for(let fall of falls)cascade(fall)
 return glitter
}
const koi=[[-3,1,3.8,2.4,.4],[2,4,3.2,2,2],[4,-1,2.6,2.4,4],[-5,3,2.5,2.8,2.7],[-2,7,3,1,4.2]]
const pearl=col('fff6dd'),vermilion=col('ff5214'),saffron=col('ffb31e'),ink=col('2a3841')
const markings=[
 [pearl,vermilion,vermilion,pearl,vermilion,pearl,pearl],
 [vermilion,vermilion,pearl,ink,pearl,vermilion,pearl],
 [saffron,saffron,saffron,pearl,saffron,saffron,pearl],
 [pearl,pearl,vermilion,pearl,ink,pearl,pearl],
 [vermilion,vermilion,vermilion,vermilion,pearl,vermilion,pearl]
]
function pondSurface(x,z){
 let i=key(floor(x),6,floor(z))
 if(solid(blocks[i]))return null
 while(i>up&&!pool(i)&&!solid(blocks[i]))i-=up
 if(!pool(i))return null
 while(pool(i+up))i+=up
 if(solid(blocks[i+up])||(!pool(i-up)&&water[i]<.45))return null
 return (i>>12)-1+level(i)
}
function fish(){
 if(!pond)return
 koi.forEach(([x,z,r,q,phase],j)=>{
  const angle=phase+t*(.21+j*.024),p=x+cos(angle)*r,b=z+sin(angle)*q
  const surface=pondSurface(p,b)
  if(surface===null)return
  let bottom=key(floor(p),floor(surface-.01),floor(b))
  while(pool(bottom))bottom-=up
  const bed=bottom>>12,clearance=surface-bed
  if(clearance<.52||!solid(blocks[bottom]))return
  const size=[1.05,.94,1.08,.88,.95][j]
  const y=surface-min(clearance-.32,.82+.18*j+.26*sin(t*.71+j*5.4))
  const wave=t*(5.2+.22*j)+j*2
  // Follow the tangent of the swimming path, bending progressively toward the tail.
  let tx=-sin(angle)*r,tz=cos(angle)*q
  const speed=Math.hypot(tx,tz)
  tx/=speed;tz/=speed
  const body=(u,v,d,w,h,c)=>{
   let X=p+size*(tx*u-tz*v),Z=b+size*(tz*u+tx*v)
   let i=key(floor(X),floor(y+d),floor(Z))
   if(!pool(i)||solid(blocks[i]))return
   let width=w*size
   box(X-width/2,y+d*size-h*.5,Z-width/2,width,h,width,c,-2,1.02)
  }
  // Draw a shadow on the stepped bed under each body segment.
  for(let k=0;k<6;k++){
   let l=(.16-k*.28)*size,X=p+tx*l+.22,Z=b+tz*l-.13
   let i=key(floor(X),floor(y),floor(Z))
   while(pool(i))i-=up
   if(!solid(blocks[i]))continue
   let w=k===5?.27:.49
   face(X-w*.5,(i>>12)+.018,Z-w*.5,X+w*.5,(i>>12)+.018,Z+w*.5,1,tone(ink,.98),i*8+2)
  }
  for(let k=0;k<7;k++){
   let u=.24-.275*k,v=sin(wave-k*.59)*k*k*.0058
   let w=[.44,.58,.63,.54,.43,.36,.33][k]
   body(u,v,0,w,w*.7,markings[j][k])
  }
  for(let side of [-1,1]){
   body(.24,.192*side,.093,.092,.084,ink)
   body(-.39,(.361+.065*cos(wave))*side,-.053,.206,.068,j===2?saffron:pearl)
   body(-.53,.39*side,-.06,.14,.065,j===2?saffron:pearl)
   body(-1.62,.257*sin(wave-3.85)+.101*side,.02,.28,.118,markings[j][5])
   body(-1.82,.33*sin(wave-4.16)+.196*side,.02,.227,.088,pearl)
  }
 })
}
function life(){
 for(let fall of falls)mist(fall)
 for(let j=0;j<flowers.length*1.6;j++){
  let [X,Y,Z]=flowers[j%flowers.length],a=hash(j),life=(a+t*.081)%1
  let x=X+life*9+sin(t*1.2+j),z=Z+life*5+cos(t*1.4+j),y=Y-life*(Y-6)
  if(y<10){
   let surface=pondSurface(x,z)
   if(surface!==null)y=max(y,surface+.05)
   else if(y<7)continue
  }
  box(x,y,z,.22+.1*sin(t*3+j),.105,.22,a<.52?pink:palette[7],-1,1.18)
 }
}
function backdrop(){
 const sky=[['#97d2f6','#d3efff','#f4faff'],['#ed9f9e','#ffd5af','#fff1d8'],['#182552','#375287','#859cc7']][view.sky]
 let grad=ctx.createLinearGradient(0,0,0,h)
 sky.forEach((c,j)=>grad.addColorStop(j*.5,c))
 ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
 if(view.sky===2)for(let j=0;j<110;j++){
  ctx.fillStyle='rgba(255,251,201,'+(.55+.35*sin(t+j))+')'
  ctx.fillRect(hash(j)*w,hash(42,j)*h,unit*1.6,unit*1.6)
 }
 for(let [px,py,size,opacity] of [[.06,.22,1,.62],[.27,.14,.49,.5],[.81,.27,.87,.7],[1,.145,.69,.48],[.94,.52,1.35,.49],[.14,.47,.77,.53],[.01,.57,1.2,.53],[.72,.43,.58,.48],[.19,.67,.67,.55],[.79,.72,.84,.59]]){
  let s=size*min(w*.011,h*.018),x=px*w+sin(t*.038+py*24)*s*1.5,y=h*py
  ctx.globalAlpha=opacity*(view.sky===2?.22:1)
  let cloud=ctx.createLinearGradient(0,y-s*4,0,y+s)
  cloud.addColorStop(0,'#ffffff');cloud.addColorStop(.7,'#ffffff');cloud.addColorStop(1,'#ffffff55')
  ctx.fillStyle=cloud;ctx.beginPath()
  for(let [a,b,c,d] of [[-8,0,17,1],[-6,-1,12,1],[-4,-2,7,1],[-3,-3,4,1],[-2,-4,2,1],[2,-2,2,1],[10,0,2,.65],[-10,1,1.4,.54]])ctx.rect(x+a*s,y+b*s,c*s,d*s+.7)
  ctx.fill()
 }
 ctx.globalAlpha=1
 ctx.save();ctx.translate(w*.5,min(h*.84,h*.5+w*.42));ctx.scale(1,.17)
 let shade=ctx.createRadialGradient(0,0,0,0,0,min(w*.48,h*.56))
 shade.addColorStop(0,'#487cab45');shade.addColorStop(.5,'#5586ac20');shade.addColorStop(1,'#5488bb00')
 ctx.fillStyle=shade;ctx.fillRect(-w,-w,2*w,2*w);ctx.restore()
}
function glints(list){
 ctx.save()
 for(let [x,y,z,a] of list){
  let [u,v,d]=project(x,y,z),s=S*max(0,sin(a*231+t*2.7))**5*.24
  if(depth[round(v)*w+round(u)]>d+.13)continue
  ctx.fillStyle='#fff';ctx.fillRect(u-s,v-s*.16,2*s,.32*s);ctx.fillRect(u-.16*s,v-s,.32*s,2*s)
 }
 ctx.globalCompositeOperation='lighter'
 for(let [x,y,z] of lights){
  let [u,v,d]=project(x,y,z),s=S*(view.sky===0?2.4:4.7)
  if(depth[round(v)*w+round(u)]>d+1.6)continue
  let g=ctx.createRadialGradient(u,v,0,u,v,s)
  g.addColorStop(0,'#ffb32c99');g.addColorStop(.42,'#ff791430');g.addColorStop(1,'#ff7b1300')
  ctx.fillStyle=g;ctx.fillRect(u-s,v-s,2*s,2*s)
 }
 for(let j=0;j<(view.sky===2?110:52);j++){
  let [u,v,d]=project((hash(j)-.5)*55+sin(t*.76+j)*2,6+hash(j,3)*16+cos(j+t)*1.3,(hash(8,j)-.5)*44)
  if(depth[round(v)*w+round(u)]>d)continue
  let s=S*(.08+.085*sin(t*1.59+j))*1.28
  ctx.fillStyle='#ffdc75';ctx.fillRect(u-s/2,v-s/2,s,s)
  ctx.fillStyle='#ffcc4928';ctx.fillRect(u-s,v-s,s*2,s*2)
 }
 ctx.restore()
}
function outline(){
 if(!focus)return
 let [x,y,z,erase]=focus
 ctx.strokeStyle=erase?'#ff5256':'#fff';ctx.lineWidth=1.6*unit
 ctx.beginPath()
 for(let i=0;i<8;i++){
  let a=project(x+(i&1),y+((i>>1)&1),z+(i>>2))
  for(let j of [1,2,4])if(!(i&j)){
   let b=project(x+((i|j)&1),y+(((i|j)>>1)&1),z+((i|j)>>2))
   ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1])
  }
 }
 ctx.fillStyle=erase?'#ff6a6a55':'#ffffff53'
 ctx.stroke()
}
export function hover(a){focus=a}
function effects(glitter){
 const fx=gpu.fx
 fx.reset()
 for(let [x,y,z,a] of glitter){
  const [u,v,d]=project(x,y,z),s=S*max(0,sin(a*231+t*2.7))**5*.24
  if(s<.3)continue
  fx.sprite(u,v,s,s*.16,0xffffff,1,d+.13)
  fx.sprite(u,v,s*.16,s,0xffffff,1,d+.13)
 }
 for(let [x,y,z] of lights){
  const [u,v,d]=project(x,y,z),s=S*(view.sky===0?2.4:4.7)
  fx.sprite(u,v,s,s,0xff8826,-.38,d+1.6)
  fx.sprite(u,v,s*.5,s*.5,0xffbd3c,-.28,d+1.6)
 }
 for(let j=0;j<(view.sky===2?110:52);j++){
  const [u,v,d]=project((hash(j)-.5)*55+sin(t*.76+j)*2,6+hash(j,3)*16+cos(j+t)*1.3,(hash(8,j)-.5)*44)
  const s=S*(.08+.085*sin(t*3+j))*.64
  if(s<=0)continue
  fx.sprite(u,v,s,s,0xffdc75,.95,d)
  fx.sprite(u,v,s*2,s*2,0xffcc49,.15,d)
 }
 if(!focus)return
 const [x,y,z,erase]=focus
 for(let i=0;i<8;i++){
  const a=project(x+(i&1),y+((i>>1)&1),z+(i>>2))
  for(let j of [1,2,4])if(!(i&j)){
   const b=project(x+((i|j)&1),y+(((i|j)>>1)&1),z+((i|j)>>2))
   fx.line(a,b,unit*.85,erase?0xff191f:0xffffff)
  }
 }
}
function drawGPU(){
 if(device.gl.isContextLost())return
 if(!cache){
  batch=gpu.land;batch.reset()
  drawFaces(fixed,false);drawFaces(moving,true);bedDetails()
  const ref=palette.slice()
  ref[6]=ref[10]=deep;ref[7]=pink;ref[9]=orange
  gpu.cache(ref);cache='ready'
 }
 batch=gpu.live;batch.reset();gpu.liquid.reset()
 const glitter=fluid()
 details();life();effects(glitter)
 gpu.finish({w,h,S,cx,cy,co,si,ca,sa,t,view,sx,sz,shake},skyCanvas,backdrop,lights,impacts,rippleEvents)
}
export function render(time){
 t=time;co=cos(view.rot);si=sin(view.rot);ca=cos(view.angle);sa=sin(view.angle)
 let mobile=innerWidth<660,flat=innerHeight<550
 // At steeper angles a larger fraction of the ground footprint is visible.
 let steep=max(0,(sa-sin(.55))/(1-sin(.55)))
 S=min(w/(pond?(mobile?53:59):38),max(h*.56,h-unit*(flat?91:mobile?224:168))/(pond?44+steep*10:23+steep*9))*view.zoom
 cx=w*.5+view.panX*unit;cy=h*.5+(pond?8.915:1.82)*ca*S+view.panY*unit-unit*(flat?5:mobile?16:innerWidth<1040?18:31)
 if(gpu)return drawGPU()
 let state=[view.rot,view.angle,S,cx,cy,view.sky].join()
 backdrop()
 if(cache!==state){
  mirrors.clear();cache=state;buf.fill(0);depth.fill(-999);id.fill(0)
  drawFaces(fixed,false);bedDetails();staticDepth.set(depth);staticId.set(id);back.set(buf)
 }else{depth.set(staticDepth);id.set(staticId);buf.set(back)}
 drawFaces(moving,true)
 let glitter=fluid()
 details();life()
 out.putImageData(frame,0,0)
 ctx.drawImage(layer,0,0)
 glints(glitter)
 let haze=ctx.createRadialGradient(w*.34,h*.18,0,w*.34,h*.18,h*.6)
 haze.addColorStop(0,view.sky===2?'#b4ceff09':'#fffad821');haze.addColorStop(1,'#fffae000')
 ctx.fillStyle=haze;ctx.fillRect(0,0,w,h)
 outline()
}
