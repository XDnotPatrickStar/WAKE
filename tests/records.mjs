// A fresh browser context contains only synthetic records using the 1.0 / 1.1 keys.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const url=pathToFileURL(resolve('dist/WAKE.html')).href
 await page.goto(url)
 await page.waitForSelector('#menu')
 assert.equal(await page.textContent('#routeName b'),'白湾竞技场')
 await page.evaluate(()=>{
  localStorage.setItem('wake.best',JSON.stringify({time:52.45,race:2}))
  localStorage.setItem('wake.jet.best',JSON.stringify({time:36.79,race:3}))
  localStorage.setItem('wake.jet.rev.best',JSON.stringify({time:37.19,race:5}))
  localStorage.setItem('wake.jet.ghost','[[0,0,180,0,0,0,0,0],[0,0,175,0,0,0,0,3]]')
 })
 await page.keyboard.press('ArrowRight')
 await page.waitForFunction(()=>document.querySelector('#routeName b').textContent==='珊瑚湾'&&document.querySelector('#loading').hidden)
 await page.reload()
 await page.waitForSelector('#menu')
 assert.equal(await page.textContent('#routeName b'),'珊瑚湾')
 await page.keyboard.press('ArrowDown')
 assert.match(await page.textContent('#menuBest'),/P3/)
 await page.keyboard.press('ArrowDown')
 assert.match(await page.textContent('#menuBest'),/00:36.790/)
 await page.keyboard.press('v')
 assert.match(await page.textContent('#menuBest'),/00:37.190/)
 await page.keyboard.press('v')
 await page.keyboard.press('o');await page.selectOption('[data-opt=classic]','1');await page.keyboard.press('Escape')
 assert.match(await page.textContent('#menuBest'),/00:52.450/)
 await page.keyboard.press('o');await page.selectOption('[data-opt=classic]','0');await page.keyboard.press('Escape')
 await page.goto(url+'?test&map=1')
 await page.waitForFunction(()=>window.wake&&wake.frames>6)
 const run=async mode=>page.evaluate(mode=>{
  wake.start(mode);wake.drive(true);wake.step(24000)
  const r=wake.report()
  if(r.phase!=='done')throw Error(mode+' failed')
  wake.home()
 },mode)
 for(let i=1;i<=6;i++){
  if(i>1){await page.keyboard.press('ArrowRight');await page.waitForFunction(id=>wake.report().mapId===id&&!wake.report().changing,i)}
  for(let j=0;j<2;j++){
   await run('time')
   await run('trap')
   await run('battle')
   const key='wake.gp.map'+i+'.jet.'+(j?'rev.':'')
   const result=await page.evaluate(key=>[key+'best',key+'ghost',key.replace('.jet.','.battle.jet.')+'best'].map(k=>JSON.parse(localStorage.getItem(k))),key)
   assert.ok(result[0].trap>0&&result[0].time>0&&result[1].length>100&&result[2].race>=1)
   await page.keyboard.press('v')
   console.log('Records checked',i,j)
  }
 }
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('wake.jet.ghost')).length),2)
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('wake.jet.best')).time),36.79)
 assert.deepEqual(errors,[])
 console.log('RECORDS PASSED')
}finally{await browser.close()}
