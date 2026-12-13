import * as T from 'three'
import {mapId,maps,setMap,setRaceSeed} from './sim.js'
import {Items,ITEMS} from './items.js'
import {trace,routeCards,difficulty,drivers,roundReport,initSeries,slotPanel} from './series.js'
import {gates,islands,docks,track,N,length,clamp,damp,wrap,dist,sea,boat,resetBoat,rank,aiInput,tickBoat,contacts,hitGate} from './sim.js'
import {buildIslands} from './islands.js'
import {buildLife,moorings} from './life.js'
import {swell,setSwell,setReverse} from './sim.js'
import {createRadio,stations} from './radio.js'
import {createCraft,setRunningLights} from './craft.js'
import {createEffects} from './effects.js'
import {buildSea} from './sea.js'
import {buildCourse} from './course.js'
import {garage} from './garage.js'
import {createBloom} from './bloom.js'

const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const testing=location.search.includes('test')
function read(k,d){try{return JSON.parse(localStorage.getItem('wake.'+k))??d}catch{return d}}
function save(k,v){try{localStorage.setItem('wake.'+k,JSON.stringify(v))}catch{}}
const opt={vol:.65,quality:3,level:1,view:0,shake:1,mute:false,station:0,music:.76,reverse:false,sunset:false,classic:0,...read('prefs',{})}
if(!testing&&!new URLSearchParams(location.search).has('map'))setMap(opt.map??4)
const radio=createRadio()
radio.tune(opt.station)
let lastTune='',popupUntil=0,unlocked=false
function unlockSound(){
 fx.unlock()
 radio.unlock(fx.mixer)
 unlocked=true
}
function mixLevels(){
 const master=opt.mute?0:opt.vol
 fx.setVolume(master*(opt.station<0?1:1-.32*opt.music))
 radio.volume(master*opt.music)
}
function cycleRadio(skip=false){
 unlockSound()
 if(skip&&opt.station>=0)radio.next()
 else{
  opt.station=opt.station===stations.length-1?-1:opt.station+1
  radio.tune(opt.station);mixLevels();save('prefs',opt)
 }
 lastTune=''
}
function broadcast(){
 radio.update(phase,boats[0]?.boost||0)
 const {index,track}=radio.info(),s=stations[index]
 const key=[index,track,opt.mute,opt.music,unlocked,phase].join('/')
 const bar=$('#radio')
 if(lastTune!==key){
  lastTune=key;popupUntil=performance.now()+3400
  const silent=opt.mute||!opt.vol||!opt.music||!s
  $('#station b').textContent=s?s.name+'  /  '+s.fm:'电台已关闭'
  $('#station small').textContent=!s?'按 B 打开':silent?'静音':!unlocked?'开始游戏后播放':s.tracks[track]+'  ·  '+s.genre
  bar.classList.toggle('off',!!silent||!unlocked)
  bar.classList.toggle('driving',phase!=='menu')
  bar.hidden=phase==='pause'||phase==='done'
  $('#skip').hidden=!s
 }
 bar.classList.toggle('quiet',phase!=='menu'&&(performance.now()>popupUntil||!s||phase==='count'))
}
$('#station').onclick=()=>cycleRadio()
$('#skip').onclick=()=>cycleRadio(true)
function clock(s){
 const ms=Math.round(s*1000)
 return [Math.floor(ms/60000),Math.floor(ms/1000)%60].map(v=>String(v).padStart(2,'0')).join(':')+'.'+String(ms%1000).padStart(3,'0')
}
const renderer=new T.WebGLRenderer({canvas:$('#world'),powerPreference:'high-performance',antialias:true,alpha:false})
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
renderer.info.autoReset=false
const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
console.log(gpu)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.075,1550)
scene.fog=new T.FogExp2(0xbadeee,.0019)
const sun=new T.DirectionalLight(0xfff1d6,2.37)
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-43,right:43,top:43,bottom:-43,near:1,far:250})
sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.029;sun.shadow.bias=-.00022
scene.add(sun,sun.target,new T.HemisphereLight(0xf2faff,0xa4daee,1.74))
const ocean=buildSea(scene,renderer,sun)
const bloom=createBloom(renderer)
let living,islandsUpdate,course,courses,worldGroup,changing=false
function mountMap(){
 setRunningLights(mapId===3)
 worldGroup=new T.Group()
 scene.add(worldGroup)
 islandsUpdate=buildIslands(worldGroup,islands,docks)
 living=buildLife(worldGroup)
 docks.push(...moorings)
 course=buildCourse(worldGroup,gates)
 courses=[course]
}
mountMap()
// Only scenery and its depth texture are map-specific. Preserve the mixer,
// renderer, boats and music clock, even when switching on a fullscreen display.
function replaceMap(id){
 if(id===mapId)return
 const assets=new Set()
 worldGroup.traverse(o=>{
  if(o.isInstancedMesh)assets.add(o)
  if(o.geometry)assets.add(o.geometry)
  for(const m of [o.material].flat())if(m){
   assets.add(m)
   for(const v of Object.values(m))if(v?.isTexture)assets.add(v)
  }
 })
 if(mapId===3)bloom.release()
 scene.remove(worldGroup)
 for(const a of assets)a.dispose()
 setMap(id);ocean.changeMap();mountMap();buildChart()
}
function loadRound(id,ready){
 if(changing)return
 changing=true;keys.clear();show('modal',false)
 $('#loading div').textContent='正在准备　'+maps[id].name
 show('loading',true)
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  replaceMap(id);changing=false;ready();prev=0
  requestAnimationFrame(()=>show('loading',false))
 }))
}
function prepareCourse(){
 course.group.visible=false
 setReverse(lapReverse)
 const index=Number(lapReverse)
 course=courses[index]??(courses[index]=buildCourse(worldGroup,gates))
 course.group.visible=false
}
const models=Array.from({length:6},(_,i)=>createCraft(i))
scene.add(...models)
const fx=createEffects(scene,camera)
let useItem=false,seed=0,cup=null,tour=false,lapReverse=false,alertUntil=0
const slot=slotPanel()
const items=new Items(scene,(kind,text,color)=>{
 const tide=kind==='warn'&&boats[0]?.warning==='tide'
 fx.cue(tide?'tideWarn':kind)
 if(kind==='get')return
 if(kind==='use'){tip(text,.78);return}
 if(kind==='warn'||kind==='hit'||kind==='block'||kind==='score'){
  if(!boats[0]?.warning||kind!=='score'){
   $('#alert').textContent=text;$('#alert').style.setProperty('--effect',color)
   alertUntil=t+(tide?1.5:kind==='warn'?.88:1.25)
  }
 }
})
const multiplayer=m=>m==='race'||m==='battle'
const levelNames=['休闲','标准','挑战']
const rivalMarkers=drivers.slice(1).map(d=>{
 const el=document.createElement('div')
 el.innerHTML='<b style="background:'+d.color+'">'+d.num+'</b> '+d.name
 el.hidden=true;$('#bots').append(el);return el
})
let quality=2,scale=1
function resize(){
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 const maxH=[810,1080,1620][quality]
 const h=Math.round(Math.min(innerHeight*devicePixelRatio,maxH)*scale)
 renderer.setSize(Math.round(h*camera.aspect),h,false);ocean.resize(quality)
}
function prefs(){
 quality=opt.quality===3?2:opt.quality;scale=1
 mixLevels()
 ocean.setSunset(cup?.stage===1?!opt.sunset:opt.sunset)
 $('#muted').style.display=opt.mute||!opt.vol?'':'none'
 save('prefs',opt);resize()
}
prefs();addEventListener('resize',resize)
let phase='menu',mode='race',t=0,elapsed=0,boats=[],count=0,lastLap=0,lapTime=0,place=1,tipUntil=0,crashTime=-1,frames=0,auto=false
let keys=new Set(),select=0,camYaw=0,camHeight=0,kick=0,yawShake=0,smSpeed=0,camRoll=0,forceCam=true
let menuTime=0,previousPhase='',dialog='',sub=0,modalButtons=[],pad={},gamepadAvailable=false
let looking=false,orbit=0,rise=0,wavePreset=1
$('#world').onpointerdown=e=>{if(phase==='run'){looking=true;$('#world').setPointerCapture(e.pointerId)}}
$('#world').onpointermove=e=>{if(looking){orbit=wrap(orbit-e.movementX*.007);rise=clamp(rise+e.movementY*.016,-1.10,4)}}
$('#world').onlostpointercapture=()=>looking=false
let best={},bestLap=0,ghostData=[],ghostSamples=[],ghost=null
let scoring=[],peak=0,perfect=0,boostTime=0,finalKey=''
const workshop=garage(scene,models[0],read('garage',{}),(settings,apply)=>{
 if(apply)save('garage',settings)
 setRunningLights(mapId===3)
 dialog='';keys.clear();show('menu',true);choose(select)
},()=>fx.cue('select'))
function showGarage(){
 if(changing||phase!=='menu'||dialog)return
 unlockSound();dialog='garage';keys.clear();show('menu',false);workshop.open()
}
$('#garageKey').onclick=showGarage
const isTrap=i=>i%3===1
const trapAvg=()=>scoring.length?scoring.reduce((a,b)=>a+b,0)/scoring.length:0
function recordKey(m){
 return (workshop.mod().modified?'tuned.':'')+(mapId?'map'+mapId+'.':'')+(m==='battle'?'battle.':'')+(opt.classic&&m!=='trap'?'':'jet.')+(opt.reverse?'rev.':'')
}
function routeOptions(){
 const duo=multiplayer(modes[select])
 $('#direction b').textContent=opt.reverse?'反向':'正向'
 $('#level b').textContent='AI '+levelNames[opt.level]
 show('level',duo);show('series',duo)
 $('#series b').textContent=tour?'五站杯赛':'单场'
 $('#series').classList.toggle('on',tour)
 $('#trace').innerHTML=trace(mapId,opt.reverse)
 $('#routeName small').textContent='0'+(mapId+1)+' / 0'+maps.length+'   '+maps[mapId].en
 $('#routeName b').textContent=maps[mapId].name
 $('#routeName span').innerHTML=(length/1000).toFixed(2)+' KM'+difficulty(mapId)
 $('#routeSelect').style.setProperty('--mapColor',['#daff31','#58f7ff','#ff9b4b','#e99aff','#ffcd6b'][mapId])
 const locked=mapId===3
 $('#sunset').disabled=locked
 $('#sunset').title=locked?'夜幕都市固定夜景':'切换时段 T'
 $('#sunset b').textContent=locked?'夜晚限定':opt.sunset?'金色日落':'晴朗正午'
 $('#direction').classList.toggle('on',opt.reverse)
 $('#sunset').classList.toggle('on',!locked&&opt.sunset)
 $('#direction').disabled=modes[select]==='free'
}
function switchRoute(sky){
 if(phase!=='menu'||dialog||(sky?mapId===3:modes[select]==='free'))return
 if(sky){opt.sunset=!opt.sunset;ocean.setSunset(opt.sunset)}
 else opt.reverse=!opt.reverse
 save('prefs',opt);choose(select);fx.cue('select')
}
function route(id){
 if(changing)return
 unlockSound();fx.cue('select')
 const next=(id+maps.length)%maps.length
 if(next===mapId){back();return}
 opt.map=next;save('prefs',opt)
 loadRound(next,home)
}
function atlas(){
 modal('atlas','选择赛道','',maps.map((m,i)=>[m.name,()=>route(i)]))
 const cards=routeCards(opt.reverse)
 all('#buttons button').forEach((b,i)=>b.innerHTML=cards[i])
 setSub(mapId)
 $('#content').textContent='←  →  选择　　Enter  确认　　Esc  返回'
}
function competition(key){
 if(!multiplayer(modes[select]))return
 if(key==='KeyI'){opt.level=(opt.level+1)%3;save('prefs',opt)}else tour=!tour
 choose(select);fx.cue('select')
}
$('#prevMap').onclick=()=>route(mapId-1)
$('#nextMap').onclick=()=>route(mapId+1)
$('#atlas').onclick=atlas
$('#level').onclick=()=>competition('KeyI')
$('#series').onclick=()=>competition('KeyX')
$('#direction').onclick=()=>switchRoute(false)
$('#sunset').onclick=()=>switchRoute(true)
let splits=[],statusUntil=0,actionText='',releaseAt=0
function show(id,v){$('#'+id).hidden=!v}
$('#modes').insertBefore($('[data-mode=trap]'),$('[data-mode=free]'))
const modes=all('nav button').map(b=>b.dataset.mode)
function choose(i){
 select=(i+modes.length)%modes.length
 all('nav button').forEach((b,j)=>b.classList.toggle('active',j===select))
 const m=modes[select],r=read(recordKey(m)+'best',{})
 $('#desc').textContent=tour&&multiplayer(m)?'五张地图累计积分　 /　每站两圈　 /　争夺总冠军':({battle:'6 艇混战　 /　2 圈　 /　拾取闪电，按 E 使用',race:'6 艇同场　 /　2 圈　 /　纯竞速',time:'单圈挑战　 /　个人最佳幽灵',trap:'单圈 8 道测速门　 /　比拼过门平均时速',free:'自由探索'+maps[mapId].name+'　 /　不限时'})[m]
 $('#menuBest').textContent=m==='time'&&r.time?'最佳单圈　'+clock(r.time):multiplayer(m)&&r.race?'最佳名次　P'+r.race:m==='trap'&&r.trap?'最佳均速　'+r.trap.toFixed(1)+' KM/H':''
 routeOptions()
}
function volume(){
 opt.mute=!opt.mute;prefs();fx.unlock();fx.cue('select')
}
function full(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})}
function syncModels(){
 for(let i=0;i<models.length;i++)models[i].visible=i<boats.length
 if(ghost)ghost.visible=false
 course.group.visible=phase!=='menu'&&mode!=='free'
 show('menu',phase==='menu');show('hud',phase!=='menu');show('modal',false)
}
const anchors=[[3,116,.923],[-12,76,.91],[26,459,.54],[0,81,-.18],[10,128,.015]]
function home(){
 if(cup&&cup.order[0]!==mapId){loadRound(cup.order[0],home);return}
 cup=null;items.reset();ocean.setSunset(opt.sunset)
 phase='menu';dialog='';menuTime=0;keys.clear();auto=false;forceCam=true;setSwell(1);looking=false
 const [x,z,yaw]=anchors[mapId]
 boats=[boat(0,false)];Object.assign(boats[0],{x,z,heading:yaw+.61,y:sea(x,z,t)})
 choose(select);syncModels()
}
function restartEvent(){
 const id=cup?.order[0]??mapId
 if(id!==mapId)loadRound(id,()=>start(mode))
 else start(mode)
}
function start(m,advance=false){
 const racing=multiplayer(m)
 if(!advance)cup=tour&&racing?initSeries(mapId,maps.length):null
 if(advance)cup.stage++
 seed=crypto.getRandomValues(new Uint32Array(1))[0];setRaceSeed(seed)
 lapReverse=!!opt.reverse
 ocean.setSunset(cup?.stage===1?!opt.sunset:opt.sunset)
 mode=m;choose(modes.indexOf(m));prepareCourse();t=0;phase=m==='free'?'run':'count';count=3.12
 alertUntil=0;slot.reset();useItem=false
 $('#match').textContent=(cup?'巡回杯　'+(cup.stage+1)+' / '+maps.length+'　':'')+maps[mapId].name+'　 /　'+maps[mapId].tip
 $('#hud').classList.toggle('battle',m==='battle')
 finalKey=recordKey(m);best=read(finalKey+'best',{});bestLap=0
 scoring=[];peak=perfect=boostTime=0
 const classic=!!opt.classic&&m!=='trap'
 $('#hud').classList.toggle('jet',!classic);show('charge',!classic)
 elapsed=0;lastLap=0;lapTime=0;place=racing?6:1;tipUntil=-1;forceCam=true;crashTime=-1;kick=0;camRoll=0;camHeight=0;smSpeed=0
 keys.clear();dialog='';boats=Array.from({length:racing?6:1},(_,i)=>boat(i,racing,classic))
 items.reset(m==='battle'?boats:undefined,opt.level,seed)
 boats[0].tune=workshop.mod();boats[0].roam=m==='free';setSwell(1);wavePreset=1;orbit=rise=0;looking=false;acc=0;syncModels();unlockSound();fx.cue('select')
 ghostData=m==='time'?read(finalKey+'ghost',[]):[];ghostSamples=[];splits=[];actionText='';statusUntil=0;releaseAt=0
 if(ghostData.length){
  if(!ghost){
   ghost=createCraft(3);scene.add(ghost)
   ghost.traverse(o=>{if(o.isMesh){
    o.material=new T.MeshBasicMaterial({color:0x86ffff,transparent:true,opacity:.23,depthWrite:false});o.castShadow=false
   }})
  }
  ghost.visible=true
 }
}
function tip(msg,dur=1.4){$('#notice').textContent=msg;tipUntil=t+dur}
function reset(){
 if(phase!=='run')return
 resetBoat(boats[0],mode==='free',t);forceCam=true
 if(mode!=='free')releaseAt=elapsed+2
 tip(mode==='free'?'已返回起点':'回到航线　停留 2 秒',2)
}
function finish(){
 const prev=best.time
 if(mode==='time'&&(!prev||elapsed<prev)){best.time=elapsed;best.splits=splits;save(finalKey+'ghost',ghostSamples)}
 if(multiplayer(mode)){best.race=Math.min(best.race||6,place);best.run=Math.min(best.run||Infinity,elapsed)}
 const avg=trapAvg()
 if(mode==='trap')best.trap=Math.max(best.trap||0,avg)
 save(finalKey+'best',best)
 phase='done';fx.cue('finish')
 if(multiplayer(mode)){
  const r=roundReport(boats,rank,cup,mode==='battle',clock,peak,bestLap,place)
  const again=restartEvent
  const next=()=>loadRound(cup.order[cup.stage+1],()=>start(mode,true))
  modal('finish',r.title,r.html,[[r.more?'下一站　'+maps[cup.order[cup.stage+1]].name:cup?'再战巡回杯':'再来一次',r.more?next:again],['返回主菜单',home]])
  $('#eyebrow').textContent=(cup?'ISLAND CUP  /  '+(cup.stage+1)+' OF '+maps.length:mode==='battle'?'RUSH':'RACE')+'　'+maps[mapId].en
  return
 }
 const trap=mode==='trap',medal=avg>=187?'金牌':avg>=170?'银牌':avg>=145?'铜牌':'完成'
 const summary=trap?'<p>8 门均速<b>'+avg.toFixed(1)+' KM/H</b></p><p>个人最佳<b>'+best.trap.toFixed(1)+' KM/H</b></p><p>铜 / 银 / 金<b>145　170　187 KM/H</b></p>':
 '<p>完赛时间<b>'+clock(elapsed)+'</b></p><p>最佳单圈<b>'+clock(mode==='race'?bestLap:best.time)+'</b></p>'+
 (mode==='race'?'<p>赛程<b>2 圈　 /　'+(length*.002).toFixed(2)+' KM</b></p>':prev?'<p>与上次最佳相比<b>'+((elapsed-prev)>0?'+':'')+(elapsed-prev).toFixed(3)+' s</b></p>':'')
 modal('finish',trap?'极速挑战　'+medal:mode==='time'?(!prev||elapsed<prev?'个人新纪录':'计时完成'):'第 '+place+' 名',
 summary+'<p>最高时速<b>'+Math.round(peak)+' KM/H</b></p>'+(boats[0].classic?'':'<p>冲刺时间 / 完美过门<b>'+boostTime.toFixed(1)+' s　 /　'+perfect+' 次</b></p>'),
 [['再来一次',()=>start(mode)],['返回主菜单',home]])
}
function modal(kind,title,content,buttons){
 dialog=kind;sub=0;modalButtons=buttons;$('#modal').dataset.kind=kind
 show('modal',true);$('#eyebrow').textContent=({pause:'PAUSED',help:'RIDER GUIDE',options:'SETTINGS',finish:'FINISH',atlas:'ISLAND SERIES  /  CIRCUITS'})[kind]
 $('h1').textContent=title;$('#content').innerHTML=content
 $('#buttons').replaceChildren(...buttons.map(([label,fn],i)=>{
 const b=document.createElement('button');b.textContent=label;b.onpointerenter=()=>setSub(i);b.onclick=()=>{fx.unlock();fx.cue('select');fn()};return b}))
 setSub(0)
}
function setSub(i){sub=(i+modalButtons.length)%modalButtons.length;all('#buttons button').forEach((b,j)=>b.classList.toggle('active',j===sub))}
function pause(){
 if(phase==='pause')return resume()
 if(!['run','count'].includes(phase))return
 previousPhase=phase;phase='pause';keys.clear();pauseMenu()
}
function pauseMenu(){modal('pause','已暂停','',[['继续驾驶',resume],[cup?'重新开始巡回杯':'重新开始',restartEvent],['驾驶指南',help],['设置',options],['返回主菜单',home]])}
function resume(){dialog='';show('modal',false);phase=previousPhase;keys.clear()}
function back(){if(dialog==='finish')home();else if(dialog==='pause')resume();else if(phase==='pause')pauseMenu();else{dialog='';show('modal',false);choose(select)}}
function options(){
 const row=(label,k,vals)=>'<label>'+label+'<select data-opt="'+k+'">'+vals.map((n,i)=>'<option value="'+i+'" '+(opt[k]===i?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'
 const slider=(label,key)=>'<label>'+label+'<input data-volume="'+key+'" type="range" min="0" max="100" value="'+Math.round((opt.mute&&key==='vol'?0:opt[key])*100)+'"></label>'
 modal('options','设置',row('画面质量','quality',['流畅','均衡','精细','自动'])+row('AI 难度','level',['休闲','标准','挑战'])+row(phase==='menu'?'动力':'动力（下局生效）','classic',['极速 + 冲刺','经典'])+row('追尾视角','view',['标准','近景','远景'])+row('镜头冲击','shake',['关闭','开启'])+row('电台','station',stations.map(s=>s.name).concat('关闭'))+slider('主音量','vol')+slider('电台音量','music'),[['完成',back]])
 $('[data-opt="station"]').value=opt.station<0?stations.length:opt.station
 all('select').forEach(b=>b.onchange=()=>{
  const n=Number(b.value)
  if(b.dataset.opt==='station'){unlockSound();opt.station=n===stations.length?-1:n;radio.tune(opt.station)}
  else opt[b.dataset.opt]=n
  if(b.dataset.opt==='level')items.level=n
  prefs()
 })
 all('#content input').forEach(el=>el.oninput=()=>{
  opt[el.dataset.volume]=Number(el.value)/100;if(el.dataset.volume==='vol')opt.mute=false
  unlockSound();mixLevels();save('prefs',opt)
  $('#muted').style.display=opt.mute||!opt.vol?'':'none'
 })
}
function help(){modal('help','驾驶指南',
 '<p>油门 / 刹车与倒车<b>W / S　 ·　RT / LT</b></p><p>左右转向<b>A D　 ·　左摇杆</b></p><p>按住冲刺 / 压弯侧滑<b>Shift / 空格　 ·　A / X</b></p><p>复位 / 切换视角<b>R / C　 ·　Y / B</b></p><p>换台或关闭 / 下一首<b>B / N　 ·　LB / RB</b></p><p>暂停 / 全屏 / 静音<b>Esc / F / M</b></p><p>主菜单选图 / 方向 / 时段<b>G / V / T</b></p><p>AI 难度 / 单场或杯赛<b>I / X</b></p><p>车库 / 分类 / 方案<b>U　 ·　Q E　 ·　Z X</b></p><p>使用道具<b>E　 ·　十字键 ↑</b></p><p>按序穿门，冲过粉色闪电拾取道具。浪涌减速附近对手，漩涡留在艇后。护盾能解除减速，超频补满能量并提速。第 4 至 6 名落后领跑艇超过 30 米时有机会抽到逆潮。按 E 推进 3 秒，领跑艇有 1.5 秒开盾防御。</p><p>杯赛跑遍五张地图，六个名次依次获得 10、7、5、3、2、1 分。五站积分最高者获胜。夜幕都市只在夜间开放。</p>',[['返回',back]])}
all('nav button').forEach((b,i)=>{b.onpointerenter=()=>choose(i);b.onclick=()=>start(modes[i])})
$('#sound').onclick=volume;$('#options').onclick=options;$('#fullscreen').onclick=full
function action(code){
 if(changing)return
 if(code==='KeyF'||code==='F11')return full()
 if(code==='KeyM')return volume()
 if(code==='KeyB'||code==='KeyN'){
  cycleRadio(code==='KeyN')
  if(dialog==='options')$('[data-opt="station"]').value=opt.station<0?stations.length:opt.station
  return
 }
 if(code==='F3'){show('fps',$('#fps').hidden);return}
 if(dialog==='garage')return workshop.input(code)
 if(dialog){
  if(code==='Escape')return back()
  if(dialog==='atlas'){
   if(code==='ArrowLeft'||code==='KeyA')setSub(sub-1)
   if(code==='ArrowRight'||code==='KeyD')setSub(sub+1)
  }
  if(code==='ArrowUp'||code==='KeyW')setSub(sub-1)
  if(code==='ArrowDown'||code==='KeyS')setSub(sub+1)
  if(code==='Enter'||code==='Space'){fx.cue('select');modalButtons[sub][1]()}
  return
 }
 if(phase==='menu'){
  if(code==='ArrowLeft'||code==='KeyA')return route(mapId-1)
  if(code==='ArrowRight'||code==='KeyD')return route(mapId+1)
  if(code==='KeyU')return showGarage()
  if(code==='KeyG')return atlas()
  if(code==='KeyI'||code==='KeyX')return competition(code)
  if(code==='KeyV')switchRoute(false)
  if(code==='KeyT')switchRoute(true)
  if(code==='KeyO')options()
  if(code==='KeyH')help()
  if(code==='ArrowUp'||code==='KeyW'){choose(select-1);fx.cue('select')}
  if(code==='ArrowDown'||code==='KeyS'){choose(select+1);fx.cue('select')}
  if(code==='Enter'||code==='Space')start(modes[select])
 }else{
  if(code==='Escape'||code==='KeyP')pause()
  if(code==='KeyR')reset()
  if(code==='KeyE'&&phase==='run'&&mode==='battle'&&elapsed>=releaseAt)useItem=true
  if(mode==='free'&&['Digit1','Digit2','Digit3'].includes(code)){
   wavePreset=Number(code.at(-1))-1;tip(['海况　微浪','海况　标准','海况　大浪'][wavePreset])
  }
  if(code==='KeyC'){opt.view=(opt.view+1)%3;save('prefs',opt);tip(['标准视角','近景视角','远景视角'][opt.view])}
 }
}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(['INPUT','SELECT'].includes(e.target.tagName)&&e.code!=='Escape')return
 if(dialog==='garage'&&e.code==='Tab')e.preventDefault()
 if(['F3','F11','Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
 keys.add(e.code);if(e.repeat)return
 unlockSound();action(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();if(!testing&&['count','run'].includes(phase))pause()})
const prevPad={}
function readPad(){
 const g=navigator.getGamepads?.()[0]
 if(!g){pad={};gamepadAvailable=false;return}
 gamepadAvailable=true
 const joy=g.axes[0]||0
 pad={turn:Math.sign(joy)*clamp((Math.abs(joy)-.12)/.88),throttle:g.buttons[7]?.value,brake:g.buttons[6]?.value,slide:g.buttons[2]?.pressed,boost:g.buttons[0]?.pressed}
 for(const [i,code] of [[0,'Enter'],[1,dialog?'Escape':'KeyC'],[4,dialog==='garage'?'KeyQ':'KeyB'],[5,dialog==='garage'?'KeyE':'KeyN'],[9,'Escape'],[12,!dialog&&phase==='run'?'KeyE':'ArrowUp'],[13,'ArrowDown'],[14,'ArrowLeft'],[15,'ArrowRight'],[11,'KeyU'],[2,dialog==='garage'?'Space':'KeyV'],[3,dialog==='garage'?'KeyR':phase==='menu'?'KeyT':'KeyR'],[8,'KeyX'],[10,'KeyI']]){
 const v=g.buttons[i]?.pressed;if(v&&!prevPad[i])action(code);prevPad[i]=v
 }
}
function input(){
 const k=(a,b)=>keys.has(a)||keys.has(b)
 return {turn:Number(k('KeyD','ArrowRight'))-Number(k('KeyA','ArrowLeft'))||pad.turn||0,throttle:k('KeyW','ArrowUp')?1:pad.throttle||0,brake:k('KeyS','ArrowDown')?1:pad.brake||0,slide:keys.has('Space')||pad.slide,boost:k('ShiftLeft','ShiftRight')||pad.boost}
}
// Render in between 100 Hz physics ticks, including at non-integer refresh ratios.
const motion=['x','y','z','heading','roll','pitch','steer','speed','air','throttle','boost']
const previous=Array.from({length:6},()=>({})),smooth=[]
function interpolate(){
 smooth.length=boats.length
 for(let i=0;i<boats.length;i++){
  const b=boats[i],p=previous[i]
  const a=smooth[i]&&smooth[i].source===b?smooth[i]:(smooth[i]={source:b})
  Object.assign(a,b)
  if(b===p.source&&p.wake===b.wake&&phase!=='done'){
   for(const k of motion)a[k]=p[k]+(b[k]-p[k])*clamp(acc*100)
  }
 }
}
function simulation(dt){
 for(const b of boats){
  const p=previous[b.id]
  p.source=b;p.wake=b.wake
  for(const k of motion)p[k]=b[k]
 }
 t+=dt
 const b=boats[0]
 if(phase==='menu'){
  menuTime+=dt;b.y=sea(b.x,b.z,t)+.01;b.pitch=.045+.5*(sea(b.x+1,b.z,t)-sea(b.x-1,b.z,t));b.roll=.52*(sea(b.x,b.z+.6,t)-sea(b.x,b.z-.6,t));return
 }
 if(phase==='count'){
  if(Math.ceil(count)!==Math.ceil(count-dt))fx.cue(count<.1?'go':'tick')
  count-=dt
  for(const a of boats){a.y=sea(a.x,a.z,t);a.roll=.043*Math.sin(2*t+a.id);a.pitch=.026*Math.cos(2.2*t+a.id)}
  if(count<=0)phase='run'
  return
 }
 if(phase!=='run')return
 elapsed+=dt
 if(mode==='battle'){items.step(dt,t,useItem);useItem=false}
 if(mode==='free')setSwell(damp(swell,[.38,1,1.69][wavePreset],1.8,dt))
 for(const a of boats){
  if(!a.id&&elapsed<releaseAt){
   a.y=sea(a.x,a.z,t);a.vx=a.vz=a.speed=0;continue
  }
  const control=a.id||auto?aiInput(a,boats,opt.level):input()
  tickBoat(a,boats,control,dt,t)
  if(!a.id){
   peak=Math.max(peak,a.speed*3.6)
   if(a.boost>.5)boostTime+=dt
   a.reduceFx=!opt.shake
  }
  if(mode==='free')continue
  if(a.finish){if(hitGate(a))a.passed++;continue}
  if(hitGate(a)){
   const gateIndex=a.passed%N,g=gates[gateIndex]
   const centered=Math.abs((a.x-g.x)*g.rx+(a.z-g.z)*g.rz)<g.w*.32&&a.speed>28
   if(!a.classic){
    if(centered){
     a.charge=clamp(a.charge+.08)
     if(!a.id){perfect++;if(t>=tipUntil&&a.charge<1)tip('完美过门　+8%',.65)}
    }
   }
   if(mode==='trap'&&isTrap(gateIndex)){
    const speed=a.speed*3.6
    scoring.push(speed)
    tip('测速 '+scoring.length+' / 8　'+Math.round(speed)+' KM/H',1.17)
   }
   a.passed++
   if(!a.id){
    if((a.passed-1)%N===0){
     lapTime=elapsed-lastLap
     if(a.passed>1){bestLap=a.passed===N+1?lapTime:Math.min(bestLap,lapTime);tip('单圈　'+clock(lapTime),2)}
     lastLap=elapsed
    }
    if(a.passed>1)fx.cue('gate')
    if(mode==='time'){
     splits.push(elapsed)
     const ref=best.splits?.[a.passed-1]
     if(ref&&a.passed>1&&a.passed<N+1){
      const gap=elapsed-ref
      tip((gap<0?'领先最佳　':'落后最佳　')+Math.abs(gap).toFixed(2)+' s',1.12)
     }
    }
   }
   if(a.passed===(multiplayer(mode)?2*N:N)+1)a.finish=elapsed
  }
 }
 contacts(boats)
 for(const a of boats)a.wake.add(a,t)
 place=1+boats.slice(1).filter(o=>rank(o)>rank(b)).length

 if(b.crash>.16&&t-crashTime>.52){fx.cue('crash');crashTime=t}
 if(mode==='time'&&elapsed>=ghostSamples.length*.08&&ghostSamples.length<9000){
  const s=[b.x,b.y,b.z,b.heading,b.pitch,b.roll,b.steer,b.speed].map(v=>+v.toFixed(3))
  while(ghostSamples.length<=Math.floor(elapsed/.08)&&ghostSamples.length<9000)ghostSamples.push(s)
 }
 if(b.finish)finish()
}
const aim=new T.Vector3(),point=new T.Vector3()
function view(dt,boats,t){
 const b=boats[0]
 for(const a of boats){
  const m=models[a.id]
  m.position.set(a.x,a.y,a.z);m.rotation.set(a.pitch,-a.heading,a.roll,'YXZ')
  m.userData.pose(a.steer,a.throttle,a.speed,a.air,t)
 }
 if(ghost?.visible){
  const u=elapsed/.08,i=Math.floor(u),a=ghostData[i],q=ghostData[i+1]
  if(a&&q){
   const v=a.map((x,j)=>x+(q[j]-x)*(u-i))
   ghost.position.set(...v.slice(0,3));ghost.rotation.set(v[4],-v[3],v[5],'YXZ');ghost.userData.pose(v[6],.8,v[7],0,t)
  }else ghost.visible=false
 }
 camera.up.set(0,1,0)
 if(phase==='menu'){
  const yaw=anchors[mapId][2]+(mapId===3?.054:.10)*Math.sin(t*.17)
  const r=(mapId===3?4.75:4.85)*Math.max(1,1.67/camera.aspect)
  const offset=r*Math.min(2.2,camera.aspect)*(mapId===3?.163:.152)
  camera.position.set(b.x-Math.sin(yaw)*r,(mapId===3||mapId===4?1.04:mapId===2?.95:1.24)+b.y*.69+.1*Math.sin(t*.6),b.z+Math.cos(yaw)*r)
  aim.set(b.x-Math.cos(yaw)*offset,b.y*.87+(mapId===4?1.15:mapId===3?1.012:mapId===2?.87:.795),b.z-Math.sin(yaw)*offset)
  camera.fov=mapId===4?46:mapId===3?43:39
  camera.lookAt(aim)
 }else{
  const speed=clamp(b.speed/(b.classic?36:46)),k=forceCam?1:dt
  camYaw+=wrap(b.heading-camYaw)*(1-Math.exp(-k*8.5))
  smSpeed=damp(smSpeed,speed,4,k);camHeight=damp(camHeight,b.y,5.1,k)
  camRoll=damp(camRoll,-b.steer*.053*speed,3.5,k)
  kick=damp(kick,Math.max(b.impact,b.crash)*opt.shake,14,k)
  yawShake=Math.sin(t*81)*kick*.007
  if(!looking){orbit=damp(orbit,0,7,k);rise=damp(rise,0,7,k)}
  const yaw=camYaw+yawShake+orbit+(keys.has('KeyQ')?Math.PI:0),fx=Math.sin(yaw),fz=-Math.cos(yaw)
  let r=[6.35,4.55,8.7][opt.view]+smSpeed*.64,y=[2.95,2.03,4.45][opt.view]+smSpeed*.24
  y+=rise
  if(!b.classic){
   r-=.48*smSpeed-.56*b.boost
   y-=.38*smSpeed+.11*b.boost
  }
  if(phase==='count'){r+=count*.67;y+=count*.47}
  for(const a of islands)if(Math.hypot(b.x-r*fx-a.x,b.z-r*fz-a.z)<a.r+1)y+=2.25
  const eyex=b.x-fx*r,eyez=b.z-fz*r
  camera.position.set(eyex,Math.max(sea(eyex,eyez,t)+.39,camHeight+y+kick*Math.sin(t*44)*.095),eyez)
  aim.set(b.x+fx*5.6,camHeight*.4+.41+smSpeed*.35,b.z+fz*5.6)
  camera.fov=[54,60,51][opt.view]+smSpeed*(b.classic?11:15)+b.boost*(opt.shake?8.5:3)
  camera.lookAt(aim);camera.rotateZ(camRoll+yawShake)
  forceCam=false
 }
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 const tx=Math.round(b.x*4)/4,tz=Math.round(b.z*4)/4
 sun.target.position.set(tx,0,tz);sun.position.copy(sun.target.position).addScaledVector(ocean.sunDir,100)
}
const map=$('#map'),ctx=map.getContext('2d')
let path,mapLand,mapBeach,mapHills
function buildChart(){
path=new Path2D()
for(let i=0;i<N;i+=.07){const p=track(i);path.lineTo(p.x,p.z)}
path.closePath()
mapLand=new Path2D();mapHills=new Path2D();mapBeach=new Path2D()
for(const a of islands){
 for(const [target,v] of [[mapLand,1],[mapHills,.71],[mapBeach,1.045]]){
  for(let i=0;i<72;i++){
   const angle=i*Math.PI/36
   const r=v*a.r*(1+(.75-v*.63)*(.23*Math.sin(a.seed+6*angle)+.09*Math.cos(9*angle+a.seed)))
   const x=a.x+r*Math.cos(angle),z=a.z+r*Math.sin(angle)
   if(i===0)target.moveTo(x,z);else target.lineTo(x,z)
  }
  target.closePath()
 }
}
}
buildChart()
function drawMap(){
 const c=ctx,b=boats[0],g=gates[b.passed%N]
 function disc(x,z,r,col){c.fillStyle=col;c.beginPath();c.arc(x,z,r,0,Math.PI*2);c.fill()}
 c.clearRect(0,0,450,450);c.save();c.translate(225,225)
 disc(0,0,217,'rgba(3,30,50,.68)');c.clip()
 c.lineWidth=5;c.strokeStyle='#edfaff80';c.stroke()
 c.rotate(-b.heading);c.scale(1.2,1.2);c.translate(-b.x,-b.z)
 c.strokeStyle='#4cc1cb32';c.lineWidth=22;c.stroke(mapBeach)
 c.fillStyle='#b7d1cd';c.fill(mapBeach);c.fillStyle='#588c94';c.fill(mapLand);c.fillStyle='#3e7180';c.fill(mapHills)
 c.strokeStyle='#bccdc9';c.lineWidth=4
 for(const p of docks){
  const x=Math.sin(p.angle)*p.length*.5,z=Math.cos(p.angle)*p.length*.5
  c.beginPath();c.moveTo(p.x-x,p.z-z);c.lineTo(p.x+x,p.z+z);c.stroke()
 }
 c.font='bold 24px Bahnschrift';c.fillStyle='white';c.textAlign='center'
 c.fillText('N',b.x,b.z-145)
 if(mode!=='free'){
  c.lineJoin='round';c.strokeStyle='#061e36aa';c.lineWidth=16;c.stroke(path)
  c.strokeStyle='#ecfeff';c.lineWidth=8;c.stroke(path)
  // Mark the correct branch through the port crossing and the next apex.
  const seg=dist(g,gates[(b.passed+N-1)%N])
  const from=b.passed-clamp(dist(b,g)/seg,.04,.98)
  c.beginPath()
  for(let k=0;k<=36;k++){
   const p=track(from+k*.05)
   if(k)c.lineTo(p.x,p.z);else c.moveTo(p.x,p.z)
  }
  c.lineWidth=13;c.strokeStyle='#06273f';c.stroke()
  c.strokeStyle='#cfff3b';c.lineWidth=8;c.stroke()
  c.strokeStyle='#daff31';c.lineWidth=6;c.beginPath();c.moveTo(g.x-g.rx*g.w,g.z-g.rz*g.w);c.lineTo(g.x+g.rx*g.w,g.z+g.rz*g.w);c.stroke()
  if(mode==='trap')for(let i=b.passed;i<N;i++)if(isTrap(i)){disc(gates[i].x,gates[i].z,9,'#064957');disc(gates[i].x,gates[i].z,6,'#52fff3')}
  if(mode==='battle')for(const box of items.boxes)if(box.cd<=0){
   disc(box.x,box.z,5.4,'#3c074c');disc(box.x,box.z,3.6,'#ff4dce')
  }
  for(const o of boats.slice(1)){disc(o.x,o.z,7,'#062541');disc(o.x,o.z,5.5,drivers[o.id].color)}
 }
 c.restore();c.save();c.translate(225,225);c.fillStyle='#daff31';c.strokeStyle='#102434';c.lineWidth=4;c.beginPath();c.moveTo(0,-22);c.lineTo(17,18);c.lineTo(0,11);c.lineTo(-17,18);c.closePath();c.stroke();c.fill();c.restore()
}
function showPack(b){
 const active=multiplayer(mode)&&phase==='run'&&elapsed>1.15
 show('bots',active)
 if(!active)return
 // Label at most two distinct riders, and keep the aiming cue unobstructed.
 const visible=[]
 const target=$('#target')
 const tx=parseFloat(target.style.left)*.02-1,ty=1-parseFloat(target.style.top)*.02
 for(const marker of rivalMarkers)marker.hidden=true
 for(const a of smooth.slice(1).sort((a,b)=>b.passed-a.passed)){
  const dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz)
  if(d>69||d<5||a.finish||visible.length===2)continue
  point.set(a.x,a.y+2.15+d*.017,a.z).project(camera)
  if(point.z>1||point.z<0||Math.abs(point.x)>.84||Math.abs(point.y)>.46||
    visible.some(p=>Math.abs(p.x-point.x)<.15&&Math.abs(p.y-point.y)<.09))continue
  if(!target.hidden&&Math.abs(point.x-tx)<.16&&Math.abs(point.y-ty)<.13)continue
  visible.push({x:point.x,y:point.y})
  const el=rivalMarkers[a.id-1]
  el.hidden=false
  el.style.left=(50+50*point.x)+'%';el.style.top=(50-50*point.y)+'%'
  el.style.opacity=String(.95-clamp((d-45)/24)*.86)
 }
}
function hud(){
 if(phase==='menu')return
 const b=boats[0],g=gates[b.passed%N],free=mode==='free',race=multiplayer(mode)
 show('supply',mode==='battle')
 show('alert',mode==='battle'&&alertUntil>t)
 show('match',phase==='count')
 if(mode==='battle')slot.update(b,ITEMS,gamepadAvailable)
 $('#position').innerHTML=race?'<small>排名</small><strong>'+place+'</strong>/ 6':free?'<small>'+maps[mapId].name+'</small><strong>自由驾驶</strong>':'<small>计时赛</small><strong>'+Math.min(N,Math.max(0,b.passed-1))+'</strong>/ '+N
 $('#lap').innerHTML=race?'<small>圈数</small><strong>'+(b.passed>N?2:1)+'</strong>/ 2'+(cup?'<span>第 '+(cup.stage+1)+' 站</span>':''):''
 $('#watch').innerHTML='<small>'+(free?'驾驶时间':'总用时')+'</small>'+clock(elapsed)+(free?'':race?'<div>本圈　'+clock(elapsed-lastLap)+'</div>':best.time?'<div>最佳　'+clock(best.time)+'</div>':'')
 const trap=mode==='trap',speedGate=trap&&isTrap(b.passed%N)
 show('trapScore',trap)
 if(trap){
  $('#position').innerHTML='<small>测速门</small><strong>'+scoring.length+'</strong>/ 8'
  $('#trapScore').textContent=scoring.length?'均速　'+trapAvg().toFixed(1)+' KM/H':'金牌　187 KM/H'
 }
 $('#target').classList.toggle('trap',speedGate)
 const v=Math.round(b.speed*3.6)
 $('#speed').textContent=v;$('#rpm').style.strokeDashoffset=100-clamp(v/(b.classic?130:220))*100
 $('#hud').classList.toggle('firing',b.boost>.28)
 $('#boostGlow').style.opacity=opt.shake?b.boost:0
 $('#charge i').style.transform='scaleX('+b.charge+')'
 $('#charge span').textContent=Math.round(b.charge*100)+'%'
 $('#charge strong').textContent=gamepadAvailable?'A':'SHIFT'
 $('#charge b').textContent=b.lock>0?'冷却':b.boost>.28?'喷射中':'冲刺'
 const signal=b.wakeHit>.12?'穿越尾浪':b.air>.83?'腾空':Math.abs(b.slip)>6?'侧滑':b.brake&&b.speed<5?'倒车':''
 if(t>=statusUntil){actionText=signal;if(signal)statusUntil=t+.42}
 $('#motion').textContent=actionText
 $('#count').textContent=phase==='count'&&count<=3?Math.ceil(count):!free&&phase==='run'&&elapsed<.76?'GO!':''
 show('notice',t<tipUntil);show('target',!free&&phase!=='count'&&phase!=='done'&&elapsed>.65&&!keys.has('KeyQ')&&Math.abs(orbit)<.6)
 if(!free){
  const to=wrap(Math.atan2(g.x-b.x,b.z-g.z)-b.heading),d=dist(b,g)
  point.set(g.x,5.2,g.z).project(camera)
  const lateral=Math.abs(to)>1.26?Math.sign(to):point.x
  const x=clamp(lateral*.5+.5,.087,.913),y=clamp(.5-.5*point.y,.207,.44)
  $('#target').style.left=x*100+'%';$('#target').style.top=y*100+'%'
  const next=gates[(b.passed+1)%N],prev=gates[(b.passed+N-1)%N]
  const angle=wrap(Math.atan2(next.x-g.x,g.z-next.z)-Math.atan2(g.x-prev.x,prev.z-g.z))
  const bend=Math.abs(angle)>.67&&b.passed<(race?2*N:N)?(angle<0?'↰ ':'↱ '):''
  $('#target span').textContent=bend+(speedGate?'测速  ':'')+Math.round(d)+' M'
  if((b.x-g.x)*g.fx+(b.z-g.z)*g.fz>4&&t>=tipUntil&&phase==='run')tip('错过检查点　按 R 复位',.78)
  $('#target b').style.transform='rotate('+(Math.abs(to)>1.12?(to>0?0:180):90)+'deg)'
 }
 showPack(b)
 const hint=elapsed<7||free&&(b.speed<2||elapsed<13)
 show('hints',hint);if(hint)$('#hints').textContent=gamepadAvailable?'RT 油门　 LT 刹车　 X 侧滑　 Y 复位　 LB 换台　 RB 切歌':'W S 油门 / 刹车　 A D 转向　 空格 侧滑　 R 复位　 B 换台　 N 切歌　 Esc 暂停'
 if(hint&&mode==='battle')$('#hints').textContent=gamepadAvailable?'RT 油门　 X 侧滑　 A 冲刺　 十字键 ↑ 使用道具　 Y 复位':'W S 油门 / 刹车　 A D 转向　 Shift 冲刺　 空格 侧滑　 E 使用道具　 R 复位'
 if(free&&elapsed>=5)$('#hints').textContent='1 微浪　 2 标准　 3 大浪　 鼠标拖动环视　 Q 回望　 R 返回起点'
 if(free&&Math.hypot(b.x-180,b.z)>695&&t>=tipUntil)tip('接近航行边界　请转向',1)
 if(frames%2===0)drawMap()
}
let prev=0,acc=0,avg=0,bucket=0,slow=0,fps=0,warm=0
function animate(ts){
 const real=prev?(ts-prev)*.001:0;prev=ts
 const dt=Math.min(real,.08)
 frames++;readPad();broadcast()
 if(dialog==='garage'){
  workshop.render(renderer,dt,ts*.001,keys)
  fx.update(0,t,boats,false)
  requestAnimationFrame(animate);return
 }
 if(changing||phase==='pause'||phase==='done'){
  fx.update(0,t,boats,false);requestAnimationFrame(animate);return
 }
 acc+=dt
 while(acc>=.01&&phase!=='done'){simulation(.01);acc-=.01}
 interpolate()
 const visualTime=Math.max(0,t+acc-.01)
 view(dt,smooth,visualTime);living(visualTime);islandsUpdate?.(visualTime);items.draw(visualTime,smooth);course.update(visualTime,mode==='free'?-1:boats[0].passed%N,mode==='trap')
 fx.update(dt,visualTime,smooth,phase==='run'||phase==='count')
 renderer.info.reset();renderer.shadowMap.needsUpdate=true
 ocean.update(camera,smooth,visualTime,fx.group,quality>0||frames%2===1)
 if(ocean.night)bloom.render(scene,camera,quality)
 else renderer.render(scene,camera)
 hud()
 if(frames===2)show('loading',false)
 if(real>0&&real<.25){
  avg+=real;bucket++;warm+=real
  if(avg>=1){
   fps=Math.round(bucket/avg)
   if(opt.quality===3&&warm>3){
    slow=fps<49?slow+1:0
    if(slow>=2&&(quality||scale>.7)){
     slow=0
     if(quality>0)quality--;else scale=Math.max(.68,scale-.16)
     resize();warm=0
    }else if(fps>78&&(quality<2||scale<1)){if(scale<1)scale=1;else quality++;resize();warm=0}
   }
   $('#fps').textContent=fps+' FPS   '+gl.drawingBufferWidth+' × '+gl.drawingBufferHeight+'   Q'+quality+'   '+renderer.info.render.calls+' draws'
   bucket=0;avg=0
  }
 }
 requestAnimationFrame(animate)
}
home()
if(testing)window.mix=()=>({radio:radio.info(),opt,peak,scoring,boostTime,perfect,classic:boats[0].classic})
if(testing)window.wake={start,home,options,help,pause,report:()=>({gpu,phase,mode,mapId,night:ocean.night,sunset:opt.sunset,seed,cup,changing,t,elapsed,place,frames,fps,quality,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,...renderer.info.render,boats:boats.map(o=>[o.passed,...[o.x,o.z,o.speed,o.air,o.wakeHit].map(v=>+v.toFixed(2))])}),get items(){return items},get atlas(){return {mapId,maps,gates}},get frames(){return frames},get boats(){return boats},drive(v){auto=v},step(n){for(let i=0;i<n&&phase!=='done';i++)simulation(.01)},setQuality(q){opt.quality=q;prefs()}}
requestAnimationFrame(animate)
