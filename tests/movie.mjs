import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
try{
 const page=await browser.newPage({viewport:{width:800,height:450}})
 await page.goto(pathToFileURL(resolve('WAKE-Coral-Bay.mp4')).href)
 await page.evaluate(async()=>{const v=document.querySelector('video');window.v=v;v.muted=true;v.controls=false;await v.play()})
 for(let n=1;n<=5;n++){
  await page.waitForTimeout(3750)
  console.log(await page.evaluate(()=>[v.videoWidth,v.duration,v.currentTime,v.webkitAudioDecodedByteCount,v.webkitDecodedFrameCount,v.webkitDroppedFrameCount,v.error?.message]))
  await page.screenshot({path:'tests/video-'+n+'.jpg',quality:85})
 }
}finally{await browser.close()}
