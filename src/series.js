import {maps} from './tracks.js'

export const drivers=[
 {name:'你',num:'07',color:'#ff6c32'},{name:'KAI',num:'31',color:'#4ce5ff'},
 {name:'RIO',num:'86',color:'#c6f51e'},{name:'NOVA',num:'24',color:'#ff588a'},
 {name:'INDY',num:'55',color:'#bc8bff'},{name:'LEE',num:'19',color:'#ffce29'},
 {name:'AZUL',num:'12',color:'#44ffca'},{name:'SKYE',num:'63',color:'#edf9ff'}
]
const awards=[10,7,5,3,2,1]
export function initSeries(first,count){
 const order=Array.from({length:count},(_,i)=>(first+i)%count)
 for(let i=count-1;i>1;i--){
  const j=1+Math.floor(Math.random()*i)
  ;[order[i],order[j]]=[order[j],order[i]]
 }
 return {order,stage:0,points:awards.map(()=>0),places:awards.map(()=>[])}
}
export function draftReport(me){
 const recovery=me.classic?'':'　/　累计回能与节省　'+me.draftEnergy.toFixed(2)+' 管'
 return '<div class="tally">跟浪　'+me.draftTime.toFixed(1)+' 秒'+recovery+'</div>'
}
export function roundReport(boats,rank,cup,battle,clock,peak,bestLap,place,field=drivers){
 // Score the field at the player's finish. Riders still on the course are
 // classified by gate progress, without extrapolating a fabricated time.
 const running=boats.slice().sort((a,b)=>rank(b)-rank(a))
 const me=boats[0],more=cup&&cup.stage<cup.order.length-1
 if(cup)running.forEach((a,i)=>{
  cup.points[a.id]+=awards[i]
  cup.places[a.id].push(i)
 })
 const order=running.map(a=>a.id)
 if(cup)order.sort((a,b)=>cup.points[b]-cup.points[a]||
   cup.places[b].filter(x=>!x).length-cup.places[a].filter(x=>!x).length||
   cup.places[a].at(-1)-cup.places[b].at(-1))
 const pos=order.indexOf(0)+1
 const title=cup&&!more?(pos===1?'巡回杯冠军':'总排名　第 '+pos+' 名'):'第 '+place+' 名'
 let html='<div class="timing"><div>完赛时间<b>'+clock(me.finish)+'</b></div><div>最快单圈<b>'+clock(bestLap)+'</b></div><div>最高时速<b>'+Math.round(peak)+' KM/H</b></div></div>'
 html+='<div class="board"><div><span>'+(cup?'总榜':'本场')+'</span><span>选手</span><span>'+(cup?'本站':'完赛时间')+'</span><span>'+(cup?'积分':battle?'命中':'进度')+'</span></div>'
 order.forEach((id,i)=>{
  const d=field[id],p=running.findIndex(b=>b.id===id),b=boats[id]
  html+='<div class="'+(!id?'me':'')+'"><span>P'+(i+1)+'</span><span><i style="background:'+d.color+(d.color==='#282e3e'||d.color==='#8938f9'?';color:white':'')+'">'+d.num+'</i>'+d.name+'</span><span>'+
   (cup?'P'+(p+1)+'　+'+awards[p]:b.finish?clock(b.finish):'在途')+'</span><span>'+
   (cup?cup.points[id]:battle?b.hits:b.finish?'完赛':Math.max(0,b.passed-1)+' 门')+'</span></div>'
 })
 html+='</div>'
 html+=draftReport(me)
 if(battle)html+='<div class="tally">使用 '+me.uses+'　 /　命中 '+me.hits+'　 /　格挡 '+me.blocks+'　 /　拾取 '+me.pickups+'</div>'
 return {title,html,more,pos,order}
}

// The same Catmull–Rom spline as the boat controller, expressed as cubic Bézier segments.
export function trace(id,reverse=false){
 const {nodes}=maps[id],n=nodes.length
 const x=nodes.map(p=>p[0]),y=nodes.map(p=>p[1])
 const w=Math.max(...x)-Math.min(...x),h=Math.max(...y)-Math.min(...y),scale=124/Math.max(w,h)
 const pt=i=>{
  const [a,b]=nodes[((reverse?-i:i)+n*2)%n]
  return [(a-Math.min(...x)-w/2)*scale+80,(b-Math.min(...y)-h/2)*scale+80]
 }
 const fmt=p=>p.map(c=>c.toFixed(1)).join(' ')
 let path='M'+fmt(pt(0))
 for(let i=0;i<n;i++){
  const a=pt(i-1),b=pt(i),c=pt(i+1),d=pt(i+2)
  path+=' C'+fmt(b.map((v,j)=>v+(c[j]-a[j])/6))+' '+fmt(c.map((v,j)=>v-(d[j]-b[j])/6))+' '+fmt(c)
 }
 const [u,v]=pt(0)
 return '<svg class="circuit" viewBox="0 0 160 160" aria-hidden="true"><path d="'+path+'Z" stroke="#001828" stroke-width="13"/><path d="'+path+'Z" stroke="currentColor" stroke-width="7"/><path class="runner" d="'+path+'Z" stroke="#fff" stroke-width="7" pathLength="100"/><circle r="9" cx="'+u+'" cy="'+v+'" stroke="#032237" fill="#fff" stroke-width="4"/></svg>'
}
import coral from './postcards/coral.jpg'
import port from './postcards/port.jpg'
import caldera from './postcards/caldera.jpg'
import night from './postcards/night.jpg'
import peaks from './postcards/peaks.jpg'
import jungle from './postcards/rainforest.jpg'
import bay from './postcards/whitebay.jpg'
import cloud from './postcards/cloudcity.jpg'
export const art=[coral,port,caldera,night,peaks,jungle,bay,cloud]
const stars=[1,3,5,4,5,4,4,5]
export function difficulty(id){
 const n=stars[id]
 const shape='M9 1.2 11.44 6.25 17 7.03 12.96 10.92 13.93 16.5 9 13.84 4.07 16.5 5.04 10.92 1 7.03 6.56 6.25Z'
 let row=''
 for(let i=0;i<5;i++)row+='<path transform="translate('+i*20+' 0)" class="'+(i<n?'filled':'outline')+'" d="'+shape+'"/>'
 return '<svg role="img" aria-label="赛道难度 '+n+' / 5 星" class="rating" viewBox="0 0 98 18"><title>赛道难度　'+n+' / 5 星</title>'+row+'</svg>'
}
export function routeCards(reverse){
 return maps.map(({name,en,tip,nodes},id)=>{
  const metres=nodes.reduce((s,[x,z],i)=>{
   const [a,b]=nodes[(i+1)%nodes.length];return s+Math.hypot(a-x,b-z)
  },0)
  const image=art[id]?'<img alt="" src="'+art[id]+'">':''
  return '<div class="chart">'+image+(id===3?'<small class="nocturne">夜晚限定</small>':'')+'<i>0'+(id+1)+'</i>'+trace(id,reverse)+'</div><div class="legend"><small>'+en+'</small><strong>'+name+'</strong><div>'+(metres/1000).toFixed(2)+' KM'+difficulty(id)+'</div><span>'+tip+'</span></div>'
 })
}
const icons={
 tide:'M3 25q6-5 13 0t13 0M3 19l3-11 7 6 3-10 4 10 7-6 2 11z',
 surge:'M3 19q5-5 9-1t9 0 9 0M3 25q5-5 9-1t9 0 9 0M5 11q6-6 11-5t11 5M11 13q5-5 10 0',
 vortex:'M16 28a12 12 0 1 1 12-12 10 10 0 1 1-10-10 8 8 0 1 1-8 8 6 6 0 1 1 6 6 4 4 0 1 1 4-4',
 shield:'M16 2L28 7v8q0 9-12 15Q4 24 4 15V7L16 2ZM10 15l4 4 8-9',
 drive:'M4 13L16 4l12 9M4 21l12-9 12 9M4 29l12-9 12 9',
 none:'M16 2l14 14-14 14L2 16ZM17 9l-5 8h8l-5 7'
}
export function slotPanel(){
 const $=s=>document.querySelector(s)
 const slot=$('#slot'),icon=$('#glyph'),aura=$('#aura')
 let key=''
 return {
  reset(){key=''},
  update(b,items,pad){
   const item=items[b.item],code=(b.item||'none')+pad
   if(code!==key){
    key=code
    slot.classList.toggle('empty',!item)
    slot.style.setProperty('--effect',item?.color||'#ff85d5')
    $('#slot b').textContent=item?.name||'道具槽'
    $('#slot small').textContent=item?.tip||'穿过粉色闪电'
    $('#slot kbd').textContent=pad?'↑':'E'
    icon.innerHTML='<svg viewBox="0 0 32 32"><path d="'+icons[b.item||'none']+'"/></svg>'
    if(item)slot.animate([{transform:'translateX(-8%) scale(.94)'},{transform:'translateX(0) scale(1)'}],{duration:190})
   }
   const state=[['逆潮来袭',b.tideWarning,'#ffb648'],['护盾',b.shield,'#75faff'],[b.tide?'逆潮推进':'超频',b.overdrive,b.tide?'#ffb648':'#e4ff58'],['减速',b.slow,'#ff6e81']].filter(a=>a[1]>0)
   const text=state.map(([k,v])=>k+' '+v.toFixed(1)+'s').join('　')
   if(aura.textContent!==text){aura.textContent=text;aura.style.color=state[0]?.[2]||''}
  }
 }
}
