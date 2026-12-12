import {terrainVert,terrainFrag,fullVert,sceneFrag,waterVert,waterFrag,fxVert,fxFrag} from './shaders.js'
import {blocks} from './world.js'

// One layout for all batches. Each vertex stores position/tag and four
// parameters for its shader. Indices are shared across the batches.
class Mesh {
 constructor(gl){
  this.buffer=gl.createBuffer()
  this.data=new Float32Array(32768)
  this.count=0
  this.capacity=0
 }
 reset(){this.count=0}
 reserve(){
  if(this.count+32>this.data.length){
   const next=new Float32Array(this.data.length*2)
   next.set(this.data);this.data=next
  }
 }
 vertex(x,y,z,tag,r,g,b,a){
  const v=this.data,i=this.count
  v[i]=x;v[i+1]=y;v[i+2]=z;v[i+3]=tag
  v[i+4]=r;v[i+5]=g;v[i+6]=b;v[i+7]=a
  this.count+=8
 }
 face(x,y,z,X,Y,Z,k,c,tag,ao,moving){
  this.reserve()
  const r=(c&255)/255,g=((c>>8)&255)/255,b=((c>>16)&255)/255
  const a=ao?ao[0]:1,d=ao?ao[1]:1,e=ao?ao[2]:1,f=ao?ao[3]:1
  const m=moving?1:0
  this.vertex(x,y,z,tag,r*a,g*a,b*a,m)
  this.vertex(k===0?x:X,k===0?Y:y,z,tag,r*d,g*d,b*d,m)
  this.vertex(X,Y,Z,tag,r*e,g*e,b*e,m)
  this.vertex(x,k===0?y:Y,k===2?z:Z,tag,r*f,g*f,b*f,m)
 }
 surface(x,y,z,tag,flags,height,depth,light,offset){
  this.reserve()
  for(let k=0;k<4;k++){
   let X=x+Number(k===1||k===2),Z=z+Number(k>=2),j=(tag>>3)+(X-x)+64*(Z-z)
   this.vertex(X,y+height[j]+offset(X,Z,y),Z,tag,depth[j],light[j],flags,0)
  }
 }
 sheet(a,b,c,d,tag,tint,mask){
  this.reserve()
  const r=(tint&255)/255,g=((tint>>8)&255)/255,bl=((tint>>16)&255)/255,f=-1-mask
  this.vertex(a[0],a[1],a[2],tag,r,g,bl,f)
  this.vertex(b[0],b[1],b[2],tag,r,g,bl,f)
  this.vertex(c[0],c[1],c[2],tag,r,g,bl,f)
  this.vertex(d[0],d[1],d[2],tag,r,g,bl,f)
 }
 sprite(x,y,w,h,rgb,opacity,z=-150){
  this.reserve()
  this.vertex(x-w,y-h,-1,-1,rgb,opacity,z,w)
  this.vertex(x+w,y-h, 1,-1,rgb,opacity,z,w)
  this.vertex(x+w,y+h, 1, 1,rgb,opacity,z,w)
  this.vertex(x-w,y+h,-1, 1,rgb,opacity,z,w)
 }
 line(a,b,width,c){
  const dx=b[0]-a[0],dy=b[1]-a[1],s=width/Math.max(.001,Math.hypot(dx,dy))
  this.reserve()
  for(let k=0;k<4;k++){
   const p=k===0||k===3?a:b,u=k<2?s:-s
   this.vertex(p[0]-dy*u,p[1]+dx*u,0,0,c,1,-150,0)
  }
 }
}

// Pick the submitted triangles on the CPU. Reading a pixel from WebGL on
// every pointer move would force the GPU and CPU to wait for each other.
function hit(meshes,cam,x,y,sway){
 if(!cam)return 0
 const {co,si,ca,sa,cx,cy,S}=cam
 const u=(x-cx)/S,v=(y-cy)/S
 let best=-Infinity,tag=0
 const screen=new Float64Array(12)
 for(const mesh of meshes){
  const a=mesh.data
  for(let j=0;j<mesh.count;j+=32){
   const id=a[j+3]
   if(id<=0||Math.abs(a[j]*co-a[j+2]*si-u)>3)continue
   const windy=mesh===meshes[0]&&a[j+7]===1
   let near=-Infinity
   for(let k=0;k<4;k++){
    const i=j+k*8,Y=a[i+1],Z=a[i+2],X=a[i]+(windy?sway(a[i],Y,Z):0)
    const d=X*si+Z*co,depth=d*ca+Y*sa
    screen[k*3]=X*co-Z*si-u
    screen[k*3+1]=d*sa-Y*ca-v
    screen[k*3+2]=depth
    near=Math.max(near,depth)
   }
   if(near<best)continue
   for(let k=3;k<=6;k+=3){
    const ax=screen[0],ay=screen[1],bx=screen[k],by=screen[k+1],dx=screen[k+3],dy=screen[k+4]
    const A=bx*dy-by*dx,B=dx*ay-dy*ax,C=ax*by-ay*bx
    if(Math.min(A,B,C)<0&&Math.max(A,B,C)>0||Math.abs(A+B+C)<1e-10)continue
    const z=(A*screen[2]+B*screen[k+2]+C*screen[k+5])/(A+B+C)
    if(z>=best){best=z;tag=id}
   }
  }
 }
 return tag
}

function setup(gl){
 function program(vertex,fragment){
  const p=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,src);gl.compileShader(shader)
   gl.attachShader(p,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
   const errors=gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join(' ')
   throw Error(errors+' '+gl.getProgramInfoLog(p))
  }
  const u={}
  for(const name of ['screen','basis','scale','sky','clock','shake','wind','clarity','image','zMap','background','grid','palette','lamps','impacts','ripples','lampCount','impactCount','rippleCount']){
   u[name]=gl.getUniformLocation(p,name)
  }
  gl.useProgram(p)
  for(const [k,name] of ['image','zMap','background','grid'].entries())if(u[name]!=null)gl.uniform1i(u[name],k)
  return {p,u}
 }
 const terrain=program(terrainVert,terrainFrag),scene=program(fullVert,sceneFrag)
 const pond=program(waterVert,waterFrag),overlay=program(fxVert,fxFrag)
 const land=new Mesh(gl),live=new Mesh(gl),liquid=new Mesh(gl),fx=new Mesh(gl)
 const indices=gl.createBuffer()
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
 let maxQuads=0
 function upload(mesh,once=false){
  if(mesh.count>maxQuads*32){
   maxQuads=2**Math.ceil(Math.log2(mesh.count/32))
   const ix=new Uint32Array(6*maxQuads)
   for(let i=0,k=0;i<maxQuads*4;i+=4){
    ix[k++]=i;ix[k++]=i+1;ix[k++]=i+2;ix[k++]=i;ix[k++]=i+2;ix[k++]=i+3
   }
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW)
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer)
  if(mesh.count>mesh.capacity){
   mesh.capacity=mesh.data.length
   gl.bufferData(gl.ARRAY_BUFFER,mesh.capacity*4,once?gl.STATIC_DRAW:gl.DYNAMIC_DRAW)
  }
  if(mesh.count)gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.data,0,mesh.count)
 }
 function draw(mesh,once=false){
  if(!mesh.count)return
  if(!once)upload(mesh)
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer)
  gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0);gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,16)
  gl.drawElements(gl.TRIANGLES,mesh.count/32*6,gl.UNSIGNED_INT,0)
 }
 function texture(unit,filter=gl.NEAREST,target=gl.TEXTURE_2D){
  const tex=gl.createTexture()
  gl.activeTexture(gl.TEXTURE0+unit)
  gl.bindTexture(target,tex)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter)
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  return tex
 }
 const fb=gl.createFramebuffer(),two=gl.TEXTURE_2D
 const colour=texture(0),depth=texture(1)
 texture(2,gl.LINEAR)
 texture(3,gl.NEAREST,gl.TEXTURE_3D)
 gl.texStorage3D(gl.TEXTURE_3D,1,gl.R8UI,64,64,48)
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,two,colour,0)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,two,depth,0)
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 let cam,sky=-1
 function resize(w,h){
  sky=-1
  gl.viewport(0,0,w,h)
  gl.activeTexture(gl.TEXTURE0)
  gl.texImage2D(two,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.activeTexture(gl.TEXTURE1)
  gl.texImage2D(two,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
 }
 function cache(palette){
  upload(land,true)
  gl.activeTexture(gl.TEXTURE3)
  gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,64,64,48,gl.RED_INTEGER,gl.UNSIGNED_BYTE,blocks)
  gl.useProgram(pond.p)
  gl.uniform3fv(pond.u.palette,new Float32Array(palette.flatMap(c=>[(c&255)/255,((c>>8)&255)/255,((c>>16)&255)/255])))
 }
 function use(prog){
  const {w,h,cx,cy,co,si,ca,sa,S,t,view,sx,sz,shake}=cam,u=prog.u
  gl.useProgram(prog.p)
  gl.uniform4f(u.screen,w,h,cx,cy)
  if(u.basis!=null)gl.uniform4f(u.basis,co,si,ca,sa)
  if(u.scale!=null)gl.uniform1f(u.scale,S)
  if(u.sky!=null)gl.uniform1i(u.sky,view.sky)
  if(u.clock!=null)gl.uniform1f(u.clock,t)
  if(u.shake!=null)gl.uniform3f(u.shake,sx,sz,shake)
  if(u.wind!=null)gl.uniform1f(u.wind,view.wind)
  if(u.clarity!=null)gl.uniform1f(u.clarity,view.clarity)
 }
 const triples=new Float32Array(72)
 function positions(name,list,limit){
  const n=Math.min(limit,list.length),u=pond.u
  gl.uniform1i(u[name+'Count'],n)
  for(let i=0;i<n;i++)triples.set(list[i],i*3)
  if(n)gl.uniform3fv(u[name+'s'],triples,0,n*3)
 }
 function finish(state,skyCanvas,backdrop,lights,impacts,events){
  cam=state
  if(sky!==cam.view.sky){
   sky=cam.view.sky;backdrop()
   gl.activeTexture(gl.TEXTURE2)
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
   gl.texImage2D(two,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,skyCanvas)
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
  }
  gl.disable(gl.BLEND)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  use(terrain);draw(land,true);draw(live)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.disable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT)
  use(scene)
  gl.disableVertexAttribArray(0);gl.disableVertexAttribArray(1)
  gl.drawArrays(gl.TRIANGLES,0,3)
  if(liquid.count){
   gl.enable(gl.DEPTH_TEST)
   use(pond)
   positions('lamp',lights,16);positions('impact',impacts,24);positions('ripple',events,6)
   draw(liquid)
   gl.disable(gl.DEPTH_TEST)
  }
  use(overlay)
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE)
  draw(fx)
 }
 return {land,live,liquid,fx,resize,cache,finish,
  pick:(x,y,sway)=>hit([land,live,liquid],cam,x,y,sway)}
}

// Probe on a detached canvas so a failed context or shader compilation
// leaves the editor free to initialise its 2D fallback.
export function startGPU(original){
 const canvas=original.cloneNode(false)
 try{
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,stencil:false})
  if(!gl)return null
  const renderer=setup(gl)
  original.replaceWith(canvas)
  canvas.addEventListener('webglcontextlost',event=>event.preventDefault())
  return {canvas,gl,renderer,restore:()=>setup(gl)}
 }catch(e){console.warn('Ripple GPU setup failed',e);return null}
}
