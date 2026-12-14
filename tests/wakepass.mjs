import assert from 'node:assert/strict'
import {tuning} from '../src/tuning.js'
import {boat,setMap,setSwell,setReverse,setRaceSeed,maps,sea,hitGate,aiInput,tickBoat,
  rank,contacts,islands,docks,resetBoat,gates} from '../src/sim.js'

const dt=.01,gas={turn:0,throttle:1,brake:0,slide:false}
setMap(3)
// Hold only W down Night City's straight. Marking the lead as finished
// disables its draft bonus but leaves the same physical wake in the water.
function chase({swell=0,gap=35,offset=0,classic=false,boost=false,charge=boost ? .75 : 0,
                control=false,empty=false,duplicate=false,crossing=false}={}){
 setSwell(swell)
 const speed=classic?33:49
 const b=Object.assign(boat(0,true,classic),{z:125,y:sea(0,125,0),vz:-speed,speed,throttle:1,passed:1,charge})
 const lead=Object.assign(boat(1),{x:offset,z:125-gap,vz:-50,speed:50,passed:1,finish:control?1:0})
 const boats=[b,lead],input={...gas,boost}
 if(duplicate)boats.push({...lead,id:2})
 function trail(t){
  lead.z=125-gap-50*t
  if(!empty)lead.wake.add(lead,t)
 }
 for(let i=-180;i<=0;i++)trail(i*dt)
 if(crossing){b.heading=Math.PI/2;b.vx=speed;b.vz=0}
 let n=0
 function step(control=input){
  const t=++n*dt
  tickBoat(b,boats,control,dt,t)
  if(hitGate(b))b.passed++
  trail(t)
  if(hitGate(lead))lead.passed++
 }
 return {b,boats,step}
}
function run(spec={},steps=175){
 const session=chase(spec),{b,step}=session
 let first=0,powered=0
 for(let i=1;i<=steps;i++){
  step()
  if(b.draftPush>0){if(!first)first=i*dt;powered++}
  assert.ok(b.draft>=0&&b.draft<=1&&b.charge>=0&&b.charge<=1)
 }
 return {...session,first,powered}
}
for(const spec of [{},{swell:1},{swell:1.55},{classic:true,gap:26},{boost:true}]){
 const trial=run(spec),base=run({...spec,control:true})
 const {b,first,powered}=trial,gain=(b.speed-base.b.speed)*3.6,energy=(b.charge-base.b.charge)*100
 console.log('Straight',spec,'first push',first,'s, powered ticks',powered,
  'speed gain',gain.toFixed(2),'km/h, charge difference',energy.toFixed(2),'points')
 assert.equal(base.b.draftTime,0)
 assert.equal(base.b.draftEnergy,0)
 assert.ok(first>0&&first<=.05,'draft should begin promptly without steering')
 assert.ok(powered>75&&b.draftTime>1,'a full straight should provide sustained assistance')
 assert.ok(gain>3&&b.z<base.b.z-1,'the follower must actually gain ground')
 if(b.classic)assert.equal(b.draftEnergy,0)
 else assert.ok(energy>5&&b.draftEnergy>.05,'draft should also help when using boost')
}
// Nearby wake edges count. A crossing rider, a stale trail or plain waves do not.
for(const offset of [-2,2])assert.ok(run({offset,gap:26},60).first>0)
for(const spec of [{empty:true,swell:1.55},{offset:10},{gap:95},{crossing:true}]){
 const {b,first}=run(spec,60)
 assert.equal(first,0)
 assert.equal(b.draftTime,0)
 assert.equal(b.draftEnergy,0)
}
// With coincident trails, the same slipstream must never stack. This part of
// the straight is flat between the two crests, even with both trails present.
const single=run({},30).b,double=run({duplicate:true},30).b
assert.ok(single.draftPush>0&&single.draftEnergy>0)
for(const field of ['draft','draftPush','draftEnergy','draftTime'])assert.equal(single[field],double[field])
const fullTank=run({charge:1},30).b
assert.ok(fullTank.draftPush>0&&fullTank.draftEnergy===0&&fullTank.charge===1)

// At full strength, ordinary propulsion harvests energy and a running
// jet refunds 45% of that nozzle's real burn. Boost must still cost energy.
const steady=run({},45)
assert.equal(steady.b.draft,1)
const energy=steady.b.draftEnergy
steady.step()
assert.ok(Math.abs(steady.b.draftEnergy-energy-.22*dt)<1e-8)
for(const nozzle of [0,1,2]){
 const {b,step}=run({boost:true},45)
 b.tune=tuning({nozzle})
 const {charge,draftEnergy}=b,burn=.29*b.tune.burn*dt
 step()
 assert.ok(Math.abs(charge-b.charge-burn*.55)<1e-8)
 assert.ok(Math.abs(b.draftEnergy-draftEnergy-burn*.45)<1e-8)
}
// At closing distance a stern blocks residual thrust even when the lead
// skips over a wave and its wake loses power. Keep both passing lanes open.
for(const [offset,air] of [[0,0],[0,1],[-3,0],[3,0]]){
 const chase=run({gap:8,boost:true,offset},66)
 const [follower,leader]=chase.boats
 assert.ok(follower.draftPush>0)
 leader.air=air
 let checks=0
 for(let i=0;i<25;i++){
  const gap=follower.z-leader.z
  chase.step()
  if(gap<4&&gap>3.2){
   assert.ok(follower.draft>0)
   if(air)assert.ok(follower.draftLost>0)
   if(offset)assert.ok(follower.draftPush>0)
   else assert.equal(follower.draftPush,0)
   checks++
  }
 }
 assert.ok(checks>0,'must catch up with a live draft')
}

// On still water the extra force must be longitudinal. Test the exact tick
// when the nose starts accelerating, before wave pressure changes the path.
const aided=chase({gap:55}),plain=chase({gap:55,control:true})
for(let n=0;n<40&&!aided.b.draftPush;n++){aided.step();plain.step()}
assert.ok(aided.b.draftPush>0&&aided.b.vz<plain.b.vz)
assert.equal(aided.b.vx,plain.b.vx)
assert.equal(aided.b.vy,plain.b.vy)
function blocked(state={},input=gas,geometry,fixture){
 const {b,step}=run({},25),energy=b.draftEnergy
 assert.ok(b.draftPush>0)
 Object.assign(b,state)
 if(geometry)geometry.push(fixture)
 try{
  step(input)
  assert.equal(b.draftPush,0)
  if(input===gas)assert.ok(b.draftEnergy>energy,'unsafe line should still recover energy')
  else assert.ok(!b.draft&&b.draftEnergy===energy,'releasing throttle, braking or sliding must cancel both benefits')
 }finally{if(geometry)geometry.pop()}
}
blocked({air:1})
blocked({yaw:1})
blocked({slow:1})
blocked({overdrive:1})
blocked({x:11,z:64}) // projected gate post
blocked({x:180,z:-710}) // near the outer boundary
blocked({passed:3,z:-169}) // city hairpin
blocked({},{...gas,brake:1})
blocked({},{...gas,slide:true})
blocked({},{...gas,throttle:0})
blocked({},gas,islands,{x:0,z:90,r:6})
blocked({},gas,docks,{x:0,z:90,angle:Math.PI*.5,length:15,width:4})
const lost=run({},30)
lost.boats.pop()
for(let i=0;i<30;i++)lost.step()
assert.equal(lost.b.draftPush,0)
assert.equal(lost.b.draft,0)
const {draftTime,draftEnergy}=single
resetBoat(single,false,.3)
assert.equal(single.draft,0)
assert.equal(single.draftPush,0)
assert.equal(single.draftTime,draftTime)
assert.equal(single.draftEnergy,draftEnergy)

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
let powered=0,recoveries=0,starts=0,riderTicks=0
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
    const before=b.wake
    tickBoat(b,boats,aiInput(b,boats,level),dt,t)
    if(b.wake!==before)recoveries++
    riderTicks++
    if(b.draftPush>0)powered++
    assert.ok(b.draft>=0&&b.draft<=1&&b.draftPush>=0&&b.draftTime>=0&&b.draftEnergy>=0)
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
assert.ok(powered>0)
console.log('WAKE PASS PASSED',{starts,assisted:(100*powered/riderTicks).toFixed(1)+'%',recoveries})
