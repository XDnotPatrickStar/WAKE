// Repeat the independent keyboard-style controller under both sets of AI.
// A follows the course centre. B follows a nearby rider then passes inside 13m.
import assert from 'node:assert/strict'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
if(isMainThread){
 const src=process.argv[2]||'archival-work/baseline16/game'
 const jobs=[]
 for(const target of [false,true])for(const prev of [true,false])jobs.push({target,prev,path:resolve(prev?src:'.','src/sim.js')})
 const data=await Promise.all(jobs.map(workerData=>new Promise((ok,fail)=>{
  new Worker(new URL(import.meta.url),{workerData}).on('message',ok).on('error',fail)
 })))
 for(const batch of data){
  const {target,prev,rows}=batch
  const avg=k=>Number((rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(2))
  console.log(JSON.stringify({follow:target,ai:prev?'1.6':'1.7',grids:rows.length,meanDraftSeconds:avg('draft'),meanEnergy:avg('energy'),boostSeconds:avg('boost'),peak:avg('peak'),time:avg('time'),place:avg('place'),noDraft:rows.filter(r=>!r.draft).length,miss:rows.filter(r=>r.miss).length}))
 }
}else{
 const {target,prev,path}=workerData
 const sim=await import(pathToFileURL(path))
 const {boat,aiInput,tickBoat,hitGate,track,dist,contacts,clamp,wrap}=sim
 const rows=[]
 for(let id=0;id<7;id++)for(const reverse of [false,true])for(const level of [1,2]){
  sim.setMap(id);sim.setReverse(reverse);sim.setSwell(1);sim.setRaceSeed(731+id*55+level)
  const {gates,N}=sim
  const group=Array.from({length:6},(_,i)=>boat(i,true))
  const b=group[0]
  let keys,peak=0,miss=0,boost=0,gateAt=0
  for(let j=0;j<23000&&!b.finish;j++){
   const time=j*.01,t=3.13+time
   if(time-gateAt>10){miss++;sim.resetBoat(b,false,t);gateAt=time}
   if(j%4===0){
    const u=b.passed,g=gates[u%N],d=dist(b,g),segment=dist(g,gates[(u+N-1)%N])
    const next=track(u+clamp((10+b.speed*.65-d)/segment,-1,.55))
    const fx=Math.sin(b.heading),fz=-Math.cos(b.heading)
    if(target){
     let best=50,correction=0
     for(const a of group.slice(1)){
      const ahead=(a.x-b.x)*fx+(a.z-b.z)*fz
      const lateral=(a.z-b.z)*fx-(a.x-b.x)*fz
      if(ahead>13&&ahead<best&&!a.finish&&Math.abs(lateral)<9&&Math.abs(wrap(a.heading-b.heading))<.22){
       best=ahead;correction=clamp(lateral,-6,6)
      }
     }
     const follow=clamp(1-Math.abs(wrap(g.angle-b.heading))*4)
     next.x-=fz*correction*follow;next.z+=fx*correction*follow
    }
    const err=wrap(Math.atan2(next.x-b.x,b.z-next.z)-b.heading),adjust=err-.158*b.yaw-.062*b.steer
    keys={turn:Math.abs(adjust)>.059?Math.sign(adjust):0,throttle:Math.abs(err)<.71||b.speed<21?1:0,brake:0,slide:false,boost:b.speed>29&&Math.abs(err)<.23}
   }
   for(const a of group){
    tickBoat(a,group,a.id?aiInput(a,group,level):keys,.01,t)
    if(hitGate(a)){
     const g=gates[a.passed%N]
     if(!a.id)gateAt=time
     if(Math.abs((a.x-g.x)*g.rx+(a.z-g.z)*g.rz)<g.w*.32&&a.speed>28)a.charge=clamp(a.charge+.08)
     if(++a.passed===2*N+1)a.finish=time
    }
   }
   contacts(group)
   for(const a of group)a.wake.add(a,t)
   peak=Math.max(peak,b.speed*3.6)
   if(b.draftPush>0)boost+=.01
  }
  assert(b.finish>0)
  rows.push({draft:b.draftTime,energy:b.draftEnergy,boost,peak,miss,time:b.finish,place:1+group.filter(a=>a.finish&&a.finish<b.finish).length})
 }
 parentPort.postMessage({prev,target,rows})
}
