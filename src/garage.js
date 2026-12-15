import {styleOptions,cleanStyle} from './styleKit.js'
import {parts,cleanTune,tuning} from './tuning.js'
import {setRunningLights} from './craft.js'
import {createStudio} from './studio.js'
import {drivers} from './series.js'
import {crown} from './rivals.js'
import {available} from './catalog.js'
import {boutique} from './shop.js'

const tabs=['车手','艇身','性能']
const rows=[['suit','helmet','visor','number'],['hull','decal','kit'],['pump','nozzle','fins']]
const labels={suit:'赛服',helmet:'头盔',visor:'风镜',number:'号码',hull:'艇漆',decal:'拉花',kit:'外形套件',pump:'叶轮',nozzle:'喷口',fins:'侧翼'}
const num=v=>String(v).padStart(2,'0')
const clean=raw=>({...cleanStyle(raw),...cleanTune(raw)})
const count=k=>k==='number'?100:(parts[k]||styleOptions[k]).length
const name=(k,i)=>k==='number'?num(i):parts[k]?.[i][0]??styleOptions[k][i].name
const $=s=>document.querySelector(s)
export function garage(scene,model,stored,commit,cue,market={}){
 const choices=k=>Array.from({length:count(k)},(_,i)=>i).filter(i=>available(market,k,i))
 function owned(raw){
  const gear=clean(raw)
  for(const k in gear)if(!available(market,k,gear[k]))gear[k]=0
  return gear
 }
 const base=[
  owned(stored),
  clean({number:42,helmet:1,suit:1,visor:1,hull:1,kit:3,decal:1,pump:1,nozzle:1,fins:1}),
  clean({number:93,helmet:3,suit:3,visor:3,hull:3,kit:1,decal:2,pump:2,nozzle:2,fins:2})
 ]
 let slots=base.map((d,i)=>stored?.slots?.[i]?owned(stored.slots[i]):d)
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
  $('#garageKey small').textContent=String.fromCharCode(65+active)+'　'+(mod().modified?'改装组':'原厂组')
  $('#garageKey').style.setProperty('--paint',driver.color)
  const rgb=parseInt(driver.color.slice(1),16)
  $('#garageKey strong').style.color=((rgb>>16)*.299+(rgb>>8&255)*.587+(rgb&255)*.114)<155?'#fff':'#062137'
 }
 install()
 const choice=(k,i)=>{
  const entry=styleOptions[k]?.[i]
  if(!entry||k==='decal'||k==='kit')return ''
  return '<i style="--swatch:'+entry.color+';--trim:'+(entry.end||entry.accent||entry.color)+'"></i>'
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
  const visible=choices(k)
  tray.innerHTML=isNumber?'<span>输入两位数字　00 – 99</span>':visible.map(i=>
   '<button title="'+name(k,i)+'" class="'+(i===n?'chosen':'')+'">'+(swatch?choice(k,i):name(k,i))+'</button>').join('')
  if(!isNumber)for(const [i,btn] of [...tray.children].entries())btn.onclick=()=>step(i-visible.indexOf(n))
  tray.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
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
    return '<div>'+label+' <b style="color:'+(delta>0?'#008470':delta<0?'#b65b31':'#546871')+'">'+(delta>0?'+':'')+delta+'%</b><span><em style="width:'+v*70+'%"></em></span></div>'
   }).join('')
  }
  $('#fitCrown').hidden=!crown.every(id=>market.owns?.(id))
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
  studio.focus(key()==='kit'&&draft.kit===4?'bow':key());draw();cue()
 }
 function refresh(){
  model.userData.customize(draft)
  draw();cue()
 }
 function step(delta){
  const k=key()
  const ids=choices(k)
  const previous=draft[k]
  draft[k]=ids[(ids.indexOf(previous)+delta+ids.length)%ids.length]
  if(k==='kit'&&(previous===4||draft[k]===4))studio.focus(draft[k]===4?'bow':'kit')
  typed='';refresh()
 }
 function reset(){
  for(const k of rows[tab])draft[k]=clean()[k]
  typed='';refresh()
 }
 function close(apply){
  if(apply){
   if(market.save&&market.save({slots:working,active:slot})===false){
    $('#garageTip').hidden=false;$('#garageTip').textContent=market.error?.()||'方案未保存。';return
   }
   slots=working;active=slot;current=slots[active]
  }
  root.hidden=true;spin=null;scene.add(model);install();cue()
  commit({slots,active},apply&&!market.save)
 }
 const shop=boutique(root,market,{
  cue,current:()=>current,letter:()=>String.fromCharCode(65+active),
  preview:look=>model.userData.customize(look),
  equip:gear=>{
   const next=slots.map((s,i)=>i===active?owned(gear):s)
   if(!market.save||market.save({slots:next,active})===false)return false
   slots=next;current=slots[active];install();return true
  },
  focus:k=>studio.focus(k),exit:()=>close(false)
 })
 function open(store=false){
  studio??=createStudio()
  working=slots.map(s=>({...s}));slot=active;draft=working[slot];tab=1;row=0;typed=''
  root.hidden=false;setRunningLights(false);studio.show(model)
  if(store===true)return shop.open()
  draw();cue()
 }
 const pad=$('#turntable')
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);spin=e.pointerId}
 pad.onpointermove=e=>{if(spin===e.pointerId)studio.turn(e.movementX*.009,e.movementY*.005)}
 pad.onlostpointercapture=()=>spin=null
 pad.onwheel=e=>studio.zoom(Math.sign(e.deltaY)*.105)
 $('#reframe').onclick=()=>studio.focus(null)
 $('#restore').onclick=reset
 function fitCrown(){
  if(!crown.every(id=>market.owns?.(id)))return
  for(const id of crown){
   const [part,n]=id.split('.')
   draft[part]=Number(n)
  }
  typed='';tab=1;row=0;studio.focus(null);refresh()
 }
 $('#fitCrown').onclick=fitCrown
 $('#apply').onclick=()=>close(true)
 $('#cancel').onclick=()=>close(false)
 function input(code){
  if(shop.active())return shop.input(code)
  if(code==='Escape')return close(false)
  if(code==='Enter')return close(true)
  if(code==='Space')return studio.focus(null)
  if(code==='KeyR')return reset()
  if(code==='KeyC')return fitCrown()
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
