import {water,blocks,up,solid,dirs,xyz} from './world.js'

// A chain of falling cells between two supported surfaces represents one
// sheet of water. Its original cell indices remain usable for picking.
export const falling=new Int8Array(water.length)
export const falls=[]
export const wet=i=>water[i]>.018
export const pool=i=>wet(i)&&!falling[i]

export function findSpills(cells){
 falling.fill(0)
 falls.length=0
 for(const top of cells){
  if(wet(top+up)||!wet(top-up)||water[top-up]>.91)continue
  let dir=0, head=0
  for(const d of dirs){
   const lip=top-d
   if(!wet(lip)||!solid(blocks[lip-up])||water[lip]<=head)continue
   dir=d;head=water[lip]
  }
  if(!dir)continue
  let base=top
  while(wet(base-up)&&!solid(blocks[base-up])&&water[base-up]<.92){
   if(solid(blocks[base-2*up]))break
   // Join the adjacent reservoir even if it is only partially full.
   if(wet(base-up+dir)&&water[base-up+dir]>.26&&
      (solid(blocks[base-2*up+dir])||water[base-2*up+dir]>.85))break
   base-=up
  }
  if(top===base)continue
  const [x,y,z]=xyz(top),dx=Math.abs(dir)===1?dir:0,dz=dx?0:dir/64
  for(let i=top;i>=base;i-=up)falling[i]=dir
  const firstDry=base-up
  falls.push({top,base,dir,dx,dz,x,y,z,lip:top-dir,
   into:wet(firstDry)?firstDry:0,open:base<2*up})
 }
}
