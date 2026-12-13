import assert from 'node:assert/strict'
import {Scene} from 'three'
import {Items,ITEMS} from '../src/items.js'
import {boat,tickBoat,aiInput,contacts,hitGate,gates,N,setMap,setReverse,setRaceSeed,maps} from '../src/sim.js'

const messages=[]
const items=new Items(new Scene(),(kind,text)=>messages.push([kind,text]))
const player=boat(0),other=boat(1)
items.reset([player,other],1,1234)
function step(n,use=false){
 for(let i=0;i<n;i++)items.step(.01,i*.01,use&&i===0)
 items.draw(n*.01)
}
const [box]=items.boxes
Object.assign(player,{passed:1,x:box.x,z:box.z})
step(1)
assert.ok(ITEMS[player.item])
assert.ok(box.cd>0)
player.item='drive';player.charge=0;player.throttle=1
step(10,true)
assert.equal(player.charge,1)
assert.ok(player.vz<0&&player.overdrive>0)
step(300)
assert.equal(player.overdrive,0)
assert.equal(player.pickups,1,'remaining in the pickup cannot farm items')
Object.assign(other,{x:box.x,z:box.z-14,item:'surge',react:0})
step(1)
assert.equal(player.warning,'surge')
player.item='shield'
step(125,true)
assert.equal(player.blocks,1)
assert.equal(player.slow,0)
step(300)
Object.assign(other,{z:box.z-4,item:'vortex'})
items.use(other)
step(1)
assert.ok(player.slow>0)
assert.equal(other.hits,1)
other.item='surge'
items.use(other)
step(120)
assert.equal(other.hits,1,'immunity after a hit')
step(220)
other.item='vortex'
items.use(other)
step(1)
assert.equal(other.hits,2)
player.item='shield'
step(1,true)
assert.equal(player.slow,0)
assert.equal(player.uses,3)
player.item='surge'
step(100,true)
assert.equal(player.hits,1)
assert.ok(['warn','get','block','hit','use','score'].every(k=>messages.some(([kind])=>kind===k)))
items.reset([player,other],1,1234)
Object.assign(player,{x:2,z:134,heading:0,passed:0,item:'vortex'})
Object.assign(other,{x:0,z:174,heading:0,speed:42,vz:-42,passed:0})
step(1,true)
assert.equal(other.dodge,-1)
assert.equal(other.warning,'vortex')
other.item='shield';other.held=.7
step(1)
assert.equal(other.shield,4)
assert.equal(other.dodge,0)
items.reset()
items.draw(0)
assert.equal(items.fx.visible,false)
console.log('Pickup exclusivity, drive, warning, shield block, slow immunity and cleanse OK')

const results=[],seen=new Set()
for(const id of maps.keys())for(const reverse of [false,true]){
 setMap(id);setReverse(reverse)
 for(const level of [0,1,2]){
  const seed=(id+1)*991+level*13+Number(reverse)
  setRaceSeed(seed)
  const boats=Array.from({length:6},(_,i)=>boat(i))
  items.reset(boats,level,seed)
  let recoveries=0
  for(let j=1;j<=25000;j++){
   const t=j*.01+3.13
   items.step(.01,t,boats[0].held>.68)
   for(const b of boats){
    if(b.item)seen.add(b.item)
    const c=aiInput(b,boats,level),wake=b.wake
    tickBoat(b,boats,c,.01,t)
    if(!b.finish&&wake!==b.wake)recoveries++
    if(hitGate(b)){
     const g=gates[b.passed%N]
     if(Math.abs((b.x-g.x)*g.rx+(b.z-g.z)*g.rz)<g.w*.32&&b.speed>28)b.charge=Math.min(1,b.charge+.08)
     if(++b.passed===2*N+1)b.finish=+(j*.01).toFixed(2)
    }
   }
   contacts(boats)
   for(const b of boats)b.wake.add(b,t)
   if(j%70===0){
    items.draw(t)
    const geometry=items.fx.children[0].geometry
    const n=geometry.drawRange.count
    assert.ok(n<geometry.attributes.position.count)
    assert.ok(geometry.attributes.position.array.subarray(0,3*n).every(Number.isFinite))
   }
   if(boats.every(b=>b.finish))break
  }
  const sum=k=>boats.reduce((s,b)=>s+b[k],0)
  results.push({id,reverse,level,first:Math.min(...boats.map(b=>b.finish)),last:Math.max(...boats.map(b=>b.finish)),recoveries,
   picked:sum('pickups'),player:boats[0].pickups,uses:sum('uses'),hits:sum('hits'),blocks:sum('blocks')})
  assert.ok(boats.every(b=>b.finish),JSON.stringify(results.at(-1)))
  assert.ok(sum('uses')>12)
 }
}
assert.deepEqual([...seen].sort(),Object.keys(ITEMS).sort())
console.table(results)
