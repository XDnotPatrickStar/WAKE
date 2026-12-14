import * as T from 'three'
import {stampLogo} from './craft.js'

// Only the preview renders here. Rotate the craft under fixed studio lighting
// so dragging never obscures it behind the cyclorama or the control panel.
export function createStudio(){
 const room=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.03,55)
 const light=(color,power,x,y,z)=>{
  const l=new T.DirectionalLight(color,power)
  l.position.set(x,y,z);room.add(l);return l
 }
 const key=light(0xfff4ea,2.42,3,6,4)
 key.castShadow=true
 key.shadow.mapSize.set(1024,1024)
 Object.assign(key.shadow.camera,{left:-2.9,right:2.9,bottom:-2.9,top:2.9,near:1,far:15})
 key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.003;key.shadow.bias=-.0003
 light(0xacf8ff,2.8,-4,2,-3)
 light(0xffdba6,1.85,2,1,-4)
 room.add(new T.HemisphereLight(0xf2fbff,0x8daac7,1.53))
 const basic=color=>new T.MeshBasicMaterial({color})
 function add(geometry,material,x,y,z){
  const m=new T.Mesh(geometry,material)
  m.position.set(x,y,z);room.add(m);return m
 }
 const cv=document.createElement('canvas');cv.width=2048;cv.height=1024
 const c=cv.getContext('2d')
 const wash=c.createRadialGradient(1024,740,40,1024,740,1050)
 wash.addColorStop(0,'#85b1b7');wash.addColorStop(.38,'#41616b');wash.addColorStop(1,'#152b38')
 c.fillStyle=wash;c.fillRect(0,0,2048,1024)
 c.save();c.transform(1,0,-.25,1,0,0)
 for(let i=0;i<2450;i+=16){
  c.fillStyle=i%160?'#9ddfff05':'#98ceff0d';c.fillRect(i,0,3,1024)
 }
 c.restore()
 c.globalAlpha=.11;stampLogo(c,678,524,692,136,'#c3efff','#88efff')
 c.globalAlpha=1
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace
 add(new T.PlaneGeometry(28,14),new T.MeshBasicMaterial({map:tex}),0,3.3,-6)
 // Long strip lights reflected in the visor, lacquer and brushed metal.
 const studio=document.createElement('canvas')
 studio.width=1024;studio.height=512
 const lightMap=studio.getContext('2d')
 lightMap.fillStyle='#121928';lightMap.fillRect(0,0,1024,512)
 for(let x=0;x<1024;x+=128){
  lightMap.fillStyle='#eefaff';lightMap.fillRect(x,162,93,22)
  lightMap.fillStyle='#92ddff';lightMap.fillRect(x+1,198,94,7)
  lightMap.fillStyle='#426382';lightMap.fillRect(x+4,255,95,28)
 }
 const softbox=room.environment=new T.CanvasTexture(studio)
 softbox.colorSpace=T.SRGBColorSpace;softbox.mapping=T.EquirectangularReflectionMapping
 room.environmentIntensity=1.65
 const deck=add(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x132939,roughness:.56}),0,-.5,0)
 deck.rotation.x=-Math.PI/2
 const grid=new T.GridHelper(32,48,0x1c3847,0x1c3847);grid.position.y=-.495;room.add(grid)
 for(const s of [-1,1]){
  for(let i=0;i<3;i++){
   const bar=add(new T.BoxGeometry(.04,5,.05),basic(i===0?0xbafcff:0x5f8d96),s*(4.65+.25*i),1,-5.95)
   bar.rotation.z=-.3
  }
 }
 const metal=new T.MeshStandardMaterial({color:0x233942,roughness:.43,metalness:.16})
 add(new T.CylinderGeometry(2.29,2.42,.2,160),metal,0,-.4,0)
 const top=add(new T.CylinderGeometry(2.27,2.31,.075,160),new T.MeshStandardMaterial({color:0x3f555d,roughness:.53}),0,-.276,0)
 top.receiveShadow=true
 function ring(r,w,y,m,arc=Math.PI*2,a=0){
  const band=add(new T.RingGeometry(r,r+w,160,1,a,arc),m,0,y,0)
  band.rotation.x=-Math.PI/2
 }
 const trim=basic(0x9dede0)
 ring(2.215,.016,-.234,trim)
 ring(1.94,.009,-.234,basic(0x7493a5))
 for(let k=0;k<3;k++)ring(2.15,.044,-.233,basic(0x0bdbc0),.42,Math.PI*2/3*k+.27)
 // Soft contact patch below the hull.
 const shadow=add(new T.PlaneGeometry(1.9,4.3),new T.ShaderMaterial({
  vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4(.003,.016,.033,.85*(1.-smoothstep(.12,1.,length(p))));}',
  transparent:true,depthWrite:false}),0,-.231,0)
 shadow.rotation.x=-Math.PI/2
 const cradle=new T.Group();room.add(cradle);cradle.add(shadow)
 const focus={
  helmet:[-2.38,1.31,2.05,.18],visor:[-2.86,1.35,1.78,.09],
  suit:[-1.52,1.02,3.18,.16],number:[-.35,1.09,2.76,.16],
  bow:[-2.35,.54,6.4,.30],kit:[-.95,.54,6.8,.23],decal:[-1.61,.57,6.55,.17],
  fins:[-1.19,.045,5.55,.13],pump:[-.10,.055,3.82,.06],nozzle:[-.22,.055,3.45,.055]
 }
 const hero=[-2.16,.55,6.72,.235]
 let [yaw,height,range,elev]=hero,target=hero.slice()
 return {
  show(model){
   cradle.add(model);model.position.set(0,0,0);model.rotation.set(0,0,0)
   ;[yaw,height,range,elev]=hero;target=hero.slice()
  },
  focus(k){target=(focus[k]||hero).slice()},
  turn(dx,dy){
   target[0]+=dx
   target[3]=T.MathUtils.clamp(target[3]+dy,.035,.79)
  },
  zoom(delta){target[2]=T.MathUtils.clamp(target[2]*Math.exp(delta),target[1]<.8?2.35:1.42,8.4)},
  render(renderer,model,dt,t){
   const ease=1-Math.exp(-dt*11)
   yaw+=Math.atan2(Math.sin(target[0]-yaw),Math.cos(target[0]-yaw))*ease
   height+=(target[1]-height)*ease;range+=(target[2]-range)*ease;elev+=(target[3]-elev)*ease
   cradle.rotation.y=yaw;model.userData.pose(0,0,0,0,t)
   const r=range*Math.max(1,1.73*innerHeight/innerWidth)
   camera.setViewOffset(innerWidth,innerHeight,-.1875*innerWidth,.06*innerHeight,innerWidth,innerHeight)
   camera.position.set(0,height+r*Math.sin(elev),r*Math.cos(elev))
   camera.lookAt(0,height,0)
   renderer.info.reset();renderer.shadowMap.needsUpdate=true;renderer.render(room,camera)
  }
 }
}
