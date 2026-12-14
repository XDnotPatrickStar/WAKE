import assert from 'node:assert/strict'
import {boat,setMap,setSwell,setReverse,setRaceSeed,maps,sea,hitGate,aiInput,tickBoat,
  rank,contacts,islands,docks,resetBoat,gates} from '../src/sim.js'

const dt=.01,gas={turn:0,throttle:1,brake:0,slide:false}
setMap(3)
const rider=()=>Object.assign(boat(0),{z:125,y:sea(0,125,0),vz:-49,speed:49,throttle:1,passed:1,charge:0})
// Drive the same line twice, with only the slingshot cooldown changed.
// Even in the control run, the boat still reacts to physical wake pressure.
function pass({swell=0,gap=15,side=1,disabled=false,empty=false,crossing=false,change=false}={}){
 setSwell(swell)
 const lead=Object.assign(boat(1),{x:0,z:125-gap,vz:-50,speed:50,passed:1})
 const b=rider(),boats=[b,lead]
 if(disabled)b.slingCD=4
 const other=boat(2)
 let full=0,peak=0,cut=0
 for(let i=-150;i<=280;i++){
  const t=i*dt
  lead.z=125-gap-50*t
  if(!empty)lead.wake.add(lead,t)
  if(i<=0)continue
  if(change&&i%30===0)[lead.wake,other.wake]=[other.wake,lead.wake]
  if(hitGate(lead))lead.passed++
  if(crossing)b.heading=Math.PI/2
  const turn=i>=60&&i<82?side:i>=82&&i<102?-side:0
  tickBoat(b,boats,{...gas,turn},dt,t)
  if(hitGate(b))b.passed++
  if(!full&&b.draft===1)full=t
  if(!cut&&b.slingCount)cut=t
  peak=Math.max(peak,b.speed)
 }
 return {full,peak,cut,b}
}
for(const swell of [0,1,1.55]){
 const trial=pass({swell}),base=pass({swell,disabled:true})
 assert.equal(trial.full,.5)
 assert.ok(trial.cut>trial.full&&trial.b.slingSafe&&trial.b.slingCount===1)
 assert.ok(trial.peak>base.peak+3&&trial.b.z<base.b.z-2)
 console.log('Swell',swell,'cut at',trial.cut,'peak gain',((trial.peak-base.peak)*3.6).toFixed(2),'km/h')
}
assert.equal(pass({side:-1}).b.slingCount,1)
assert.equal(pass({side:0}).b.slingCount,0)
for(const spec of [{empty:true,swell:1.55},{change:true},{gap:90},{crossing:true}]){
 const r=pass(spec)
 assert.equal(r.full,0)
 assert.equal(r.cut,0)
}
// Isolate the first powered tick. In still water, the only difference is
// forward velocity. No vertical or transverse launch is applied.
setSwell(0)
const plain=rider(),cut=rider()
cut.cut=.3
for(const b of [plain,cut])tickBoat(b,[b],gas,dt,0)
assert.ok(cut.vz<plain.vz&&cut.sling>0)
assert.equal(cut.vx,plain.vx)
assert.equal(cut.vy,plain.vy)
assert.ok(cut.charge>=.12)
tickBoat(cut,[cut],{...gas,brake:1},dt,dt)
assert.equal(cut.sling,0)
resetBoat(cut,false,.2)
assert.ok(!cut.draft&&!cut.cut&&!cut.sling&&cut.slingCD>0&&cut.slingCount===1)
function blocked(state={}){
 const b=Object.assign(rider(),state,{cut:.005})
 tickBoat(b,[b],gas,dt,0)
 assert.ok(!b.slingSafe&&b.sling===0&&b.charge>=.12)
}
blocked({air:1})
blocked({yaw:1})
blocked({x:11,z:64}) // projected gate post
blocked({x:180,z:-710}) // near the outer boundary
blocked({passed:3,z:-169}) // city hairpin
islands.push({x:0,z:95,r:6})
blocked()
islands.pop()
docks.push({x:0,z:95,angle:Math.PI*.5,length:15,width:4})
blocked()
docks.pop()

// Off-route riders remain ordered by gate count, then by distance. A reset
// cannot improve the player's rank while the recovery clock is running.
const off=Object.assign(boat(0),{storm:true,passed:3,x:gates[3].x+350})
const far=Object.assign(boat(1),{storm:true,passed:3,x:off.x+20,z:off.z})
assert.ok(rank(off)>rank(far))
assert.ok(rank(far)>rank({...far,passed:2,x:gates[2].x,z:gates[2].z}))
const before=off.recoveryLimit=rank(off)
resetBoat(off,false,0)
assert.equal(rank(off),before)
off.recoveryLimit=undefined
assert.ok(rank(off)>before)

// Full option runs 210 s on all grids at every skill level. The shorter
// smoke test checks the start, weather ramp and first elimination.
const full=process.argv.includes('full')
let attempts=0,recoveries=0,starts=0
for(const id of maps.keys()){
 setMap(id)
 for(const reverse of [false,true])for(const classic of [false,true])for(const level of full?[0,1,2]:[1]){
  setReverse(reverse);setSwell(1);setRaceSeed(100+level)
  let boats=Array.from({length:8},(_,i)=>Object.assign(boat(i,true,classic),{storm:true}))
  starts+=boats.length
  assert.equal(new Set(boats.map(b=>b.x+'/'+b.z)).size,8)
  for(let j=1;j<=(full?21000:3600);j++){
   const t=j*dt+3.13
   setSwell(1+.55*Math.min(1,t/(full?60:30)))
   for(const b of boats){
    const before=b.wake,n=b.slingCount
    tickBoat(b,boats,aiInput(b,boats,level),dt,t)
    if(b.wake!==before)recoveries++
    if(b.slingCount>n)attempts++
    if(hitGate(b))b.passed++
    assert.ok(Number.isFinite(b.x+b.y+b.z+b.speed+b.draft))
   }
   contacts(boats)
   for(const b of boats)b.wake.add(b,t)
   if(j%3000===0){
    assert.ok(boats.every(b=>b.passed>0))
    const last=boats.reduce((a,b)=>rank(a)>rank(b)?b:a)
    boats=boats.filter(b=>b!==last)
   }
  }
  assert.equal(boats.length,full?1:7)
  assert.ok(boats.every(b=>b.passed>(full?24:3)))
 }
}
assert.ok(attempts>0)
console.log('WAKE PASS PASSED',{starts,attempts,recoveries})
