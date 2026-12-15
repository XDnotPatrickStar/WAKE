// Recreate the hall's sRGB CubeUV texture. Never compile PMREM shaders during play.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
const result=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
${softbox.toString()}
window.bake=()=>{
 const r=new T.WebGLRenderer()
 const prefilter=new T.PMREMGenerator(r)
 const map=prefilter.fromEquirectangular(softbox())
 const {width:w,height:h}=map
 const data=new Uint16Array(w*h*4)
 r.readRenderTargetPixels(map,0,0,w,h,data)
 const out=document.createElement('canvas')
 out.width=w;out.height=h
 const ctx=out.getContext('2d'),img=ctx.createImageData(w,h)
 for(let i=0;i<data.length;i++){
  const x=T.DataUtils.fromHalfFloat(data[i])
  img.data[i]=i%4===3?255:255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)
 }
 ctx.putImageData(img,0,0)
 return out.toDataURL('image/png')
}
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage()
 await p.addScriptTag({content:result.outputFiles[0].text})
 const url=await p.evaluate(()=>window.bake())
 writeFileSync('src/postcards/softbox.png',Buffer.from(url.split(',')[1],'base64'))
}finally{await browser.close()}

function softbox(){
 const bitmap=document.createElement('canvas');bitmap.width=1024;bitmap.height=512
 const c=bitmap.getContext('2d')
 {
  c.fillStyle='#171d26';c.fillRect(0,0,1024,512)
  const bounce=c.createLinearGradient(0,299,0,512)
  bounce.addColorStop(0,'#8a7353');bounce.addColorStop(.22,'#2c3f4f');bounce.addColorStop(.34,'#ebe4d6')
  bounce.addColorStop(.43,'#453327');bounce.addColorStop(1,'#57616d')
  c.fillStyle=bounce;c.fillRect(0,299,1024,213)
  c.fillStyle='#4c4852';c.fillRect(0,276,1024,44)
  for(let i=0;i<16;i++){
   c.fillStyle=i%5===2?'#ceeeff':i%3?'#60584d':'#fff8e2'
   c.fillRect(i*64,147,38,120)
   c.fillStyle='#ffffee';c.fillRect(i*64,90,60,14)
   c.fillStyle='#d7e1e6';c.fillRect(i*64,303,58,8)
  }
  c.fillStyle='#dbf0ff';c.fillRect(115,117,280,134)
  c.fillStyle='#55667b'
  for(let i=0;i<4;i++)c.fillRect(117+70*i,117,5,134)
 }
 const t=new T.CanvasTexture(bitmap);t.colorSpace=T.SRGBColorSpace
 t.mapping=T.EquirectangularReflectionMapping
 return t
}
