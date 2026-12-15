import * as T from 'three'
import {career,modeNames} from './career.js'
import {createGallery} from './gallery.js'
import {rivals} from './rivals.js'
import {createClub} from './club.js'
import {createCeremony} from './ceremony.js'
import {mapId,maps,setMap,setRaceSeed} from './sim.js'
import {Items,ITEMS} from './items.js'
import {trace,routeCards,difficulty,drivers as roster,roundReport,initSeries,slotPanel} from './series.js'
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
import {interval,beginStorm,stormLevel,stormOrder,cut,stormResult} from './storm.js'
import {createBloom} from './bloom.js'

const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const testing=location.search.includes('test')
let event=null,quick=null,run=null,laps=2
let storage
try{storage=localStorage}catch{}
const profile=career(storage)
function read(k,d){
 try{return JSON.parse(storage.getItem('wake.gp.'+k)??storage.getItem('wake.'+k))??d}catch{return d}
}
function save(k,v){
 try{
  if(k==='prefs'&&quick)v={...v,...quick.params}
  storage.setItem('wake.gp.'+k,JSON.stringify(v))
 }catch{}
}
const opt={cinema:1,rain:false,vol:.65,quality:3,level:1,view:0,shake:1,mute:false,station:0,music:.76,reverse:false,sunset:false,classic:0,...read('prefs',{})}
if(!testing&&!new URLSearchParams(location.search).has('map'))setMap(opt.map??7)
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
const drivers=roster.slice()
const models=Array.from({length:8},(_,i)=>createCraft(i))
scene.add(...models)
const fleet=models.slice()
const fx=createEffects(scene,camera)
const cinema=createCeremony({renderer,scene,camera,models,ocean,bloom,sun,fx,drivers,onCue:name=>fx.cue(name),
 animateWorld:(clock,cast)=>{living(clock);islandsUpdate?.(clock,cast,phase,elapsed,drivers);course.update(clock,0,mode==='trap')}})
const cinematic=()=>!!opt.cinema&&(!testing||new URLSearchParams(location.search).has('cinema'))
const club=createClub(profile,{sound:()=>{unlockSound();fx.cue('select')},clock,home,gallery:openGallery,garage:showGarage,race:enterEvent,trail:hex=>ocean.setTrail(hex)})
profile.market.collection=()=>club.show('collection')

let elimination=null,weather=0,draftCueAt=0
const gearRace=m=>m==='battle'||m==='storm'
const cupMode=m=>m==='race'||m==='battle'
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
const multiplayer=m=>cupMode(m)||m==='storm'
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
const workshop=garage(scene,models[0],profile.data.garage||read('garage',{}),()=>{
 setRunningLights(mapId===3)
 dialog='';keys.clear();show('menu',true);choose(select);club.refresh()
},()=>fx.cue('select'),profile.market)
function showGarage(shop=false){
 if(changing||phase!=='menu'||dialog)return
 unlockSound();dialog='garage';keys.clear();show('menu',false);workshop.open(shop===true)
}
function openGallery(){
 if(changing||phase!=='menu'||dialog)return
 unlockSound();keys.clear();dialog='gallery';show('menu',false);setRunningLights(false)
 gallery.open()
}
const gallery=createGallery({renderer,model:models[0],profile,rivals,cue:()=>fx.cue('select'),onClose:()=>{
  gallery.close();scene.add(models[0]);setRunningLights(mapId===3)
  dialog='';keys.clear();forceCam=true;show('menu',true);club.show('profile')
 }})
function openClub(which){
 if(changing||phase!=='menu'||dialog)return
 unlockSound();keys.clear();club.show(which)
}
$('#garageKey').onclick=()=>showGarage()
$('#shopKey').onclick=()=>showGarage(true)
$('#eventsKey').onclick=()=>openClub('events')
$('#profileKey').onclick=$('#account').onclick=()=>openClub('profile')
$('#quickKey').onclick=()=>{if(modes[select]==='free')choose(2);modeGrid()}
$('#freeKey').onclick=()=>{choose(modes.indexOf('free'));fx.cue('select')}
function enterEvent(e){
 quick={params:{mode:opt.mode,level:opt.level,reverse:opt.reverse,sunset:opt.sunset,rain:opt.rain,classic:opt.classic},
  map:mapId,choice:select,tour}
 event=e;tour=false
 Object.assign(opt,{level:e.ai,reverse:!!e.reverse,sunset:!!e.sunset,rain:!!e.rain,classic:0})
 if(e.map===mapId)start(e.mode)
 else loadRound(e.map,()=>start(e.mode))
}
const isTrap=i=>i%3===1
const trapAvg=()=>scoring.length?scoring.reduce((a,b)=>a+b,0)/scoring.length:0
function recordKey(m){
 return (m==='storm'?'storm.':opt.rain?'rain.':'')+(workshop.mod().modified?'tuned.':'')+(mapId?'map'+mapId+'.':'')+(m==='battle'?'battle.':'')+(opt.classic&&m!=='trap'?'':'jet.')+(opt.reverse?'rev.':'')
}
function routeOptions(){
 const m=modes[select],duo=multiplayer(m)
 $('#direction b').textContent=opt.reverse?'反向':'正向'
 $('#level b').textContent='AI '+levelNames[opt.level]
 show('level',duo);show('series',cupMode(m))
 $('#quickKey').classList.toggle('active',m!=='free')
 $('#freeKey').classList.toggle('active',m==='free')
 $('#series b').textContent=tour?'八站杯赛':'单场'
 $('#series').classList.toggle('on',tour)
 $('#trace').innerHTML=trace(mapId,opt.reverse)
 $('#routeName small').textContent='0'+(mapId+1)+' / 0'+maps.length+'   '+maps[mapId].en
 $('#routeName b').textContent=maps[mapId].name
 $('#routeName span').innerHTML=(length/1000).toFixed(2)+' KM'+difficulty(mapId)
 $('#routeSelect').style.setProperty('--mapColor',['#daff31','#58f7ff','#ff9b4b','#e99aff','#ffcd6b','#5bf2ae','#57e4d1','#a0e7ff'][mapId])
 const locked=mapId===3
 $('#sunset').disabled=locked
 $('#sunset').title=locked?'夜幕都市固定夜景':'切换时段 T'
 $('#sunset b').textContent=locked?'夜晚限定':opt.sunset?'金色日落':'正午'
 $('#direction').classList.toggle('on',opt.reverse)
 $('#sunset').classList.toggle('on',!locked&&opt.sunset)
 $('#direction').disabled=m==='free'
 $('#weather').disabled=m==='storm'
 $('#weather b').textContent=m==='storm'?'风暴渐强':opt.rain?'雷雨':'晴朗'
 const conditions=[m==='storm'?'动态风暴':opt.rain?'雷雨':'晴朗',locked?'夜晚限定':opt.sunset?'日落':'正午']
 if(m!=='free')conditions.push(opt.reverse?'反向':'正向')
 if(duo)conditions.push('AI '+levelNames[opt.level])
 $('#conditions').textContent=conditions.join('　/　')
 $('#setupTip').textContent=(m==='storm'?'风暴会随比赛增强。每 30 秒淘汰末位，直至只剩一艇。':'雷雨和晴朗分开记录成绩。')+(locked?' 夜幕都市始终为夜晚。':'')
 $('#launch span').textContent=m==='free'?'开始驾驶':cupMode(m)&&tour?'开始巡回杯':'开始比赛'
}
function switchRoute(sky){
 if(phase!=='menu'||(dialog&&dialog!=='setup')||(sky?mapId===3:modes[select]==='free'))return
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
 if(!multiplayer(modes[select])||key==='KeyX'&&!cupMode(modes[select]))return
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
function toggleWeather(){
 if(modes[select]==='storm')return
 opt.rain=!opt.rain;save('prefs',opt);choose(select);fx.cue('select')
}
$('#weather').onclick=toggleWeather
const entries=()=>all('#courseOptions button').filter(b=>!b.hidden&&!b.disabled).concat($('#closeSetup'))
function configMove(i){
 const list=entries()
 sub=(i+list.length)%list.length
 all('#setup button').forEach(b=>b.classList.toggle('selected',list[sub]===b))
}
function config(){
 if(changing||dialog)return
 dialog='setup';show('setup',true);configMove(0);fx.cue('select')
}
$('#closeSetup').onclick=()=>back()
$('#configure').onclick=config
for(const b of all('#setup button'))b.onpointerenter=()=>{if(!b.disabled)configMove(entries().indexOf(b))}
$('#launch').onclick=()=>{if(!changing)start(modes[select])}
$('#pickMode').onclick=modeGrid
let splits=[],statusUntil=0,actionText='',releaseAt=0
function show(id,v){$('#'+id).hidden=!v}
$('#modes').insertBefore($('[data-mode=trap]'),$('[data-mode=free]'))
const cards=all('#modes button')
const modes=cards.map(b=>b.dataset.mode)
select=Math.max(0,modes.indexOf(new URLSearchParams(location.search).has('storm')?'storm':opt.mode??(mapId===5?'storm':mapId>=6?'race':'battle')))
const details={
 storm:'8 艇混战　/　每 30 秒淘汰末位　/　坚持到最后',
 battle:'6 艇混战　/　2 圈　/　抢道具，按 E 使用',
 race:'6 艇同场　/　2 圈　/　纯竞速',
 time:'单圈挑战　/　追逐个人最佳幽灵',
 trap:'单圈 8 道测速门　/　比拼过门平均时速',
 free:'自由探索　/　不限时　/　可切换海况'
}
function modeGrid(){
 if(changing||dialog)return
 modal('modes','选择模式','',modes.map((m,i)=>[m,()=>{choose(i);back()}]))
 all('#buttons button').forEach((b,i)=>b.innerHTML=cards[i].innerHTML+'<span>'+details[modes[i]].split('　/　').join(' · ')+'</span>')
 setSub(select)
 $('#content').textContent='方向键 选择　　Enter 确认　　Esc 返回'
}
function choose(i){
 select=(i+modes.length)%modes.length
 $('#selectedMode').innerHTML=cards[select].innerHTML
 const m=modes[select],r=read(recordKey(m)+'best',{})
 $('#desc').textContent=tour&&cupMode(m)?'八站积分赛　/　每站两圈　/　争夺总冠军':details[m]
 $('#menuBest').textContent=m==='time'&&r.time?'最佳单圈　'+clock(r.time):multiplayer(m)&&r.race?'最佳名次　P'+r.race:m==='trap'&&r.trap?'最佳均速　'+r.trap.toFixed(1)+' KM/H':''
 routeOptions()
}
function volume(){
 opt.mute=!opt.mute;prefs();fx.unlock();fx.cue('select')
}
function full(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})}
function syncModels(){
 // Simulation IDs stay dense. Redirect the second lane to the chosen rider,
 // including their mesh, number, tracking marker and podium identity.
 const opponent=event?.rivalId||1
 for(let i=1;i<models.length;i++){
  const id=i===1?opponent:i===opponent?1:i
  models[i]=fleet[id];drivers[i]=roster[id]
 }
 for(let i=0;i<models.length;i++)models[i].visible=i<boats.length
 if(ghost)ghost.visible=false
 course.group.visible=phase!=='menu'&&mode!=='free'
 show('menu',phase==='menu');show('hud',phase!=='menu');show('modal',false)
}
const anchors=[[0,226,.21],[0,185,.16],[26,459,.54],[0,81,-.18],[10,128,.015],[3,142,.015],[4,130,.02],[4,130,.025]]
function home(after){
 cinema.reset();cinema.lights(0)
 if(club.active)club.close()
 const target=quick?.map??cup?.order[0]??mapId
 if(target!==mapId){loadRound(target,()=>home(after));return}
 if(quick){
  Object.assign(opt,quick.params);select=quick.choice;tour=quick.tour;quick=null;event=null
 }
 cup=null;elimination=null;items.reset();ocean.setSunset(opt.sunset)
 phase='menu';dialog='';menuTime=0;keys.clear();auto=false;forceCam=true;setSwell(1);looking=false
 const [x,z,yaw]=anchors[mapId]
 boats=[boat(0,false)];Object.assign(boats[0],{x,z,heading:yaw+.61,y:sea(x,z,t)})
 choose(select);weather=modes[select]==='storm'?.34:opt.rain?.78:0;syncModels();club.refresh()
 if(typeof after==='function')after()
}
function restartEvent(){
 const id=cup?.order[0]??mapId
 if(id!==mapId)loadRound(id,()=>start(mode))
 else start(mode)
}
function start(m,advance=false){
 const racing=multiplayer(m)
 cinema.reset();cinema.lights(0)
 if(!advance&&!event){opt.mode=m;save('prefs',opt)}
 if(!advance)cup=tour&&cupMode(m)?initSeries(mapId,maps.length):null
 if(!advance&&event?.order){cup=initSeries(mapId,event.order.length);cup.order=[...event.order]}
 if(advance)cup.stage++
 laps=event?.laps??(racing?2:1)
 seed=crypto.getRandomValues(new Uint32Array(1))[0];setRaceSeed(seed)
 lapReverse=!!opt.reverse
 ocean.setSunset(cup?.stage===1?!opt.sunset:opt.sunset)
 mode=m;choose(modes.indexOf(m));prepareCourse();t=0;phase=m==='free'?'run':'count';count=3.12
 elimination=m==='storm'?beginStorm():null
 weather=elimination?stormLevel(0):opt.rain?.88:0
 draftCueAt=0
 show('draft',false);show('cutPanel',false)
 alertUntil=0;slot.reset();useItem=false
 $('#match').textContent=(cup?'巡回杯　'+(cup.stage+1)+' / '+cup.order.length+'　':'')+maps[mapId].name+'　 /　'+(event?event.goal:maps[mapId].tip)
 $('#hud').classList.toggle('battle',gearRace(m))
 finalKey=(event?.rivalId?event.id+'.':event?.laps===3?'gp3.':'')+recordKey(m);best=read(finalKey+'best',{});bestLap=0
 scoring=[];peak=perfect=boostTime=0
 const classic=!!opt.classic&&m!=='trap'
 $('#hud').classList.toggle('jet',!classic);show('charge',!classic)
 elapsed=0;lastLap=0;lapTime=0;place=event?.riders??(elimination?8:racing?6:1);tipUntil=-1;forceCam=true;crashTime=-1;kick=0;camRoll=0;camHeight=0;smSpeed=0
 keys.clear();dialog='';boats=Array.from({length:event?.riders??(elimination?8:racing?6:1)},(_,i)=>boat(i,racing,classic))
 for(const a of boats)a.raceLaps=laps
 if(event?.rivalId){
  const g=gates[0]
  boats[1].rivalId=event.rivalId
  for(const a of boats){
   const side=a.id?3.5:-3.5
   a.x=g.x-17*g.fx+side*g.rx;a.z=g.z-17*g.fz+side*g.rz
   a.heading=g.angle;a.y=sea(a.x,a.z,0)
  }
 }
 if(elimination)for(const a of boats)a.storm=true
 items.reset(gearRace(m)?boats:undefined,opt.level,seed)
 boats[0].tune=workshop.mod();boats[0].roam=m==='free';setSwell(1+.55*weather);wavePreset=1;orbit=rise=0;looking=false;acc=0;syncModels();unlockSound();fx.cue('select')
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
 run={ticket:crypto.randomUUID(),name:event?.name||(cup?'群岛巡回杯':modeNames[m]),mode:m,event,map:mapId,laps,ai:opt.level,
  duel:event?.rivalId?[[],[]]:null,meters:0,passes:0,track:new Map(),sector:[],sectors:[],sectorAt:0,record:false}
 if(m!=='free'&&cinematic()){
  ocean.setStorm(weather,!!opt.shake)
  cinema.intro({boats,ghost,duel:event?.driver,title:run.name,subtitle:subtitle(),night:ocean.night,weather,quality},()=>{prev=0;acc=0;forceCam=true})
 }
}
function subtitle(){
 const lapsText=elimination?'7 轮淘汰':laps+' 圈'
 return maps[mapId].name+'　 /　 '+lapsText+'　 /　 '+(lapReverse?'反向':'正向')+(cup?'　 /　 '+(cup.stage+1)+' OF '+cup.order.length:'')
}
function tip(msg,dur=1.4){$('#notice').textContent=msg;tipUntil=t+dur}
function reset(){
 if(phase!=='run')return
 if(elimination)boats[0].recoveryLimit=rank(boats[0])
 run.track.clear();resetBoat(boats[0],mode==='free',t);forceCam=true
 if(mode!=='free')releaseAt=elapsed+2
 tip(mode==='free'?'已返回起点':'回到航线　停留 2 秒',2)
}
function finish(){
 if(phase!=='run')return
 phase='done'
 const me=boats[0],multi=multiplayer(mode),trap=mode==='trap',avg=trapAvg(),prev=best.time
 let result,order=[]
 if(elimination){
  run.record=!!best.survival&&elimination.last>best.survival
  best.race=Math.min(best.race||8,place)
  best.survival=Math.max(best.survival||0,elimination.last)
  result=stormResult(boats,elimination,place,clock,peak)
  if(place===1)order=[0,...elimination.removed.map(o=>o.id).reverse()]
 }else if(multi){
  run.record=!!best.run&&elapsed<best.run
  best.race=Math.min(best.race||boats.length,place);best.run=Math.min(best.run||Infinity,elapsed)
  result=roundReport(boats,rank,cup,mode==='battle',clock,peak,bestLap,place,drivers)
  if(event?.rivalId){
   result.title=place===1?'对决胜利':'负于 '+event.driver
   const common=Math.min(...run.duel.map(s=>s.length))-1
   if(common>=0){
    const delta=run.duel[0][common]-run.duel[1][common]
    result.html+='<div class="duelSplit"><b>'+event.driver+'</b>　最近共同计时点　'+(common===laps*N?'终点':'第 '+(common+1)+' 门')+
      '<strong>'+(delta>0?'落后 ':delta<0?'领先 ':'持平 ')+Math.abs(delta).toFixed(2)+' s</strong></div>'
   }
  }
  order=result.more?boats.slice().sort((a,b)=>rank(b)-rank(a)).map(b=>b.id):result.order
  if(cup)run.cupPlace=result.pos
 }else{
  if(mode==='time'&&(!prev||elapsed<prev)){
   run.record=!!prev;best.time=elapsed;best.splits=splits;save(finalKey+'ghost',ghostSamples)
  }
  if(trap){
   run.record=!!best.trap&&avg>best.trap
   best.trap=Math.max(best.trap||0,avg)
   run.sectors=scoring.slice()
  }
  const medal=avg>=187?'金牌':avg>=170?'银牌':avg>=145?'铜牌':'完成'
  const stat=(k,v)=>'<p>'+k+'<b>'+v+'</b></p>'
  const title=trap?'极速挑战　'+medal:!prev||elapsed<prev?'个人新纪录':'计时完成'
  const html=trap?stat('八门均速',avg.toFixed(1)+' KM/H')+stat('个人最佳',best.trap.toFixed(1)+' KM/H')+stat('铜牌 / 银牌 / 金牌','145 / 170 / 187 KM/H'):
   stat('完赛时间',clock(elapsed))+stat('个人最佳',clock(best.time))+(prev?stat('与上次最佳相比',(elapsed<prev?'':'+')+(elapsed-prev).toFixed(3)+' s'):'')
  result={title,html:html+stat('最高时速',Math.round(peak)+' KM/H')+stat('完美过门',perfect+' / '+me.passed)+(me.classic?'':stat('冲刺时间',boostTime.toFixed(1)+' s'))}
 }
 save(finalKey+'best',best)
 const more=!!result.more
 Object.assign(run,{place,elapsed,bestLap,passed:me.passed,peak,perfect,hits:me.hits||0,uses:me.uses||0,draftTime:me.draftTime,
  ai:opt.level,trap:avg,title:result.title,html:result.html,more,timeLabel:trap?avg.toFixed(1)+' km/h':clock(elapsed),
  nextLabel:more?'下一站':cup?'再战巡回杯':'再来一次',
  next:more?()=>loadRound(cup.order[cup.stage+1],()=>start(mode,true)):restartEvent})
 profile.settle(run)
 fx.cue(elimination&&place!==1?'crash':'finish')
 const reveal=()=>{show('hud',false);club.finish(run)}
 if(cinematic()){
  cinema.outro({boats,ghost,duel:event?.driver,title:run.name,subtitle:subtitle(),place:more?place:run.cupPlace||place,order:order.slice(0,3),
   time:t,weather,quality,night:ocean.night,eliminated:!!elimination&&place>1,solo:!multi,elapsed},reveal)
 }else reveal()
}
function modal(kind,title,content,buttons){
 dialog=kind;sub=0;modalButtons=buttons;$('#modal').dataset.kind=kind
 show('modal',true);$('#eyebrow').textContent=({pause:'PAUSED',help:'RIDER GUIDE',options:'SETTINGS',finish:'FINISH',modes:'WAKE  /  EVENTS',atlas:'ISLAND SERIES  /  CIRCUITS'})[kind]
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
function back(){show('setup',false);if(dialog==='finish')home();else if(dialog==='pause')resume();else if(phase==='pause')pauseMenu();else{dialog='';show('modal',false);choose(select)}}
function options(){
 const row=(label,k,vals)=>'<label>'+label+'<select data-opt="'+k+'">'+vals.map((n,i)=>'<option value="'+i+'" '+(opt[k]===i?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'
 const slider=(label,key)=>'<label>'+label+'<input data-volume="'+key+'" type="range" min="0" max="100" value="'+Math.round((opt.mute&&key==='vol'?0:opt[key])*100)+'"></label>'
 modal('options','设置',row('画面质量','quality',['流畅','均衡','精细','自动'])+row('AI 难度','level',['休闲','标准','挑战'])+row(phase==='menu'?'动力':'动力（下局生效）','classic',['极速 + 冲刺','经典'])+row('赛事演出','cinema',['关闭','开启'])+row('追尾视角','view',['标准','近景','远景'])+row('镜头冲击','shake',['关闭','开启'])+row('电台','station',stations.map(s=>s.name).concat('关闭'))+slider('主音量','vol')+slider('电台音量','music'),[['完成',back]])
 $('[data-opt="station"]').value=opt.station<0?stations.length:opt.station
 if(event||phase!=='menu')$('[data-opt="level"]').disabled=true
 if(event)$('[data-opt="classic"]').disabled=true
 all('#content select').forEach(b=>b.onchange=()=>{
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
function help(){
 const controls=[
  ['加速 / 刹车与倒车','W / S　 ·　RT / LT'],['左右转向','A D　 ·　左摇杆'],['冲刺 / 侧滑','Shift / 空格　 ·　A / X'],
  ['使用道具','E　 ·　十字键 ↑'],['赛中复位 / 视角','R / C　 ·　Y / B'],['赛事中心 / 宿敌对决 / 荣誉厅','J / Z / L'],
  ['换台或关闭 / 下一首','B / N　 ·　LB / RB'],['暂停 / 全屏 / 静音','Esc / F / M'],
  ['所有模式 / 选图 / 赛事设置','Tab / G / R'],['方向 / 时段 / 天气','V / T / Y'],
  ['AI 难度 / 巡回杯','I / X'],['车库 / 商店 / 档案','U / K / P']
 ]
 const tips=[
  ['自动跟浪','按住油门，跟在前艇两道白浪之间就能持续加速。直道上留出约 15 至 35 米，追近后从旁边超车。'],
  ['跟浪回能','极速动力跟浪时持续回能，按住冲刺可节省最多 45% 能量。腾空、靠岸或接近急弯时限制推力，仍可回能。'],
  ['风暴淘汰赛','8 艇出发，每 30 秒淘汰末位。先比过门数，再比到下一道门的距离。风浪逐渐增强，撑过 7 轮夺冠。'],
  ['赛事与宿敌','有效完赛赚取 CR 和 REP。每 200 REP 升一级。按 Z 挑战六名宿敌，全部击败后在云端水城迎战 KAI。按 L 鉴赏奖杯。'],
  ['道具对抗','穿过粉色闪电拾取。浪涌影响附近对手，漩涡留在艇后。超频加速，逆潮锁定领跑艇，金环预警时用护盾格挡。']
 ]
 modal('help','驾驶指南','<div>'+controls.map(([k,v])=>'<p>'+k+'<b>'+v+'</b></p>').join('')+'</div><div>'+
  tips.map(([k,v])=>'<div class="advice"><b>'+k+'</b>'+v+'</div>').join('')+'</div>',[['返回',back]])
}
$('#sound').onclick=volume;$('#options').onclick=options;$('#fullscreen').onclick=full
function action(code){
 if(changing)return
 if(code==='KeyF'||code==='F11')return full()
 if(code==='KeyM')return volume()
 if(cinema.active){
  if(['Space','Enter','Escape'].includes(code))cinema.skip()
  return
 }
 if(dialog==='gallery')return gallery.input(code)
 if(club.active)return club.input(code)
 if(code==='KeyB'||code==='KeyN'){
  cycleRadio(code==='KeyN')
  if(dialog==='options')$('[data-opt="station"]').value=opt.station<0?stations.length:opt.station
  return
 }
 if(code==='F3'){show('fps',$('#fps').hidden);return}
 if(dialog==='garage')return workshop.input(code)
 if(dialog==='setup'){
  if(code==='Escape'||code==='KeyR')return back()
  if(['ArrowUp','KeyW'].includes(code))return configMove(sub-1)
  if(['ArrowDown','KeyS'].includes(code))return configMove(sub+1)
  if(['ArrowLeft','ArrowRight','Enter','Space'].includes(code))return entries()[sub].click()
  if(code==='KeyY')toggleWeather()
  if(code==='KeyT'||code==='KeyV')switchRoute(code==='KeyT')
  if(code==='KeyX'||code==='KeyI')competition(code)
  return
 }
 if(dialog){
  if(code==='Escape')return back()
  if(dialog==='modes'&&code==='Tab')return back()
  if(dialog==='atlas'||dialog==='modes'){
   if(code==='ArrowLeft'||code==='KeyA')setSub(sub-1)
   if(code==='ArrowRight'||code==='KeyD')setSub(sub+1)
  }
  if(code==='ArrowUp'||code==='KeyW')setSub(sub-(dialog==='atlas'?4:dialog==='modes'?3:1))
  if(code==='ArrowDown'||code==='KeyS')setSub(sub+(dialog==='atlas'?4:dialog==='modes'?3:1))
  if(code==='Enter'||code==='Space'){fx.cue('select');modalButtons[sub][1]()}
  return
 }
 if(phase==='menu'){
  if(code==='ArrowLeft'||code==='KeyA')return route(mapId-1)
  if(code==='ArrowRight'||code==='KeyD')return route(mapId+1)
  if(code==='KeyJ')return openClub('events')
  if(code==='KeyZ')return openClub('rivals')
  if(code==='KeyL')return openGallery()
  if(code==='KeyP')return openClub('profile')
  if(code==='KeyK')return showGarage(true)
  if(code==='KeyU')return showGarage()
  if(code==='KeyG')return atlas()
  if(code==='Tab')return modeGrid()
  if(code==='KeyR')return config()
  if(code==='KeyY')return toggleWeather()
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
  if(code==='KeyE'&&phase==='run'&&gearRace(mode)&&elapsed>=releaseAt)useItem=true
  if(mode==='free'&&['Digit1','Digit2','Digit3'].includes(code)){
   wavePreset=Number(code.at(-1))-1;tip(['海况　微浪','海况　标准','海况　大浪'][wavePreset])
  }
  if(code==='KeyC'){opt.view=(opt.view+1)%3;save('prefs',opt);tip(['标准视角','近景视角','远景视角'][opt.view])}
 }
}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(['INPUT','SELECT'].includes(e.target.tagName)&&e.code!=='Escape')return
 if(e.code==='Tab'&&phase==='menu'&&!['options','help'].includes(dialog))e.preventDefault()
 if(['F3','F11','Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
 keys.add(e.code);if(e.repeat)return
 unlockSound();action(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();if(!testing&&!cinema.active&&['count','run'].includes(phase))pause()})
const prevPad={}
function readPad(){
 const g=navigator.getGamepads?.()[0]
 if(!g){pad={};gamepadAvailable=false;return}
 gamepadAvailable=true
 const joy=g.axes[0]||0
 pad={turn:Math.sign(joy)*clamp((Math.abs(joy)-.12)/.88),throttle:g.buttons[7]?.value,brake:g.buttons[6]?.value,slide:g.buttons[2]?.pressed,boost:g.buttons[0]?.pressed}
 for(const [i,code] of [[0,'Enter'],[1,dialog?'Escape':'KeyC'],[4,dialog==='garage'?'KeyQ':'KeyB'],[5,dialog==='garage'?'KeyE':'KeyN'],[9,!dialog&&phase==='menu'?'KeyR':'Escape'],[12,!dialog&&phase==='run'?'KeyE':'ArrowUp'],[13,'ArrowDown'],[14,'ArrowLeft'],[15,'ArrowRight'],[11,'KeyU'],[2,dialog==='garage'?'Space':'KeyV'],[3,dialog==='garage'?'KeyR':phase==='menu'?'KeyT':'KeyR'],[8,'KeyX'],[10,'KeyI']]){
 const v=g.buttons[i]?.pressed;if(v&&!prevPad[i]){
   const lobby=phase==='menu'&&!dialog&&!club.active
   const section=club.active==='events'||club.active==='rivals'||dialog==='gallery'
   action(section&&i===4?'KeyQ':section&&i===5?'KeyE':club.active==='profile'&&i===2?'KeyL':i===1&&(club.active||cinema.active)?'Escape':lobby&&i===4?'KeyJ':lobby&&i===5?'KeyK':lobby&&i===1?'KeyP':code)
  };prevPad[i]=v
 }
}
function input(){
 const k=(a,b)=>keys.has(a)||keys.has(b)
 return {turn:Number(k('KeyD','ArrowRight'))-Number(k('KeyA','ArrowLeft'))||pad.turn||0,throttle:k('KeyW','ArrowUp')?1:pad.throttle||0,brake:k('KeyS','ArrowDown')?1:pad.brake||0,slide:keys.has('Space')||pad.slide,boost:k('ShiftLeft','ShiftRight')||pad.boost}
}
// Render in between 100 Hz physics ticks, including at non-integer refresh ratios.
const motion=['x','y','z','heading','roll','pitch','steer','speed','air','throttle','boost']
const previous=Array.from({length:8},()=>({})),smooth=[]
function interpolate(){
 smooth.length=boats.length
 for(let i=0;i<boats.length;i++){
  const b=boats[i],p=previous[b.id]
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
  weather=damp(weather,modes[select]==='storm'?.34:opt.rain?.78:0,3,dt)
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
 run.meters+=b.speed*dt
 if(elimination){
  weather=stormLevel(elapsed)
  setSwell(1+.55*weather)
 }
 if(gearRace(mode)){items.step(dt,t,useItem);useItem=false}
 if(mode==='free')setSwell(damp(swell,[.38,1+.55*weather,1.69][wavePreset],1.8,dt))
 for(const a of boats){
  if(!a.id&&elapsed<releaseAt){
   a.y=sea(a.x,a.z,t);a.vx=a.vz=a.speed=0;continue
  }
  if(!a.id)a.recoveryLimit=undefined
  const control=a.id||auto?aiInput(a,boats,opt.level):input()
  tickBoat(a,boats,control,dt,t)
  if(!a.id){
   if(a.draftFx>.32){
    if(t>=draftCueAt)fx.cue('draft')
    draftCueAt=t+1.4
   }
   peak=Math.max(peak,a.speed*3.6)
   if(a.boost>.5)boostTime+=dt
   a.reduceFx=!opt.shake
  }
  if(mode==='free')continue
  if(a.finish){if(hitGate(a))a.passed++;continue}
  if(hitGate(a)){
   const gateIndex=a.passed%N,g=gates[gateIndex]
   const centered=Math.abs((a.x-g.x)*g.rx+(a.z-g.z)*g.rz)<g.w*.32&&a.speed>28
   if(!a.id&&centered)perfect++
   if(!a.classic){
    if(centered){
     a.charge=clamp(a.charge+.08)
     if(!a.id){if(t>=tipUntil&&a.charge<1)tip('完美过门　+8%',.65)}
    }
   }
   if(mode==='trap'&&isTrap(gateIndex)){
    const speed=a.speed*3.6
    scoring.push(speed)
    tip('测速 '+scoring.length+' / 8　'+Math.round(speed)+' KM/H',1.17)
   }
   if(run.duel)run.duel[a.id].push(elapsed)
   a.passed++
   if(!a.id){
    if(gateIndex%8===0){
     if(a.passed>1)run.sector.push(elapsed-run.sectorAt)
     run.sectorAt=elapsed
    }
    if(gateIndex===0){
     if(a.passed>1&&(!bestLap||elapsed-lastLap<bestLap))run.sectors=run.sector
     run.sector=[]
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
   if(!elimination&&a.passed===laps*N+1)a.finish=elapsed
  }
 }
 contacts(boats)
 for(const a of boats)a.wake.add(a,t)
 if(cinematic())cinema.record(boats,t)
 // A two-metre margin keeps near-ties and gate-plane jitter from adding passes.
 if(multiplayer(mode)&&elapsed>=releaseAt){
  for(const a of boats)if(a.id&&!a.finish){
   const gap=a.passed===b.passed?dist(a,gates[a.passed%N])-dist(b,gates[b.passed%N]):(b.passed-a.passed)*10
   if(gap<-2)run.track.set(a.id,true)
   else if(gap>2&&run.track.get(a.id)){run.passes++;run.track.set(a.id,false)}
  }
 }
 if(elimination){
  place=stormOrder(boats).indexOf(b)+1
  const sec=Math.ceil(elimination.next-elapsed-1e-7)
  if(sec!==elimination.warning){
   elimination.warning=sec
   if(sec>0&&(sec<=5||sec===10||sec===15))fx.cue(place===boats.length?'warn':'tick')
  }
  if(elapsed+1e-7>=elimination.next){
   const out=cut(elimination,boats,elapsed)
   if(!out.id){finish();return}
   items.retire(out)
   boats.splice(boats.indexOf(out),1);models[out.id].visible=false
   if(boats.length===1){finish();return}
   tip(drivers[out.id].name+' 淘汰　 /　'+(boats.length===2?'最终对决':'剩余 '+boats.length+' 艇'),2)
   fx.cue(boats.length===2?'go':'score')
  }
 }else place=1+boats.slice(1).filter(o=>rank(o)>rank(b)).length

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
  const yaw=anchors[mapId][2]+(mapId===3?.054:mapId<2?.065:.10)*Math.sin(t*.17)
  const r=(mapId===3?4.75:4.85)*Math.max(1,1.67/camera.aspect)
  const offset=r*Math.min(2.2,camera.aspect)*(mapId===3?.163:.152)
  camera.position.set(b.x-Math.sin(yaw)*r,(mapId===7?1.13:mapId===6?1.11:mapId===5?1.18:mapId===3||mapId===4?1.04:mapId===2?.95:mapId===1?1.17:1.42)+b.y*.69+.1*Math.sin(t*.6),b.z+Math.cos(yaw)*r)
  aim.set(b.x-Math.cos(yaw)*offset,b.y*.87+(mapId===7?1.24:mapId===6?1.02:mapId===5?1.20:mapId===4?1.15:mapId===3?1.012:mapId===2?1.1:mapId===1?1.45:1.38),b.z-Math.sin(yaw)*offset)
  camera.fov=mapId===7?52:mapId===6?48:mapId>=4?46:mapId===3?43:mapId===2?45:51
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
  camera.fov=[54,60,51][opt.view]+smSpeed*(b.classic?11:15)+b.boost*(opt.shake?8.5:3)+(opt.shake?3.6*b.draftFx*(1-.5*b.boost):0)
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
  if(gearRace(mode))for(const box of items.boxes)if(box.cd<=0){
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
  const el=rivalMarkers[(event?.rivalId||a.id)-1]
  el.hidden=false
  el.style.left=(50+50*point.x)+'%';el.style.top=(50-50*point.y)+'%'
  el.style.opacity=String(.95-clamp((d-45)/24)*.86)
 }
}
function stormHud(b){
 show('cutPanel',!!elimination&&phase==='run')
 show('watch',!elimination)
 const drafting=multiplayer(mode)&&phase==='run'&&b.draft>.06
 const pulling=drafting&&b.draftFx>.14
 show('draft',drafting)
 $('#hud').classList.toggle('towing',pulling)
 if(drafting){
  const full=b.charge>=.9999,saving=b.draftSaving>0
  $('#draft b').textContent=pulling?'跟浪加速':'跟浪中'
  show('draftPower',!b.classic)
  if(!b.classic)$('#draftPower').textContent=saving?'冲刺省能 '+Math.round(100*b.draftSaving)+'%':
    full?'能量已满':b.draftGain<.005?'持续回能':'回能 +'+Math.round(100*b.draftGain)+'%'
 }
 if(!elimination)return
 const left=Math.max(0,elimination.next-elapsed)
 const last=place===boats.length,danger=last&&left<=15
 const panel=$('#cutPanel')
 panel.classList.toggle('danger',danger)
 panel.classList.toggle('urgent',left<=5)
 $('#cutPanel small').textContent=boats.length===2?'最终对决':'末位淘汰'
 $('#cutPanel b').textContent=left.toFixed(1)+' s'
 $('#cutPanel i').style.transform='scaleX('+clamp(left/interval)+')'
 const out=stormOrder(boats).at(-1)
 $('#cutPanel span').textContent=last?'你在末位　立即超车':'末位　'+drivers[out.id].name+'　#'+drivers[out.id].num
}
function hud(){
 if(phase==='menu')return
 const b=boats[0],g=gates[b.passed%N],free=mode==='free',race=multiplayer(mode)
 stormHud(b)
 show('duelGap',!!run.duel&&phase==='run')
 if(run.duel&&phase==='run'){
  const common=Math.min(...run.duel.map(s=>s.length))-1
  const gap=common<0?0:run.duel[0][common]-run.duel[1][common]
  $('#duelGap').style.borderColor=event.color
  $('#duelGap').textContent=event.driver+'  /  '+(common<0?'宿敌对决':'第 '+(common+1)+' 门　'+(gap<0?'领先 ':gap>0?'落后 ':'持平 ')+Math.abs(gap).toFixed(2)+' s')
 }
 show('supply',gearRace(mode))
 show('alert',gearRace(mode)&&alertUntil>t)
 show('match',phase==='count')
 if(gearRace(mode))slot.update(b,ITEMS,gamepadAvailable)
 $('#position').innerHTML=race?'<small>排名</small><strong>'+place+'</strong>/ '+boats.length:free?'<small>'+maps[mapId].name+'</small><strong>自由驾驶</strong>':'<small>计时赛</small><strong>'+Math.min(N,Math.max(0,b.passed-1))+'</strong>/ '+N
 $('#lap').innerHTML=elimination?'<small>淘汰轮次</small><strong>'+(elimination.removed.length+1)+'</strong>/ 7':race?'<small>圈数</small><strong>'+Math.min(laps,Math.floor(Math.max(b.passed-1,0)/N)+1)+'</strong>/ '+laps+(cup?'<span>第 '+(cup.stage+1)+' 站</span>':''):''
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
 $('#boostGlow').style.opacity=opt.shake?Math.max(b.boost,b.draftFx*.55):0
 $('#charge i').style.transform='scaleX('+b.charge+')'
 $('#charge span').textContent=Math.round(b.charge*100)+'%'
 $('#charge strong').textContent=gamepadAvailable?'A':'SHIFT'
 $('#charge b').textContent=b.lock>0?'冷却':b.boost>.28?'喷射中':'冲刺'
 const signal=!b.draft&&b.wakeHit>.12?'穿越尾浪':b.air>.83?'腾空':Math.abs(b.slip)>6?'侧滑':b.brake&&b.speed<5?'倒车':''
 if(t>=statusUntil){actionText=signal;if(signal)statusUntil=t+.42}
 $('#motion').textContent=actionText
 cinema.lights(phase==='count'?count:0)
 $('#count').textContent=!free&&phase==='run'&&elapsed<.76?'GO!':''
 show('notice',t<tipUntil);show('target',!free&&phase!=='count'&&phase!=='done'&&elapsed>.65&&!keys.has('KeyQ')&&Math.abs(orbit)<.6)
 if(!free){
  const to=wrap(Math.atan2(g.x-b.x,b.z-g.z)-b.heading),d=dist(b,g)
  point.set(g.x,5.2,g.z).project(camera)
  const lateral=Math.abs(to)>1.26?Math.sign(to):point.x
  const x=clamp(lateral*.5+.5,.087,.913),y=clamp(.5-.5*point.y,.207,.44)
  $('#target').style.left=x*100+'%';$('#target').style.top=y*100+'%'
  const next=gates[(b.passed+1)%N],prev=gates[(b.passed+N-1)%N]
  const angle=wrap(Math.atan2(next.x-g.x,g.z-next.z)-Math.atan2(g.x-prev.x,prev.z-g.z))
  const bend=Math.abs(angle)>.67&&(elimination||b.passed<laps*N)?(angle<0?'↰ ':'↱ '):''
  $('#target span').textContent=bend+(speedGate?'测速  ':'')+Math.round(d)+' M'
  if((b.x-g.x)*g.fx+(b.z-g.z)*g.fz>4&&t>=tipUntil&&phase==='run')tip('错过检查点　按 R 复位',.78)
  $('#target b').style.transform='rotate('+(Math.abs(to)>1.12?(to>0?0:180):90)+'deg)'
 }
 showPack(b)
 const hint=elapsed<7||free&&(b.speed<2||elapsed<13)
 show('hints',hint);if(hint)$('#hints').textContent=gamepadAvailable?'RT 油门　 LT 刹车　 X 侧滑　 Y 复位　 LB 换台　 RB 切歌':'W S 油门 / 刹车　 A D 转向　 空格 侧滑　 R 复位　 B 换台　 N 切歌　 Esc 暂停'
 if(hint&&gearRace(mode))$('#hints').textContent=gamepadAvailable?'RT 油门　 X 侧滑　 A 冲刺　 十字键 ↑ 使用道具　 Y 复位':'W S 油门 / 刹车　 A D 转向　 Shift 冲刺　 空格 侧滑　 E 使用道具　 R 复位'
 if(race&&elapsed>=4&&hint)$('#hints').textContent=b.classic?'按住油门，跟在前艇的白浪里自动加速':'按住油门，跟在前艇的白浪里自动加速、回能'
 if(free&&elapsed>=5)$('#hints').textContent='1 微浪　 2 标准　 3 大浪　 鼠标拖动环视　 Q 回望　 R 返回起点'
 if(free&&Math.hypot(b.x-180,b.z)>695&&t>=tipUntil)tip('接近航行边界　请转向',1)
 if(frames%2===0)drawMap()
}
let prev=0,acc=0,avg=0,bucket=0,slow=0,fps=0,warm=0
function animate(ts){
 const real=prev?(ts-prev)*.001:0;prev=ts
 const dt=Math.min(real,.08)
 if(frames<2&&!dialog&&phase==='menu')gallery.prime()
 frames++
 readPad();broadcast()
 if(cinema.active){cinema.render(dt);requestAnimationFrame(animate);return}
 if(dialog==='gallery'){
  gallery.render(dt,ts*.001);fx.update(0,t,boats,false)
  requestAnimationFrame(animate);return
 }
 if(dialog==='garage'){
  workshop.render(renderer,dt,ts*.001,keys)
  fx.update(0,t,boats,false)
  requestAnimationFrame(animate);return
 }
 if(changing||club.active||phase==='pause'||phase==='done'){
  fx.update(0,t,boats,false);requestAnimationFrame(animate);return
 }
 acc+=dt
 while(acc>=.01&&phase!=='done'){simulation(.01);acc-=.01}
 if(cinema.active||phase==='done'){requestAnimationFrame(animate);return}
 interpolate()
 const visualTime=Math.max(0,t+acc-.01)
 ocean.setStorm(weather,!!opt.shake)
 view(dt,smooth,visualTime);living(visualTime);islandsUpdate?.(visualTime,smooth,phase,elapsed,drivers);items.draw(visualTime,smooth);course.update(visualTime,mode==='free'?-1:boats[0].passed%N,mode==='trap')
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
if(testing)window.wake={start,home,options,help,pause,report:()=>({gpu,phase,mode,ceremony:!!cinema.active,event:event?.id,level:opt.level,driver:drivers[1].name,laps,screen:club.active||dialog,cr:profile.data.cr,rep:profile.data.rep,mapId,night:ocean.night,sunset:opt.sunset,seed,cup,changing,t,elapsed,place,elimination,weather,swell,frames,fps,quality,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,...renderer.info.render,boats:boats.map(o=>[o.passed,...[o.x,o.z,o.speed,o.air,o.wakeHit].map(v=>+v.toFixed(2))])}),get items(){return items},get atlas(){return {mapId,maps,gates}},get frames(){return frames},get boats(){return boats},drive(v){auto=v},step(n){for(let i=0;i<n&&!cinema.active&&phase!=='done';i++)simulation(.01)},setQuality(q){opt.quality=q;prefs()}}
requestAnimationFrame(animate)
