// Put one earned power-up in the slot and exercise both sides of the
// warning window. Random draw weights and propulsion are in items.mjs.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL(resolve('dist/WAKE.html')).href+'?test&map=3')
 await page.waitForFunction(()=>window.wake&&wake.frames>5)
 const shot=async name=>{
  await page.waitForTimeout(180)
  await page.screenshot({path:'tests/tide-'+name+'.jpg',quality:92})
 }
 await page.keyboard.press('u');await page.keyboard.press('x');await page.keyboard.press('Enter')
 await page.keyboard.press('w')
 await page.evaluate(()=>{
  wake.start('battle');wake.drive(true);wake.step(484)
  const rider=wake.boats[0]
  Object.assign(rider,{item:'tide',z:198,passed:0})
 })
 await shot('slot')
 assert.equal(await page.textContent('#slot b'),'逆潮')
 await page.keyboard.press('e')
 await shot('boost')
 assert.match(await page.textContent('#aura'),/逆潮推进/)
 await page.evaluate(()=>wake.step(153))
 assert.equal(await page.evaluate(()=>wake.boats[0].hits),1)
 await shot('hit')
 await page.evaluate(()=>{
  wake.home();wake.start('battle');wake.drive(true);wake.step(515)
  const [p,b]=wake.boats
  Object.assign(p,{item:'shield',passed:1,z:111,x:0})
  b.item='tide';wake.items.use(b)
 })
 await shot('warn')
 assert.match(await page.textContent('#aura'),/逆潮来袭/)
 await page.keyboard.press('e')
 await page.evaluate(()=>wake.step(145))
 assert.equal(await page.evaluate(()=>wake.boats[0].blocks),1)
 await shot('guard')
 assert.equal(await page.evaluate(()=>wake.boats[0].slow),0)
 assert.deepEqual(errors,[])
 console.log('TIDE HUD PASSED')
}finally{await browser.close()}
