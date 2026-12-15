// Isolated Edge profile. Never read or overwrite the player's saved game.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {catalog,available,included} from '../src/catalog.js'
import {styleOptions} from '../src/styleKit.js'
import {parts} from '../src/tuning.js'
import {events,profileKey} from '../src/career.js'

import {rivalGear} from '../src/rivals.js'
const allGear=catalog.concat(rivalGear)
const options={...styleOptions,...parts}
const prizes=events().map(e=>e.prize).filter(Boolean)
assert.deepEqual(prizes.sort(),catalog.filter(p=>p.exclusive).map(p=>p.id).sort())
assert.equal(new Set(catalog.map(p=>p.id)).size,catalog.length)
assert.equal(catalog.length,67)
for(const [k,n] of Object.entries(included)){
 const stock=options[k]
 assert.equal(stock.length,n+allGear.filter(p=>p.key===k).length)
 for(let i=0;i<stock.length;i++){
  assert.equal(available({owns:()=>false},k,i),i<n)
  if(i<n)continue
  const p=allGear.find(p=>p.id===k+'.'+i)
  assert.equal(p.name,stock[i].name??stock[i][0])
  assert.ok(p.exclusive?p.price===0:p.price>=1000&&p.price<=60000)
 }
}

const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
 const ready=()=>page.waitForFunction(()=>window.wake&&wake.frames>6&&!wake.report().changing&&document.querySelector('#loading').hidden,null,{timeout:60000})
 const press=async(...keys)=>{for(const key of keys)await page.keyboard.press(key)}
 const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),profileKey)
 const item=()=>page.getAttribute('#checkout','data-item')
 const visible=s=>page.isVisible(s)
 // Simulate a returning player, including a previously modified secondary preset.
 const old={active:1,slots:[{number:7},{number:32,hull:7,pump:1,helmet:5,kit:3},{number:93,visor:4}]}
 await page.addInitScript(old=>{if(!localStorage.getItem('wake.garage'))localStorage.setItem('wake.garage',JSON.stringify(old))},old)
 await page.goto(pathToFileURL(resolve('dist/WAKE.html')).href+'?test&map=4')
 await ready()
 assert.equal(await page.textContent('#garageKey strong'),'32')
 assert.equal(await page.evaluate(()=>wake.report().cr),3000)
 await press('k')
 assert.ok(await visible('#storePanel'))
 assert.equal(await item(),'hull.8')
 await press('c')
 assert.ok(await visible('#storeCompare'))
 await press('Enter')
 assert.ok(await visible('#purchase'))
 await press('Escape')
 assert.equal(await page.evaluate(()=>wake.report().cr),3000)
 await press('w','Enter')
 assert.equal(await item(),'hull.19')
 assert.ok(!await visible('#purchase'))
 assert.match(await page.textContent('#storeInfo'),/白湾公开赛/)
 await press('s')
 await page.click('#checkout')
 assert.match(await page.textContent('#purchaseNext'),/1,200 CR/)
 await page.click('#purchaseNow')
 await press('Enter')
 const paid=await state()
 assert.equal(paid.cr,1200)
 assert.equal(paid.stats.spent,1800)
 assert.equal(paid.owned.filter(k=>k==='hull.8').length,1)
 assert.deepEqual(paid.garage.slots.map(s=>s.number),[7,32,93])
 assert.equal(paid.garage.slots[1].hull,8)
 assert.equal(paid.garage.slots[1].pump,1)
 assert.equal(paid.garage.slots[1].kit,3)
 assert.equal(paid.garage.active,1)
 assert.ok(!await visible('#purchase'))
 await press('s','Enter')
 assert.equal(await item(),'hull.9')
 assert.ok(await page.isDisabled('#checkout'))
 assert.ok(!await visible('#purchase'))
 await press('q','d')
 assert.equal(await item(),'nozzle.3')
 assert.match(await page.textContent('#storeDifferences'),/-8%.*\+16%/)
 await press('x')
 assert.equal(await page.evaluate(()=>wake.report().screen),'collection')
 assert.ok(!await visible('#garage'))
 await press('Escape')
 assert.ok(await visible('#storePanel'))
 await press('Escape','u')
 assert.equal(await page.locator('#choices button').count(),9)
 await press('d','Escape')
 assert.deepEqual(await state(),paid)
 await press('u','d','Enter')
 assert.equal((await state()).garage.slots[1].hull,0)
 await press('k','Enter','Escape')
 assert.equal((await state()).garage.slots[1].hull,8)
 assert.equal((await state()).cr,1200)
 await page.reload();await ready()
 await press('u')
 assert.match(await page.textContent('#studioName'),/浅湾青/)
 await press('Escape','k','d','Enter','Enter','Escape')
 const final=await state()
 assert.equal(final.cr,200)
 assert.equal(final.stats.spent,2800)
 assert.equal(final.garage.slots[1].decal,4)
 assert.equal(final.garage.slots[1].hull,8)
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('wake.garage'))),old)
 assert.deepEqual(errors,[])
 console.log('STORE PASSED',catalog.length,'items including',prizes.length,'awards, two purchases, legacy slots preserved')
}finally{await browser.close()}
