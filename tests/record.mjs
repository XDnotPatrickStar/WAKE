import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}})
 page.on('pageerror',e=>console.log(e.message))
 await page.addInitScript(()=>{
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(...args){
   if(args[0]===this.context.destination){
    const sink=this.context.createMediaStreamDestination()
    if(!window.capture){
     window.capture={ctx:this.context,streams:[],master:this.context.createMediaStreamDestination()}
     window.sound=capture.master.stream
    }
    const src=capture.ctx.createMediaStreamSource(sink.stream)
    src.connect(capture.master)
    capture.streams.push({src,sink})
    connect.call(this,sink)
   }
   return connect.apply(this,args)
  }
 })
 await page.goto(pathToFileURL(resolve('dist/WAKE.html')).href+'?test')
 await page.waitForFunction(()=>window.wake&&wake.frames>14)
 await page.keyboard.press('t')
 await page.waitForTimeout(720)
 await page.keyboard.press('h');await page.keyboard.press('Escape')
 await page.waitForFunction(()=>window.sound?.active&&capture.streams.length===1)
 const kind=await page.evaluate(()=>{
  const stream=document.querySelector('#world').captureStream(60)
  stream.addTrack(sound.getAudioTracks()[0])
  const mimeType=['video/mp4;codecs=avc1.42002a,mp4a.40.2','video/mp4;codecs=avc1.42E02A,opus','video/webm;codecs=vp9,opus'].find(m=>MediaRecorder.isTypeSupported(m))
  const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:14000000,audioBitsPerSecond:160000})
  const blobs=[]
  rec.ondataavailable=e=>blobs.push(e.data)
  window.out=new Promise((resolve,reject)=>{rec.onstop=()=>resolve(new Blob(blobs,{type:mimeType}));rec.onerror=e=>reject(e.error)})
  rec.start(1000)
  window.rec=rec
  return mimeType
 })
 console.log(kind)
 await page.waitForTimeout(2400)
 await page.keyboard.press('Enter');await page.evaluate(()=>wake.drive(true))
 await page.waitForFunction(()=>wake.report().elapsed>=17.4)
 console.log(await page.evaluate(()=>mix()))
 const report=await page.evaluate(async()=>{
  rec.stop()
  const movie=await out
  const video=document.createElement('video');video.muted=true;video.src=URL.createObjectURL(movie)
  wake.pause();document.body.append(video);video.style='position:absolute;inset:0;z-index:20';video.width=1600;video.height=900
  window.video=video
  await video.play()
  window.movie=movie
  return {bytes:movie.size,width:video.videoWidth,height:video.videoHeight,events:video.webkitAudioDecodedByteCount,fps:wake.report().fps}
 })
 console.log(report)
 const file='tests/radio-raw.'+(kind.includes('mp4')?'mp4':'webm')
 const fd=fs.openSync(file,'w')
 for(let start=0;start<report.bytes;start+=524288){
  const data=await page.evaluate(async start=>{
   const buf=new Uint8Array(await movie.slice(start,start+524288).arrayBuffer())
   let out=''
   for(let i=0;i<buf.length;i+=8192)out+=String.fromCharCode(...buf.subarray(i,i+8192))
   return btoa(out)
  },start)
  fs.writeSync(fd,Buffer.from(data,'base64'))
 }
 fs.closeSync(fd)
 console.log(file,await page.evaluate(()=>({seconds:video.currentTime,audio:video.webkitAudioDecodedByteCount,frames:video.webkitDecodedFrameCount})))
 await page.screenshot({path:'tests/playback.jpg',quality:88})
}finally{await browser.close()}

