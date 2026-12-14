// Metres, seconds. Y up, yaw zero points north (-Z).
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const damp=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt)
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
import {stock} from './tuning.js'
import {maps,geography} from './tracks.js'
export {maps}
export let mapId,islands,docks,N,gates,length
let forwardGates,reverseGates
export function setMap(index){
 mapId=Number.isInteger(index)&&index>=0&&index<maps.length?index:0
 const data=geography(mapId)
 islands=data.islands
 docks=data.docks
 const {nodes}=maps[mapId]
 N=nodes.length
 forwardGates=nodes.map(([x,z,w],i)=>{
  const p=nodes[(i+N-1)%N],q=nodes[(i+1)%N],angle=Math.atan2(q[0]-p[0],p[1]-q[1])
  return {x,z,w,angle,fx:Math.sin(angle),fz:-Math.cos(angle),rx:Math.cos(angle),rz:Math.sin(angle)}
 })
 reverseGates=forwardGates.map((_,i)=>{
  const {x,z,w,angle,fx,fz,rx,rz}=forwardGates[(N-i)%N]
  return {x,z,w,angle:wrap(angle+Math.PI),fx:-fx,fz:-fz,rx:-rx,rz:-rz}
 })
 gates=forwardGates
 length=gates.reduce((s,g,i)=>s+dist(g,gates[(i+1)%N]),0)
}
setMap(Number(new URLSearchParams(globalThis.location?.search).get('map')))
export function setReverse(reversed){gates=reversed?reverseGates:forwardGates}
export function track(u){
 let k=Math.floor(u),a=u-k,b=a*a,c=a*b
 let p=gates[(k-1+N)%N],q=gates[(k+N)%N],r=gates[(k+1+N)%N],s=gates[(k+2+N)%N]
 function axis(f){return q[f]+.5*(a*(r[f]-p[f])+b*(2*p[f]-5*q[f]+4*r[f]-s[f])+c*(-p[f]+3*q[f]-3*r[f]+s[f]))}
 return {x:axis('x'),z:axis('z')}
}
// Wave vector, phase velocity, amplitude and phase shift, shared with the GPU.
export const bands=[
 [0.16,0.25,.32,1.2],[-.46,.18,.17,3.5],[.13,.79,.095,4.8],
 [.93,.68,.055,1.1],[-1.65,.48,.034,2.7],[.75,2.4,.021,4.1],[-2.72,1.93,.013,.3]
].map(([kx,kz,A,phase])=>[kx,kz,Math.sqrt(9.81*Math.hypot(kx,kz)),A,phase])
export let swell=1
export function setSwell(v){swell=v}
// Caldera's two narrows focus short sets of waves. Compact quadratic envelopes
// meet the open sea with zero slope. The ocean vertex shader uses these same terms.
export const surfZones=[[0,71,.17,.48,2.24,.26,1/5329],[363,-14,.08,-.55,2.33,.23,1/4356]]
export function sea(x,z,t){
 let h=0
 for(let i=0;i<bands.length;i++){const b=bands[i],s=Math.sin(x*b[0]+z*b[1]-t*b[2]+b[4]);h+=b[3]*(s+.15*s*s-.075)}
 if(mapId===1)h*=.84
 if(mapId===2)for(const [cx,cz,kx,kz,w,a,falloff] of surfZones){
  const dx=x-cx,dz=z-cz,q=1-(dx*dx+dz*dz)*falloff
  if(q>0)h+=q*q*a*Math.sin(dx*kx+dz*kz-t*w)
 }
 return h*swell
}
export const wakeLife=7
const crestOffset=(d,age)=>Math.abs(d)-.63-age*3.45
// A retarded wave front propagates away from each moving line source.
export function crossSection(d,age,power){
 const w=.48+.31*age,r=crestOffset(d,age)/w
 if(r>4.2||r< -4.2)return 0
 const u=clamp((age-.012)/.093)
 return power*(1-age/wakeLife)**2*.365*Math.cos(r*1.57)*Math.exp(-.42*r*r)*u*u*(3-2*u)
}
export class Wake {
 constructor(){this.nodes=[]}
 add(b,t){
  const a=this.nodes,tail=a[a.length-1]
  if(b.speed>2.3 && (!tail || dist(b,tail)>1.16 || t-tail.t>.15)){
   const len=Math.max(1,Math.hypot(b.vx,b.vz))
   a.push({x:b.x,z:b.z,t,power:clamp((b.speed-1)/21,.07,1.25)*(1-.93*b.air),dx:-b.vz/len,dz:b.vx/len,cut:!tail||t-tail.t>.24})
  }
  while(a.length&&a[0].t<t-wakeLife)a.shift()
 }
 prepare(b,t,buf,owner){
  const a=this.nodes
  for(let j=a.length-1;j>0;j--){
   const p=a[j],q=a[j-1],age=t-p.t,dx=b.x-p.x,dz=b.z-p.z
   if(p.cut||dx*dx+dz*dz>(5+5*age)**2)continue
   const lx=p.x-q.x,lz=p.z-q.z,inv=1/Math.sqrt(lx*lx+lz*lz+.00001)
   const u=(dx*lx+dz*lz)*inv
   if(u>0||u< -1/inv)continue
   let r=(dx*lz-dz*lx)*inv
   if(Math.abs(crestOffset(r,age))>4+age*1.3&&!(age<1.65&&Math.abs(r)<7))continue
   buf.push([r,lz*inv,-lx*inv,age-u*inv*(p.t-q.t),p.power,owner])
   break
  }
 }
}
export function boat(i,grid=true,classic=false){
 const s=gates===forwardGates?1:-1
 const x=grid?s*[0,-4,4,-8,8,0,-9,9][i]:0,z=158+s*(grid?[34,27,27,21,21,18,31,31][i]:27)
 return {classic,charge:1,boost:0,lock:0,x,y:sea(x,z,0),z,vx:0,vy:0,vz:0,heading:s===1?0:Math.PI,speed:0,steer:0,throttle:0,slip:0,air:0,impact:0,
 yaw:0,roll:0,pitch:0,rPitch:0,rRoll:0,id:i,wake:new Wake(),passed:0,finish:0,crash:0,wakeHit:0,brake:0,stuck:0,
 draft:0,draftLost:0,draftPush:0,draftFx:0,draftTime:0,draftEnergy:0,draftGain:0,draftSaving:0}
}
export function resetBoat(b,free,t){
 const g=gates[free?0:b.passed%N]
 let x=g.x-22*g.fx,z=g.z-22*g.fz
 Object.assign(b,boat(b.id,false,b.classic),{x,z,y:sea(x,z,t),heading:g.angle,passed:b.passed,charge:free?1:b.charge,
  draftTime:b.draftTime,draftEnergy:b.draftEnergy})
}
export function rank(b){
 const g=gates[b.passed%N],p=gates[(b.passed+N-1)%N]
 const distance=dist(b,g)/dist(p,g)
 // Elimination and item targeting must agree. The fraction is strictly
 // decreasing even for riders further away than a whole gate interval.
 if(b.storm)return Math.min(b.recoveryLimit??Infinity,b.passed+1/(1+distance))
 return b.finish?1e6-b.finish:b.passed+1-distance
}
// Race-local decisions, fixed for each gate rather than re-rolling every frame.
let raceSeed=1776,courseRef,turns
export function setRaceSeed(n){raceSeed=n>>>0}
function choice(id,k){
 let v=raceSeed^Math.imul(id+3,0x9e3779b1)^Math.imul(k+13,0x85ebca77)
 v=Math.imul(v^v>>>16,0x7feb352d)
 v=Math.imul(v^v>>>15,0x846ca68b)
 return ((v^v>>>16)>>>0)/4294967296
}
function rider(b){
 // Keep memorised lines local to the current ride. Riders alternate between
 // cutting the apex and charging up in the middle of the next gate.
 const i=b.id
 return b.pilot={seed:raceSeed,pace:choice(i,-1),bias:choice(i,-2)*2-1,attack:choice(i,-3),
  side:0,offset:0,gate:-1,sector:0,sliding:false}
}
export function aiInput(b,boats,level=1){
 if(courseRef!==gates){
  courseRef=gates
  turns=gates.map((g,i)=>{
   const p=gates[(i+N-1)%N],q=gates[(i+1)%N]
   const angle=wrap(Math.atan2(q.x-g.x,g.z-q.z)-Math.atan2(g.x-p.x,p.z-g.z))
   return {angle,entry:dist(p,g),exit:dist(g,q)}
  })
 }
 const k=b.passed,i=k%N,g=gates[i],v=b.speed,d=dist(b,g),corner=turns[i]
 const pilot=b.pilot?.seed===raceSeed?b.pilot:rider(b)
 if(pilot.gate!==k){
  pilot.gate=k;pilot.side=0
  pilot.sector=choice(b.id,100+Math.floor(k/3))
  const apex=clamp(corner.angle*1.7,-1,1)*(b.classic||b.charge>.58?3.4:1.6)
  const width=level===2?1.75:2.4
  pilot.offset=apex*.65+width*(pilot.bias+choice(b.id,k)-.5)
  if(k<2)pilot.offset=[0,-3,3,-6,6,0,-5,5][b.id]*(k?.54:1)
 }
 const look=10+v*(b.classic?.55:.66)
 const u=k+clamp((look-d)/(look>d?corner.exit:corner.entry),-1,.62)
 const aim=track(u),ahead=track(u+.22)
 let offset=pilot.offset
 if(b.pickup?.gate===i)offset=b.pickup.offset*.94
 // Pick an open side and commit for this approach. Check relative motion
 // when elbows overlap, so side-by-side riders don't steer into each other.
 const fx=Math.sin(b.heading),fz=-Math.cos(b.heading)
 let avoid=0,draft=false
 for(const o of boats){
  if(o===b)continue
  const dx=o.x-b.x,dz=o.z-b.z
  if(dx*dx+dz*dz>625)continue
  const front=dx*fx+dz*fz
  if(front< -2||front>22)continue
  const lat=dz*fx-dx*fz+clamp((o.vz*fx-o.vx*fz)*.18,-1.5,1.5)
  if(Math.abs(lat)>6)continue
  if(front>2&&Math.abs(lat)<3.5){
   draft=true
   if(!pilot.side)pilot.side=Math.abs(lat)>.8?-Math.sign(lat):Math.sign(pilot.bias)||1
   avoid+=pilot.side*clamp((22-front)*.3,0,3.7)*clamp(3.5-Math.abs(lat))
  }
  if(front<7&&Math.abs(lat)<3.4)avoid-=Math.sign(dz*fx-dx*fz||1)*(3.4-Math.abs(lat))*1.3
 }
 const room=Math.min(g.w-5.5,5.3)
 offset=clamp(offset+clamp(avoid,-3.6,3.6),-room,room)
 // A vortex can block the racing line. Give up a pickup to dodge if
 // the escape lane isn't already occupied by an overlapping rider.
 if(b.dodge&&level&&v>17&&avoid*b.dodge> -1.7){
  const escape=room*b.dodge
  offset+=(escape-offset)*(level===2?.95:.66)*clamp((d-8)/14)
 }
 const x=aim.x+g.rx*offset,z=aim.z+g.rz*offset
 const err=wrap(Math.atan2(x-b.x,b.z-z)-b.heading)
 const bend=Math.abs(wrap(Math.atan2(ahead.x-aim.x,aim.z-ahead.z)-b.heading))
 const perf=pilot.pace*.65+pilot.sector*.35
 const pace=b.classic?[25,30,39][level]+perf*4:[33,46,57][level]+perf*5
 const cut=clamp(1-(.18-level*.08)*bend-.23*Math.max(0,Math.abs(err)-.35),.42,1)
 // Keep the throttle open during overdrive. The extra pump force follows
 // the throttle, so a normal cruise-speed governor wastes the pickup.
 const target=(b.overdrive>0?Math.max(pace,b.classic?45:level===0?51:63):pace)*cut
 const rush=draft||!b.storm&&k>=2*N-2||pilot.sector<.28+.22*pilot.attack
 const reserve=level===2?.17:level===1?(rush?.27:.56):.85
 const boost=!b.classic&&k>0&&v>22&&v<56.5&&b.lock<=0&&Math.abs(err)<.19+.115*level&&bend<.25+.23*level&&
  (b.charge>reserve||b.boost>.43)&&(level===2||rush||(level===1&&k%3===b.id%3))
 pilot.sliding=level>0&&v>26&&Math.abs(err)>(pilot.sliding?.39:.55)&&Math.abs(b.slip)<10
 return {turn:clamp(err*(b.classic?2.35:2.95)-b.yaw*.24,-1,1),
  throttle:boost?1:clamp((target-v)*.24+.81),brake:!boost&&v>target+6?.28:0,slide:pilot.sliding,boost}
}
function push(b,nx,nz,depth){
 b.x+=nx*depth;b.z+=nz*depth
 const dot=b.vx*nx+b.vz*nz
 if(dot>=0)return
 b.vx-=nx*dot*1.27;b.vz-=nz*dot*1.27
 if(dot< -3){b.crash=clamp(-dot/14);b.impact=Math.max(b.impact,b.crash*.65)}
}
function collide(b){
 for(const i of islands){
  const dx=b.x-i.x,dz=b.z-i.z,d2=dx*dx+dz*dz,r=i.r+1.8
  if(d2<r*r){const d=Math.sqrt(d2)||.001;push(b,dx/d,dz/d,r-d)}
 }
 for(const p of docks){
  // Quickly reject distant embankments before projecting onto their rounded ends.
  const limit=.5*(p.length+p.width)+1
  if(Math.abs(b.x-p.x)>limit||Math.abs(b.z-p.z)>limit)continue
  const u=Math.sin(p.angle),v=Math.cos(p.angle),a=(b.x-p.x)*u+(b.z-p.z)*v,h=p.length*.5
  const dx=b.x-p.x-u*clamp(a,-h,h),dz=b.z-p.z-v*clamp(a,-h,h),d=Math.hypot(dx,dz),r=p.width*.5+.95
  if(d<r)push(b,dx/(d||1),dz/(d||1),r-d)
 }
 // Compressible inflatable posts and the more massive start arch.
 if(!b.roam)for(let i=0;i<N;i++){
  const g=gates[i],x=b.x-g.x,z=b.z-g.z
  if(x*x+z*z>550)continue
  const side=x*g.rx+z*g.rz<0?-1:1,dx=x-side*g.w*g.rx,dz=z-side*g.w*g.rz
  const range=i?1.37:2.08,d=Math.hypot(dx,dz)
  if(d<range)push(b,dx/(d||1),dz/(d||1),range-d)
 }
 const d=Math.hypot(b.x-180,b.z)
 if(d>730)push(b,(180-b.x)/d,-b.z/d,d-730)
}
export function contacts(boats){
 for(let i=0;i<boats.length;i++)for(let j=i+1;j<boats.length;j++){
  const b=boats[i],o=boats[j],dx=b.x-o.x,dz=b.z-o.z
  if(dx*dx+dz*dz>12||Math.abs(b.y-o.y)>1.36)continue
  const d=Math.hypot(dx,dz)||.01,nx=dx/d,nz=dz/d
  const reach=a=>.66+.93*Math.abs(nx*Math.sin(a.heading)-nz*Math.cos(a.heading))**2
  const depth=reach(b)+reach(o)-d
  if(depth<=0)continue
  b.x+=nx*depth*.5;b.z+=nz*depth*.5;o.x-=nx*depth*.5;o.z-=nz*depth*.5
  const jvel=Math.max(0,((o.vx-b.vx)*nx+(o.vz-b.vz)*nz)*.66)
  b.vx+=nx*jvel;b.vz+=nz*jvel;o.vx-=nx*jvel;o.vz-=nz*jvel
  if(jvel>2)b.crash=o.crash=clamp(jvel/10)
 }
}
// Recheck the coast and gate exit before every powered tick.
function safeRun(b,fx,fz){
 if(Math.abs(b.yaw)>.65||Math.abs(b.slip)>5||b.slow>0||b.overdrive>0)return false
 const look=b.speed*.9+6,x=b.x+look*fx,z=b.z+look*fz
 if((x-180)**2+z*z>724**2)return false
 const g=gates[b.passed%N],next=gates[(b.passed+1)%N]
 const dx=g.x-b.x,dz=g.z-b.z,d=dx*g.fx+dz*g.fz,dot=fx*g.fx+fz*g.fz
 if(d<-.65||dot<.64||dx*fx+dz*fz<-.25)return false
 if(d<=look*dot){
  // Will the ray cross inside the gate posts and still point into the exit?
  const cross=(dx-fx*d/dot)*g.rx+(dz-fz*d/dot)*g.rz
  if(Math.abs(cross)>g.w-3||fx*(next.x-g.x)+fz*(next.z-g.z)<.82*dist(next,g))return false
 }else if(Math.abs(dx*fz-dz*fx)>d*.28+5)return false
 for(const i of islands){
  const s=clamp((i.x-b.x)*fx+(i.z-b.z)*fz,0,look)
  if((b.x+s*fx-i.x)**2+(b.z+s*fz-i.z)**2<(i.r+5)**2)return false
 }
 for(const p of docks){
  // Intersect the ray against a conservatively expanded local quay rectangle.
  const dx=p.x-b.x,dz=p.z-b.z,limit=look+(p.length+p.width)/2+6
  if(Math.abs(dx)>limit||Math.abs(dz)>limit)continue
  const u=Math.sin(p.angle),v=Math.cos(p.angle)
  const a=dx*u+dz*v,r=dx*v-dz*u,h=p.length*.5+4,w=p.width*.5+4
  const along=fx*u+fz*v||1e-8,across=fx*v-fz*u||1e-8
  const t1=(a-h)/along,t2=(a+h)/along,t3=(r-w)/across,t4=(r+w)/across
  if(Math.max(0,Math.min(t1,t2),Math.min(t3,t4))<=Math.min(look,Math.max(t1,t2),Math.max(t3,t4)))return false
 }
 return true
}
// Sample the same trail segments used for buoyancy, including the quiet lane
// between the crests. One tow at a time, even when several wakes overlap.
function followWake(b,sources,fx,fz,dt,driving){
 let found=false
 if(!driving||b.finish||b.roam||b.crash>.05||b.speed<10){
  b.draft=b.draftLost=0
  return
 }
 for(const [r,nx,nz,age,power,o] of sources){
  if(o.finish||o.speed<10||age<.035||age>1.6||power<.20||fz*nx-fx*nz<.80)continue
  if(o.passed<b.passed||o.passed>b.passed+1||o.vx*fx+o.vz*fz<o.speed*.55)continue
  const dx=o.x-b.x,dz=o.z-b.z,front=dx*fx+dz*fz
  if(front>=3.5&&front<=70&&Math.abs(r)<=Math.min(7,3.6+age*2.8)){found=true;break}
 }
 if(found){
  if(!b.draft)b.draftGain=0
  b.draftLost=0
  b.draft=Math.min(1,Math.max(.45,b.draft)+dt*1.5)
 }else if(b.draft){
  // Brief gaps are normal when the leader skips over chop. Fade quickly
  // off the line so a pass carries momentum without a second launch.
  b.draftLost+=dt
  if(b.draftLost>.08)b.draft=Math.max(0,b.draft-dt*5)
 }
 if(b.draft)b.draftTime+=dt
}
function rideWake(b,boats,fx,fz,driving,dt){
 b.draftPush=0
 if(b.draft&&driving&&b.air<=.3&&b.crash<=.05&&!b.finish&&!b.roam&&safeRun(b,fx,fz)){
  // Check actual hulls, even when the boat ahead is briefly airborne or
  // its wake has been lost. Keep the two passing lanes open.
  let room=1
  for(const o of boats){
   if(o===b)continue
   const dx=o.x-b.x,dz=o.z-b.z,front=dx*fx+dz*fz
   if(front<=0||front>=10)continue
   const side=Math.abs(dx*fz-dz*fx)
   room=Math.min(room,clamp((front-4)/6)+clamp((side-1.2)/1.5))
  }
  const max=b.classic?7.8:13,limit=b.classic?45:65
  b.draftPush=b.draft*room*clamp((limit-b.speed)*1.65,0,max)
 }
 b.draftFx=damp(b.draftFx,b.draftPush>0?b.draft:0,b.draftPush?9:5,dt)
 return b.draftPush
}
const sources=[]
export function tickBoat(b,boats,input,dt,t){
 b.impact=Math.max(0,b.impact-3.2*dt);b.crash=Math.max(0,b.crash-3*dt)
 const {turn,throttle,brake,slide}=input
 const tune=b.tune??stock
 const v=b.speed,planing=clamp((v-4)/16),water=1-b.air,fast=!b.classic
 // Charge on flow, crossing wakes, landing, and held slides. The pump still needs water.
 const active=fast&&input.boost&&brake<.1&&b.lock<=0&&b.charge>0
 b.lock=Math.max(0,b.lock-dt)
 b.boost=damp(b.boost,active?1:0,active?14:9,dt)
 const driving=!slide&&brake<.05&&(throttle>.15||active)
 const tow=driving&&!b.finish&&!b.roam&&b.crash<=.05?b.draft:0
 const crest=.16*clamp(b.wakeHit*7)
 const harvest=.055+crest+.12*b.air+.20*clamp(Math.abs(b.slip)/10)*(slide?1:.18)
 const burn=.29*tune.burn
 const normal=b.charge+dt*(active?-burn:b.boost>.15?0:harvest)
 // Cap the combined crest and draft benefit. While spraying, refund only
 // a fraction of the actual burn, including on endurance nozzles.
 b.draftSaving=active?.45*tow:0
 const recovery=active?burn*b.draftSaving:tow*Math.min(.22,.30-(b.boost>.15?0:crest))
 b.charge=clamp(normal+(fast?dt*recovery:0))
 if(fast&&tow){
  const gain=b.charge-clamp(normal)
  b.draftEnergy+=gain
  if(!active)b.draftGain+=gain
 }
 if(b.charge<=0&&active)b.lock=1.65
 b.steer=damp(b.steer,turn,fast?(turn?10:14):(turn?8.6:11),dt)
 b.throttle=damp(b.throttle,active?1:throttle,throttle||active?(fast?11:6):10,dt);b.brake=brake
 const high=fast?clamp((v-25)/24):0
 const rate=(.76+clamp(v/9)*.88-.55*planing+.49*high)*(slide?1.34:1)
 b.yaw=damp(b.yaw,rate*tune.yaw*b.steer*(.21+.79*water),5.6+2*water+2.9*high,dt)
 b.heading+=b.yaw*dt
 const fx=Math.sin(b.heading),fz=-Math.cos(b.heading),rx=-fz,rz=fx
 let forward=b.vx*fx+b.vz*fz,slip=b.vx*rx+b.vz*rz
 // Pump thrust falls at speed. Resistive forces act in the hull's local axes.
 const motor=fast?27.5*(1-.0088*forward):15.9*(1-.012*forward)
 const load=clamp((forward-8)/(fast?34:20))
 const torque=tune.torque+(tune.power-tune.torque)*load
 const jet=b.boost*clamp((tune.cap-forward)*1.9,0,24)*tune.jet
 const thrust=b.throttle*motor*torque+jet+rideWake(b,boats,fx,fz,driving,dt)-brake*(forward>1?(fast?26:17):5)
 const drag=tune.drag*.00535*forward*Math.abs(forward)+.063*forward+Math.tanh(forward*2)*(.48+Math.abs(b.yaw)*planing*1.6)+Math.sign(forward)*slip*slip*.019
 forward+=dt*((thrust-drag)*water-.006*forward)
 forward=Math.max(-5.6,forward)
 slip*=Math.exp(-dt*(slide?1.8+.85*high:5.45+1.8*planing+3.5*high)*tune.grip*water)
 b.slip=slip;b.vx=fx*forward+rx*slip;b.vz=fz*forward+rz*slip
 b.x+=dt*b.vx;b.z+=dt*b.vz
 collide(b)
 b.speed=Math.hypot(b.vx,b.vz)
 sources.length=0
 for(const o of boats)if(o!==b)o.wake.prepare(b,t,sources,o)
 followWake(b,sources,fx,fz,dt,driving)
 function height(dx,dz){
  let y=sea(b.x+dx,b.z+dz,t)
  for(let i=0;i<sources.length;i++){const s=sources[i];y+=crossSection(s[0]+dx*s[1]+dz*s[2],s[3],s[4])}
  return y
 }
 const front=height(fx*1.15,fz*1.15),rear=height(-fx*1.15,-fz*1.15),left=height(-rx*.56,-rz*.56),right=height(rx*.56,rz*.56)
 const centre=height(0,0),surface=.26*(front+rear)+.13*(left+right)+.22*centre
 const spring=surface+.119*planing-.028-b.y
 const slope=(front-rear)/2.3,cross=(right-left)/1.12
 b.wakeHit=damp(b.wakeHit,Math.abs(centre-sea(b.x,b.z,t)),14,dt)
 // A one-sided buoyancy spring releases the hull at crests. Damping acts only on immersion.
 const wasAir=b.air
 b.air=clamp((-spring-.24)*4.3)
 const contact=1-b.air
 if(wasAir>.2&&b.air<=.2&&b.vy< -1.2){
  b.impact=clamp(-b.vy/6)
  if(b.boost<.15)b.charge=clamp(b.charge+.032*b.impact)
 }
 if(spring>.09&&b.vy< -2.8)b.impact=Math.max(b.impact,clamp(-b.vy/7))
 const accel=clamp((spring*(138+planing*40)+20.0- b.vy*(14-3*planing))*contact,0,85)-20.0
 b.vy+=accel*dt;b.y+=b.vy*dt
 if(b.y<surface-.30){b.y=surface-.30;b.vy=Math.max(0,b.vy)}
 // Wave pressure on keel and near-side chine.
 b.vx-=dt*contact*(fx*slope*6+rx*cross*11);b.vz-=dt*contact*(fz*slope*6+rz*cross*11)
 const pitch=clamp(slope*.84+.038*planing+.19*b.throttle*(1-clamp(v/32))-.09*brake,-.32,.36)
 const roll=cross*.67-b.steer*(.12+.46*clamp(v/22))+.012*slip
 b.rPitch+=dt*((pitch-b.pitch)*92*contact-12*b.rPitch-2.1*b.air)
 b.rRoll+=dt*((roll-b.roll)*82*(.3+.7*contact)-12*b.rRoll)
 b.pitch=clamp(b.pitch+dt*b.rPitch,-.44,.48);b.roll=clamp(b.roll+dt*b.rRoll,-.84,.84)
 if(b.id){
  // A missed pylon can strand a fast rider in an endless turn. A classic
  // rider still closing on a distant gate in heavy seas needs no recovery.
  if(b.lastGate!==b.passed){b.lastGate=b.passed;b.gateSince=t;b.gateBest=Infinity}
  const distance=dist(b,gates[b.passed%N])
  if(distance<b.gateBest-5){b.gateBest=distance;b.lastProgress=t}
  b.stuck=b.speed<4?b.stuck+dt:0
  if(b.stuck>3||(t-b.gateSince>7&&t-b.lastProgress>1.5)){
   resetBoat(b,false,t);b.gateSince=t;b.gateBest=Infinity
  }
 }
}
export function hitGate(b){
 const g=gates[b.passed%N],dx=b.x-g.x,dz=b.z-g.z
 const side=Math.abs(dx*g.rx+dz*g.rz),along=dx*g.fx+dz*g.fz
 return side<g.w+.7&&along>=-.6&&along<3.4
}

