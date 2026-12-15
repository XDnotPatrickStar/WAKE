import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {stations} from '../src/radio.js'
const args=process.argv.slice(2),visible=args.includes('visible')
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:!visible,args:['--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:args.includes('full')?{width:1920,height:1080}:{width:1440,height:810}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('pageerror',e=>console.log('ERROR',e.stack))
 page.on('console',m=>{if(m.type()!=='debug')console.log(m.type(),m.text().slice(0,2500))})
 await page.goto(pathToFileURL(resolve('dist/WAKE.html')).href+'?test')
 await page.waitForFunction(()=>window.wake&&wake.frames>3,null,{timeout:90000})
 const status=async()=>console.log(await page.evaluate(()=>wake.report()))
 const shot=async name=>{await page.screenshot({path:'tests/'+name+'.jpg',quality:91});await status()}
 const delay=ms=>page.waitForTimeout(ms)
 await status()
 if(args.includes('verify')){
  const press=key=>page.keyboard.press(key)
  const check=async name=>assert.equal(await page.evaluate(()=>wake.report().phase),name)
  const advance=async n=>{await page.evaluate(n=>wake.step(n),n);await delay(220)}
  await delay(1200);await shot('title')
  await press('h');await shot('help');await press('Escape')
  await press('o');await shot('options');await press('Escape')
  const dial=async(code,index,track)=>{
    await press(code);await delay(170)
    assert.deepEqual(await page.evaluate(()=>mix().radio),{index,track})
  }
  for(const [index,station] of stations.entries()){
    if(index)await dial('b',index,0)
    for(let track=1;track<station.tracks.length;track++)await dial('n',index,track)
    await dial('n',index,0)
  }
  await dial('b',-1,0);await dial('b',0,0)
  console.log('CHECKED',stations.length,'STATIONS + ALL SONGS + OFF')
  await press('t');await delay(500);await shot('sunset');await press('t')
  await press('ArrowUp');await press('ArrowUp');await press('Enter');await check('run')
  await press('3');await page.keyboard.down('w');await delay(4250)
  await shot('waves')
  await page.keyboard.down('a');await page.keyboard.down('Space');await delay(860);await shot('slide')
  await page.keyboard.up('a');await page.keyboard.up('Space');await page.keyboard.down('q')
  await delay(540);await shot('rear')
  await page.keyboard.up('q');await page.keyboard.up('w');await press('r');await press('1');await delay(1400);await shot('free')
  await press('Escape');await check('pause');await press('ArrowUp');await press('Enter');await check('menu')
  await press('ArrowUp');await press('ArrowUp');await press('Enter');await check('count')
  await page.evaluate(()=>wake.drive(true));await advance(11000);await check('done');await shot('record')
  await press('Enter');await advance(1240);await shot('ghost')
  await page.evaluate(()=>{wake.home();wake.start('race');wake.drive(true)})
  await advance(325);await delay(1000)
  await page.evaluate(()=>{window.frameTimes=[];let last=performance.now()
    function sample(now){if(now>last)frameTimes.push(now-last);last=now;if(frameTimes.length<540)requestAnimationFrame(sample)}
    requestAnimationFrame(sample)})
  await page.waitForFunction(()=>frameTimes.length>=540)
  console.log('BENCHMARK',await page.evaluate(()=>{
   const a=frameTimes.slice(3).sort((a,b)=>a-b)
   return {fps:1000*a.length/a.reduce((s,v)=>s+v,0),p50:a[268],p95:a[510],p99:a[531],worst:a.at(-1),quality:wake.report().quality}
  }))
  await shot('race')
  await advance(1600);await shot('north')
  await advance(2300);await shot('east')
  await advance(12000);await check('done');await shot('finish')
  await press('Escape');await check('menu');await press('v');await press('t');await delay(250)
  await press('ArrowDown');await press('ArrowDown');await press('Enter');await page.evaluate(()=>wake.drive(true));await advance(535);await shot('speedgate')
  await advance(9700);await check('done');assert.equal(await page.evaluate(()=>mix().scoring.length),8)
  await press('Escape');await press('v');await press('o');await page.selectOption('[data-opt=classic]','1');await press('Escape')
  await press('ArrowDown');await press('Enter');await check('run');assert.ok(await page.evaluate(()=>mix().classic));await page.keyboard.down('Shift');await advance(240);assert.equal(await page.evaluate(()=>wake.boats[0].boost),0);await page.keyboard.up('Shift')
  assert.deepEqual(errors,[])
  console.log('ALL FOUR MODES PASSED')
 }else{
  await shot('menu')
  if(args.includes('race')){
   await page.keyboard.press('Enter')
   await delay(900);await shot('grid')
   await page.keyboard.down('w');await delay(5400);await shot('drive');await delay(2000);await shot('drive2')
   await page.keyboard.down('d');await delay(750);await page.keyboard.up('d')
   await delay(750);await shot('bend');await page.keyboard.up('w')
   await page.keyboard.press('Escape');await delay(350);await shot('pause')
  }
 }
}finally{await browser.close()}
