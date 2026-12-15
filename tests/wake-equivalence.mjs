// Use an unmodified v1.6 checkout as reference. Both games get exactly the
// same steering, water and physical wake, without running AI-dependent paths.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import * as now from '../src/sim.js'
const old=await import(pathToFileURL(resolve(process.argv[2]||'archival-work/baseline16/game','src/sim.js')))
const fields=['x','y','z','speed','roll','pitch','charge','air','wakeHit','draft','draftPush','draftEnergy','draftTime','draftGain','draftSaving']
let ticks=0,active=0,boosted=0,runs=0
function replay(sim,id,gap,side,swell,boost,classic,rev){
 sim.setMap(id);sim.setReverse(rev);sim.setSwell(swell)
 const s=rev?-1:1
 const speed=classic?33:49,z=158-15*s
 const b=Object.assign(sim.boat(0,true,classic),{z,y:sim.sea(0,z,0),vz:-speed*s,speed,throttle:1,passed:1,charge:boost?.72:.22})
 const a=Object.assign(sim.boat(1),{x:side,vz:-s*speed,speed,passed:1})
 function add(n){const t=n*.01;a.z=z-s*(gap+speed*t);a.wake.add(a,t)}
 for(let n=-170;n<=0;n++)add(n)
 return n=>{
  sim.tickBoat(b,[b,a],{throttle:n<185?1:0,brake:0,turn:n>125?.14:0,slide:false,boost},.01,n*.01)
  if(sim.hitGate(b))b.passed++
  add(n)
  if(sim.hitGate(a))a.passed++
  return b
 }
}
for(let id=0;id<7;id++)for(const rev of [true,false])for(const [classic,boost] of [[false,false],[false,true],[true,false]])for(const swell of [0,1,1.55])for(const gap of [6,22,38])for(const side of [0,3,9]){
 const [a,b]=[old,now].map(sim=>replay(sim,id,gap,side,swell,boost,classic,rev))
 runs++
 for(let i=1;i<=225;i++){
  const x=a(i),y=b(i)
  for(const k of fields)if(x[k]!==y[k])assert.equal(y[k],x[k],JSON.stringify({id,rev,side,gap,i,k}))
  ticks++
  if(y.draftPush>0)active++
  if(y.draftSaving>0)boosted++
 }
}
assert(active>1000&&boosted>1000)
console.log('PLAYER WAKE IDENTICAL',{runs,ticks,active,boosted,fields:fields.length})
