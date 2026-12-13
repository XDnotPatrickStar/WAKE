import {chromium} from 'playwright-core'
import fs from 'node:fs'
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'})
const page=await browser.newPage()
const images=[]
for(const size of [16,32,48,64,128,256]){
 const url=await page.evaluate(size=>{
  const c=document.createElement('canvas')
  c.height=c.width=size
  const g=c.getContext('2d')
  g.scale(size/256,size/256)
  const grad=g.createLinearGradient(90,20,185,256)
  grad.addColorStop(0,'#08384e');grad.addColorStop(1,'#011324')
  g.fillStyle=grad;g.beginPath();g.roundRect(0,0,256,256,54);g.fill()
  g.translate(21,73);g.scale(2.55,3.04)
  g.fillStyle='#daff31';g.fill(new Path2D('M0 1h15l7 23L38 1h14l6 22L72 1h12L62 35H48l-6-20-14 20H11z'))
  return c.toDataURL()
 },size)
 images.push({size,png:Buffer.from(url.split(',')[1],'base64')})
}
await browser.close()
const header=Buffer.alloc(6+images.length*16);header[2]=1;header[4]=images.length
let offset=header.length
images.forEach(({size,png},i)=>{
 const j=6+i*16;header[j]=header[j+1]=size%256;header[j+4]=1;header[j+6]=32
 header.writeUInt32LE(png.length,j+8);header.writeUInt32LE(offset,j+12);offset+=png.length
})
fs.writeFileSync('src/WAKE.ico',Buffer.concat([header,...images.map(i=>i.png)]))
