import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--ignore-gpu-blocklist']})
const page=await browser.newPage({viewport:{width:1440,height:810}})
const errors=[]
function error(v){errors.push(v);console.error(String(v).slice(0,640))}
page.on('pageerror',e=>error(e.stack))
page.on('console',m=>{if(m.type()==='error')error(m.text())})
const url=pathToFileURL(resolve('dist/WAKE.html')).href+'?test&map=6'
const idle=()=>page.waitForFunction(()=>window.wake&&wake.frames>4&&!wake.report().changing&&document.querySelector('#loading').hidden,null,{timeout:18000})
const pause=t=>page.waitForTimeout(t)
const key=async v=>{await page.keyboard.press(v);await pause(120)}
const shot=async name=>{await pause(270);await page.screenshot({path:'tests/gp-'+name+'.jpg',quality:92})}
const report=()=>page.evaluate(()=>wake.report())
const profile=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('wake.gp.career.1')))
const finish=async()=>{await idle();await page.evaluate(()=>{wake.drive(true);wake.step(34000)});const r=await report();console.log(r.mapId,r.event,r.place,r.phase,r.cr,r.rep,r.ceremony,r.screen);assert.equal(r.phase,'done')}
try{
 await page.goto(url+'&cinema')
 await idle()
 await shot('main')
 await key('k');await pause(750);await shot('shop');await key('Escape')
 await key('g');await shot('atlas');await key('Escape')
 await key('j');await shot('center');assert.equal((await report()).screen,'events')
 await key('Enter');await idle();await pause(650);await shot('intro')
 assert((await report()).ceremony)
 await key('Space');await pause(680);await shot('lights')
 await finish()
 await pause(600);await shot('replay')
 await pause(2800);await shot('podium')
 await page.waitForFunction(()=>wake.report().screen==='finish',null,{timeout:10000})
 await shot('results')
 await key('ArrowRight');await shot('driving')
 await key('ArrowRight');await shot('profit')
 const p=await profile()
 assert(p.cr>3000&&p.rep>0)
 await key('Escape');await idle()
 await key('p');await shot('profile');await key('Enter')
 await key('ArrowDown');await key('Enter');await shot('collection')
 await key('Enter')
 assert.equal((await profile()).cr,p.cr-2000)
 assert.equal((await profile()).trail,'trail.1')
 await key('Escape');assert.equal((await report()).screen,'profile')
 await key('Escape');await key('j')
 await page.click('[data-do=event7]')
 assert(await page.isDisabled('[data-do=enter]'))
 await key('Enter');assert.equal((await report()).screen,'events')
 await key('Escape')
 // Unlock the second half of the season in this disposable browser profile.
 await page.evaluate(()=>{
  const id='wake.gp.career.1',data=JSON.parse(localStorage.getItem(id))
  data.rep=1000;data.rev++
  localStorage.setItem(id,JSON.stringify(data))
 })
 await page.goto(url);await idle()
 assert.equal((await profile()).trail,'trail.1')
 await page.setViewportSize({width:1024,height:640})
 for(const i of [1,2,3,4,5,6,7]){
  await key('j');await page.click('[data-do=event'+i+']')
  if(i===7)await shot('compact')
  await key('Enter')
  for(const map of i===6?[1,4,6]:[null]){
   await idle()
   const start=await report()
   if(map!==null)assert.equal(start.mapId,map)
   if(i===3)assert(start.night)
   if(i===7){assert.equal(start.laps,3);assert.equal(start.boats.length,8)}
   await finish()
   const end=await report()
   assert.equal(end.screen,'finish')
   if(i===6)assert.deepEqual(end.cup.order,[1,4,6])
   if(i===7||i===6||i===1||i===5)await shot('event-'+i+'-'+end.mapId)
   if(i===7)assert(await page.evaluate(()=>{
    const b=document.querySelector('.gpDetails'),r=b.querySelector('.board>div:last-child')
    return r.getBoundingClientRect().bottom<=b.getBoundingClientRect().bottom
   }))
   await key('ArrowLeft')
   assert.equal((await profile()).cr,end.cr)
   if(i===6&&map!==6)await key('Enter')
   else await key('Escape')
   await idle()
  }
  const menu=await report()
  assert.equal(menu.phase,'menu')
  assert.equal(menu.mapId,6)
  assert(!menu.event)
 }
 assert.equal((await profile()).stats.races,10)
 assert.equal(errors.length,0)
 console.log('GP PASSED')
}finally{await browser.close()}
