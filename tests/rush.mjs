import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',msg=>{if(msg.type()==='error') console.error(msg.text().slice(0,1200))})
 await page.goto(pathToFileURL(resolve('dist/WAKE.html')).href+'?test&map=1')
 const press=key=>page.keyboard.press(key)
 const wait=()=>page.waitForFunction(()=>window.wake&&wake.frames>6&&!wake.report().changing&&document.querySelector('#loading').hidden,null,{timeout:45000})
 const shot=async name=>{
  await page.waitForTimeout(210)
  await page.screenshot({path:'tests/rush-'+name+'.jpg',quality:92})
  console.log(name,await page.evaluate(()=>{const r=wake.report(),b=wake.boats[0];return [r.phase,r.mapId,r.elapsed.toFixed(1),r.fps,r.calls,b.passed,b.item,b.pickups,b.uses,b.hits,b.blocks]}))
 }
 const tick=async n=>page.evaluate(n=>wake.step(n),n)
 await wait()
 console.log(await page.evaluate(()=>wake.report().gpu))
 await shot('menu')
 await press('g');await shot('atlas');await press('ArrowRight');await press('Enter');await wait();await shot('caldera')
 assert.equal(await page.evaluate(()=>wake.report().mapId),2)
 await press('ArrowLeft');await wait()
 await press('i');await press('x');await press('Enter');await shot('grid')
 await page.keyboard.down('w');await page.keyboard.down('Shift')
 await page.waitForFunction(()=>wake.report().elapsed>1.2)
 await shot('approach')
 await page.keyboard.up('Shift')
 await page.waitForFunction(()=>wake.boats[0].passed>=2)
 await shot('first')
 await press('e');await page.keyboard.up('w')
 await page.evaluate(()=>wake.drive(true))
 await shot('use')
 await press('Escape');await shot('pause');await press('Escape')
 const rounds=await page.evaluate(()=>wake.atlas.maps.length)
 assert.equal(rounds,5)
 for(let k=0;k<rounds;k++){
  if(k){await press('Enter');await wait();await page.evaluate(()=>wake.drive(true));await tick(360)}
  await tick(380);await shot('turn'+k)
  const seed=await page.evaluate(()=>wake.report().seed)
  for(let j=0;j<145;j++){
   const [status,item]=await page.evaluate(()=>[wake.report().phase,wake.boats[0].item])
   if(status==='done')break
   if(item)await press('e')
   await tick(155)
   if([5,12,20,26].includes(j))await shot(k+'-'+j)
  }
  await shot('result'+k)
  const r=await page.evaluate(()=>wake.report())
  console.log('Round',k,r.mapId,seed,JSON.stringify(r.cup))
  assert.equal(r.phase,'done')
  assert.equal(r.cup.stage,k)
  assert.equal(new Set(r.cup.order).size,rounds)
  assert.equal(r.night,r.mapId===3)
  assert.equal(r.mapId,r.cup.order[k])
  assert.equal(r.cup.points.reduce((a,b)=>a+b),28*(k+1))
  assert.ok(await page.evaluate(()=>wake.boats[0].uses>0))
 }
 await press('Escape');await wait()
 assert.equal(await page.evaluate(()=>wake.report().mapId),1)
 await press('h');await shot('guide');await press('Escape')
 assert.deepEqual(errors,[])
 console.log('RUSH CUP PASSED')
}finally{await browser.close()}
