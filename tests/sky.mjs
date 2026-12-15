// Campaign end-to-end including real boats and no persistent player profile.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {rivals,crown} from '../src/rivals.js'
import {profileKey,career,events} from '../src/career.js'

const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--ignore-gpu-blocklist','--no-first-run']})
const p=await b.newPage({viewport:{width:1440,height:810}})
p.setDefaultTimeout(18000)
const errors=[]
function error(e){errors.push(String(e));console.error(String(e).slice(0,540))}
p.on('pageerror',e=>error(e.stack));p.on('console',m=>{if(m.type()==='error')error(m.text())})
const url=pathToFileURL(resolve('dist/WAKE.html')).href+'?test&map=7'
const wait=()=>p.waitForFunction(()=>window.wake&&wake.frames>3&&!wake.report().changing&&document.querySelector('#loading').hidden)
const sleep=t=>p.waitForTimeout(t)
const shot=async name=>{await sleep(360);await p.screenshot({path:'tests/sky-'+name+'.jpg',quality:93})}
const key=async k=>{await p.keyboard.press(k);await sleep(100)}
const info=()=>p.evaluate(()=>wake.report())
const data=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),profileKey)
try{
 await p.goto(url+'&cinema');await wait()
 await shot('main');await key('t');await shot('gold')
 await key('Enter');await wait();await sleep(435);await shot('opening')
 await key('Escape');await p.evaluate(()=>wake.home())
 await key('t')
 await key('g');await shot('atlas');await key('Escape')
 await key('j');await shot('events');await key('e');await shot('duel')
 await key('ArrowUp');await shot('locked')
 assert(await p.isDisabled('[data-do=enter]'))
 await key('Enter');assert.equal((await info()).screen,'rivals')
 await key('ArrowDown');await key('Enter');await wait();await key('Space')
 await sleep(450);await shot('grid')
 await p.evaluate(()=>{wake.drive(true);wake.step(530)})
 await shot('chase')
 await p.evaluate(()=>wake.step(40000))
 assert.equal((await info()).phase,'done')
 await sleep(3000);await shot('podium')
 await key('Space')
 await shot('results')
 await key('z');await wait()
 await key('Escape')
 await key('p');await shot('profile')
 await key('l');await shot('hall');await key('e');await shot('cups')
 await key('Escape');assert.equal((await info()).screen,'profile')
 await key('Escape')
 console.log('Menu + ceremony + gallery',errors.length)
 await p.goto(url);await wait()
 // Enter the closing race without depending on AI luck in the first six.
 // Prepare only the temporary test profile through normal receipt processing.
 const store=new Map([[profileKey,JSON.stringify(await data())]])
 const ledger=career({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)})
 for(const e of [...events(),...rivals.slice(0,6)]){
  const x=ledger.settle({ticket:e.id,event:e,place:1,map:e.map,name:e.name,mode:e.mode,laps:e.laps,ai:e.ai,passed:e.laps*24+1,hits:3,elapsed:49,peak:218,trap:190,cupPlace:e.order?1:null,timeLabel:'00:49.000',draftTime:8,meters:4000})
  assert(x.success)
 }
 await p.evaluate(([k,v])=>localStorage.setItem(k,v),[profileKey,store.get(profileKey)])
 await p.reload();await wait()
 const full=process.argv.includes('full')
 for(const [i,e] of rivals.entries()){
  if(!full&&i<6)continue
  await key('z');await p.click('[data-do=duel'+i+']')
  if(i===6)await shot('final')
  await key('Enter');await wait()
  const r=await info()
  assert.deepEqual([r.mode,r.driver,r.event,r.level,r.laps,r.boats.length,r.mapId],['race',e.driver,e.id,2,3,2,e.map])
  assert.equal(r.night,i===3)
  await p.evaluate(()=>{wake.drive(true);wake.step(720)})
  if(i===6)await shot('cloud-duel')
  await p.evaluate(()=>wake.step(40000))
  const end=await info()
  console.log(e.driver,end.phase,end.place,end.elapsed.toFixed(1),end.cr)
  assert.equal(end.screen,'finish')
  assert((await p.textContent('.board')).includes(e.driver))
  if(i===6&&end.place===1)for(const id of crown)assert((await data()).owned.includes(id))
  await key('Escape');await wait()
  assert.equal((await info()).driver,'KAI')
 }
 // Guarantee a complete display in visual tests even when the player loses.
 if(!(await data()).cleared.duel1){
  const e=rivals[6]
  store.set(profileKey,JSON.stringify(await data()))
  const x=ledger.settle({ticket:e.id,event:e,place:1,map:e.map,name:e.name,mode:e.mode,laps:e.laps,ai:e.ai,passed:73,hits:0,elapsed:205,peak:218,draftTime:8,meters:10900})
  assert(x.success)
  await p.evaluate(([k,v])=>localStorage.setItem(k,v),[profileKey,store.get(profileKey)])
  await p.reload();await wait()
 }
 await key('l');await shot('museum');await key('e');await shot('earned')
 await key('e');await shot('helmets');await key('Enter');await shot('detail')
 await key('e');await shot('crown');await key('e');await shot('stats')
 await key('Escape')
 if((await info()).screen==='gallery')await key('Escape')
 await key('Escape');await wait()
 await key('u');await shot('garage');await key('c');await sleep(420);await shot('regalia')
 await key('Enter')
 const equipped=await data(),slot=equipped.garage.slots[equipped.garage.active]
 for(const id of crown){const [key,n]=id.split('.');assert.equal(slot[key],+n)}
 await key('Enter');await p.evaluate(()=>{wake.drive(true);wake.step(830)})
 await shot('pack')
 assert.equal((await info()).boats.length,6)
 assert.deepEqual(errors,[])
 console.log('SKY PASSED')
}finally{await b.close()}
