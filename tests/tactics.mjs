// Run from the project root with --seeds=314159,628318,942477.
// Repeat using --legacy=path/to/WAKE-1.6.0 to run the previous AI with
// today's geometry (including Cloud City). No changes to either checkout.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const arg=(name,otherwise)=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]??otherwise
function simulation(){
 const old=arg('legacy')
 if(!old)return import('../src/sim.js')
 // v1.6.0's sim.js imported only tracks.js and tuning.js. Keep its complete
 // input policy and physics, using the same courses and stock setup for both.
 const code=readFileSync(resolve(old,'src/sim.js'),'utf8')
  .replace("'./tuning.js'","'"+new URL('../src/tuning.js',import.meta.url).href+"'")
  .replace("'./tracks.js'","'"+new URL('../src/tracks.js',import.meta.url).href+"'")
 return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
}
const sim=await simulation()
const {boat,aiInput,tickBoat,hitGate,contacts,track,dist,clamp}=sim
const select=(name,defaultValue)=>arg(name,defaultValue).split(',').map(Number)
const classic=process.argv.includes('--classic')
const duel=process.argv.includes('--duel')
const detail=process.argv.includes('--details')
const laps=Number(arg('laps',duel?3:2))
const size=Number(arg('boats',duel?2:6))
const seeds=select('seeds','314159')
const levels=select('levels',duel?'2':'0,1,2')
const directions=select('reverse','0,1')
const tracks=select('maps',[...sim.maps.keys()].join(','))
const period=10 // 10 Hz observations of the 100 Hz physics simulation
const dt=.01

// Project onto the local spline, accounting for curves where a straight-line
// distance to a checkpoint would report a false pass or a false convoy.
function observe(b){
 const {N,gates}=sim
 const k=b.passed,g=gates[k%N],p=gates[(k+N-1)%N],seg=dist(p,g)
 let u=k-clamp(dist(b,g)/seg)
 for(let j=0;j<2;j++){
  const a=track(u),ahead=track(u+.005)
  const tx=ahead.x-a.x,tz=ahead.z-a.z
  u=clamp(u+.005*((b.x-a.x)*tx+(b.z-a.z)*tz)/(tx*tx+tz*tz),k-1,k)
 }
 const a=track(u),ahead=track(u+.005)
 const f=dist(a,ahead),side=((b.z-a.z)*(ahead.x-a.x)-(b.x-a.x)*(ahead.z-a.z))/f
 return {id:b.id,side,s:u,seg}
}
function run([id,reverse,level,seed]){
 sim.setMap(id);sim.setReverse(!!reverse);sim.setRaceSeed(seed);sim.setSwell(Number(arg('swell',1)))
 const boats=Array.from({length:size},(_,i)=>Object.assign(boat(i,true,classic),{raceLaps:laps}))
 if(duel)boats[1].rivalId=[2,5,3,7,4,6,1,1][id]
 const {N,gates}=sim
 if(duel)for(const b of boats){b.x=(b.id?3.5:-3.5)*gates[0].rx;b.z=gates[0].z-17*gates[0].fz;b.y=sim.sea(b.x,b.z,0)}
 const m={ticks:0,draft:0,frames:0,train:0,train4:0,playerTicks:0,pursuit:0,pairs:0,width:0,passes:0,bumps:0,hits:0,resets:0}
 const signs=new Map(),lastContact=new Array(size).fill(-100)
 const start=boats.map(b=>({x:b.x,z:b.z}))
 for(let j=1;j<=Math.ceil(230*100*laps);j++){
  const t=j*dt+3.13
  for(const b of boats){
   const controls=aiInput(b,boats,level)
   const prev=b.wake,crash=b.crash
   tickBoat(b,boats,controls,dt,t)
   if(!b.finish){
    m.ticks++;m.draft+=Number(b.draftPush>0)
    if(b.crash>.15&&crash<=.15){
     m.hits++
     if(detail){
      const g=gates[b.passed%N]
      console.log('HIT',id,reverse,level,seed,'r',b.id,'gate',b.passed%N,'dist',Math.round(dist(b,g)),
       'at',Math.round(b.x),Math.round(b.z),'speed',Math.round(b.speed),'offset',Math.round(observe(b).side),b.pilot?.lane?.toFixed(1))
     }
    }
    if(b.wake!==prev){m.resets++;if(detail)console.log('RECOVERY',id,reverse,level,seed,b.id,b.passed)}
   }
   if(hitGate(b)){
    const g=gates[b.passed%N]
    if(!classic&&Math.abs((b.x-g.x)*g.rx+(b.z-g.z)*g.rz)<g.w*.32&&b.speed>28)b.charge=Math.min(1,b.charge+.08)
    if(++b.passed===laps*N+1)b.finish=j*dt
   }
   start[b.id].x=b.x;start[b.id].z=b.z
  }
  contacts(boats)
  for(const b of boats){
   if(dist(b,start[b.id])>.00001){
    // Count a new hull contact only after 350 ms of separation.
    if(j-lastContact[b.id]>35&&!b.finish)m.bumps++
    lastContact[b.id]=j
   }
   b.wake.add(b,t)
  }
  if(boats.every(b=>b.finish))break
  if(j%period===0&&j>=300){
   const riders=boats.filter(b=>!b.finish).map(observe).sort((a,b)=>a.s-b.s)
   const chain=riders.map(()=>1)
   let train=false,four=false,pursuit=false
   for(let i=0;i<riders.length;i++)for(let j=i+1;j<riders.length;j++){
    const a=riders[i],b=riders[j],gap=(b.s-a.s)*(a.seg+b.seg)/2
    if(gap>3){
     const key=Math.min(a.id,b.id)*size+Math.max(a.id,b.id)
     if(signs.has(key)&&signs.get(key)!==b.id)m.passes++
     signs.set(key,b.id)
    }
    if(!a.id&&gap>3&&gap<48&&Math.abs(a.side-b.side)<10)pursuit=true
    if(gap>30)continue
    m.pairs++
    const lateral=Math.abs(a.side-b.side)
    m.width+=lateral
    // At least three consecutive hulls, 3-30 m longitudinal and <= 3 m
    // lateral offset per link. Other racers passing outside count separately.
    if(gap>=3&&lateral<=3){
     chain[j]=Math.max(chain[j],1+chain[i])
     if(chain[j]>=3)train=true
     if(chain[j]>=4)four=true
    }
   }
   if(riders.length>=3)m.frames++
   if(train)m.train++
   if(four)m.train4++
   if(!boats[0].finish){m.playerTicks++;if(pursuit)m.pursuit++}
  }
 }
 assert(boats.every(b=>b.finish),JSON.stringify({id,reverse,level,seed,passed:boats.map(b=>b.passed)}))
 const order=boats.slice().sort((a,b)=>a.finish-b.finish)
 const mean=boats.reduce((s,b)=>s+b.finish,0)/size
 return {...m,id,reverse,level,seed,mean,winner:order[0].id}
}
function report(rows){
 const sum=name=>rows.reduce((v,x)=>v+x[name],0)
 const fix=v=>Number(v.toFixed(3))
 return {
  races:rows.length,
  trainPct:fix(100*sum('train')/(sum('frames')||1)),
  train4Pct:fix(100*sum('train4')/(sum('frames')||1)),
  pursuitPct:fix(100*sum('pursuit')/(sum('playerTicks')||1)),
  separationM:fix(sum('width')/(sum('pairs')||1)),
  passes:sum('passes'),contacts:sum('bumps'),hits:sum('hits'),resets:sum('resets'),
  meanSeconds:fix(sum('mean')/rows.length),draftPct:fix(100*sum('draft')/sum('ticks')),
  winners:Array.from({length:size},(_,id)=>rows.filter(r=>r.winner===id).length)
 }
}
if(isMainThread){
 const runs=[]
 for(const id of tracks)for(const rev of directions)for(const level of levels)for(const seed of seeds)runs.push([id,rev,level,seed])
 const jobs=Math.min(runs.length,Math.max(1,Number(arg('jobs',3))|0))
 const result=await Promise.all(Array.from({length:jobs},(_,i)=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2),workerData:runs.filter((_,j)=>j%jobs===i)})
  w.on('error',reject);w.on('message',resolve)
 })))
 const rows=result.flat()
 for(const id of tracks)console.log('Map',id,JSON.stringify(report(rows.filter(r=>r.id===id))))
 for(const level of levels)console.log('Level',level,JSON.stringify(report(rows.filter(r=>r.level===level))))
 console.log('Total',JSON.stringify(report(rows)))
 if(detail)for(const r of rows)console.log('Run',JSON.stringify(r))
 if(process.argv.includes('--strict')){
  assert.equal(report(rows).resets,0)
  assert.equal(report(rows).hits,0)
  if(!duel){
   assert(report(rows).passes>0)
   assert(report(rows).separationM>2.5)
  }
 }
}else parentPort.postMessage(workerData.map(run))
