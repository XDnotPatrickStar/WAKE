import assert from 'node:assert/strict'
import {setReverse,setRaceSeed,boat,tickBoat,aiInput,contacts,hitGate,N,gates,setMap,maps} from '../src/sim.js'

// Run with e.g. node tests/pace.mjs 3 to try three seeded grids per route.
// All six riders use the same controls and gate boundaries. Count recovery via wave trail replacement.
const samples=Math.max(1,Number(process.argv[2])|0)
const classic=process.argv.includes('classic')
for(const id of maps.keys()){
 setMap(id)
 const winners=new Set(),results=[]
 for(const reverse of [false,true]){
  setReverse(reverse)
  let previousMean=Infinity
  for(const level of [0,1,2]){
   const times=[]
   let hits=0,traffic=0,recoveries=0,boost=0,frames=0
   for(let run=1;run<=samples;run++){
    setRaceSeed(run*314159)
    const boats=Array.from({length:6},(_,i)=>boat(i,true,classic))
    for(let j=1;j<=32000;j++){
     const t=j*.01+3.13
     for(const a of boats){
      const control=aiInput(a,boats,level)
      const prev=a.wake,crash=a.crash
      tickBoat(a,boats,control,.01,t)
      if(!a.finish){
       boost+=Number(control.boost);frames++
       if(a.crash>.15&&crash<=.15)hits++
       if(a.wake!==prev)recoveries++
      }
      if(hitGate(a)){
       const g=gates[a.passed%N]
       if(Math.abs((a.x-g.x)*g.rx+(a.z-g.z)*g.rz)<g.w*.32&&a.speed>28)a.charge=Math.min(1,a.charge+.08)
       if(++a.passed===2*N+1)a.finish=j*.01
      }
     }
     const clear=boats.map(a=>!a.finish&&a.crash<=.15)
     contacts(boats)
     for(const a of boats)if(clear[a.id]&&a.crash>.15)traffic++
     for(const a of boats)a.wake.add(a,t)
     if(boats.every(b=>b.finish))break
    }
    assert.ok(boats.every(b=>b.finish),JSON.stringify({id,reverse,level,run,passed:boats.map(b=>b.passed)}))
    const order=boats.slice().sort((a,b)=>a.finish-b.finish)
    winners.add(order[0].id)
    times.push(...order.map(a=>a.finish))
    if(process.argv.includes('details'))console.log(id,reverse,level,run,order.map(b=>b.id+'@'+b.finish.toFixed(2)).join(' '))
   }
   const best=Math.min(...times),mean=times.reduce((s,v)=>s+v,0)/times.length
   assert.ok(mean<previousMean,`Level ${level} was no faster on map ${id}, reverse=${reverse}`)
   previousMean=mean
   results.push({id,reverse,level,best:best.toFixed(2),mean:mean.toFixed(2),last:Math.max(...times).toFixed(2),hits,traffic,recoveries,boost:Math.round(100*boost/frames)+'%'})
  }
 }
 assert.ok(winners.size>1,`Only one winning rider across every race on map ${id}`)
 console.table(results)
 console.log('Winning riders on map',id,Array.from(winners))
}
