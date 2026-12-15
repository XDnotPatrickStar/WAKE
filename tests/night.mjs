// Night lighting must survive a direction change, pause, graphics changes,
// every game mode and a trip back to a saved daytime circuit.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',msg=>{if(msg.type()==='error'){console.error(msg.text().slice(0,2000));errors.push(msg.text().slice(0,120))}})
 const url=pathToFileURL(resolve('dist/WAKE.html')).href
 await page.goto(url+'?test&map=3')
 const press=key=>page.keyboard.press(key)
 const wait=async()=>page.waitForFunction(()=>window.wake&&wake.frames>8&&!wake.report().changing&&document.querySelector('#loading').hidden,null,{timeout:45000})
 const shot=async name=>{
  await page.waitForTimeout(225)
  await page.screenshot({path:'tests/night-'+name+'.jpg',quality:93})
  console.log(name,await page.evaluate(()=>{const r=wake.report();return [r.mapId,r.night,r.fps,r.calls,r.boats[0][0],r.phase]}))
 }
 const check=async (night,sunset)=>{
  await wait()
  const r=await page.evaluate(()=>wake.report())
  assert.equal(r.night,night)
  assert.equal(r.sunset,sunset)
  assert.equal(await page.isDisabled('#sunset'),night)
 }
 await wait();await shot('title');await press('t');await check(true,false)
 await press('Enter');await shot('grid')
 await page.evaluate(()=>wake.drive(true))
 const tick=n=>page.evaluate(n=>wake.step(n),n)
 await tick(475);await shot('start')
 for(const gate of [1,2,3,5,7,10,13,15,17,18,21,23]){
  await page.evaluate(g=>{for(let i=0;i<2000&&wake.boats[0].passed<=g;i++)wake.step(1)},gate)
  await shot('gate'+gate)
  await press('e')
 }
 await tick(19000)
 assert.equal(await page.evaluate(()=>wake.report().phase),'done')
 await press('Escape');await check(true,false)
 await press('g');await shot('atlas')
 assert.equal(await page.locator('#buttons svg.rating').count(),8)
 assert.deepEqual(await page.locator('#buttons svg.rating').evaluateAll(a=>a.map(svg=>svg.querySelectorAll('.filled').length)),[1,3,5,4,5,4,4,5])
 assert.equal(await page.locator('.chart img').count(),8)
 assert.equal(await page.locator('#sunset b').textContent(),'夜晚限定')
 await press('Escape')
 if(!process.argv.includes('quick')){
  await press('ArrowRight');await check(false,false);await shot('day')
  await press('t');await check(false,true);await shot('sunset')
  await press('ArrowLeft');await check(true,true)
  await press('t');await press('v');await check(true,true)
  for(const m of ['race','time','free','trap','battle','storm']){
   await page.evaluate(m=>{wake.start(m);wake.drive(true);wake.step(570)},m)
   await check(true,true)
   await press('Escape');await press('ArrowDown');await press('ArrowDown');await press('ArrowDown');await press('Enter')
   assert.equal(await page.evaluate(()=>wake.report().phase),'pause')
   await page.selectOption('[data-opt="quality"]','1')
   await press('Escape');await press('Escape')
   await check(true,true)
   if(m!=='free'){
    await tick(23900)
    assert.equal(await page.evaluate(()=>wake.report().phase),'done',m)
    if(m==='trap')assert.equal(await page.evaluate(()=>mix().scoring.length),8)
   }
   await page.evaluate(()=>wake.home())
  }
  await press('ArrowRight');await check(false,true);await shot('restored')
 }
 assert.deepEqual(errors,[])
 console.log('NIGHT PASSED')
}finally{await browser.close()}
