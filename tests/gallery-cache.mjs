// Run against a built game. Playwright uses an isolated temporary Edge profile.
// The event fixture samples its gates directly to exercise the real receipt,
// unlock and gallery invalidation path independently of AI or lap pace.
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {profileKey} from '../src/career.js'

const browser=await chromium.launch({
 executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
 headless:true,args:['--ignore-gpu-blocklist','--no-first-run','--mute-audio']
})
try{
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 const errors=[]
 page.setDefaultTimeout(22000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
 await page.addInitScript(()=>{
  // The stats are a 3D texture, not DOM text. Observe its actual draws to
  // check the refreshed values and detect a rebuild on each warm entry.
  window.boards=[]
  window.galleryTimes=[]
  let started
  window.addEventListener('keydown',e=>{
   if(e.code==='KeyL')started=performance.now()
  },true)
  new MutationObserver(records=>{
   if(records.some(r=>Array.from(r.addedNodes).some(n=>n.id==='gallery'))){
    galleryTimes.push(Math.round(performance.now()-started))
   }
  }).observe(document,{subtree:true,childList:true})
  const fill=CanvasRenderingContext2D.prototype.fillText
  const stats=new WeakMap()
  CanvasRenderingContext2D.prototype.fillText=function(text,...args){
   if(text==='参赛场次'){
    const fields=[]
    stats.set(this,fields)
    boards.push(fields)
   }
   stats.get(this)?.push(String(text))
   return fill.call(this,text,...args)
  }
 })
 const key=k=>page.keyboard.press(k)
 const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),profileKey)
 const number=()=>page.locator('.ghCaption span').textContent()
 const count=()=>page.evaluate(()=>boards.length)
 const info=()=>page.evaluate(()=>wake.report())
 async function enter(no,awards=0){
  await key('l')
  await page.locator('#gallery[data-area="0"] .ghHeading strong').waitFor()
  assert.equal(await page.locator('#gallery').count(),1)
  assert(await page.locator('#loading').isHidden())
  assert((await number()).endsWith('#'+no))
  const heading=await page.locator('.ghHeading strong').textContent()
  assert.equal(Number.parseInt(heading),awards)
  assert.equal((await info()).screen,'gallery')
 }
 async function exit(menu=false){
  await key('Escape')
  await page.locator('#gallery').waitFor({state:'detached'})
  assert.equal((await info()).screen,'profile')
  if(menu){
   await key('Escape')
   assert.equal((await info()).screen,'')
  }
 }
 const url=pathToFileURL(resolve('dist/WAKE.html')).href+'?test&map=0'
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000})
 await page.waitForFunction(()=>window.wake&&wake.frames>=2)
 // Send in the same JS task so cancellation doesn't depend on hardware speed.
 await page.evaluate(()=>{
  for(const code of ['KeyL','KeyE','Escape']){
   for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code}))
  }
 })
 assert.equal((await info()).screen,'profile')
 assert(await page.locator('#loading').isHidden())
 await enter('07')
 assert.equal(await count(),1)
 await key('e')
 assert.match(await page.locator('.ghCaption small').textContent(),/^0\s*\/\s*8/)
 await exit()
 for(let i=0;i<4;i++){
  await enter('07')
  await exit(i===3)
 }
 assert.equal(await count(),1,'Repeated visits must reuse the hall')

 // Apply a two-digit rider number and enter before background warm-up finishes.
 for(const k of ['u','q','ArrowUp','4','8'])await key(k)
 assert.equal(await page.locator('#pilotNo').textContent(),'48')
 await key('Enter')
 const garage=(await saved()).garage
 assert.equal(garage.slots[garage.active].number,48)
 await enter('48')
 assert.equal(await count(),1)
 await exit(true)
 // A discarded draft should neither replace the saved exhibit nor rebuild it.
 for(const k of ['u','x','Escape'])await key(k)
 await enter('48')
 assert.equal(await count(),1)
 await exit(true)

 for(const k of ['j','ArrowDown','Enter'])await key(k)
 assert.equal((await info()).event,'coral')
 await page.evaluate(()=>{
  const {gates}=wake.atlas,b=wake.boats[0]
  wake.step(425)
  for(const g of [...gates,gates[0]]){
   Object.assign(b,{x:g.x,z:g.z,heading:g.angle,vx:0,vz:0})
   wake.step(160)
  }
 })
 assert.equal((await info()).screen,'finish')
 const receipt=await saved()
 assert(receipt.cleared.coral&&receipt.owned.includes('visor.13'))
 assert.equal(receipt.stats.races,1)
 // Open directly from results. No reload or profile injection between checks.
 await enter('48',1)
 await key('e')
 assert.match(await page.locator('.ghCaption small').textContent(),/^1\s*\/\s*8/)
 await key('Enter')
 await key('ArrowRight')
 assert.equal(await page.locator('.ghCaption strong').textContent(),'珊瑚湾计时挑战')
 assert.match(await number(),/^已收藏/)
 await key('q')
 await key('q')
 await page.locator('#gallery[data-area="4"]').waitFor()
 const board=await page.evaluate(()=>boards.at(-1))
 assert.deepEqual(board.slice(0,2),['参赛场次','1'])
 assert.equal(board[board.indexOf('比赛收入')+1],receipt.stats.earned.toLocaleString('en-US')+' CR')
 await exit()
 await enter('48',1)
 await exit(true)
 assert.equal(await count(),2,'Only a race should repaint career totals')
 assert.deepEqual(await saved(),receipt)
 assert.deepEqual(errors,[])
 const times=await page.evaluate(()=>galleryTimes)
 console.log('GALLERY CACHE PASSED',times.length,'entries, 2 stats draws, key-to-DOM ms',times)
}finally{await browser.close()}
