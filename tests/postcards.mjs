// Capture the in-game scenery for the track selector with a director camera.
// Uses a temporary build so that production code does not contain the camera override.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const views=[
 [[0,24,153,9,16,23,57],[7,10,147,86,7,57,57],[-19,31,180,91,6,23,55],[-10,14,135,115,16,49,52]],
 [[-4,7,186,10,18,7,50],[-21,30,208,20,23,54,61],[41,11,-38,96,50,-199,58],[344,11,-224,177,25,-200,56],[-22,32,27,180,20,-73,59],[55,9,-28,175,21,-54,67],[81,41,28,182,18,-51,66]],
 [[-7,12,191,7,24,52,61],[10,9,147,5,22,54,64],[8,28,438,150,50,71,63],[468,10,-60,333,27,-15,68]],
 [[3,12,58,-6,34,-172,66],[7,10,8,16,38,-177,66],[0,12,158,-6,34,-173,65],[0,10,-32,8,26,-198,65],[24,22,247,-10,34,-90,66],[0,31,115,8,44,-114,67],[-6,7,30,5,35,-153,75],[-1,12,44,5,39,-180,75]],
 [[0,9,105,0,33,-119,67],[0,16,182,2,19,-98,59],[8,5,79,4,26,-100,65],[-10,23,113,30,28,-62,64],[6,12,155,0,21,-109,55]],
 [[0,9,152,0,20,-63,60],[-6,18,121,15,23,-84,66],[0,4,35,0,22,-63,67],[-4,11,94,17,23,-53,62],[6,19,143,22,19,-45,63]]
]
const src=readFileSync('src/main.js','utf8').replace('camera.updateProjectionMatrix();camera.updateMatrixWorld()',`
 if(window.pov){
  const [x,y,z,u,v,w,h]=window.pov
  camera.up.set(0,1,0);camera.position.set(x,y,z);camera.lookAt(u,v,w);camera.fov=h
  models[0].visible=false
 }
 camera.updateProjectionMatrix();camera.updateMatrixWorld()`).replace('const yaw=anchors[mapId][2]+', 'const yaw=(window.yaw??anchors[mapId][2])+')
const bundle=await build({stdin:{contents:src,resolveDir:resolve('src')},bundle:true,format:'iife',minify:true,loader:{'.png':'dataurl','.webp':'dataurl','.jpg':'dataurl'},write:false})
const html=readFileSync('src/index.html','utf8').replace('/*STYLE*/',()=>readFileSync('src/game.css','utf8')).replace('/*GAME*/',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
writeFileSync('tests/director.html',html)
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
try{
 const page=await browser.newPage({viewport:{width:process.argv.includes('hd')?1920:720,height:process.argv.includes('hd')?1080:470}})
 page.on('pageerror',e=>console.error(e))
 for(const id of process.argv.includes('classic')?[0,1,2]:process.argv.includes('port')?[1]:process.argv.includes('jungle')?[5]:process.argv.includes('peaks')?[4]:process.argv.includes('night')?[3]:[0,1,2,3,4,5]){
  await page.goto(pathToFileURL(resolve('tests/director.html')).href+'?test&map='+id)
  await page.waitForFunction(()=>window.wake&&wake.frames>4)
  await page.addStyleTag({content:'#menu,#radio{display:none!important}'})
  const shoot=async name=>{
   await page.waitForTimeout(270)
   await page.screenshot({path:'tests/'+name+'.jpg',quality:94})
  }
  if(id>0){
   const anchors=id===5?[[3,142,.015],[0,112,-.1],[0,70,-.12]]:id===4?[[2,104,.04],[-3,118,.06],[0,149,-.13]]:id===3?[[-2,66,-.161],[1,53,-.24],[5,38,-.202],[0,81,-.18]]:id===1?[[-15,59,1.23],[-12,76,.98],[34,18,1.4]]:[[26,459,.58],[0,224,.21],[436,6,-1.9]]
   for(const [k,[x,z,yaw]] of anchors.entries()){
    await page.evaluate(([x,z,yaw])=>{window.yaw=yaw;Object.assign(wake.boats[0],{x,z,heading:yaw+.61})},[x,z,yaw])
    await shoot('title-'+id+'-'+k)
   }
  }
  for(const [i,a] of views[id].entries()){
   await page.evaluate(a=>window.pov=a,a)
   await shoot('view-'+id+'-'+i)
  }
  if(id<=2||id===4||id===5){
   await page.keyboard.press('t')
   for(const [i,a] of views[id].entries()){
    await page.evaluate(a=>window.pov=a,a)
    await shoot('sun-'+id+'-'+i)
   }
  }
 }
}finally{await browser.close()}
