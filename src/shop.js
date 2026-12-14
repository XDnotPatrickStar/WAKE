import {catalog,category,included} from './catalog.js'
import {tuning} from './tuning.js'

const bands=[['hull','decal','kit'],['suit','helmet','visor'],['pump','nozzle','fins']]
const families=['艇身','车手','性能']
const label=['标准','精选','稀有','传奇','赛事限定']
const edition=p=>p.exclusive?4:p.price>=30000?3:p.price>=10000?2:p.price>=4000?1:0
const fmt=n=>n.toLocaleString('en-US')
const metrics={
 pump:[['起步推力','torque'],['高速推力','power']],
 nozzle:[['冲刺推力','jet'],['满充时长','burn']],
 fins:[['转向速率','yaw'],['横向抓力','grip']]
}
const titles={hull:'FINISH',kit:'BODYWORK',decal:'GRAPHICS',suit:'APPAREL',helmet:'HELMET',visor:'LENS',pump:'IMPELLER',nozzle:'NOZZLE',fins:'FINS'}
function comparison(chosen,installed,key){
 if(!metrics[key])return ''
 const next=tuning(chosen),current=tuning(installed)
 return metrics[key].map(([name,k])=>{
  const delta=Math.round(((k==='burn'?current[k]/next[k]:next[k]/current[k])-1)*100)
  return '<div>'+name+' <b data-delta="'+Math.sign(delta)+'">'+(delta>0?'+':'')+delta+'%</b></div>'
 }).join('')
}
// Tiny silhouettes for the late-season variants. Numbers follow stable gear IDs.
const marks={
 kit:[
  'M3 12Q9 4 21 4Q13 10 9 14 M4 17Q12 11 22 11L13 17Z',
  'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 12H8M16 12H20M12 4V8M12 16V20',
  'M4 7H20L22 9L20 11H4L2 9ZM4 14H20L22 16L20 18H4L2 16Z',
  'M3 14V10L5 8H19L21 10V14M4 17H20M9 10V14M15 10V14',
  'M3 6L6 14L10 18L9 12ZM21 6L18 14L14 18L15 12Z',
  'M2 10L6 7H18L22 10V15L17 17H7L2 15ZM4 11H20M7 14H17',
  'M3 7H21M3 12H21M6 7L9 17H15L18 7M8 12H16',
  'M3 15Q12-6 21 15M6 15H18L15 18H9ZM12 5V8'
 ],
 decal:[
  'M3 17L9 6M8 17L14 6M13 17L19 6',
  'M2 12H22M6 8H18M7 16H17',
  'M2 10Q5 5 10 9T22 9M2 16Q5 11 10 15T22 15',
  'M4 6H20V18H4ZM8 6V18M12 6V18M16 6V18M4 10H20M4 14H20',
  'M9 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M15 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10',
  'M2 12H7L10 5L13 18L16 10L18 12H22',
  'M2 17L8 8L13 14L17 6L22 17ZM7 16L12 11',
  'M3 17V10H7V14H10V5H14V12H17V9H21V17ZM12 5V3',
  'M5 18Q1 6 20 4Q19 19 5 18L16 8M10 13H16M12 11V8',
  'M11 18Q3 16 4 6M13 18Q21 16 20 6M5 11L8 10M8 16L9 13M19 11L16 10M16 16L15 13'
 ],
 fins:['M3 9H21L17 16H13Z','M3 10H21L18 14H15Z','M3 7H21L17 18H13Z']
}
function sample(p){
 const {key,color,index}=p
 const path=marks[key]?.[index-included[key]]
 if(path)return '<svg class="chip" style="background:#183242;stroke:'+color+';stroke-width:1.55" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'
 const b=p.end||p.shadow||color,c=p.accent||color
 const swatch=key==='hull'||key==='visor'
   ?'linear-gradient(140deg,'+b+', '+color+' 52%,#ffffffbc 59%,'+color+' 66%,'+b+')'
   :'linear-gradient(134deg,'+color+' 0 56%,'+c+' 56% 67%,'+b+' 68%)'
 return '<span class="chip '+key+'" style="--chip:'+swatch+';--tint:'+color+'"></span>'
}

export function boutique(root,market,access){
 root.insertAdjacentHTML('beforeend',`
  <div id="shop" hidden>
   <div id="storePanel">
    <header><div><small>WAKE　 /　 STORE</small><h2>装备商店</h2></div><span id="wallet"></span></header>
    <div id="families"></div>
    <div id="shelves"></div>
    <div id="shelfRows"></div>
    <div class="shelfEnd"><span><kbd>Q</kbd><kbd>E</kbd> 分类　← → 分组　↑ ↓ 试装</span><button id="extras"><kbd>X</kbd> 尾流与称号　↗</button></div>
   </div>
   <div id="storeTop"><span id="storeSlot"></span><button id="storeClose"><kbd>ESC</kbd> 返回</button></div>
   <div id="storeCompare" hidden>当前装备</div>
   <div id="storeDetails">
    <div id="storeSpecs">
     <small id="storeSerial"></small>
     <h2 id="storeName"></h2>
     <div id="storeInfo"></div>
     <div id="storeDifferences"></div>
    </div>
    <div id="storePrice"><span></span><button id="checkout"></button></div>
   </div>
   <div id="storeTools"><span>拖动旋转　/　滚轮缩放</span><button id="compare"><kbd>C</kbd> 对比当前</button><button id="storeFocus"><kbd>空格</kbd> 全景</button></div>
   <div id="storeStatus" role="status" hidden></div>
   <div id="purchase" hidden>
    <div role="dialog" aria-modal="true" aria-labelledby="purchaseName">
     <small>WAKE　 /　 CHECKOUT</small>
     <h2>确认购买</h2>
     <div id="purchaseName"></div>
     <div id="purchaseSum"></div>
     <div id="purchaseNext"></div>
     <p>永久解锁，购买后立即装备至方案 <b></b>。</p>
     <div class="shopActions"><button id="purchaseBack"><kbd>ESC</kbd> 取消</button><button id="purchaseNow"><kbd>ENTER</kbd> 确认购买</button></div>
    </div>
   </div>
  </div>`)
 const $=s=>root.querySelector(s)
 const {cue,preview,equip,focus,exit,current,letter}=access
 const tabs=$('#families'),shelves=$('#shelves'),tray=$('#shelfRows')
 const shop=$('#shop'),confirm=$('#purchase'),button=$('#checkout')
 let family=0,shelf=0,idx=0,list,comparing=false,posting=false,toastTimer
 const pick=()=>list[idx]
 const have=p=>market.owns(p.id)
 const fitted=p=>current()[p.key]===p.index
 const inUse=()=>({...current(),[pick().key]:pick().index})
 const toast=message=>{
  clearTimeout(toastTimer)
  $('#storeStatus').textContent=message
  $('#storeStatus').hidden=false
  toastTimer=setTimeout(()=>$('#storeStatus').hidden=true,2500)
 }
 const buttons=(el,strings,selected,handler)=>{
  el.replaceChildren(...strings.map((s,i)=>{
   const b=document.createElement('button')
   b.className=i===selected?'selected':''
   b.textContent=s
   b.onclick=()=>handler(i)
   return b
  }))
 }
 function compare(value){
  if(value)$('#storeStatus').hidden=true
  comparing=value
  $('#storeCompare').hidden=!value
  $('#compare').textContent=value?'显示试装':'对比当前'
  $('#compare').insertAdjacentHTML('afterbegin','<kbd>C</kbd> ')
  preview(value?current():inUse())
 }
 function details(){
  const p=pick(),owned=have(p),using=fitted(p),balance=market.balance()
  $('#storeSlot').textContent='RX-3　 /　 方案 '+letter()
  $('#wallet').innerHTML=fmt(balance)+' <span>CR</span>'
  $('#storeSerial').textContent=titles[p.key]+'　 /　'+String(idx+1).padStart(2,'0')+'　 /　'+label[edition(p)]
  $('#storeName').textContent=p.name
  $('#storeInfo').textContent=(!owned&&p.exclusive?'赛事奖励　 /　'+(market.source?.(p.id)||'专属赛事'):p.info)
  $('#storeDifferences').innerHTML=comparison(inUse(),current(),p.key)
  $('#storePrice span').textContent=owned?(using?'已装备':'已拥有'):p.exclusive?'仅赛事解锁':balance<p.price?'还差 '+fmt(p.price-balance)+' CR':fmt(p.price)+' CR'
  const disabled=using||(!owned&&(p.exclusive||balance<p.price))
  button.disabled=disabled
  button.textContent=using?'当前装备':owned?'立即装备':p.exclusive?'赛事限定':disabled?'余额不足':'购买并装备'
  if(!disabled)button.insertAdjacentHTML('afterbegin','<kbd>ENTER</kbd> ')
  button.dataset.item=p.id
  compare(false)
 }
 function select(i){
  const bow=pick()?.id==='kit.4'
  idx=(i+list.length)%list.length
  if(pick().key==='kit'&&(bow||pick().index===4))focus(pick().index===4?'bow':'kit')
  shelves.dataset.count=String(idx+1).padStart(2,'0')+' / '+String(list.length).padStart(2,'0')
  for(const [n,el] of [...tray.children].entries())el.classList.toggle('selected',n===idx)
  tray.children[idx].scrollIntoView({block:'nearest'})
  $('#storeStatus').hidden=true
  details()
  cue()
 }
 function rows(){
  tray.replaceChildren(...list.map((p,i)=>{
   const b=document.createElement('button')
   b.dataset.item=p.id
   const tag=fitted(p)?'已装备':have(p)?'已拥有':p.exclusive?'限定':fmt(p.price)+' <small>CR</small>'
   b.innerHTML=sample(p)+'<span>'+p.name+'</span><span>'+tag+'</span>'
   b.onclick=()=>select(i)
   return b
  }))
 }
 function browse(f,s,preselect=0){
  family=(f+families.length)%families.length
  const group=bands[family]
  shelf=(s+group.length)%group.length
  buttons(tabs,families,family,n=>browse(n,0))
  buttons(shelves,group.map(k=>category[k]),shelf,n=>browse(family,n))
  const k=group[shelf]
  list=catalog.filter(p=>p.key===k)
  idx=0
  rows()
  tray.scrollTop=0
  focus(k)
  select(preselect)
 }
 function apply(p,buy=false){
  if(posting)return
  posting=true
  try{
   if(buy&&!have(p)&&!market.buy(p.id)){
    toast(market.error?.()||'购买未完成，请检查余额。')
    return
   }
   if(!have(p))return
   if(!equip(inUse())){toast(market.error?.()||'商品已拥有，装备未保存。');return}
   toast((buy?'已购买并装备　':'已装备　')+p.name)
  }finally{
   confirm.hidden=true;posting=false
   rows()
   tray.children[idx].classList.add('selected')
   tray.children[idx].scrollIntoView({block:'nearest'})
   details();cue()
  }
 }
 function checkout(){
  if(button.disabled||posting)return
  compare(false)
  const p=pick(),balance=market.balance()
  if(have(p))return apply(p)
  if(p.exclusive||balance<p.price){details();return}
  $('#purchaseName').textContent=category[p.key]+'　 /　 '+p.name
  $('#purchaseSum').innerHTML='<span>商品价格</span><b>'+fmt(p.price)+' CR</b>'
  $('#purchaseNext').innerHTML='<span>购买后余额</span><b>'+fmt(balance-p.price)+' CR</b>'
  $('#purchase p b').textContent=letter()
  confirm.hidden=false
  cue()
 }
 const cancel=()=>{confirm.hidden=true;cue()}
 function close(){
  if(!confirm.hidden)return cancel()
  shop.hidden=true
  root.classList.remove('shopping')
  exit()
 }
 button.onclick=checkout
 $('#purchaseNow').onclick=()=>{if(!confirm.hidden)apply(pick(),true)}
 $('#purchaseBack').onclick=cancel
 $('#storeClose').onclick=close
 $('#extras').hidden=!market.collection
 $('#extras').onclick=()=>{close();market.collection?.()}
 $('#storeFocus').onclick=()=>focus(null)
 $('#compare').onclick=()=>compare(!comparing)
 function open(){
  root.classList.add('shopping')
  shop.hidden=false
  confirm.hidden=true
  $('#storeStatus').hidden=true
  browse(0,0)
 }
 function input(code){
  if(code==='Escape')return close()
  if(!confirm.hidden){
   if(code==='Enter')apply(pick(),true)
   return
  }
  if(code==='Enter')return checkout()
  if(code==='Space')return focus(null)
  if(code==='KeyC'||code==='KeyR')return compare(!comparing)
  if(code==='KeyQ'||code==='KeyE'||code==='Tab')return browse(family+(code==='KeyQ'?-1:1),0)
  if(code==='KeyW'||code==='ArrowUp')return select(idx-1)
  if(code==='KeyS'||code==='ArrowDown')return select(idx+1)
  if(code==='KeyA'||code==='ArrowLeft')return browse(family,shelf-1)
  if(code==='KeyD'||code==='ArrowRight')return browse(family,shelf+1)
  if(code==='KeyX'&&market.collection)$('#extras').click()
 }
 return {open,input,active:()=>!shop.hidden}
}
