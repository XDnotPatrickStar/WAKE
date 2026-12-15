import {rivals,rivalGear,crown,availableRival} from './rivals.js'
import {catalog} from './catalog.js'

// A saved receipt, garage and inventory share one atomic localStorage write.
// Keep old versions' records, garage and preferences completely untouched.
export const profileKey='wake.gp.career.1'
export const levelOf=rep=>1+Math.floor(rep/200)
export const money=n=>n.toLocaleString('en-US')
export const styles=[
 ['trail','原色',0,''],['trail','潟湖蓝',2000,'#00ecff'],['trail','日出橙',3600,'#ff7026'],
 ['trail','蓝焰',5800,'#347aff'],['trail','兰紫',7400,'#b059ff'],['trail','樱雾',9900,'#ff3b9a'],
 ['trail','极光绿',12300,'#29ff96'],['trail','香槟金',17500,'#ffcd5b'],
 ['title','独立车手',0,'#a8c1cd'],['title','乘风者',1000,'#68dedd'],['title','湾区新星',1900,'#61a9fc'],
 ['title','水线猎手',3200,'#f69a61'],['title','夜航先锋',4300,'#db91fb'],['title','分秒必争',5800,'#fcd65c'],
 ['title','暴雨领航员',9200,'#80a5ff'],['title','逐浪传奇',15000,'#e5c583']
].map(([key,name,price,color],i)=>({key,name,price,color,id:key+'.'+i%8}))
export const goods=new Map([...catalog,...styles,...rivalGear].map(it=>[it.id,it]))
export const modeNames={race:'纯竞速',battle:'道具竞速',time:'计时赛',trap:'极速挑战',storm:'风暴淘汰赛',free:'自由驾驶'}
export const difficultyNames=['休闲','标准','挑战']
export function events(date=new Date()){
 // Local midnight switches the daily selection. The current event is pinned at entry.
 const day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)
 const rows=[
  ['bay','白湾公开赛','OPEN','race',6,1,0,2200,'登上领奖台',r=>r.place<=3,'hull.19'],
  ['coral','珊瑚湾计时挑战','TIME ATTACK','time',0,1,0,1800,'55 秒内完赛',r=>r.elapsed<=55,'visor.13',{sunset:true}],
  ['daily'+day,'每日轮换赛','DAILY',day%2?'battle':'race',(day*3)%8,1,1,3100,'跻身前三',r=>r.place<=3,null,{rain:day%3===0,reverse:day%4<2,sunset:day%5<2,daily:true}],
  ['city','霓虹邀请赛','INVITATIONAL','battle',3,2,1,3900,'前 3 名且命中对手',r=>r.place<=3&&r.hits>0,'decal.13',{rain:true}],
  ['lava','熔岩极速挑战','FLYING EIGHT','trap',2,2,0,3200,'八门均速达到 170 km/h',r=>r.trap>=170,'helmet.15',{reverse:true}],
  ['storm','雨林风暴大奖赛','ELIMINATION','storm',5,3,1,5200,'进入最后两强',r=>r.place<=2,'kit.11'],
  ['tour','群岛巡回锦标赛','CHAMPIONSHIP','race',1,4,1,6900,'三站总积分夺冠',r=>r.cupPlace===1,null,{order:[1,4,6],sunset:true}],
  ['gp','巅峰大奖赛','GRAND PRIX','race',6,5,2,9000,'在白湾赢得冠军',r=>r.place===1,'suit.15',{laps:3,riders:8}]
 ]
 return rows.map(([id,name,en,mode,map,level,ai,bonus,goal,test,prize,extra])=>({
  id,name,en,mode,map,level,ai,bonus,goal,test,prize,laps:['race','battle'].includes(mode)?2:1,
  riders:mode==='storm'?8:['race','battle'].includes(mode)?6:1,...extra
 }))
}
const blank=()=>({version:1,rev:0,cr:3000,rep:0,owned:['trail.0','title.0'],trail:'trail.0',title:'title.0',
 garage:null,cleared:{},tickets:[],stats:{races:0,wins:0,podiums:0,peak:0,meters:0,hits:0,seconds:0,draft:0,earned:0,spent:0},history:[]})
function parse(raw){
 if(raw===null)return blank()
 const x=JSON.parse(raw)
 if(x?.version!==1||![x.rev,x.cr,x.rep].every(v=>Number.isSafeInteger(v)&&v>=0)||
  !Array.isArray(x.owned)||!Array.isArray(x.history)||!Array.isArray(x.tickets)||!x.cleared||Array.isArray(x.cleared)||typeof x.cleared!=='object'||
  x.history.some(r=>typeof r?.name!=='string'||typeof r.result!=='string'||!Number.isFinite(r.total)||!Number.isInteger(r.map))||
  !Object.keys(blank().stats).every(k=>Number.isFinite(x.stats?.[k])&&x.stats[k]>=0))throw Error('invalid profile')
 return x
}
export function career(storage){
 let state=blank(),error='',blocked=false,raw=null
 const damaged='存档读取异常，已暂停写入以保留原始数据'
 try{
  raw=storage.getItem(profileKey)
  state=parse(raw)
 }catch{
  blocked=true;error=damaged
  try{state=parse(storage.getItem(profileKey+'.prev'))}catch{}
 }
 function update(fn){
  if(blocked){error=damaged;return false}
  try{
   const live=storage.getItem(profileKey)
   if(live!==raw){
    const newer=parse(live)
    if(newer.rev<=state.rev)throw Error('changed profile')
    state=newer;raw=live
   }
   error=''
   const next=structuredClone(state),err=fn(next)
   if(err){error=err;return false}
   next.rev++
   const encoded=JSON.stringify(next)
   if(raw!=null)storage.setItem(profileKey+'.prev',raw)
   storage.setItem(profileKey,encoded)
   raw=encoded;state=next
   return true
  }catch{error='保存失败，请检查存储空间和存档权限后重试';return false}
 }
 const market={
  error:()=>error,balance:()=>state.cr,owns:id=>state.owned.includes(id),
  source:id=>events().find(e=>e.prize===id)?.name||rivals.find(e=>e.rewards.includes(id))?.name||(crown.includes(id)?'击败全部宿敌':'赛事中心'),
  save:garage=>update(x=>{x.garage=structuredClone(garage)}),
  buy:id=>update(x=>{
   const it=goods.get(id)
   if(!it||it.exclusive||it.price<=0)return '仅限赛事奖励'
   if(x.owned.includes(id))return '已拥有'
   if(x.cr<it.price)return '余额不足'
   x.owned.push(id);x.cr-=it.price;x.stats.spent+=it.price
   if(['title','trail'].includes(it.key))x[it.key]=id
  }),
  equip:id=>update(x=>{
   const it=goods.get(id)
   if(!it||!x.owned.includes(id)||!['trail','title'].includes(it.key))return '尚未拥有'
   x[it.key]=id
  })
 }
 function settle(r){
  if(r.receipt)return r.receipt
  let receipt
  const ok=update(x=>{
   if(!r.ticket||x.tickets.includes(r.ticket))return '本场已结算'
   if(r.mode==='free'||!Number.isFinite(r.elapsed)||r.elapsed<=0)return '无效场次'
   const e=r.event,solo=r.mode==='time'||r.mode==='trap',storm=r.mode==='storm'
   if(e?.rivalId&&(!availableRival(e,x)||r.ai!==2||r.mode!=='race'||r.map!==e.map||r.laps!==3))return '对决条件不符'
   const valid=storm?r.passed>=4:r.passed>=r.laps*24+1
   const rows=[],award=(label,v)=>{if(v>0)rows.push([label,v])}
   // A stationary elimination, abandoned round or restart earns nothing.
   const completed=valid&&(!storm||r.place===1||r.passed>=Math.floor(r.elapsed/15))
   const won=completed&&!solo&&r.place===1
   const success=!!(completed&&e&&!r.more&&e.test(r))
   const first=success&&!x.cleared[e.id]
   const earned=first?(e.rewards||[e.prize].filter(Boolean)).filter(id=>!x.owned.includes(id)):[]
   if(completed){
    award(storm?'坚持奖励':'完赛奖金',storm?Math.round(r.elapsed/30)*320:solo?760:750*r.laps)
    if(!solo)award('名次奖金',[2200,1500,950,650,400,250,150,0][r.place-1])
    if(!solo)award('对手难度加成',[0,350,950][r.ai])
    if(r.record)award('刷新个人纪录',500)
    if(!r.more&&r.cupPlace)award('巡回杯总榜',[3200,1800,1100][r.cupPlace-1])
    if(success)award('赛事目标',e.bonus)
    if(first)award('首次达成',Math.round(e.bonus*.5))
    if(first){
     if(e.daily)for(const id of Object.keys(x.cleared))if(id.startsWith('daily'))delete x.cleared[id]
     x.cleared[e.id]=true
    }
    if(first&&e.rivalId&&rivals.every(other=>x.cleared[other.id]))earned.push(...crown.filter(id=>!x.owned.includes(id)))
    x.owned.push(...earned)
   }
   const total=rows.reduce((s,row)=>s+row[1],0)
   const rep=completed?(solo?45:65)+(won?40:0)+(success?60:0)+(first?50:0):0
   const before=x.rep
   x.cr+=total;x.rep+=rep
   const s=x.stats
   s.races++;if(won)s.wins++
   if(!solo&&completed&&r.place<=(e?.rivalId?1:3))s.podiums++
   s.earned+=total;s.meters+=r.meters;s.hits+=r.hits;s.seconds+=r.elapsed
   s.draft+=r.draftTime;s.peak=Math.max(s.peak,r.peak)
   x.history.unshift({name:r.name,map:r.map,mode:r.mode,result:solo?r.timeLabel:'P'+r.place,total,rep})
   x.history=x.history.slice(0,8)
   x.tickets=[r.ticket,...x.tickets.slice(0,63)]
   receipt={total,rep,before,after:x.rep,balance:x.cr,rows,success,first,unlocked:earned[0]||null,earned,completed}
  })
  if(ok)r.receipt=receipt
  return ok?receipt:null
 }
 return {get data(){return state},get fault(){return blocked?damaged:''},market,settle}
}
