// The planner only chooses controls. Hull, crest, tow and energy calculations
// are identical to a human rider's and run in the fixed-step simulation.
import {gates,N,clamp,wrap,dist,track,swell,docks} from './sim.js'

// Race-local decisions, fixed for each gate rather than re-rolling every frame.
let raceSeed=1776,courseRef,turns
export function setRaceSeed(n){raceSeed=n>>>0}
function choice(id,k){
 let v=raceSeed^Math.imul(id+3,0x9e3779b1)^Math.imul(k+13,0x85ebca77)
 v=Math.imul(v^v>>>16,0x7feb352d)
 v=Math.imul(v^v>>>15,0x846ca68b)
 return ((v^v>>>16)>>>0)/4294967296
}

// How soon to leave a tow, inside-line preference, willingness to protect
// the next apex, tendency to spend a pickup early, confidence in heavy chop.
const traits=[
 // attack, tow, apex, guard, items, rough
 [.55,.45,.54,.40,.54,.44], // automated driving tests
 [.50,.45,.73,.95,.43,.69], // KAI
 [.85,.34,.22,.20,.54,.37], // RIO
 [.98,.14,.82,.30,.87,.32], // NOVA
 [.56,.36,.97,.67,.46,.58], // INDY
 [.36,.95,.48,.58,.21,.47], // LEE
 [.55,.50,.62,.42,.64,.98], // AZUL
 [.78,.56,.59,.30,.98,.57]  // SKYE
]
function rider(b){
 const i=b.rivalId??b.id
 const [attack,tow,apex,guard,items,rough]=traits[i]||traits[0]
 return b.pilot={seed:raceSeed,id:i,attack,tow,apex,guard,items,rough,
  pace:choice(i,-1),bias:choice(i,-2)*2-1,
  gate:-1,sector:0,sliding:false,plan:0,lane:0,
  intent:'line',hold:0,cooldown:0,towing:0,guarded:-1,traffic:[]}
}
function course(){
 courseRef=gates
 turns=gates.map((g,i)=>{
  const p=gates[(i+N-1)%N],q=gates[(i+1)%N]
  const angle=wrap(Math.atan2(q.x-g.x,g.z-q.z)-Math.atan2(g.x-p.x,p.z-g.z))
  const entry=dist(p,g),exit=dist(g,q)
  // Millisecond budgets matter even for 8 boats. Bake a Frenet frame every
  // few metres once per course, instead of spline-searching for each pair.
  const frames=Array.from({length:33},(_,j)=>{
   const u=i-1+j/32,a=track(u),b=track(u+.01),inv=1/dist(a,b)
   return {x:a.x,z:a.z,rx:(a.z-b.z)*inv,rz:(b.x-a.x)*inv}
  })
  const room=Math.min(9.6,g.w-(i?3.8:5.2))-clamp((Math.abs(angle)-.46)*1.5,0,5.8)
  // Check the immediate approach to each gate for projecting piers.
  let low=-g.w+(i?4.3:5.4),high=-low
  for(const dock of docks){
   const u=Math.sin(dock.angle),v=Math.cos(dock.angle)
   for(const along of [-14,0,14]){
    const x=g.x+along*g.fx-dock.x,z=g.z+along*g.fz-dock.z,h=dock.length*.5
    const s=clamp(x*u+z*v,-h,h),dx=s*u-x,dz=s*v-z
    const gap=Math.hypot(dx,dz)-dock.width*.5-.95
    if(dx*g.rx+dz*g.rz>0)high=Math.min(high,gap-5)
    else low=Math.max(low,5-gap)
   }
  }
  return {angle,entry,exit,room,frames,low,high}
 })
}
// Nearby boats project onto the same curved track, not a straight ray from
// the bow. A rider in a hairpin or on the crossing of Twin Port is unrelated.
function side(b,d){
 const c=turns[b.passed%N],f=c.frames[Math.round(32*clamp(1-d/c.entry))]
 return (b.x-f.x)*f.rx+(b.z-f.z)*f.rz
}
function plan(b,boats,p,c,d,room,finish){
 const i=b.passed%N,y=side(b,d),cars=p.traffic
 let count=0,lead=null,tail=null,alongside=false,tracked=false
 for(const o of boats){
  if(o===b||o.finish||Math.abs(o.passed-b.passed)>1)continue
  const x=o.x-b.x,z=o.z-b.z
  if(x*x+z*z>48*48)continue
  const od=dist(o,gates[o.passed%N])
  const gap=d-od+(o.passed>b.passed?c.exit:o.passed<b.passed?-c.entry:0)
  if(gap< -3&&gap>-48&&o.id===0&&Math.abs(side(o,od)-y)<14)tracked=true
  if(gap< -27||gap>45)continue
  const item=cars[count]??(cars[count]={})
  count++
  item.gap=gap;item.side=side(o,od);item.match=0
  item.future=gap+(o.speed-b.speed)*.75
  item.target=item.side+clamp((o.pilot?.lane??item.side)-item.side,-1.5,1.5)
  if(Math.abs(gap)<6)alongside=true
  if(gap>2&&Math.abs(item.side-y)<5&&(!lead||lead.gap>gap))lead=item
  if(gap< -8&&Math.abs(item.side-y)<6&&(!tail||tail.gap<gap))tail=item
 }
 cars.length=count

 let preferred=p.line,mode='line'
 const pickup=b.pickup?.gate===i
 for(const a of cars)if(a.gap>=-8)for(const other of cars){
  if(other!==a&&Math.abs(a.side-other.side)<3.7)a.match++
 }
 const traffic=lead?.match
 const rush=finish||b.charge>.8||p.towing>1.2+p.tow*2||traffic
 if(p.hold>0&&p.intent==='pass'){
  preferred=p.lane;mode='pass'
 }else if(lead&&lead.gap<20+8*p.attack&&(rush||lead.future<10+p.attack*5)){
  // Both sides are scored below. A pass stays committed across a gate,
  // and an unsuccessful attempt is followed by a short cooling-off period.
  if(p.cooldown<=0||lead.future<6){
   mode='pass';p.hold=1.05+.45*p.attack;p.cooldown=p.hold+.65
   preferred=lead.side
  }
 }else if(lead&&!rush&&lead.gap<39&&lead.gap>13&&
          (b.charge<.28+.47*p.tow||b.classic&&p.tow>.5)){
  preferred=lead.side;mode='tow'
 }else if(tail&&!alongside&&tail.future>-19&&p.guarded!==b.passed&&p.sector<p.guard){
  // Cover the inside once, never move into an overlapping boat.
  preferred=y+clamp(Math.sign(c.angle)*3.4-y,-2,2)
  p.guarded=b.passed;mode='cover';p.hold=.75
 }else if(p.hold>0&&p.intent==='cover'&&!alongside){
  preferred=p.lane;mode='cover'
 }
 // A clear leader can harvest the centre of the next gate. Hold a
 // predictable line when pursued from astern, never weave to break a tow.
 if(tracked&&!alongside&&mode!=='cover'){
  preferred=clamp(y*.15+c.angle*2.3,-3.4,3.4);mode='hold'
 }
 if(pickup&&mode!=='pass'){
  preferred=b.pickup.offset;mode='pickup'
 }
 let best=Infinity,lane=0
 for(let n=-5;n<=5;n++){
  const candidate=clamp(n*.2*room,c.low,c.high)
  let cost=Math.abs(candidate-preferred)*(mode==='line'?.68:1.35)
  if(!b.classic&&!pickup){
   const wide=Math.max(0,Math.abs(candidate)-gates[i].w*.23)
   cost+=wide*(tracked?3.75:b.charge<.6?1.28:.76)
  }
  cost+=Math.abs(candidate-y)*.23+Math.abs(candidate-p.lane)*.29
  for(const o of cars){
   const near=Math.min(Math.abs(o.gap),Math.abs(o.future))
   const dy=candidate-o.side,now=y-o.side
   const sep=Math.min(Math.abs(dy),Math.abs(candidate-o.target))
   if(near<8){
    // A lateral crossover is expensive even if the final position is free.
    if(dy*now<0&&Math.abs(now)>.5)cost+=28
    cost+=Math.max(0,(tracked?3.2:3.9)-sep)*(5-.26*near)
   }else if(o.gap>0&&!(mode==='tow'&&lead===o)){
    cost+=Math.max(0,(tracked?3.6:4.1)-sep)*clamp((36-near)/20)*(o.match?1.8:.84)
   }
   if(o===lead&&mode==='pass')cost+=Math.max(0,(tracked?4.3:5.3)-sep)*3.7
  }
  if(cost<best){best=cost;lane=candidate}
 }
 p.intent=mode;p.lane=lane
}

export function aiInput(b,boats,level=1){
 if(courseRef!==gates)course()
 const k=b.passed,i=k%N,g=gates[i],v=b.speed,d=dist(b,g),c=turns[i]
 const p=b.pilot?.seed===raceSeed?b.pilot:rider(b)
 const finish=!b.storm&&k>=(b.raceLaps??2)*N-3
 const opening=k===0||k===1&&d>c.entry*.58
 const prev=turns[(i+N-1)%N]
 // High swells shorten the time a hull can actually steer. Only in the
 // elimination race, look further ahead and leave more room for landing.
 const chop=b.storm?clamp((swell-1.05)/.36):0
 const room=Math.min(c.room,prev.room+clamp((c.entry-d-28)/28)*10)*(1-.38*clamp(swell-1))*(1-(b.classic?.40:.32)*chop)
 if(p.gate!==k){
  p.gate=k;p.plan=0
  p.sector=choice(p.id,100+Math.floor(k/3))
  const apex=clamp(c.angle*1.7,-1,1)*(b.classic||b.charge>.58?3.5:1.7)
  const approach=choice(p.id,800+Math.floor(k/2))*2-1
  p.line=apex*p.apex+room*(p.bias*.28+approach*.28)
 }
 p.hold-=.01;p.cooldown-=.01
 p.towing=b.draft?p.towing+.01:Math.max(0,p.towing-.025)
 if(opening){
  p.lane=boats.length===2?(b.id?3.5:-3.5):[0,-3.8,3.8,-7.5,7.5,0,-8,8][b.id]
 }else if(--p.plan<=0){
  plan(b,boats,p,c,d,room,finish)
  p.plan=13+Math.round((1-p.attack)*6)
 }

 const look=10+v*(b.classic?.55+.11*chop:.66+.02*chop)
 const axial=(g.x-b.x)*g.fx+(g.z-b.z)*g.fz
 const remaining=d+clamp((23-d)/16)*(axial-d)
 const u=k+clamp((look-remaining)/(look>remaining?c.exit:c.entry),-1,.62)
 const aim=track(u),ahead=track(u+.22)
 const fx=Math.sin(b.heading),fz=-Math.cos(b.heading)
 let avoid=0,blocked=false
 for(const o of boats){
  if(o===b)continue
  const dx=o.x-b.x,dz=o.z-b.z
  if(dx*dx+dz*dz>100)continue
  const front=dx*fx+dz*fz
  if(front< -2.5||front>9)continue
  const lat=dz*fx-dx*fz
  if(Math.abs(lat)>3.5)continue
  const predicted=lat+clamp((o.vz*fx-o.vx*fz)*.18,-1.5,1.5)
  if(Math.abs(predicted)<3.3)avoid-=Math.sign(lat||1)*(3.3-Math.abs(predicted))*1.25
  if(front>1&&front<5.5&&Math.abs(lat)<1.5)blocked=true
 }
 let offset=clamp(p.lane+clamp(avoid,-3.4,3.4),-room,room)
 if(b.dodge&&level&&v>17&&avoid*b.dodge> -1.7){
  offset+=(room*b.dodge-offset)*(level===2?.95:.66)*clamp((d-8)/14)
 }
 // Predict the gate crossing in its local frame. Pull away from a post
 // early, before the hull's sideways momentum makes the turn irreversible.
 offset=clamp(offset,c.low,c.high)
 const eta=axial/Math.max(8,b.vx*g.fx+b.vz*g.fz)
 let protect=0
 if(eta>0&&eta<1.2){
  const lateral=(b.x-g.x)*g.rx+(b.z-g.z)*g.rz
  const cross=lateral+eta*(b.vx*g.rx+b.vz*g.rz)
  const margin=(b.classic?1.6:1.3)*chop
  const risk=clamp(cross,c.low+margin,c.high-margin)-cross
  offset+=clamp(risk*2.2,-11,11)*clamp((1.2-eta)*2.1)
  protect=clamp(risk*.16,-.62,.62)*clamp((.83-eta)*3.4)
 }
 const n=offset/dist(aim,ahead)
 const x=aim.x+(aim.z-ahead.z)*n,z=aim.z+(ahead.x-aim.x)*n
 const err=wrap(Math.atan2(x-b.x,b.z-z)-b.heading)
 const bend=Math.abs(wrap(Math.atan2(ahead.x-aim.x,aim.z-ahead.z)-b.heading))
 const perf=p.pace*.65+p.sector*.35
 const pace=b.classic?[25,30,39][level]+perf*4:[33,53,57][level]+perf*5
 const caution=[.18,.07,.02][level]+clamp(swell-1)*.04*(1-p.rough)
 const cut=clamp(1-caution*bend-.23*Math.max(0,Math.abs(err)-.35),.42,1)
 const hairpin=(Math.abs(c.angle)>1.49&&d<124)||(Math.abs(prev.angle)>1.49&&d>c.entry-40)
 const seaLimit=chop&&Math.abs(c.angle)>.6&&d<90?(b.classic?26:48)+14*(1-chop):100
 const target=Math.min(seaLimit,hairpin?37:100,(b.overdrive>0?Math.max(pace,b.classic?45:level===0?51:63):pace)*cut)
 const attack=p.intent==='pass'
 const rush=finish||attack||p.sector<.28+.22*p.attack
 const reserve=finish?.02:level===2?.12:level===1?(rush?.17:.24):.85
 const boostSpeed=level===2?56.5:level===1?56.2:attack||finish?58:56.5
 const boost=v<seaLimit&&!hairpin&&!blocked&&!b.classic&&(k>0||level===2)&&v>16&&v<boostSpeed&&b.lock<=0&&Math.abs(err)<.19+.115*level&&bend<.25+.23*level&&
  (b.charge>reserve||b.boost>.43&&b.charge>.03)&&(level>=1||rush)
 p.sliding=level>0&&v>26&&Math.abs(err)>(p.sliding?.39:.55)&&Math.abs(b.slip)<10
 return {turn:clamp(err*(b.classic?2.35:2.95)-b.yaw*.24+protect,-1,1),
  throttle:boost?1:clamp((target-v)*.24+.81),brake:!boost&&v>target+6?.28:0,slide:p.sliding,boost}
}
