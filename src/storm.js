import {rank,clamp} from './sim.js'
import {drivers} from './series.js'

// Elimination is timed by the fixed 100 Hz simulation, including the final duel.
// Compare passed gates first; distance to the next gate breaks ties. A recovery
// cannot promote a rider just before the cut.
export const interval=30
export function stormLevel(elapsed){
 const u=clamp(elapsed/180)
 return .20+.80*u*u*(3-2*u)
}
export function beginStorm(){
 return {next:interval,removed:[],last:0,warning:0}
}
export function stormOrder(boats){
 return boats.slice().sort((a,b)=>rank(b)-rank(a)||a.id-b.id)
}
export function cut(storm,boats,elapsed){
 const out=stormOrder(boats).at(-1)
 storm.removed.push({id:out.id,at:storm.next})
 storm.last=elapsed
 storm.next+=interval
 return out
}
export function stormResult(boats,storm,place,clock,peak){
 const me=boats[0],won=place===1
 const line=(id,p,label,status)=>{
  const d=drivers[id]
  return '<div class="'+(id===0?'me':'')+'"><span>P'+p+'</span><span><i style="background:'+d.color+';color:'+
    (id===0?'#fff;text-shadow:0 1px 3px #001':'#021523')+'">'+d.num+'</i>'+d.name+'</span><span>'+label+'</span><span>'+status+'</span></div>'
 }
 // Never fabricate classifications for competitors still racing on player exit.
 const live=stormOrder(boats).filter(b=>won||b!==me)
 let html='<div class="timing"><div>坚持时间<b>'+clock(storm.last)+'</b></div><div>最高时速<b>'+Math.round(peak)+' KM/H</b></div><div>借浪 / 命中<b>'+(me.slingCount||0)+' / '+me.hits+'</b></div></div>'
 html+='<div class="board"><div><span>排名</span><span>车手</span><span>时间</span><span>状态</span></div>'
 for(const [i,b] of live.entries())html+=line(b.id,i+1,'—',won?'冠军':'在赛')
 for(const [i,r] of [...storm.removed].reverse().entries())html+=line(r.id,live.length+i+1,clock(r.at),'淘汰')
 return {title:won?'风暴冠军':'遭淘汰　·　第 '+place+' 名',html:html+'</div>'}
}
