// Exercise storm rules, menu controls and weather in an isolated browser.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',msg=>{if(msg.type()==='error'){console.error(msg.text().slice(0,500));errors.push(msg.text().slice(0,90))}})
 const wait=()=>page.waitForFunction(()=>window.wake&&wake.frames>5&&!wake.report().changing&&document.querySelector('#loading').hidden,null,{timeout:45000})
 const press=async(...keys)=>{for(const k of keys)await page.keyboard.press(k)}
 const report=()=>page.evaluate(()=>wake.report())
 const tick=n=>page.evaluate(n=>wake.step(n),n)
 const shot=async (name,ms=250)=>{
  await page.waitForTimeout(ms)
  await page.screenshot({path:'tests/storm-'+name+'.jpg',quality:93})
  const r=await report()
  console.log(name,r.phase,r.mode,r.weather.toFixed(2),r.boats.length,r.place,r.elapsed.toFixed(1))
 }
 await page.goto(pathToFileURL(resolve('dist/WAKE.html')).href+'?test&map=5&storm')
 await wait()
 await shot('title',650)
 await press('h');await shot('guide')
 assert.ok(await page.evaluate(()=>{const s=document.querySelector('#modal section');return s.scrollHeight<=s.clientHeight+1&&s.scrollWidth<=s.clientWidth+1}))
 await press('Escape','Tab');await shot('modes')
 await press('Escape','r');await shot('setup')
 assert.ok(await page.isDisabled('#weather'))
 await press('Escape','g');await shot('tracks')
 assert.equal(await page.locator('.chart img').count(),8)
 assert.ok(await page.evaluate(()=>{const s=document.querySelector('section');return s.scrollHeight<=s.clientHeight+1}))
 await press('Escape','Enter');await shot('grid')
 assert.equal((await report()).boats.length,8)
 await tick(2090);await shot('danger')
 assert.equal(await page.locator('#cutPanel.danger').count(),1)
 await press('Escape')
 const t=(await report()).elapsed
 await page.waitForTimeout(120)
 assert.equal((await report()).elapsed,t)
 await press('Escape')
 await tick(1400);await shot('loss')
 const out=await report()
 assert.equal(out.place,8);assert.equal(out.phase,'done')
 assert.equal(out.elimination.removed[0].id,0)
 await press('Escape','ArrowDown','r');await page.click('#weather')
 await shot('rain-setup')
 await press('Escape','Enter')
 await page.evaluate(()=>{wake.drive(true);wake.step(530)})
 await shot('rain')
 assert.equal((await report()).mode,'battle')
 assert.ok((await report()).weather>.8)
 await page.evaluate(()=>wake.home())
 await press('ArrowLeft');await wait();await press('ArrowLeft');await wait()
 await press('t')
 assert.ok((await report()).night)
 await press('r')
 assert.ok(await page.isDisabled('#sunset'))
 await press('Escape','Enter')
 await page.evaluate(()=>{wake.drive(true);wake.step(660)})
 await shot('night')
 await page.evaluate(()=>wake.home());await press('y')
 assert.ok((await report()).night)
 // Follow an opponent directly off the Night City grid with throttle only.
 const run=await page.evaluate(()=>{
  const original=crypto.getRandomValues
  crypto.getRandomValues=a=>{a[0]=1;return a}
  try{wake.start('race')}finally{crypto.getRandomValues=original}
  wake.step(313)
  dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
  const b=wake.boats[0]
  wake.step(170)
  return {strength:b.draft,time:b.draftTime,push:b.draftPush}
 })
 assert.ok(run.strength>.9&&run.time>.45&&run.push>0,JSON.stringify(run))
 await shot('full-charge',50)
 assert.equal(await page.locator('#draft b').textContent(),'跟浪加速')
 assert.equal(await page.locator('#draftPower').textContent(),'能量已满')
 await page.keyboard.down('Shift')
 await page.waitForFunction(()=>document.querySelector('#draftPower').textContent==='冲刺省能 45%',null,{timeout:2400})
 await shot('saving',425)
 await page.keyboard.up('Shift')
 await page.waitForFunction(()=>/回能 \+[1-9]/.test(document.querySelector('#draftPower').textContent),null,{timeout:1800})
 await shot('pass',90)
 await page.keyboard.up('w')
 await tick(10)
 await page.waitForFunction(()=>document.querySelector('#draft').hidden)
 await page.evaluate(()=>wake.home())
 await press('ArrowRight');await wait();await press('ArrowRight');await wait()
 await press('ArrowUp','ArrowUp','i','i','Enter')
 await page.evaluate(()=>{wake.drive(true);wake.step(660)})
 await shot('pack')
 await page.evaluate(()=>wake.home())
 // Deterministic grids. The autopilot is also subject to tactical changes.
 // Validate eliminations in every race until one reaches the victory ceremony.
 let rounds
 for(const seed of [23,10,11,47,81,12,7,42,101,103,305]){
  const run=await page.evaluate(seed=>{
   const original=crypto.getRandomValues
   crypto.getRandomValues=a=>{a[0]=seed;return a}
   try{wake.start('storm')}finally{crypto.getRandomValues=original}
   wake.drive(true);wake.step(660)
   const rounds=[]
   for(let n=0;n<21000&&wake.boats.length>1;n++){
    const me=wake.boats[0],count=wake.boats.length
    if(me.item)wake.items.use(me)
    wake.step(1)
    if(wake.boats.length<count)rounds.push(structuredClone(wake.report()))
    if(n%100===0&&wake.report().phase==='done')break
   }
   const result=wake.report()
   if(result.place!==1)wake.home()
   return {rounds,result}
  },seed)
  console.log('storm seed',seed,run.result.place,run.result.phase)
  assert.equal(run.result.phase,'done')
  assert.equal(run.rounds.length,8-run.result.place)
  if(run.result.place===1){rounds=run.rounds;break}
 }
 assert.equal(rounds?.length,7)
 for(const [idx,r] of rounds.entries()){
  const i=idx+1
  assert.equal(r.elimination.removed.length,i)
  assert.equal(new Set(r.elimination.removed.map(o=>o.id)).size,i)
  assert.equal(r.elimination.removed.at(-1).at,30*i)
  assert.equal(r.boats.length,8-i)
  assert.ok(!idx||r.weather>=rounds[idx-1].weather)
 }
 assert.equal(rounds.at(-1).phase,'done')
 assert.equal(rounds.at(-1).place,1)
 await shot('win')
 assert.match(await page.locator('.gpDetails .tally').textContent(),/跟浪.*秒.*回能与节省.*管/)
 assert.equal(await page.locator('.board>div').count(),9)
 assert.equal((await report()).weather,1)
 await press('Escape','ArrowDown','Enter')
 assert.equal((await report()).boats.length,6)
 assert.equal((await report()).weather,0)
 await page.evaluate(()=>wake.home())
 assert.deepEqual(errors,[])
 console.log('STORM PASSED')
}finally{await browser.close()}
