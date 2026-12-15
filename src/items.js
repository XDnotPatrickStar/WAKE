// Contested buoys. Gameplay is advanced by the same fixed 100 Hz clock as hull dynamics.
import {gates,N,clamp,rank,dist} from './sim.js'
import {itemEffects} from './itemFx.js'

export const ITEMS={
 surge:{name:'浪涌',icon:'波',color:'#ff526f',tip:'蓄力后震荡周围 75 米'},
 vortex:{name:'漩涡',icon:'涡',color:'#c78aff',tip:'在艇后留下减速漩涡'},
 shield:{name:'护盾',icon:'盾',color:'#50f6ff',tip:'解除减速并免疫 4 秒'},
 drive:{name:'超频',icon:'速',color:'#e4ff58',tip:'补满能量并加速 2.5 秒'},
 tide:{name:'逆潮',icon:'潮',color:'#ffb648',tip:'减速领跑艇，自身推进 3 秒'}
}
const radius=3.5,range=75,delay=.9,waveSpeed=154
const notice=1.5,tideCooldown=15
const speed=(b,fx,fz)=>fx*b.vx+fz*b.vz

export class Items{
 constructor(scene,onEvent=()=>{}){
  this.onEvent=onEvent
  this.fx=scene?itemEffects(scene):null
  this.reset()
 }
 reset(boats=[],level=1,seed=Math.floor(Math.random()*4294967296)){
  this.seed=(seed>>>0)||0x59d27441
  this.level=level;this.boats=boats
  this.boxes=[];this.rows=[];this.fields=[];this.flashes=[]
  this.tideCD=0
  if(this.fx)this.fx.visible=boats.length>0
  if(!boats.length)return
  // Cumulative metres to each gate keep gaps meaningful on crossings,
  // on hairpins and when the leader is already on a different lap.
  this.metres=[0]
  for(let i=0;i<N;i++)this.metres.push(this.metres[i]+dist(gates[i],gates[(i+1)%N]))
  for(let i=1;i<N;i+=3){
   const g=gates[i],width=Math.min(6.3,g.w-4)
   const row=this.rows[i]=[]
   for(const side of [-1,0,1]){
    const offset=side*width
    const box={x:g.x+g.rx*offset,z:g.z+g.rz*offset,gate:i,offset,cd:0}
    row.push(box);this.boxes.push(box)
   }
  }
  for(const b of boats)Object.assign(b,{
   item:'',warning:'',shield:0,overdrive:0,slow:0,guard:0,spin:0,tide:0,tideWarning:0,
   pickup:null,dodge:0,pickups:0,uses:0,hits:0,blocks:0,collected:-1,lastItem:'',held:0,react:0
  })
 }
 retire(boat){
  // The race owns the live array. Drop references before removing a boat,
  // including scheduled attacks. Do not silently retarget another rider.
  this.fields=this.fields.filter(f=>f.b!==boat&&f.target!==boat)
 }
 random(){
  this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
  return this.seed/4294967296
 }
 leader(){
  let first,top=-Infinity
  for(const o of this.boats)if(!o.finish){
   const progress=rank(o)
   if(progress>top){first=o;top=progress}
  }
  return first
 }
 progress(b){
  const i=b.passed%N
  return Math.floor(b.passed/N)*this.metres[N]+this.metres[i]-dist(b,gates[i])
 }
 roll(b){
  // Random by position, with more recovery options further down the field.
  const place=this.boats.filter(o=>rank(o)>rank(b)).length
  const back=place/Math.max(this.boats.length-1,1)
  const weights=[
   ['surge',.14+.19*back],['vortex',.40-.34*back],
   ['shield',b.shield?0:.33-.16*back],['drive',b.overdrive?0:.13+.31*back]
  ]
  if(back>=.5&&!this.tideCD&&!this.boats.some(o=>!o.finish&&o.item==='tide')){
   const target=this.leader()
   const gap=target&&target!==b?this.progress(target)-this.progress(b):0
   if(gap>30)weights.push(['tide',(.12+1.24*clamp((gap-30)/150))*back])
  }
  for(const pair of weights)if(pair[0]===b.lastItem)pair[1]*=.23
  let u=this.random()*weights.reduce((s,p)=>s+p[1],0)
  for(const [key,w] of weights)if((u-=w)<0)return key
  return 'drive'
 }
 seek(b){
  const i=b.passed%N,row=this.rows[i]
  if(!b.id||!row||b.item||b.collected===b.passed){b.pickup=null;return}
  // Commit to a lane. Do not swerve across the pack after a rival grabs it.
  if(b.pickup?.gate===i&&!b.pickup.cd)return
  const g=gates[i],d=dist(b,g)
  b.pickup=null
  if(d<24)return
  const lateral=(b.x-g.x)*g.rx+(b.z-g.z)*g.rz
  let lowest=Infinity
  for(const box of row){
   if(box.cd)continue
   let cost=Math.abs(box.offset-lateral)*.6+this.random()*2.6
   for(const o of this.boats)if(o.pickup===box&&dist(o,b)<24)cost+=4
   if(cost<lowest){b.pickup=box;lowest=cost}
  }
 }
 take(b){
  if(b.item)return
  let nearest=radius*radius,box
  // Some gates can register a few metres before the boat reaches the pickup.
  for(let n=b.passed;n>=b.passed-1;n--){
   const row=this.rows[n%N]
   if(!row||b.collected===n)continue
   for(const p of row){
    if(p.cd>0)continue
    const d=(b.x-p.x)**2+(b.z-p.z)**2
    if(d<nearest){nearest=d;box=p;b.collected=n}
   }
  }
  if(!box)return
  box.cd=.85
  b.item=this.roll(b);b.lastItem=b.item;b.held=0;b.pickups++;b.pickup=null
  b.react=[1.15,.65,.35][this.level]+this.random()*.48
  const item=ITEMS[b.item]
  this.flashes.push({x:box.x,z:box.z,age:0,color:'#ff42bf'})
  if(!b.id)this.onEvent('get','获得'+item.name,item.color)
 }
 // AI waits for a useful opening, limited by reaction time and its next pickup.
 decide(b){
  if(!b.item)return false
  if(b.item==='shield'&&(b.warning||b.slow))return b.held>Math.min(.4,b.react)
  if(b.held<b.react)return false
  const eagerness=b.pilot?.items??.5
  // Some riders spend their attack early. Others wait for a better
  // angle or for an opponent to enter the useful part of the blast.
  if(b.item==='drive')return b.speed<30||Math.abs(b.steer)<.25+.38*eagerness||b.held>3
  if(b.item==='tide'){
   const target=this.leader()
   return b.held>3||target!==b&&target.shield<notice&&target.guard<notice&&Math.abs(b.steer)<.58
  }
  if(b.held>4.9-eagerness*1.6)return true
  if(b.item==='shield')return b.held>3.2-eagerness*1.2
  for(const o of this.boats){
   if(o===b||o.finish||o.guard||o.shield)continue
   if(b.item==='surge'&&dist(b,o)<(rank(o)>rank(b)?40:21)+18*eagerness)return true
   if(b.item==='vortex'){
    const x=b.x-o.x,z=b.z-o.z,c=Math.cos(o.heading),s=Math.sin(o.heading)
    const ahead=x*s-z*c
    if(ahead>18&&ahead<80+40*eagerness&&Math.abs(x*c+z*s)<9+8*eagerness)return true
   }
  }
  return false
 }
 use(b){
  const type=b.item
  if(!type)return
  const item=ITEMS[type]
  let message=item.name+'启动'
  b.uses++;b.item=''
  if(type==='shield'){
   b.slow=0;b.shield=4;b.warning=''
  }else if(type==='drive'){
   b.overdrive=Math.max(2.5,b.overdrive);b.charge=1;b.lock=0
  }else if(type==='tide'){
   // Pin the leader once. A pass or finish during the warning must not
   // redirect the effect to a boat that never received the warning.
   const target=this.leader()
   b.overdrive=b.tide=3
   if(!this.tideCD&&target&&target!==b){
    this.fields.push({type,b,target,age:0,delay:notice})
    this.tideCD=tideCooldown
    message='逆潮锁定领跑艇'
   }else message='逆潮推进'
  }else{
   const trail=type==='vortex'?4:0
   message=trail?'漩涡已布置':'浪涌蓄力'
   this.fields.push({type,b,x:b.x-trail*Math.sin(b.heading),z:b.z+trail*Math.cos(b.heading),
    age:0,r:0,seen:0,avoid:[],spin:this.random()>.5?1:-1})
  }
  if(!b.id)this.onEvent('use',message,item.color)
 }
 strike(f,o){
  const item=ITEMS[f.type]
  const tide=f.type==='tide'
  if(!tide)f.seen|=1<<o.id
  if(o.shield){
   o.blocks++
   if(!o.id)this.onEvent('block','护盾抵消'+item.name,ITEMS.shield.color)
   else if(!f.b.id)this.onEvent('block','对方护盾格挡',ITEMS.shield.color)
   return
  }
  if(o.guard>0){
   if(tide&&!f.b.id)this.onEvent('block','对手保护中',ITEMS.shield.color)
   return
  }
  f.b.hits++
  // Brief drag and a physical lift or lateral pull. No steering lock or forced spin.
  const wave=f.type==='surge',loss=tide?.66:wave?.85:.79
  o.guard=tide?4:3.2;o.slow=tide?1.5:wave?.82:1.04;o.spin=f.type==='vortex'?f.spin:0
  o.vx*=loss;o.vz*=loss;o.speed*=loss
  if(tide)o.vy=Math.max(o.vy,3.25)
  else if(wave)o.vy=Math.max(o.vy,2.65)
  else o.rRoll+=f.spin*.83
  this.flashes.push({x:o.x,z:o.z,age:0,color:item.color})
  if(!o.id)this.onEvent('hit',item.name+'减速',item.color)
  else if(!f.b.id)this.onEvent('score',tide?'逆潮命中领跑艇':item.name+'命中对手',item.color)
 }
 updateFields(dt){
  for(let j=this.fields.length-1;j>=0;j--){
   const f=this.fields[j],wave=f.type==='surge'
   f.age+=dt
   if(f.type==='tide'){
    const o=f.target
    if(o.finish||f.age>=f.delay){
     if(!o.finish)this.strike(f,o)
     else if(!f.b.id)this.onEvent('score','对手已冲线　推进继续',ITEMS.tide.color)
     this.fields.splice(j,1)
    }else if(!o.shield){
     o.warning='tide';o.tideWarning=f.delay-f.age
    }
    continue
   }
   if(wave){
    if(f.age<=delay){f.x=f.b.x;f.z=f.b.z}
    f.r=clamp((f.age-delay)*waveSpeed,0,range)
   }else f.r=8*clamp(f.age/.38)*clamp((4-f.age)/.35)
   for(const o of this.boats){
    if(o===f.b||o.finish||(f.seen&(1<<o.id)))continue
    const dx=f.x-o.x,dz=f.z-o.z,d=Math.hypot(dx,dz)
    if(f.r>0&&d<f.r){this.strike(f,o);continue}
    if(o.shield||o.guard)continue
    if(wave){
     if(d<range+9&&o.warning!=='tide')o.warning='surge'
    }else if(d<Math.max(18,o.speed*1.35)){
     const c=Math.cos(o.heading),s=Math.sin(o.heading)
     if(dx*s-dz*c>0&&Math.abs(dx*c+dz*s)<11){
      if(!o.warning)o.warning='vortex'
      if(o.id&&!o.dodge){
       // Pick a passing side once, relative to the line towards the next gate.
       const g=gates[o.passed%N],side=(g.x-o.x)*dz-(g.z-o.z)*dx
       o.dodge=f.avoid[o.id]??=-Math.sign(side||f.spin)
      }
     }
    }
   }
   if(wave?f.r>=range:f.age>=4)this.fields.splice(j,1)
  }
 }
 step(dt,t,use=false){
  if(!this.boats.length)return
  this.tideCD=Math.max(0,this.tideCD-dt)
  for(const box of this.boxes)box.cd=Math.max(0,box.cd-dt)
  for(let i=this.flashes.length-1;i>=0;i--)if((this.flashes[i].age+=dt)>.46)this.flashes.splice(i,1)
  const player=this.boats[0],warning=player.warning
  for(const b of this.boats){
   b.shield=Math.max(0,b.shield-dt);b.overdrive=Math.max(0,b.overdrive-dt)
   b.tide=Math.max(0,b.tide-dt);b.tideWarning=0
   b.guard=Math.max(0,b.guard-dt);b.slow=Math.max(0,b.slow-dt)
   b.dodge=0
   if(b.finish){b.pickup=null;b.warning='';continue}
   this.seek(b);this.take(b)
   b.held+=dt
   if(b.id?this.decide(b):use)this.use(b)
   b.warning=''
  }
  this.updateFields(dt)
  if(player.warning&&warning!==player.warning){
   this.onEvent('warn',player.warning==='tide'?'逆潮来袭　护盾可挡':player.warning==='surge'?'浪涌来袭':'前方漩涡',ITEMS[player.warning].color)
  }
  for(const b of this.boats){
   if(b.finish||!(b.overdrive||b.slow))continue
   const fx=Math.sin(b.heading),fz=-Math.cos(b.heading),v=speed(b,fx,fz)
   const jet=b.overdrive&&b.brake<.1?clamp(((b.tide?72:66)-v)*2,0,b.tide?30:24)*b.throttle:0
   const drag=b.slow?clamp((v-18)*2,0,13):0,side=b.slow?b.spin*drag*.85:0
   const contact=dt*(1-b.air)
   b.vx+=contact*(fx*(jet-drag)-fz*side)
   b.vz+=contact*(fz*(jet-drag)+fx*side)
  }
 }
 draw(t,smooth=this.boats){
  if(this.boats.length)this.fx?.update(this,t,smooth)
 }
}
