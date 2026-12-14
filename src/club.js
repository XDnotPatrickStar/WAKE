import {art,trace,difficulty,drivers} from './series.js'
import {maps} from './sim.js'
import {events,goods,styles,levelOf,money,modeNames,difficultyNames} from './career.js'
const $=s=>document.querySelector(s)
const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17M13 5l7 7-7 7"/></svg>'
const clean=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const code=n=>String(n).padStart(2,'0')
const number=(v,d=1)=>Number(v).toFixed(d)
const btn=(action,text,klass='',disabled=false)=>`<button data-do="${action}" class="${klass}" ${disabled?'disabled':''}>${text}</button>`
const stat=(label,value)=>`<div><span>${label}</span><b>${value}</b></div>`
const pageNames=['比赛结果','驾驶数据','赛事收益']
export function createClub(profile,api){
 const root=$('#club'),market=profile.market
 let fromProfile=false,screen='',index=0,selection=0,tab=0,list=[],race,ask='',message='',variant=0
 const identity=()=>goods.get(profile.data.title)||styles[8]
 function refresh(){
  const x=profile.data
  $('#account').innerHTML=`<b>LV. ${code(levelOf(x.rep))}</b><i style="--progress:${x.rep%200/2}%"></i><strong>${money(x.cr)} <small>CR</small></strong>`
  const tag=identity()
  $('#account').title=tag.name+' · '+x.rep+' REP'
  api.trail(goods.get(x.trail)?.color)
 }
 function close(){
  screen='';ask=message='';root.hidden=true;root.replaceChildren()
  document.body.classList.remove('inClub')
  refresh()
 }
 function header(name,english){
  const d=profile.data
  return `<div class="gpBar"><button data-do="back" class="gpBack" title="返回 Esc">${arrow}</button>
   <h2>${name}</h2><span>${english}</span>
   <div><b>LV. ${code(levelOf(d.rep))}</b>　${money(d.cr)} <em>CR</em></div>
  </div>`
 }
 function show(which){
  if(which==='collection')fromProfile=screen==='profile'
  screen=which;root.hidden=false;root.dataset.page=screen;ask=message=''
  document.body.classList.add('inClub')
  if(which==='events')list=events()
  if(which==='collection'){variant=0;selection=0}
  render()
 }
 function render(){
  const old=root.querySelector('.gpItems')?.scrollTop||0
  root.innerHTML=screen==='events'?eventPage():screen==='profile'?profilePage():screen==='collection'?collection():results()
  const items=root.querySelector('.gpItems')
  if(items)items.scrollTop=old
  if(profile.fault)root.insertAdjacentHTML('beforeend',`<div class="gpWarning">${profile.fault}</div>`)
 }
 function eventPage(){
  const d=profile.data,level=levelOf(d.rep),e=list[index],map=maps[e.map],locked=level<e.level
  const prize=goods.get(e.prize),done=d.cleared[e.id]
  const route=e.order?e.order.map(i=>maps[i].name).join('　→　'):map.name
  const scene=e.mode==='storm'?'动态风暴':(e.map===3?'夜晚':e.sunset?'日落':'正午')+' · '+(e.rain?'雷雨':'晴朗')
  const format=e.mode==='storm'?'每 30 秒末位淘汰':e.mode==='trap'?'8 道测速门':e.order?'3 站 × 2 圈':e.laps+' 圈'
  const conditions=[modeNames[e.mode],format,e.riders>1?e.riders+' 艇 · '+difficultyNames[e.ai]:'单人',scene,e.reverse?'反向':'正向']
  const rows=list.map((item,i)=>btn('event'+i,`<span>${code(i+1)}</span><div><b>${item.name}</b><small>${item.en}</small></div>
   <em>${level<item.level?'LV. '+code(item.level):d.cleared[item.id]?'已达成':money(item.bonus)+' CR'}</em>`,i===index?'current':'')).join('')
  return header('赛事中心','GRAND PRIX')+`<div class="gpSchedule"><div class="gpList"><div class="gpRule">赛事日程 <span>目标奖金</span></div>${rows}</div>
   <div class="gpBrief"><div class="gpPoster" style="background-image:url('${art[e.map]}')">
    <div class="gpSerial">WAKE　 /　 ${e.daily?'DAILY SERIES':'SERIES '+code(index+1)}</div>
    ${trace(e.map,e.reverse)}
    <div class="gpPosterTitle"><span>${e.en}</span><h3>${e.name}</h3>
    <div>${route}${e.order?'':difficulty(e.map)}</div></div>
   </div>
   <div class="gpSpecs">${conditions.map(s=>'<span>'+s+'</span>').join('')}</div>
   <div class="gpGoal"><div><small>赛事目标 ${done?' · 已达成':''}</small><b>${e.goal}</b></div>
   <div><small>额外奖金</small><b>+ ${money(e.bonus)} CR</b></div>
   <div><small>${prize?'限定奖励':'首胜奖励'}</small><b>${prize?prize.name:done?'已领取':money(Math.round(e.bonus*.5))+' CR'}</b></div></div>
   <div class="gpBegin"><div>${e.daily?'按本地日期每日轮换':done?'已领取首达奖励，可重复赢取目标奖金':'首次达成另奖 '+money(Math.round(e.bonus*.5))+' CR'}<small>${locked?'还差 '+((e.level-1)*200-d.rep)+' REP · 参加比赛提升等级':'统一极速动力，沿用当前车库方案'}</small></div>
   ${btn('enter',locked?'达到 LV. '+code(e.level)+' 解锁':'参加赛事 '+arrow,'gpPrimary',locked)}</div>
   </div></div><div class="gpHelp">↑ ↓　选择赛事　　 Enter　参赛　　 Esc　返回<span>${d.rep} REP　 /　 距下一级 ${200-d.rep%200} REP</span></div>`
 }
 function profilePage(){
  const x=profile.data,s=x.stats,id=identity()
  return header('车手档案','RIDER PROFILE')+`<div class="gpProfile">
  <div class="gpLicense"><span>WAKE　 /　 RACING LICENCE</span><strong>${drivers[0].num}</strong><h3 style="color:${id.color}">${id.name}</h3>
  <div>LV. ${code(levelOf(x.rep))}<span>${x.rep} REP</span></div><i style="--progress:${x.rep%200/2}%"></i>
  <small>还需 ${200-x.rep%200} REP 升级　·　收藏 ${x.owned.length-2} 件</small>
  ${btn('collection','尾流与称号 '+arrow,'gpPrimary')}</div>
  <div class="gpProfileRight"><div class="gpRule">职业生涯<span>CAREER</span></div>
  <div class="gpStats">${stat('参赛场次',s.races)}${stat('夺冠 / 登台',s.wins+' / '+s.podiums)}${stat('最高时速',number(s.peak)+' km/h')}
  ${stat('比赛里程',number(s.meters/1000)+' km')}${stat('赛事收入',money(s.earned)+' CR')}${stat('累计消费',money(s.spent)+' CR')}</div>
  <div class="gpRule">近期赛事<span>最近 5 场</span></div>
  <div class="gpHistory">${x.history.slice(0,5).map(r=>`<div><b>${clean(r.name)}</b><span>${maps[r.map]?.name||''}</span><strong>${clean(r.result)}</strong><b>+${money(r.total)} CR</b></div>`).join('')||'<p>完成第一场比赛后，成绩和收入会出现在这里。</p>'}</div>
  </div></div><div class="gpHelp">Enter　尾流与称号　　 Esc　返回</div>`
 }
 const collectionRows=()=>styles.filter(i=>i.key===(variant?'title':'trail'))
 function collection(){
  const current=collectionRows()[selection],owned=market.owns(current.id),equipped=profile.data[current.key]===current.id
  const low=!owned&&market.balance()<current.price,color=current.color||'#effcff'
  const rows=collectionRows().map((i,n)=>btn('select'+n,`<i style="background:${i.color||'#fff'}"></i><b>${i.name}</b>
   <span>${profile.data[i.key]===i.id?'已装备':market.owns(i.id)?'已拥有':money(i.price)+' CR'}</span>`,selection===n?'current':'')).join('')
  return header('尾流与称号','COLLECTION')+`<div class="gpSchedule gpCollection"><div class="gpList"><div class="gpRule">
  ${btn('type0','尾流颜色',!variant?'marked':'')}${btn('type1','车手称号',variant?'marked':'')}</div>${rows}</div>
  <div class="gpSample" style="--tone:${color};background-image:linear-gradient(0deg,#03121d 1%,#03172755 72%),url('${art[variant?3:6]}')">
  ${variant?`<div class="gpTag"><b>${drivers[0].num}</b>　${current.name}</div>`:`<svg viewBox="0 0 480 210" class="gpFlow"><path d="M240 14Q214 126 94 192M240 14Q266 126 386 192"/><path d="M240 15V188"/></svg>`}
  <h3>${current.name}</h3><span>${variant?'显示在车手档案和比赛结算中':'配色预览　/　改变自己的水面泡沫颜色'}</span>
  <div class="gpBegin"><div>${message||(ask?'确认花费 '+money(current.price)+' CR？':low?'余额不足':owned?'已收藏':money(current.price)+' CR')}</div>
  ${ask?btn('cancel','取消'):''}${btn('get',equipped?'已装备':owned?'装备':ask?'确认购买':'购买并装备','gpPrimary',equipped||low)}</div></div></div>
  <div class="gpHelp">← →　切换分类　　 ↑ ↓　选择　　 Enter　确认　　 Esc　返回 ${btn('shop','前往商店 '+arrow)}</div>`
 }
 function results(){
  const r=race,a=r.receipt,x=profile.data
  const status=a?.success?'目标达成':r.more?'分站赛':r.event?'目标未达成':r.record?'个人新纪录':'本场成绩'
  const nav=pageNames.map((n,i)=>btn('tab'+i,n,i===tab?'marked':'')).join('')
  let detail=r.html
  if(tab===1){
   const average=r.meters/r.elapsed*3.6
   const timing=r.sectors.length?r.sectors.map((s,i)=>`<div><span>${r.mode==='trap'?'测速门':'赛段'} ${code(i+1)}</span><b>${r.mode==='trap'?number(s)+' km/h':api.clock(s)}</b></div>`).join(''):''
   detail=`<div class="gpStats">${stat('最高时速',number(r.peak)+' km/h')}${stat('平均速度',number(average)+' km/h')}${stat('比赛里程',number(r.meters/1000,2)+' km')}
   ${stat('用时',api.clock(r.elapsed))}${stat('最快单圈',r.bestLap?api.clock(r.bestLap):'—')}${stat('完美过门',r.perfect+' / '+r.passed)}
   ${stat('跟浪时长',number(r.draftTime)+' s')}${stat('超车',r.passes+' 次')}${stat('命中 / 使用',r.hits+' / '+r.uses)}</div>
   <div class="gpRule">${r.mode==='trap'?'八门读数':'最快圈分段'}<span>SECTORS</span></div><div class="gpSplits">${timing||'暂无完整单圈'}</div>`
  }
  if(tab===2){
   const next=levelOf(x.rep),up=a&&levelOf(a.before)<next
   const opened=up?events().filter(e=>e.level>levelOf(a.before)&&e.level<=next).map(e=>e.name):[]
   detail=!a?`<p>${market.error()}</p>${btn('retry','重试保存','gpPrimary')}`:`<div class="gpMoney">
    ${a.rows.map(([label,v])=>`<div><span>${label}</span><b>+ ${money(v)} CR</b></div>`).join('')||'<p>有效过门数不足，本场未获奖金。</p>'}
    <div><strong>本场总计</strong><b>+ ${money(a.total)} CR</b></div>
    <div><span>车手声望</span><b>+ ${a.rep} REP</b></div></div>
    <div class="gpLevel"><b>${up?'等级提升　':''}LV. ${code(next)}</b><span>距下一级　${200-x.rep%200} REP</span><i style="--progress:${x.rep%200/2}%"></i></div>
    ${opened.length?'<p>新解锁　'+opened.join(' · ')+'</p>':''}
    ${a.unlocked?'<p>限定奖励已入库　'+goods.get(a.unlocked).name+'</p>':''}`
  }
  const id=identity()
  return `<div class="gpResult"><div class="gpMedal" style="background-image:linear-gradient(180deg,#041b2a66,#03182733 24%,#041523ed 83%),url('${art[r.map]}')">
  <div>WAKE　 /　 GRAND PRIX</div><span>${r.name}　·　${maps[r.map].name}</span><h3>${r.title}</h3>
  <span style="color:${id.color}">#${drivers[0].num}　${id.name}</span>
  <div class="gpReceipt"><small>${status}${a?.unlocked?'　·　获得 '+goods.get(a.unlocked).name:''}</small>
  <strong>${a?'+ '+money(a.total)+' CR':'尚未保存'}</strong>${a?'+'+a.rep+' REP':btn('retry','重试保存')}</div>
  </div><div class="gpReport"><div class="gpTabs">${nav}</div>
  <div class="gpDetails">${detail}</div>
  <div class="gpBottom">${btn('back','主菜单')+(!r.more?btn('shop','商店')+btn('garage','车库'):'')+btn('next',r.nextLabel+arrow,'gpPrimary')}</div>
  </div></div><div class="gpHelp">← →　切换页面　　 Enter　${r.nextLabel}　　 Esc　主菜单<span>LV. ${code(levelOf(x.rep))}　 /　 ${money(x.cr)} CR</span></div>`
 }
 function act(key){
  api.sound()
  if(key==='cancel'||key==='back'&&ask){ask='';render();return}
  if(key==='back'){const old=screen;close();if(old==='finish')api.home();else if(old==='collection'){if(fromProfile)show('profile');else api.garage(true)};return}
  if(key==='shop'||key==='garage'){
   const old=screen;close()
   if(old==='finish')api.home(()=>api.garage(key==='shop'))
   else api.garage(key==='shop')
   return
  }
  if(screen==='events'){
   if(key.startsWith('event'))index=+key.slice(5)
   if(key==='enter'&&list[index].level<=levelOf(profile.data.rep)){const e=list[index];close();api.race(e);return}
  }else if(screen==='profile'&&key==='collection')return show('collection')
  else if(screen==='collection'){
   message=''
   if(key.startsWith('type')){variant=+key.slice(4);selection=0;ask=''}
   if(key.startsWith('select')){selection=+key.slice(6);ask=''}
   if(key==='get'){
    const it=collectionRows()[selection]
    if(market.owns(it.id))message=market.equip(it.id)?'已装备':market.error()
    else if(market.balance()<it.price)message='余额不足'
    else if(ask===it.id){message=market.buy(it.id)?'已购买并装备':market.error();ask=''}
    else ask=it.id
    refresh()
   }
  }else if(screen==='finish'){
   if(key.startsWith('tab'))tab=+key.slice(3)
   if(key==='retry'){profile.settle(race);refresh();tab=2}
   if(key==='next'){close();race.next();return}
  }
  render()
 }
 function input(k){
  if(k==='Escape')return act('back')
  const step=['ArrowLeft','ArrowUp','KeyA','KeyW'].includes(k)?-1:['ArrowRight','ArrowDown','KeyD','KeyS','Tab'].includes(k)?1:0
  if(screen==='finish'&&step)return act('tab'+(tab+step+3)%3)
  if(screen==='events'&&step)return act('event'+(index+step+list.length)%list.length)
  if(screen==='collection'&&step)return act(['ArrowLeft','ArrowRight','KeyA','KeyD','Tab'].includes(k)?'type'+(1-variant):'select'+(selection+step+8)%8)
  if(k==='Enter'||k==='Space')return act(({finish:'next',events:'enter',profile:'collection',collection:'get'})[screen])
  if(k==='KeyU'&&screen==='finish'&&!race.more)act('garage')
  if(k==='KeyK'&&(screen!=='finish'||!race.more))act('shop')
 }
 root.onclick=e=>{const button=e.target.closest('[data-do]');if(button&&!button.disabled)act(button.dataset.do)}
 return {get active(){return screen},show,close,refresh,input,finish(r){race=r;tab=r.receipt?0:2;show('finish')}}
}
