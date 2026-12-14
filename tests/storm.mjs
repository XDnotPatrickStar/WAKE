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
 assert.equal(await page.locator('.chart img').count(),6)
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
 // Follow a real opponent off the Night City starting grid. Only send
 // throttle and steering inputs, with no boat edits or forced wake samples.
 const cut=await page.evaluate(()=>{
  const original=crypto.getRandomValues
  crypto.getRandomValues=a=>{a[0]=1;return a}
  try{wake.start('race')}finally{crypto.getRandomValues=original}
  const key=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
  wake.step(313);key('KeyW',true)
  const b=wake.boats[0]
  for(let i=0;i<360&&b.draft<1;i++)wake.step(1)
  const charged=b.draft===1
  wake.step(5);key('KeyA',true);wake.step(20);key('KeyA',false)
  key('KeyD',true);wake.step(19);key('KeyD',false)
  for(let i=0;i<130&&!b.slingCount;i++)wake.step(1)
  return {charged,safe:b.slingSafe,count:b.slingCount}
 })
 assert.deepEqual(cut,{charged:true,safe:true,count:1})
 await shot('pass',100)
 assert.equal(await page.locator('#draft b').textContent(),'借浪推进')
 await page.keyboard.up('w');await page.evaluate(()=>wake.home())
 await press('ArrowRight');await wait();await press('ArrowRight');await wait()
 await press('ArrowUp','ArrowUp','i','i','Enter')
 await page.evaluate(()=>{wake.drive(true);wake.step(660)})
 await shot('pack')
 await page.evaluate(()=>wake.home())
 // Replay a fixed race in a single task so render timing and the random
 // opponent grid cannot make the win-path check intermittent.
 const rounds=await page.evaluate(()=>{
  const original=crypto.getRandomValues
  crypto.getRandomValues=a=>{a[0]=25;return a}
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
  return rounds
 })
 assert.equal(rounds.length,7)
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
 assert.equal(await page.locator('.board>div').count(),9)
 assert.equal((await report()).weather,1)
 await press('Escape','ArrowDown','Enter')
 assert.equal((await report()).boats.length,6)
 assert.equal((await report()).weather,0)
 await page.evaluate(()=>wake.home())
 assert.deepEqual(errors,[])
 console.log('STORM PASSED')
}finally{await browser.close()}
