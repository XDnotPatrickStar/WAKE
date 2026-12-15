import * as T from 'three'
import {events} from './career.js'
import {galleryHall} from './galleryHall.js'
import {maps} from './tracks.js'
const code=n=>String(n).padStart(2,'0')
const clamp=T.MathUtils.clamp
const earned=x=>x.granted
function contents(data,model,rivals){
 const e=events().map((a,i)=>({...a,type:'cup',label:a.name,
  color:['#18deca','#62b6ff','#fdad35','#eb68e9','#f67723','#3ac88b','#598aff','#ffd55a'][i],
  granted:a.daily?Object.keys(data.cleared).some(k=>k.startsWith('daily')&&data.cleared[k]):!!data.cleared[a.id]
 }))
 const r=rivals.map(a=>({...a,type:'rival',label:a.driver+'   /   '+a.num,granted:!!data.cleared[a.id]}))
 const goal='宿敌对决　'+r.filter(earned).length+' / '+r.length
 return [
  {name:'中央展台',items:[{name:'RX-3',note:'白湾竞技场　/　当前座驾　#'+model.name.slice(-2)}]},
  {name:'赛事奖杯',items:e},
  {name:'宿敌展墙',items:r},
  {name:'最高荣誉',items:[{type:'final',name:'无冕之王',label:'UNCROWNED',note:goal,granted:r.every(earned)}]},
  {name:'生涯数据',items:[{name:'车手生涯',note:'白湾竞技场　/　荣誉档案'}]}
 ]
}
const arrow='<svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg>'
export function createGallery({renderer,model,profile,onClose,cue,rivals}){
 let room,root,sections,section=0,index=0,wall=false,yaw=0,pitch=0,zoom=1
 // Prime both shader variants while the startup curtain is up, before the
 // first interactive frame. Only one hall and one mirror are kept per game.
 let revision,day,entering=false,deferred=[],primed=false
 const loading=document.querySelector('#loading')
 function prepare(){
  const data=profile.data,today=new Date().toDateString()
  if(room){
   if(data.rev!==revision||today!==day){
    room.refresh(data,contents(data,model,rivals))
    revision=data.rev;day=today
   }
   return true
  }
  sections=contents(data,model,rivals)
  room=galleryHall(model,sections,data)
  if(!room)return false
  revision=data.rev;day=today
  const target=renderer.getRenderTarget()
  try{
   renderer.compile(room.hall,camera)
   renderer.setRenderTarget(room.floor.getRenderTarget())
   renderer.compile(room.hall,camera)
  }finally{renderer.setRenderTarget(target)}
  return true
 }
 function prime(){
  if(primed||root||entering)return
  try{
   if(!room&&!prepare())return
   primed=true
  // Render the real materials once at startup. The world pass overwrites
  // this back buffer before the browser presents it.
   render(0,0,true)
  }catch(e){
   primed=true;room?.dispose();room=null
   console.warn("Hall warmup skipped",e)
  }
 }
 let dx=0,dy=0,drag=null,frame=0
 const camera=new T.PerspectiveCamera(42,1,.025,50)
 const position=new T.Vector3(),aim=new T.Vector3(),want=new T.Vector3()
 const page=()=>sections[section],item=()=>page().items[index]
 const isCabinet=()=>section===1||section===2
 const viewed=()=>wall?page():item()
 function focus(s,indexWanted=0,wide=false){
  section=(s+sections.length)%sections.length
  index=(indexWanted+page().items.length)%page().items.length
  wall=wide&&isCabinet()
  pitch=yaw=0;zoom=1;frame=0
  root.dataset.area=String(section);root.dataset.mode=wall?'overview':'display'
  root.dataset.selection=String(index)
  root.querySelectorAll('.ghTabs button').forEach((b,i)=>b.classList.toggle('here',i===section))
  const i=item(),n=page().items.length
  let text=i.note,heading=i.name,progress=''
  if(isCabinet()){
   text=wall?'选择展品，近看奖杯与铭牌':section===1?i.goal:maps[i.map].name+'　/　'+i.name
   heading=wall?page().name:section===1?i.name:i.driver+'　/　'+i.num
   progress=wall?page().items.filter(earned).length+' / '+n+'　已获得':code(index+1)+' / '+code(n)
  }
  root.querySelector('.ghCaption').innerHTML=`<small>${progress}</small><strong>${heading}</strong>
    <span>${!wall&&i.type?(i.granted?'已收藏':'未获得')+'　·　':''}${text}</span>`
  root.querySelector('.ghDetail').textContent=wall?'近看展品':isCabinet()?'返回展墙':section===4?'查看数据':'近看展品'
  root.querySelector('.ghDetail').hidden=section===4
  root.querySelector('.ghTip').textContent=wall?'点击展品近看':section===4?'滚轮缩放':'拖动旋转　　滚轮缩放'
 }
 function choose(n){
  if(!room)return
  cue?.()
  if(n==='close'){onClose();return}
  if(n==='reset')return focus(section,index,isCabinet())
  if(n==='inspect'){
   if(section===4)return
   if(isCabinet())return focus(section,index,!wall)
   zoom=zoom<.95?1:section===0?.74:.8
   return
  }
  if(n==='prev'||n==='next'){
   const d=n==='prev'?-1:1
   if(isCabinet())return focus(section,wall?(d>0?0:-1):index+d)
   return focus(section+d,0,true)
  }
  focus(+n,0,true)
 }
 function open(){
  if(root||entering)return
  entering=true
  if(!prepare()){
   loading.querySelector('div').textContent='正在准备荣誉陈列室'
   loading.hidden=false
   return
  }
  showRoom()
 }
 function showRoom(){
  entering=false;dx=dy=0;loading.hidden=true
  const awards=sections.slice(1,4).flatMap(x=>x.items)
  root=document.createElement('div')
  root.id='gallery'
  root.innerHTML=`<div class="ghHeading"><button data-command="close" title="返回档案 · Esc">${arrow}</button>
   <b>荣誉陈列室</b><span>HALL OF HONOURS</span>
   <small>奖杯收藏</small><strong>${code(awards.filter(earned).length)}　/　${awards.length}</strong></div>
   <button class="ghPrev" data-command="prev" title="上一个">${arrow}</button>
   <button class="ghNext" data-command="next" title="下一个">${arrow}</button>
   <div class="ghBottom"><div class="ghCaption"></div>
    <button data-command="inspect" class="ghDetail"></button>
    <div class="ghTabs">${sections.map((s,n)=>`<button data-command="${n}">${s.name}</button>`).join('')}</div>
    <div class="ghKeys">Q / E　切换展区　　← →　切换展品　　空格　复位　　Esc　退出<span class="ghTip"></span></div>
   </div>`
  document.body.appendChild(root)
  root.onclick=e=>{
   const b=e.target.closest('[data-command]')
   if(b)choose(b.dataset.command)
  }
  root.onpointerdown=e=>{
   if(e.target.closest('button'))return
   drag={x:e.clientX,y:e.clientY,travel:0}
   root.setPointerCapture(e.pointerId)
  }
  root.onpointermove=e=>{
   if(!drag)return
   const x=e.clientX-drag.x,y=e.clientY-drag.y
   drag.travel+=Math.abs(x)+Math.abs(y)
   if(!wall&&section!==4){
    yaw+=x*.012
    pitch=clamp(pitch+y*.004,-.12,.35)
   }
   drag.x=e.clientX;drag.y=e.clientY
  }
  function pick(e){
   const ray=new T.Raycaster()
   ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
   return page().items.findIndex(i=>ray.intersectObject(i.hit,false).length)
  }
  root.onpointerup=e=>{
   if(drag?.travel<6&&wall){
    const idx=pick(e)
    if(idx>=0){cue?.();focus(section,idx)}
   }
   drag=null
  }
  root.onpointercancel=()=>{drag=null}
  root.onwheel=e=>{
   e.preventDefault()
   if(wall&&e.deltaY<0){const n=pick(e);return focus(section,n>=0?n:index)}
   zoom=clamp(zoom*Math.exp(e.deltaY*.001),section===4?.87:.59,1.18)
  }
  focus(0)
  render(.001,0,true)
  for(const key of deferred)input(key)
  deferred=[]
 }
 function input(code){
  if(entering){
   if(code==='Escape')onClose()
   else if(deferred.length<10)deferred.push(code)
   return
  }
  if(!root)return
  const command={ArrowLeft:'prev',ArrowRight:'next',KeyA:'prev',KeyD:'next',Escape:'close',Enter:'inspect',Space:'reset',KeyR:'reset'}
  if(command[code])return choose(command[code])
  if(['KeyQ','ArrowUp'].includes(code))return choose(section-1)
  if(['KeyE','ArrowDown','Tab'].includes(code))return choose(section+1)
  if(['KeyJ','KeyL'].includes(code))yaw+=(code==='KeyJ'?-1:1)*.35
  if(['KeyW','KeyS','Minus','Equal'].includes(code))zoom=clamp(zoom+(['KeyS','Minus'].includes(code)?.1:-.1),section===4?.87:.59,1.18)
 }
 function render(dt,t,instant=false){
  if(entering){
   if(prepare())showRoom()
   return
  }
  if(!root&&!instant)return
  const a=viewed(),ease=instant?1:1-Math.exp(-dt*9.7)
  frame++
  dx+=(yaw-dx)*ease;dy+=(pitch-dy)*ease
  for(const s of sections)for(const it of s.items){
   for(const f of it.figures||[]){
    const offset=it===a?dx:0
    f.object.rotation.y=f.angle+offset
   }
  }
  const aspect=innerWidth/innerHeight
  const bearing=a.yaw||0
  const elevation=(section===0?.229:section===3?.086:.052)+(wall?0:dy)
  const r=(wall?5.63:[5.08,2.14,2.14,5.18,5.27][section])*zoom
  want.set(Math.sin(bearing)*Math.cos(elevation),Math.sin(elevation),Math.cos(bearing)*Math.cos(elevation)).multiplyScalar(r).add(a.target)
  position.lerp(want,ease)
  aim.lerp(a.target,ease)
  camera.position.copy(position)
  camera.fov=2*Math.atan(Math.tan(21*Math.PI/180)*Math.max(1,1.67/aspect))*180/Math.PI
  camera.setViewOffset(innerWidth,innerHeight,0,(section===0?0:wall?.035:.058)*innerHeight,innerWidth,innerHeight)
  camera.lookAt(aim)
  if(frame>70&&Math.abs(dx-yaw)<.001&&Math.abs(dy-pitch)<.001&&position.distanceToSquared(want)<.000001&&frame%2===1)return
  renderer.info.reset()
  renderer.render(room.hall,camera)
 }
 function close(){
  loading.hidden=true;entering=false;deferred=[]
  root?.remove();root=null;drag=null
 }
 return {prime,open,input,render,close}
}
