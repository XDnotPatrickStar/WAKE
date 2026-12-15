// Regenerate the transparent headshots from the same 3D riders used by the game.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
const code=await build({stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {createCraft} from './src/craft.js'
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 const frame=renderer.domElement,scene=new T.Scene(),camera=new T.PerspectiveCamera(20,1,.04,12)
 renderer.setSize(660,660)
 const beam=(x,y,z,c,k)=>{const l=new T.DirectionalLight(c,k);l.position.set(x,y,z);scene.add(l)}
 scene.add(new T.HemisphereLight(0xdcf6ff,0x9ba6be,1.35))
 beam(2,4,-2,0xfff2d8,2.24);beam(-1,2,4,0xf4faff,3.1);beam(-4,0,-1,0x97dfff,1.15)
 window.portrait=i=>{
  const model=createCraft(i)
  model.userData.pose(.14,0,0,0,0)
  scene.add(model)
  camera.position.set(1.42,1.255,-1.54)
  camera.lookAt(0,1.215,-.001)
  renderer.render(scene,camera);scene.remove(model)
  return frame.toDataURL('image/webp',.936).split(',')[1]
 }
`},bundle:true,format:'iife',write:false})
const b=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--ignore-gpu-blocklist']})
try{
 const p=await b.newPage()
 await p.addScriptTag({content:code.outputFiles[0].text})
 for(let i=1;i<8;i++){
  const data=Buffer.from(await p.evaluate(id=>window.portrait(id),i),'base64')
  if(data.length<4200)throw Error('Portrait is empty')
  writeFileSync('src/postcards/rider'+i+'.webp',data)
  console.log(i,data.length)
 }
}finally{await b.close()}
