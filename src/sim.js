// Metres, seconds. Y up, yaw zero points north (-Z).
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const damp=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt)
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const islands=[
 [158,26,112,83],[212,-159,82,101],[293,162,91,55],[125,236,50,22],
 [-75,72,44,25],[-119,-146,56,47],[39,-297,58,53],[401,-345,90,93],
 [521,-68,85,75],[512,221,44,25],[219,459,90,75],[16,360,40,16],
 [-43,176,10,6],[-55,190,5,4],[23,-70,12,9],[45,-87,5,5],
 [97,-177,9,6],[261,-315,10,7],[335,-113,12,7],[326,-102,5,4],
 [446,48,12,9],[454,65,6,4],[334,300,10,5],[198,287,9,6],[65,241,6,3],
 [-354,160,110,95],[-298,-400,127,142],[737,339,100,130],[627,-457,128,130]
].map(([x,z,r,h],i)=>({x,z,r,h,seed:431+i*87}))
export const docks=[[35,80,Math.PI/2,46,5],[-32,92,Math.PI/2,23,4],[396,162,Math.PI/2,35,5],[125,298,0,36,5]].map(([x,z,angle,length,width])=>({x,z,angle,length,width}))
// Each gate lies on the centre line and has a half-width in metres.
const nodes=[
 [0,158,15],[0,88,11],[9,25,15],[-10,-50,16],[-4,-126,18],[56,-176,16],
 [112,-244,14],[186,-281,16],[268,-271,14],[321,-214,17],[377,-144,16],
 [395,-66,15],[359,0,16],[375,61,15],[433,110,15],[444,178,14],[418,249,17],
 [370,321,15],[300,352,16],[231,323,14],[153,344,14],[82,318,14],[30,273,15],[1,218,15]
]
export const N=nodes.length
const forwardGates=nodes.map(([x,z,w],i)=>{
 const p=nodes[(i+N-1)%N],q=nodes[(i+1)%N],angle=Math.atan2(q[0]-p[0],p[1]-q[1])
 return {x,z,w,angle,fx:Math.sin(angle),fz:-Math.cos(angle),rx:Math.cos(angle),rz:Math.sin(angle)}
})
const reverseGates=forwardGates.map((_,i)=>{
 const {x,z,w,angle,fx,fz,rx,rz}=forwardGates[(N-i)%N]
 return {x,z,w,angle:wrap(angle+Math.PI),fx:-fx,fz:-fz,rx:-rx,rz:-rz}
})
export let gates=forwardGates
export function setReverse(reversed){gates=reversed?reverseGates:forwardGates}
export const length=gates.reduce((s,g,i)=>s+dist(g,gates[(i+1)%N]),0)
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
export function sea(x,z,t){
 let h=0
 for(let i=0;i<bands.length;i++){const b=bands[i],s=Math.sin(x*b[0]+z*b[1]-t*b[2]+b[4]);h+=b[3]*(s+.15*s*s-.075)}
 return h*swell
}
export const wakeLife=7
// A retarded wave front propagates away from each moving line source.
export function crossSection(d,age,power){
 const w=.48+.31*age,r=(Math.abs(d)-.63-age*3.45)/w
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
 prepare(b,t,buf){
  const a=this.nodes
  for(let j=a.length-1;j>0;j--){
   const p=a[j],q=a[j-1],age=t-p.t,dx=b.x-p.x,dz=b.z-p.z
   if(p.cut||dx*dx+dz*dz>(5+5*age)**2)continue
   const lx=p.x-q.x,lz=p.z-q.z,inv=1/Math.sqrt(lx*lx+lz*lz+.00001)
   const u=(dx*lx+dz*lz)*inv
   if(u>0||u< -1/inv)continue
   let r=(dx*lz-dz*lx)*inv
   if(Math.abs(Math.abs(r)-.63-3.45*age)>4+age*1.3)continue
   buf.push([r,lz*inv,-lx*inv,age-u*inv*(p.t-q.t),p.power])
   break
  }
 }
}
export function boat(i,grid=true,classic=false){
 const s=gates===forwardGates?1:-1
 const x=grid?s*[0,-4,4,-8,8,0][i]:0,z=158+s*(grid?[34,27,27,21,21,18][i]:27)
 return {classic,charge:1,boost:0,lock:0,x,y:sea(x,z,0),z,vx:0,vy:0,vz:0,heading:s===1?0:Math.PI,speed:0,steer:0,throttle:0,slip:0,air:0,impact:0,
 yaw:0,roll:0,pitch:0,rPitch:0,rRoll:0,id:i,wake:new Wake(),passed:0,finish:0,crash:0,wakeHit:0,brake:0,stuck:0}
}
export function resetBoat(b,free,t){
 const g=gates[free?0:b.passed%N]
 let x=g.x-22*g.fx,z=g.z-22*g.fz
 Object.assign(b,boat(b.id,false,b.classic),{x,z,y:sea(x,z,t),heading:g.angle,passed:b.passed,charge:free?1:b.charge})
}
export function rank(b){
 const g=gates[b.passed%N],p=gates[(b.passed+N-1)%N]
 return b.finish?1e6-b.finish:b.passed+1-dist(b,g)/dist(p,g)
}
export function aiInput(b,boats,level=1){
 const g=gates[b.passed%N],d=dist(b,g),v=b.speed
 const laneWidth=b.classic?.83:clamp(.9-.012*(v-29),.58,.85)
 const offset=[0,-4.1,3.8,-6.8,6.8,.4][b.id]*laneWidth+Math.sin(.8*b.passed+b.id*4)*1.3
 const seg=dist(g,gates[(b.passed+N-1)%N]),u=b.passed+clamp((12+v*(b.classic?.56:.49)-d)/seg,-1,.54)
 const p=track(u),p2=track(u+.23)
 let x=p.x+g.rx*offset,z=p.z+g.rz*offset
 if(d>seg*1.18||((b.x-g.x)*g.fx+(b.z-g.z)*g.fz>1.5&&d>g.w)){x=g.x;z=g.z}
 for(const o of boats){
  if(o===b||dist(b,o)>9)continue
  const dx=o.x-b.x,dz=o.z-b.z,r=dx*Math.cos(b.heading)+dz*Math.sin(b.heading),front=dx*Math.sin(b.heading)-dz*Math.cos(b.heading)
  if(front>0&&Math.abs(r)<3.6){
   const avoid=-Math.sign(r||1)*(3.6-Math.abs(r))*.72
   x+=g.rx*avoid;z+=g.rz*avoid
  }
 }
 const wish=Math.atan2(x-b.x,b.z-z),err=wrap(wish-b.heading),bend=Math.abs(wrap(Math.atan2(p2.x-p.x,p.z-p2.z)-b.heading))
 const line=[31.6,32.2,31.4,29.6,30.3,33][b.id]
 const target=b.classic?(line+[-4.7,3.45,9.8][level])*clamp(1-(.29-.064*level)*bend-(.31-.044*level)*Math.abs(err),.38,1):
 (line*1.27+[-4,11,20][level])*clamp(1-(.24-.053*level)*bend-.21*Math.abs(err),.45,1)
 const boost=!b.classic&&level>0&&b.passed>0&&v>28&&Math.abs(err)<.22&&bend<.36&&
  (b.charge>(level===2?.27:.56)||b.boost>.46)&&(level===2||(b.passed+b.id)%4===0)
 return {turn:clamp(err*(b.classic?2.12:1.84)-b.yaw*.22,-1,1),throttle:boost?1:clamp((target-v)*.26+.64),brake:!boost&&v>target+3?.47:0,slide:false,boost}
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
  const u=Math.sin(p.angle),v=Math.cos(p.angle),a=(b.x-p.x)*u+(b.z-p.z)*v,h=p.length*.5
  const dx=b.x-p.x-u*clamp(a,-h,h),dz=b.z-p.z-v*clamp(a,-h,h),d=Math.hypot(dx,dz),r=p.width*.5+.95
  if(d<r)push(b,dx/(d||1),dz/(d||1),r-d)
 }
 // Compressible inflatable posts and the more massive start arch.
 if(!b.roam)for(let i=0;i<N;i++){
  const g=gates[i],x=b.x-g.x,z=b.z-g.z
  if(x*x+z*z>550)continue
  const side=Math.sign(x*g.rx+z*g.rz),dx=x-side*g.w*g.rx,dz=z-side*g.w*g.rz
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
const sources=[]
export function tickBoat(b,boats,input,dt,t){
 b.impact=Math.max(0,b.impact-3.2*dt);b.crash=Math.max(0,b.crash-3*dt)
 const {turn,throttle,brake,slide}=input
 const v=b.speed,planing=clamp((v-4)/16),water=1-b.air,fast=!b.classic
 // Charge on flow, crossing wakes, landing, and held slides. The pump still needs water.
 const active=fast&&input.boost&&brake<.1&&b.lock<=0&&b.charge>0
 b.lock=Math.max(0,b.lock-dt)
 b.boost=damp(b.boost,active?1:0,active?14:9,dt)
 const harvest=.055+.16*clamp(b.wakeHit*7)+.12*b.air+.20*clamp(Math.abs(b.slip)/10)*(slide?1:.18)
 b.charge=clamp(b.charge+dt*(active?-.29:b.boost>.15?0:harvest))
 if(b.charge<=0&&active)b.lock=1.65
 b.steer=damp(b.steer,turn,fast?(turn?10:14):(turn?8.6:11),dt)
 b.throttle=damp(b.throttle,active?1:throttle,throttle||active?(fast?11:6):10,dt);b.brake=brake
 const high=fast?clamp((v-25)/24):0
 const rate=(.76+clamp(v/9)*.88-.55*planing+.49*high)*(slide?1.34:1)
 b.yaw=damp(b.yaw,rate*b.steer*(.21+.79*water),5.6+2*water+2.9*high,dt)
 b.heading+=b.yaw*dt
 const fx=Math.sin(b.heading),fz=-Math.cos(b.heading),rx=-fz,rz=fx
 let forward=b.vx*fx+b.vz*fz,slip=b.vx*rx+b.vz*rz
 // Pump thrust falls at speed. Resistive forces act in the hull's local axes.
 const motor=fast?27.5*(1-.0088*forward):15.9*(1-.012*forward)
 const jet=b.boost*clamp((63-forward)*1.9,0,24)
 const thrust=b.throttle*motor+jet-brake*(forward>1?(fast?26:17):5)
 const drag=.00535*forward*Math.abs(forward)+.063*forward+Math.tanh(forward*2)*(.48+Math.abs(b.yaw)*planing*1.6)+Math.sign(forward)*slip*slip*.019
 forward+=dt*((thrust-drag)*water-.006*forward)
 forward=Math.max(-5.6,forward)
 slip*=Math.exp(-dt*(slide?1.8+.85*high:5.45+1.8*planing+3.5*high)*water)
 b.slip=slip;b.vx=fx*forward+rx*slip;b.vz=fz*forward+rz*slip
 b.x+=dt*b.vx;b.z+=dt*b.vz
 collide(b)
 b.speed=Math.hypot(b.vx,b.vz)
 sources.length=0
 for(const o of boats)if(o!==b)o.wake.prepare(b,t,sources)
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
  // A missed pylon can strand a fast rider in an endless turn. Use the same recovery line as the player.
  if(b.lastGate!==b.passed){b.lastGate=b.passed;b.gateSince=t}
  b.stuck=b.speed<4?b.stuck+dt:0
  if(b.stuck>3||t-b.gateSince>7){
   resetBoat(b,false,t);b.gateSince=t
  }
 }
}
export function hitGate(b){
 const g=gates[b.passed%N],dx=b.x-g.x,dz=b.z-g.z
 const side=Math.abs(dx*g.rx+dz*g.rz),along=dx*g.fx+dz*g.fz
 return (side<g.w+.7&&along>=-.6&&along<3.4)||(side<g.w*.78&&Math.abs(along)<4&&b.id!==0)
}

