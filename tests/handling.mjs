import {boat,tickBoat,aiInput,contacts,hitGate,gates,N,sea,dist,setReverse} from '../src/sim.js'
import assert from 'node:assert/strict'
const free={turn:0,throttle:1,brake:0,slide:false}
const follower=boat(0),solo=boat(0),lead=boat(1)
lead.x=2.6;lead.z=171
let dy=0,bank=0,hit=0,load=0
for(let j=0;j<430;j++){
 const t=j*.01+3.13
 tickBoat(lead,[lead],free,.01,t)
 lead.wake.add(lead,t)
 tickBoat(solo,[solo],free,.01,t)
 tickBoat(follower,[lead,follower],free,.01,t)
 dy=Math.max(dy,Math.abs(solo.y-follower.y))
 bank=Math.max(bank,Math.abs(solo.roll-follower.roll))
 hit=Math.max(hit,follower.wakeHit)
 load=Math.max(load,Math.abs(follower.vy-solo.vy))
}
console.log('Wake A/B',{peakHeightDelta:dy,peakBankDeltaDeg:bank*180/Math.PI,peakWake:hit,verticalSpeedDelta:load})
assert.ok(dy>.08&&bank>.03&&hit>.07)
for(const reverse of [false,true])for(let difficulty=0;difficulty<3;difficulty++){
 setReverse(reverse)
 let boats=Array.from({length:6},(_,i)=>boat(i))
 let events=0,n=0
 for(let j=1;j<=19000;j++){
  const t=j*.01+3.13
  for(const a of boats){
   const ctrl=aiInput(a,boats,difficulty)
   tickBoat(a,boats,ctrl,.01,t)
   if(hitGate(a)){
    const g=gates[a.passed%N]
    if(Math.abs((a.x-g.x)*g.rx+(a.z-g.z)*g.rz)<g.w*.32&&a.speed>28)a.charge=Math.min(1,a.charge+.08)
    a.passed++
    if(a.passed===2*N+1)a.finish=+((t-3.13).toFixed(2))
   }
   if(a.crash>.15)events++
   assert.ok(Number.isFinite(a.heading+a.x+a.z+a.y))
  }
  contacts(boats)
  for(const a of boats)a.wake.add(a,t)
  if(boats.every(o=>o.finish))break
 }
 console.log('AI level',difficulty,reverse?'reverse':'forward','times',boats.map(o=>o.finish||'stuck at '+o.passed),'collision ticks',events)
 assert.ok(boats.every(o=>o.finish))
}
