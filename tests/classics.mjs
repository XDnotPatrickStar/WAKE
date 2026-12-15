import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist']})
try{
 const p=await b.newPage({viewport:{width:1920,height:1080}})
 p.setDefaultTimeout(45000)
 const errors=[]
 p.on('pageerror',e=>{console.error(String(e).slice(0,160));errors.push(e)})
 p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,180));errors.push(m.text())}})
 const wait=()=>p.waitForFunction(()=>window.wake&&wake.frames>5&&!wake.report().changing&&document.querySelector('#loading').hidden)
 const sleep=ms=>p.waitForTimeout(ms)
 const shot=async name=>{await sleep(470);await p.screenshot({path:'tests/classics-'+name+'.jpg',quality:93})}
 const key=async k=>{await p.keyboard.press(k);await sleep(135)}
 const report=()=>p.evaluate(()=>wake.report())
 for(const id of [0,1,2]){
  await p.goto(pathToFileURL(resolve('dist/WAKE.html')).href+'?test&map='+id)
  await wait();assert.equal((await report()).mapId,id);await shot('menu'+id)
  await key('t');await shot('dusk'+id);await key('t')
  if(!id){await key('g');await shot('atlas');await key('Escape');await key('o');await shot('options');await key('Escape')}
  for(const reversed of [false,true]){
   const opt=await p.evaluate(()=>mix().opt)
   if(opt.reverse!==reversed)await key('v')
   if(opt.rain!==reversed)await key('y')
   await p.evaluate(()=>{wake.start('race');wake.drive(true);wake.step(515)})
   await shot('run'+id+'-'+reversed)
   for(let i=0;i<4;i++){
    await p.evaluate(()=>wake.step(1215));await shot('run'+id+'-'+reversed+'-'+i)
   }
   const m=await report()
   console.log(id,reversed,m.phase,m.fps,m.quality,m.calls,m.triangles,m.boats[0])
   await p.evaluate(()=>wake.step(24000))
   const end=await report()
   console.log('finish',end.phase,end.elapsed,end.boats[0])
   assert.equal(end.phase,'done')
   assert.equal(end.boats[0][0],49)
   await p.evaluate(()=>wake.home());await wait()
  }
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
