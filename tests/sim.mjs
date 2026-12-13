import {gates,boat,aiInput,tickBoat,contacts,hitGate,N,track,islands,dist,docks,rank,resetBoat} from '../src/sim.js'
let boats=Array.from({length:6},(_,i)=>boat(i)),air=0,impact=0,wakes=0,roll=0,hit=0
for(let i=0;i<N;i+=.1){const p=track(i);for(const a of islands)if(dist(p,a)<a.r+10)console.log('narrow',i,p,a.x,a.z,dist(p,a)-a.r)}
for(let j=0;j<18000;j++){
 const t=j*.01
 for(const b of boats){
  tickBoat(b,boats,aiInput(b,boats),.01,t)
  if(hitGate(b)){b.passed++;if(b.passed===N+1)console.log('lap',b.id,t)}
  if(b.air>.1)air++
  if(b.impact>.15)impact++
  if(b.crash>.1)hit++
  if(b.wakeHit>.05)wakes++
  roll=Math.max(roll,Math.abs(b.roll))
 }
 contacts(boats);for(const b of boats)b.wake.add(b,t)
 if(j%1500===0)console.log(t,boats.map(b=>b.passed+':'+Math.round(b.speed)).join(' '))
}
console.log({air,impact,wakes,roll,hit},boats.map(b=>[b.passed,b.x,b.z,b.speed]))
