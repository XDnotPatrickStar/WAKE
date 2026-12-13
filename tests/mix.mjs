import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',e=>console.log(e.message))
 await page.addInitScript(()=>{
  const connect=AudioNode.prototype.connect
  window.vu=[]
  AudioNode.prototype.connect=function(...args){
   if(args[0]===this.context.destination){
    const meter=this.context.createAnalyser()
    meter.fftSize=8192
    connect.call(this,meter)
    const buf=new Float32Array(8192)
    vu.push(()=>{meter.getFloatTimeDomainData(buf);return Math.sqrt(buf.reduce((s,x)=>s+x*x,0)/buf.length)})
   }
   return connect.apply(this,args)
  }
 })
 await page.goto(pathToFileURL(resolve('dist/WAKE.html')).href+'?test')
 await page.waitForFunction(()=>window.wake&&wake.frames>10)
 await page.keyboard.press('Enter')
 await page.evaluate(()=>wake.drive(true))
 for(let i=0;i<17;i++){
  if(i===11)await page.keyboard.press('b')
  if(i===14)await page.keyboard.press('b')
  const sample=await page.evaluate(async()=>{
   const sum=vu.map(()=>0)
   for(let j=0;j<8;j++){await new Promise(r=>setTimeout(r,108));vu.forEach((fn,i)=>sum[i]+=fn()/8)}
   return [wake.report().phase,mix().radio.index,sum.map(x=>x.toFixed(4))]
  })
  console.log(i,sample)
 }
}finally{await browser.close()}
