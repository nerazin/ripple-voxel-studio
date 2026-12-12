import assert from 'node:assert/strict'
import {generate,reset,key,step,water,blocks,write,snapshot,restore,up} from './src/world.js'
import {findSpills,falls,falling,wet,pool} from './src/spill.js'
function classify(){
 const cells=[]
 for(let i=up;i<water.length-up;i++)if(wet(i))cells.push(i)
 findSpills(cells)
 return falls.filter(f=>f.open).length
}
// The direction and extent of a sheet must follow the actual feeding lip,
// including when the user builds a waterfall facing a different way.
for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
 reset(false)
 write(key(0,5,0),3)
 write(key(0,6,0),8)
 for(let y=0;y<=6;y++)water[key(dx,y,dz)]=.21
 assert.equal(classify(),1)
 assert.equal(falls[0].dir,dx+64*dz)
 assert.equal(falls[0].base,key(dx,0,dz))
 assert.ok(pool(key(0,6,0)))
 assert.equal(falling[key(dx,4,dz)],dx+64*dz)
 write(key(0,6,0),0)
 assert.equal(classify(),0)
 assert.equal(falling[key(dx,4,dz)],0)
}
const advance=n=>{while(n--)step()}
generate()
advance(800)
const flow=water[key(-6,13,-9)]
for(let n=0;n<24;n++){
 step()
 assert.equal(classify(),4,'Four columns drain off the island')
 assert.equal(falls.length,12,'Two tiers and one outlet')
 for(const f of falls)if(!f.open)assert.ok(pool(f.into),'Each tier lands in a pool')
 for(let x=-7;x<=-4;x++){
  assert.ok(water[key(x,11,-8)]<.018,'No extra layer flickering over the middle shelf')
  assert.ok(Math.abs(water[key(x,13,-9)]-flow)<.01,'Stable flow across the lip')
 }
}
const demo=snapshot()
assert.ok(water[key(0,6,0)]>.55)
assert.ok(water[key(0,2,18)]>.05)
assert.ok(water[key(0,7,0)]<.02)
for(let x=-2;x<=1;x++)write(key(x,6,16),3)
advance(45)
assert.equal(classify(),0,'No lingering outlet sheet or spray after damming')
assert.ok(water[key(0,2,18)]<.02,'Dam stops the outflow')
write(key(0,6,16),0)
advance(30)
assert.ok(classify()>0,'Outlet waterfall returns when the dam is breached')
assert.ok(water[key(0,2,18)]>.02,'Water flows through a breach')
generate(false)
write(key(0,4,0),8)
advance(50)
assert.ok(water.filter(w=>w>.018).length>3)
assert.ok(Math.abs(water.reduce((v,x)=>v+x,0)-1)<1e-4)
const i=key(4,3,4)
write(i+up*2,4)
advance(4)
assert.equal(blocks[i],4)
write(i+up,14)
write(i,0)
advance(1)
assert.equal(blocks[i+up],0)
write(i,19)
advance(5)
assert.equal(water[i],1)
assert.ok(water[i+1]>.01)
restore(JSON.parse(JSON.stringify(demo)))
assert.deepEqual(snapshot(),demo)
assert.throws(()=>restore({format:'Ripple1',cells:[-5,1,0]}))
// A previously dry scene can gain water above the old simulation bounds.
generate(false)
advance(3)
const high=key(0,44,0)
write(high,8)
step()
assert.equal(water[high-up],1)
assert.equal(water[high],0)
write(high,4)
step()
assert.equal(blocks[high-up],4)
assert.equal(water[high-up],0)
assert.ok(water[high+1]>.2,'Water displaced by sand spreads in the upper layer')
assert.ok(Math.abs(water.reduce((v,x)=>v+x,0)-1)<1e-4)
console.log('Pond, waterfall direction and stability, dam, water volume, gravity, plant support, spring and file tests passed.')
