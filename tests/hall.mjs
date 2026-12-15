// Run against either the release HTML or the local build, in a temporary browser profile.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const html=process.argv[2]||'dist/WAKE.html'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 page.on('pageerror',e=>{errors.push(e);console.error(String(e).slice(0,300))})
 await page.goto(pathToFileURL(resolve(html)).href+'?test&map=7')
 await page.waitForFunction(()=>window.wake&&wake.frames>6)
 console.log(html,(await page.evaluate(()=>wake.report())).gpu)
 const unlock=await page.evaluate(()=>{
  const t=performance.now()
  for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'ArrowUp',key:'ArrowUp',bubbles:true}))
  return Math.round(performance.now()-t)
 })
 console.log('First audio interaction',unlock,'ms')
 for(const wait of [1800,350,350,350,350]){
  await page.waitForTimeout(wait)
  const result=await page.evaluate(async()=>{
   const start=performance.now()
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyL',key:'l',bubbles:true}))
   window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyL',key:'l',bubbles:true}))
   const handler=performance.now()-start
   let prev=start,worst=0
   const next=()=>new Promise(ok=>requestAnimationFrame(()=>{
    const now=performance.now();worst=Math.max(worst,now-prev);prev=now;ok()
   }))
   do{await next()}while(!document.querySelector('#gallery:not([hidden])')&&prev-start<4500)
   // Include GPU completion of the first hall frame, not just submission.
   const gl=document.querySelector('#world').getContext('webgl2')
   gl.readPixels(10,10,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
   const ready=performance.now()-start
   for(let i=0;i<10;i++)await next()
   return {handler:Math.round(handler),ready:Math.round(ready),worst:Math.round(worst),area:document.querySelector('#gallery')?.dataset.area}
  })
  console.log(result)
  assert.equal(result.area,'0')
  await page.keyboard.press('e');await page.waitForTimeout(220)
  assert.equal(await page.locator('#gallery').getAttribute('data-area'),'1')
  await page.keyboard.press('Escape');await page.keyboard.press('Escape')
  assert.equal(await page.locator('#gallery').count(),0)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
