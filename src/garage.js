import {styleOptions,cleanStyle} from './styleKit.js'
import {parts,cleanTune,tuning} from './tuning.js'
import {setRunningLights} from './craft.js'
import {createStudio} from './studio.js'
import {drivers} from './series.js'

const tabs=['车手','艇身','性能']
const rows=[['suit','helmet','visor','number'],['hull','decal','kit'],['pump','nozzle','fins']]
const labels={suit:'赛服',helmet:'头盔',visor:'风镜',number:'号码',hull:'艇漆',decal:'拉花',kit:'外形套件',pump:'叶轮',nozzle:'喷口',fins:'侧翼'}
const num=v=>String(v).padStart(2,'0')
const clean=raw=>({...cleanStyle(raw),...cleanTune(raw)})
const count=k=>k==='number'?100:(parts[k]||styleOptions[k]).length
const name=(k,i)=>k==='number'?num(i):parts[k]?.[i][0]??styleOptions[k][i].name
const $=s=>document.querySelector(s)
export function garage(scene,model,stored,commit,cue){
 const base=[
  clean(stored),
  clean({number:42,helmet:1,suit:1,visor:1,hull:1,kit:3,decal:1,pump:1,nozzle:1,fins:1}),
  clean({number:93,helmet:3,suit:3,visor:3,hull:3,kit:1,decal:2,pump:2,nozzle:2,fins:2})
 ]
 let slots=base.map((d,i)=>stored?.slots?.[i]?clean(stored.slots[i]):d)
 let active=[1,2].includes(stored?.active)?stored.active:0,slot,working
 let studio,current=slots[active],draft,tab=1,row=0,spin=null,typed=''
 const root=$('#garage')
 const key=()=>rows[tab][row]
 const mod=()=>tuning(current)
 function install(){
  model.userData.customize(current)
  const driver=drivers[0]
  driver.num=num(current.number);driver.color=styleOptions.hull[current.hull].color
  $('#garageKey strong').textContent=driver.num
  $('#garageKey small').textContent=mod().modified?'改装组':'原厂组'
  $('#garageKey').style.setProperty('--paint',driver.color)
  $('#garageKey strong').style.color=[0,4,5,7].includes(current.hull)?'#fff':'#062137'
 }
 install()
 const choice=(k,i)=>{
  const entry=styleOptions[k]?.[i]
  if(!entry||k==='decal'||k==='kit')return ''
  return '<i style="--swatch:'+entry.color+';--trim:'+(entry.accent||entry.color)+'"></i>'
 }
 function draw(){
  const picker=$('#buildSlots')
  picker.innerHTML='<span>方案</span>'+working.map((v,i)=>'<button title="切换方案 Z / X" class="'+(i===slot?'chosen':'')+'">'+String.fromCharCode(65+i)+'</button>').join('')
  for(const [i,btn] of [...picker.querySelectorAll('button')].entries())btn.onclick=()=>switchSlot(i)
  const k=key(),n=draft[k],rack=$('#rack')
  $('#garageTabs').innerHTML=tabs.map((name,i)=>'<button class="'+(tab===i?'chosen':'')+'">'+name+'</button>').join('')
  for(const [i,btn] of [...$('#garageTabs').children].entries())btn.onclick=()=>selectTab(i)
  rack.innerHTML=rows[tab].map((f,i)=>'<div class="'+(i===row?'chosen':'')+'"><button>'+labels[f]+'</button><button aria-label="上一项">‹</button><button>'+choice(f,draft[f])+name(f,draft[f])+'</button><button aria-label="下一项">›</button></div>').join('')
  for(const [i,line] of [...rack.children].entries()){
   for(const [j,btn] of [...line.children].entries())btn.onclick=()=>{
    const picked=i===row
    if(!picked)selectRow(i)
    if(j===1||j===3||picked&&j===2)step(j===1?-1:1)
   }
  }
  const tray=$('#choices'),isNumber=k==='number'
  const swatch=['hull','helmet','visor','suit'].includes(k)
  tray.className=swatch?'palette':''
  tray.innerHTML=isNumber?'<span>输入两位数字　00 – 99</span>':Array.from({length:count(k)},(_,i)=>
   '<button title="'+name(k,i)+'" class="'+(i===n?'chosen':'')+'">'+(swatch?choice(k,i):name(k,i))+'</button>').join('')
  if(!isNumber)for(const [i,btn] of [...tray.children].entries())btn.onclick=()=>step(i-n)
  $('#garageTip').textContent=tab===2?parts[k][n][1]:''
  $('#garageTip').hidden=tab!==2
  const tune=tuning(draft)
  const stats=$('#modStats')
  stats.hidden=tab!==2
  if(tab===2){
   const list={
    pump:[['起步推力',tune.torque],['高速推力',tune.power]],
    nozzle:[['冲刺推力',tune.jet],['满充时长',1/tune.burn]],
    fins:[['转向速率',tune.yaw],['横向抓力',tune.grip]]
   }
   stats.innerHTML=list[k].map(([label,v])=>{
    const delta=Math.round((v-1)*100)
    return '<div>'+label+' <b style="color:'+(delta>0?'#dafe33':delta<0?'#ffab82':'#c0d9ea')+'">'+(delta>0?'+':'')+delta+'%</b><span><em style="width:'+v*70+'%"></em></span></div>'
   }).join('')
  }
  $('#pilotNo').textContent=num(draft.number)
  $('#rideClass').textContent=tuning(draft).modified?'改装组':'原厂组'
  $('#studioName').textContent=styleOptions.hull[draft.hull].name+'　/　'+styleOptions.kit[draft.kit].name
 }
 function switchSlot(i){
  slot=(i+3)%3;draft=working[slot];typed=''
  model.userData.customize(draft);draw();cue()
 }
 function selectTab(i){
  tab=(i+tabs.length)%tabs.length;selectRow(0)
 }
 function selectRow(i){
  row=(i+rows[tab].length)%rows[tab].length;typed=''
  studio.focus(key());draw();cue()
 }
 function refresh(){
  if(tab!==2)model.userData.customize(draft)
  draw();cue()
 }
 function step(delta){
  const k=key()
  draft[k]=(draft[k]+delta+count(k))%count(k);typed='';refresh()
 }
 function reset(){
  for(const k of rows[tab])draft[k]=clean()[k]
  typed='';refresh()
 }
 function close(apply){
  if(apply){slots=working;active=slot;current=slots[active]}
  root.hidden=true;spin=null;scene.add(model);install();cue()
  commit({slots,active},apply)
 }
 function open(){
  studio??=createStudio()
  working=slots.map(s=>({...s}));slot=active;draft=working[slot];tab=1;row=0;typed=''
  root.hidden=false;setRunningLights(false);studio.show(model);draw();cue()
 }
 const pad=$('#turntable')
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);spin=e.pointerId}
 pad.onpointermove=e=>{if(spin===e.pointerId)studio.turn(e.movementX*.009,e.movementY*.005)}
 pad.onlostpointercapture=()=>spin=null
 pad.onwheel=e=>studio.zoom(Math.sign(e.deltaY)*.105)
 $('#reframe').onclick=()=>studio.focus(null)
 $('#restore').onclick=reset
 $('#apply').onclick=()=>close(true)
 $('#cancel').onclick=()=>close(false)
 function input(code){
  if(code==='Escape')return close(false)
  if(code==='Enter')return close(true)
  if(code==='Space')return studio.focus(null)
  if(code==='KeyR')return reset()
  if(code==='KeyZ'||code==='KeyX')return switchSlot(slot+(code==='KeyZ'?-1:1))
  if(code==='KeyQ'||code==='KeyE'||code==='Tab')return selectTab(tab+(code==='KeyQ'?-1:1))
  if(code==='KeyW'||code==='ArrowUp')return selectRow(row-1)
  if(code==='KeyS'||code==='ArrowDown')return selectRow(row+1)
  if(code==='KeyA'||code==='ArrowLeft')return step(-1)
  if(code==='KeyD'||code==='ArrowRight')return step(1)
  if(key()==='number'&&/^(Digit|Numpad)[0-9]$/.test(code)){
   typed=(typed.length===2?'':typed)+code.at(-1);draft.number=Number(typed);refresh()
  }
 }
 return {open,input,mod,render(renderer,dt,t,keys){
  const axis=n=>Math.abs(n)>.15?n:0,g=navigator.getGamepads?.()[0]
  studio.turn((axis(g?.axes[2])+keys.has('KeyL')-keys.has('KeyJ'))*dt*2.5,axis(g?.axes[3])*dt*1.3)
  studio.render(renderer,model,dt,t)
 }}
}
