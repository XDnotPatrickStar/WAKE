// Closed loop test through ordinary keyboard events in real time, without simulation shortcuts.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {gates,track,N,dist,wrap,clamp,setReverse,setMap} from '../src/sim.js'
import assert from 'node:assert/strict'
const map=Number(process.argv.find(s=>s.startsWith('map='))?.slice(4))||0
setMap(map)
const storm=process.argv.includes('storm')
const battle=storm||process.argv.includes('battle')
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
try{

 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 page.on('pageerror',e=>console.log('Error',e.message))
 await page.goto(pathToFileURL(resolve('dist/WAKE.html')).href+'?test&map='+map+(storm?'&storm':''))
 await page.waitForFunction(()=>window.wake&&wake.frames>3)
 const keys={}
 async function change(k,val){
  if(!!keys[k]===!!val)return
  keys[k]=val
  if(val)await page.keyboard.down(k)
  else await page.keyboard.up(k)
 }
 const time=process.argv.includes('time')
 if(map===5&&!storm)await page.keyboard.press('ArrowDown')
 if(process.argv.includes('easy')){await page.keyboard.press('i');await page.keyboard.press('i')}
 if(process.argv.includes('hard'))await page.keyboard.press('i')
 if(process.argv.includes('reverse')){setReverse(true);await page.keyboard.press('v')}
 if(process.argv.includes('sunset'))await page.keyboard.press('t')
 const trap=process.argv.includes('trap')
 if(battle&&map>=6&&!storm)await page.keyboard.press('ArrowUp')
 if(!battle&&map<6)await page.keyboard.press('ArrowDown')
 if(time||trap)await page.keyboard.press('ArrowDown')
 if(trap)await page.keyboard.press('ArrowDown')
 await page.keyboard.press('Enter')
 await change('w',true)
 const then=Date.now(),hist=[],marks=[],fps=[]
 let previous=0,miss=0
 while(Date.now()-then<(storm?290000:time?115000:205000)){
  const a=await page.evaluate(()=>{const b=wake.boats[0],r=wake.report()
   return {x:b.x,z:b.z,y:b.y,steer:b.steer,yaw:b.yaw,speed:b.speed,heading:b.heading,passed:b.passed,place:r.place,elapsed:r.elapsed,fps:r.fps,quality:r.quality,phase:r.phase,wake:b.wakeHit,air:b.air,impact:b.impact,roll:b.roll,item:b.item,warning:b.warning,held:b.held,uses:b.uses,hits:b.hits,draftTime:b.draftTime,draftEnergy:b.draftEnergy,weather:r.weather}
  })
  if(a.phase==='done'){console.log('RESULT',a);break}
  if(a.phase!=='run'){await page.waitForTimeout(65);continue}
  if(battle&&a.item&&(a.item!=='shield'||a.warning||a.held>2.3))await page.keyboard.press('e')
  hist.push(a)
  if(storm&&a.elapsed>15+30*(keys.stage||0)){
   keys.stage=(keys.stage||0)+1
   await page.screenshot({path:'tests/live-storm'+keys.stage+'.jpg',quality:91})
  }
  if(a.passed!==previous){
   marks.push(a.elapsed)
   console.log('Gate',a.passed,a.elapsed.toFixed(2),'speed',Math.round(a.speed*3.6),'P'+a.place,'fps',a.fps,'Q',a.quality)
   if(map===7&&process.argv.includes('views')&&a.passed<=24)await page.screenshot({path:'tests/city-'+a.passed+'.jpg',quality:92})
   previous=a.passed
  }
  const u=a.passed,g=gates[u%N],d=dist(a,g),segment=dist(g,gates[(u+N-1)%N])
  const next=track(u+clamp((10+a.speed*.65-d)/segment,-1,.55))
  const err=wrap(Math.atan2(next.x-a.x,a.z-next.z)-a.heading)
  const adjust=err-.158*a.yaw-.062*a.steer
  await change('d',adjust>.059)
  await change('a',adjust<-.059)
  await change('w',Math.abs(err)<.71||a.speed<21)
  await change('Shift',process.argv.includes('jet')&&a.speed>29&&Math.abs(err)<.23&&(!trap||(u%3===1||d<32&&u%3===0)))
  if(a.elapsed>2.2&&!keys.shot){keys.shot=true;await page.screenshot({path:'tests/real-boost.jpg',quality:90})}
  if(d>segment*1.4||a.elapsed-(marks.at(-1)||0)>7.5){
   console.log('RESET',u);miss++;await page.keyboard.press('r');marks.push(a.elapsed+2)
  }
  await page.waitForTimeout(36)
 }
 console.log('lap metrics',{miss,draftTime:hist.at(-1).draftTime,draftEnergy:hist.at(-1).draftEnergy,peak:Math.max(...hist.map(i=>i.speed))*3.6,lift:hist.filter(i=>i.air>.5).length/hist.length,spray:hist.filter(i=>i.impact>.3).length/hist.length,wake:hist.filter(i=>i.wake>.05).length/hist.length,bank:Math.max(...hist.map(i=>Math.abs(i.roll)))*180/Math.PI,avgfps:hist.reduce((s,b)=>s+b.fps,0)/hist.length})
 console.log(await page.evaluate(()=>mix()))
 await page.screenshot({path:'tests/lap-'+(battle?'battle'+map:trap?'trap':time?'time':'race')+'.jpg',quality:90})
 assert.equal(await page.evaluate(()=>wake.report().phase),'done')
 assert.equal(miss,0)
 if(storm)assert.equal(await page.evaluate(()=>wake.report().place),1)
}finally{await browser.close()}
