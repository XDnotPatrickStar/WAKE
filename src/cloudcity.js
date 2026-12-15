// CLOUD CITY / 3,635 metres of suspended canals above a stratus layer.
// All water rims and spillways follow the same splines as the physics banks.
import * as T from 'three'
import {skyBanks} from './tracks.js'
import {buildClouds} from './clouds.js'
import {weather} from './weather.js'

const {cos,sin,PI,hypot,abs,pow}=Math, tau=PI*2
const snow=0xf7fbff,cream=0xfff7e5,ice=0xdfecf5,slate=0x536881,navy=0x102445,teal=0x18becb,mint=0x61ffff,gold=0xffc66e,amber=0xf88731
const edge=0x92b8d6,steel=0x839fba
const both={vertexColors:true,side:T.DoubleSide}
const point=(x,y,z,r,a)=>[x+sin(a)*r,y,z+cos(a)*r]
const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]

// A loft joins closed cross-sections with shared vertices for smooth curved
// skin, or separately shaded panels where edges are meant to catch the light.
function skin(batch,levels,col,flat=false){
 let prev
 for(const level of levels){
  const current=flat?level:level.map(p=>batch.push(p,col))
  if(prev)for(let i=0;i<level.length;i++){
   const j=(i+1)%level.length
   if(flat)batch.face(prev[i],prev[j],current[j],current[i],col)
   else batch.i.push(prev[i],prev[j],current[j],prev[i],current[j],current[i])
  }
  prev=current
 }
}
const sequence=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
function disk(x,y,z,r,n,tilt=0){
 return sequence(n,i=>point(x,y,z,r,tau*i/n+tilt))
}
// Thin polished, solar-control glass. Overhanging window reveals are shaded in
// world coordinates so even the distant towers retain a legible floor scale.
function windows(){
 const mat=new T.MeshStandardMaterial({...both,metalness:.54,roughness:.14,envMapIntensity:1.06})
 mat.onBeforeCompile=shader=>{
  const vary='varying vec3 surfacePos;\n'
  shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   surfacePos=position;
  `)
  shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 dir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float u=(surfacePos.x+surfacePos.z)*.30;
   float row=surfacePos.y*.258;
   float h=fract(sin(dot(vec2(floor(u),floor(row)),vec2(9.85,35.06)))*11.073);
   float px=max(fwidth(u),fwidth(row));
   float fx=1.-smoothstep(.015,.015+px,abs(fract(u)-.5));
   float fy=1.-smoothstep(.055,.055+px,abs(fract(row)-.5));
   float grid=(1.-.39*fx-.45*fy);
   float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
   float y=dir.y+.042*(h-.5);
   float sky=smoothstep(-.2,.22,y);
   float horizon=exp(-abs(y+.06)*6.5);
   vec3 skyLight=mix(vec3(.011,.027,.089),vec3(.018,.184,.325),sky);
   vec3 face=skyLight+vec3(.09,.147,.182)*horizon+vec3(.089,.214,.30)*edge;
   face=face*(.78+.26*h)+outgoingLight*.57;
   outgoingLight=face*mix(grid,.86,smoothstep(.13,.98,px))*(.83+.32*vColor.g);
   #include <opaque_fragment>
  `)
 }
 return mat
}

export function buildCloudCity(scene,{Batch,frame,rng,tint,mix,canvasMap,shrub,plantMaterials}){
 const rand=rng(7145)
 const cloudUpdate=buildClouds(scene,rand)
 const stone=new Batch(),lens=new Batch(),beam=new Batch(),hedges=new Batch(true),letters=new Batch(true),falls=new Batch(true)
 const whiteMat=new T.MeshLambertMaterial(both),glassMat=windows(),lightMat=new T.MeshBasicMaterial(both)
 const {canopy,frond}=plantMaterials();frond.dispose();frond.map.dispose()
 const jobs=[]
 function round(x,y,z,lo,hi,h,col,n=24,b=stone){
  b.rod([x,y,z],[x,y+h,z],lo,col,n,hi,true)
 }

 function hedge(x,y,z,h,col=0x40a95e){
  shrub(hedges,[x,y,z],h*.85,h,rand,col)
 }
 function garden(x,y,z,r,n,tall=false){
  for(let i=0;i<n;i++){
   const a=i*tau/n,d=r*(.73+.22*rand()),h=(tall?2:1)*(1.2+1.71*rand())
   const [cx,cy,cz]=point(x,y,z,d,a)
   const color=[0x237446,0x36883a,0x86bb37,0x5bd096,0x81bb61,0x46af8c,0x2a8b68,0xf1a4a0][i%8]
   if(tall&&i%3===0){
    stone.rod([cx,y,cz],[cx,y+h,cz],.15,0x5a3d31,5,.071,false)
    for(let j=0;j<4;j++){
     const p=point(cx,y+h*.82,cz,h*.23,tau*j/4)
     hedge(p[0],p[1],p[2],h*.64,color)
    }
   }else hedge(cx,cy,cz,h,color)
  }
 }

 // Terraced foundations taper away into the cloud sea.
 function podium(x,z,r,h=6,park=false){
  round(x,-103,z,r*.14,r*.47,89,steel)
  round(x,-14,z,r*.47,r*.99,14+h,ice)
  round(x,h-1.4,z,r*.986,r+.5,1.32,navy)
  round(x,h-.9,z,r+.56,r+.56,.22,gold)
  round(x,h,z,r+.53,r,.8,snow)
  round(x,h+.8,z,r*.95,r*.95,.33,park?0x599e4a:steel)
  garden(x,h+1.1,z,r,Math.ceil(r*(park?.94:.61)),true)
 }
 function tower(x,z,h,r,variant=0){
  const n=h>97?16:12,m=h>132?8:5
  const angle=(x+z)*.047,drift=sin(z)*r*.44
  const hue=[0x357eac,0x347097,0x1b567d,0x396e9e][variant]
  const f=frame([x,0,z],angle)
  function locus(t,a,w=0){
   const twist=variant===0?t*.79:variant===2?-t*.46:0
   const taper=variant===1?.87+.15*sin(t*PI)-.23*pow(t,4):variant===3?1.-t*.04:1.-.28*t
   const radius=r*taper+w
   const c=cos(a)*radius,s=sin(a)*radius*(variant===3?1.:.77)
   const y=h*t*(1+(variant===0?.125:variant===1?.06:0)*cos(a)*pow(t,4))
   return f(s*cos(twist)+c*sin(twist)+drift*t*t,y,c*cos(twist)-s*sin(twist))
  }
  const ring=(t,w=0)=>sequence(n,i=>locus(t,tau*i/n,w))
  const levels=sequence(m+1,i=>ring(i/m))
  skin(lens,levels,hue)
  const edgeColor=[ice,snow,cream,steel][variant]
  const step=variant===1?1:variant===0?2:4
  for(let i=0;i<n;i+=step){
   const a=tau*i/n,u=(variant===1?.038:.13)
   skin(stone,sequence(m+1,j=>{
    const t=j/m,p=r*(.018+.039*t)
    return [locus(t,a-u,.05),locus(t,a-u*.26,p*1.58),locus(t,a+u*.32,p*1.59),locus(t,a+u,.05)]
   }),i===0||i===n/2?gold:edgeColor,true)
  }
  const bands=variant===3?m*2:variant===0?2:3
  for(let i=1;i<=bands;i++){
   const t=i/bands,cap=i===bands
   const w=cap?.097*r:variant===3?.87:.47
   const over=ring(t,w),sill=ring(t-(cap?2.1:.52)/h,w+.12)
   skin(stone,[sill,over],cap?snow:edgeColor)
   if(cap){
    const p=f(drift,h,0)
    for(let j=0;j<n;j++)stone.face(over[j],over[(j+1)%n],p,null,steel)
    if(variant===2){
     stone.rod(p,add(p,0,h*.19,0),1,snow,6,.084)
     beam.rod(add(p,0,h*.19,0),add(p,0,h*.19+1,0),.38,amber,6)
    }
    skin(beam,[ring(t-2.85/h,w),ring(t-2.28/h,w)],variant===1?0xffab4a:mint)
   }
  }
 }
 // Landmark skyline, close enough for the ribs to be readable in reflection.
 for(const [x,z,h,r,v] of [
  [-98,43,111,25,0],[91,61,70,19,1],[-139,1,150,21,1],[152,-64,168,24,0],
  [154,73,127,29,2],[-210,41,224,38,1],[-119,-168,54,17,3],[115,-286,132,26,1],
  [-65,-542,157,24,0],[41,-621,213,28,2],[170,-560,142,25,3],[318,-410,182,31,1],
  [331,-277,113,27,3],[228,17,127,31,3],[363,-2,163,32,2],[467,-425,170,20,0],
  [592,-525,253,29,1],[660,-474,131,28,2],[793,-362,142,26,3],[562,-259,121,17,0],
  [532,-128,110,20,1],[827,-35,167,31,1],[737,63,121,21,3],[142,210,170,32,1],
  [214,156,109,18,2],[92,378,110,16,0],[-111,342,139,23,2],[-126,471,180,28,0],
  [335,457,94,22,2],[417,428,211,30,1],[615,374,184,39,0],[715,307,120,23,3]
 ]){
  podium(x,z,r*1.34,6)
  tower(x,z,h,r,v)
 }
 // Detached outer clusters seen above the cloud rim.
 for(let i=0;i<56;i++){
  const a=i/56*tau,d=787+rand()*195
  if(i%4===1||abs(a-PI)<.245)continue
  const [x,,z]=point(248,0,0,d,a),r=13+25*rand(),h=77+rand()**1.6*221
  round(x,-110,z,r,r*.79,h+110,0x317496,9,lens)
  round(x,h,z,r*.81,r*.71,6,snow,9)
  if(i%4===1)round(x,h+6,z,2,.4,25,ice,8)
 }

 // The Meridian. A gold-lined orbital observatory above the starting canal.
 // Two cantilevered crescents rise from the flanking towers to suspend it.
 function orbit(x,y,z,r,tilt,slant,roll=0){
  const f=frame([x,y,z],slant)
  const p=(a,w=0,depth=0)=>{
   const s=(r+w)*sin(a),c=(r+w)*cos(a)
   return f(s*cos(roll)+c*sin(roll),c*cos(roll)*cos(tilt)-s*sin(roll),c*sin(tilt)+depth)
  }
  function section(start,end,w,h,v,d,c,b=stone){
   skin(b,sequence(89,i=>{
    const a=start+(end-start)*i/88
    return [p(a,w,v),p(a,w+h,v),p(a,w+h,v+d),p(a,w,v+d)]
   }),c,true)
  }
  section(0,tau,-2.3,4.9,-3.1,6.2,ice)
  section(0,tau,-2.4,2,-3.35,6.7,gold)
  section(0,tau,-.27,1.5,-3.4,6.8,navy)
  section(0,tau,.13,.57,-3.5,7,mint,beam)
  section(0,tau,3.6,.59,-1.8,3.6,gold)
  for(let i=0;i<64;i++){
   const a=i*tau/64
   stone.rod(p(a,i%4===0?-2.24:-.6,3.5),p(a,2.4,3.5),.16,cream,4)
  }
  const trolley=new Batch()
  for(let i=0;i<6;i++){
   const a=i*tau/6
   trolley.rod([-1.8+sin(a)*(r+3.42),cos(a)*(r+3.42),0],[1.8+sin(a)*(r+3.42),cos(a)*(r+3.42),0],1.42,cream,9)
  }
  const ride=trolley.finish(scene,whiteMat,'Solar gondolas',false)
  ride.matrixAutoUpdate=true;ride.position.set(x,y,z)
  jobs.push(t=>ride.rotation.set(tilt,slant,t*.063,'YXZ'))
 }
 orbit(0,62,-126,47,.16,-.065)
 for(const s of [-1,1]){
  const base=s===1?35:25
  // Aerofoil pylons carrying the observation ring.
  function wing(t,side,height){
   const w=20*(1.-t)**.57+1.12
   return [s*(68-38*t*t+side*w),t*(100+base)-12,-109-33*t*t+height*w*.8]
  }
  const strip=(a,b,c,d,col,g)=>skin(g,sequence(19,i=>{
   const t=i/18
   return [wing(t,a,c),wing(t,b,c),wing(t,b,d),wing(t,a,d)]
  }),col,true)
  strip(-1,1,-1,1,0x1e588b,lens)
  strip(-1.08,-.78,-1.13,1.08,snow,stone)
  strip(-.69,-.63,-1.12,1.09,gold,stone)
  strip(.67,1.05,-1.07,1.07,cream,stone)
  strip(.31,.5,-1.08,1.08,snow,stone)
  for(let i=0;i<7;i++)stone.rod(wing(.32+i*.067,-1,0),[s*42,30+i*8,-125],.55,snow,5,.27)
  podium(s*68,-112,25,7,true)
 }
 // The heart of district six is a glass needle crowned by three helical petals.
 podium(519,106,54,10,true)
 tower(519,106,273,36,2)
 for(let j=0;j<3;j++){
  skin(stone,sequence(36,i=>{
   const t=i/35,y=-4+296*t,a=j*tau/3+3.8*t
   const r=43+8*sin(PI*t)-9*t
   return [point(519,y,106,r-4,a-.16),point(519,y,106,r+1,a-.12),point(519,y,106,r+1,a+.11),point(519,y,106,r-4,a+.16)]
  }),j===2?gold:snow)
 }
 for(const y of [45,77,222]){
  round(519,y,106,36,66,4,ice,40)
  round(519,y+4,106,66,66,4,0x28648e,40,lens)
  round(519,y+8,106,68,68,1.3,gold,40)
  round(519,y+9,106,69,31,5,snow,40)
 }

 // The flumes are formed from narrow curved fasciae, recessed drainage lips
 // and illuminated glass markers. Every section is contact-safe in reverse.
 function rails(bank,index){
  const side=index===0?-1:1
  function at(i,d,y){
   const [x,z]=bank[i%240],[a,b]=bank[(i+239)%240],[c,e]=bank[(i+1)%240]
   const r=side*d/hypot(c-a,e-b)
   return [x+r*(b-e),y,z+r*(c-a)]
  }
  function layer(i,a,b,c,d,col,g=stone){
   g.face(at(i,a,b),at(i+1,a,b),at(i+1,c,d),at(i,c,d),col)
  }
  for(let i=0;i<240;i++){
   const tall=i>64&&i<95||i>180&&i<218||i<4||i>232
   const h=tall?1.18:.56
   layer(i,-1.52,-6,-1.52,h-.2,navy)
   layer(i,-1.56,h-.21,-1.56,h-.025,teal,beam)
   layer(i,-1.56,h-.02,1.28,h,ice)
   layer(i,1.28,h,1.42,-4,edge)
   layer(i,1.42,-4,-4,-11,slate)
   if(i%2===1){
    stone.rod(at(i,-.08,h),at(i,-.08,h+1.07),.119,steel,5)
    stone.rod(at(i,-.08,h+1.07),at(i,-.08,h+1.64),.108,gold,6)
   }
   if(tall){
    layer(i,.72,h,.72,h+1.86,0x216484,lens)
    layer(i,.66,h+1.76,.62,h+2.25,snow)
    layer(i,.62,h+2.25,2.6,h+2.25,ice)
   }
   if(i%4===0)stone.rod(at(i,-.19,-6),at(i,-8,-96),5,edge,6,2)
   if(i%2===0){
    const a=at(i,-1.7,h-.02),b=at(i+1,-1.7,h-.02)
    stone.rod(a,b,.16,i%6===0?gold:ice,4)
   }
   if(i>2&&i<24||i>119&&i<154||i>214&&i<236){
    const a=at(i,1.17,h-.12),b=at(i+1,1.17,h-.12)
    const k=falls.push(a,ice,i*1.7,0)
    falls.push(b,ice,(i+1)*1.7,0)
    falls.push(at(i+1,5.2,-87),edge,(i+1)*1.7,1)
    falls.push(at(i,5.2,-87),edge,i*1.7,1)
    falls.i.push(k,k+1,k+2,k,k+2,k+3)
   }
  }
 }
 skyBanks.forEach(rails)

 // High-speed transit system. Each car uses a separate tangent to avoid
 // bending through the tighter turns of the elevated right-of-way.
 const guide=new T.CatmullRomCurve3([
  [-210,38,-92],[-166,29,-234],[-35,19,-260],[86,17,-196],[220,28,-173],
  [327,46,-112],[392,43,-227],[526,40,-331],[705,25,-352],[701,16,-181],
  [688,26,203],[520,42,238],[343,22,331],[167,23,374],[42,20,307],
  [-105,21,307],[-240,33,267],[-293,38,116]
 ].map(p=>new T.Vector3(...p)),true)
 guide.arcLengthDivisions=560
 const railLen=guide.getLength()
 function carFrame(t){
  const p=guide.getPointAt(t)
  const d=guide.getTangentAt(t)
  return frame(p.toArray(),Math.atan2(d.x,d.z))
 }
 const route=sequence(337,i=>carFrame(i/336))
 const sweep=(outline,col,b=stone)=>skin(b,route.map(f=>outline.map(([x,y])=>f(x,y,0))),col,true)
 sweep([[-3.55,1.4],[-2.,-.3],[2.,-.3],[3.55,1.4]],navy)
 sweep([[-3.73,1.13],[3.73,1.13],[3.73,1.93],[-3.73,1.93]],snow)
 for(const side of [-1,1]){
  sweep([[3.75*side,1.18],[3.76*side,1.18],[3.76*side,1.53],[3.75*side,1.53]],gold,beam)
  sweep([[2*side,1.82],[2.21*side,1.82],[2.21*side,2.14],[2*side,2.14]],slate)
 }
 for(const f of route.filter((f,i)=>i%16===0)){
  const base=f(0,-98,0)
  if(skyBanks.some(bank=>bank.some(([x,z])=>hypot(x-base[0],z-base[2])<45)))continue
  for(const s of [-1,1])stone.rod(f(s*2.2,0,0),f(s*5,-151,0),1.3,ice,6,2.8)
 }
 function train(wagons,offset,velocity,color){
  const cars=[]
  for(let i=0;i<wagons;i++){
   const b=new Batch(),end=i===0?1:i===wagons-1?-1:0
   const w=2.17,l=18.6
   b.box([0,2.44,0],3.3,.62,l,slate)
   b.box([0,3.28,0],4.1,1.17,l-.48,cream)
   b.box([0,4.67,0],4.09,1.68,l-.56,navy)
   b.box([0,5.87,0],4.11,.72,l-.55,ice)
   b.box([0,6.33,0],3.28,.25,l-2.,steel)
   for(const s of [-1,1]){
    b.box([s*w,3.61,0],.22,.46,l-.24,color)
    b.box([s*w,4.01,0],.14,.11,l-.28,mint)
    for(let j=0;j<8;j++)b.box([2.05*s,4.68,j*2.24-7.84],.09,1.47,.13,steel)
   }
   if(end){
    const front=(z,x,y)=>[x,y,end*(l*.5+z-.34)]
    for(const s of [-1,1]){
     b.face(front(0,2*s,2.48),front(0,2*s,5.7),front(4.63,1.52*s,3.42),front(4.22,1.43*s,2.52),ice)
     b.rod(front(3.82,s*1.62,3.6),front(4.21,s*.49,3.44),.18,s===1?mint:cream,6)
    }
    b.face(front(0,-2,5.89),front(0,2,5.89),front(4.67,1.52,3.42),front(4.67,-1.52,3.42),navy)
    b.face(front(4.67,-1.52,3.42),front(4.67,1.52,3.42),front(4.22,1.43,2.52),front(4.22,-1.43,2.52),ice)
   }
   const car=b.finish(scene,whiteMat,'Stratos Express '+i,false)
   car.matrixAutoUpdate=true;cars.push(car)
  }
  jobs.push(t=>cars.forEach((car,i)=>{
   const u=(offset+(t*velocity-i*18.92)/railLen+1)%1
   guide.getPointAt(u,car.position)
   car.lookAt(guide.getPointAt((u+.00012)%1))
  }))
 }
 const crossing=route.findIndex((f,i)=>i>10&&f(0,0,0)[0]>0)/336
 train(5,crossing,46,amber);train(7,crossing+.37,46,teal);train(5,crossing+.677,46,amber)

 // Hanging gardens connect the tower bases to the promenades. The
 // suspended terraces alternate with open water and exposed sky below.
 const deck=(x,z,y,r,k)=>{
  round(x,y-5,z,r*.54,r,4,ice)
  round(x,y-1,z,r,r,.67,navy)
  round(x,y-.4,z,r+.2,r+.2,.39,k%2?gold:mint)
  round(x,y,z,r+.31,r,.48,snow)
  round(x,y+.45,z,r*.91,r*.91,.22,0x529b4b)
  garden(x,y+.65,z,r,28,true)
  for(let i=0;i<13;i++){
   const a=rand()*tau,q=point(x,y+.56,z,r*.39,a)
   hedge(q[0],q[1],q[2],2+rand()*6,i%4===0?0xc1ee77:0x22a876)
  }
  for(let i=0;i<28;i++){
   const p=point(x,y-.19,z,r*.96,i*.228)
   if(i%4===1)continue
   const h=2+rand()*3
   hedge(p[0],p[1]-h*.39,p[2],h*.74,i%3?0x29a972:0x58bb49)
  }
 }
 for(const [x,z,r] of [[-86,82,30],[75,63,25],[160,208,39],[373,-14,42],[535,-116,24],
  [789,157,44],[552,112,30],[81,351,26],[-111,343,38],[-70,240,25],[-136,470,39],
  [437,413,37],[336,458,38],[706,31,26],[361,161,29],[575,-471,43],[-72,-537,35]]){
  deck(x,z,6,r,0)
  if(abs(x)>100){
   deck(x,z,17,.92*r,1)
   round(x,5,z,r*.53,r*.5,9,0x276688,24,lens)
  }
 }
 // Broad cantilevered parks on both faces of the main straight.
 for(const s of [-1,1]){
  const f=frame([s*59,0,79],0)
  stone.box(f(0,4,0),22,2,99,snow)
  stone.box(f(0,1,0),21,5,98,navy)
  stone.box(f(0,3,0),22.4,.41,99.5,gold)
  stone.box(f(0,5,0),17,.7,98,0x68ba53)
  for(let i=0;i<16;i++){
   const z=i*6.2-45
   const p=f(0,5,z),h=3.+rand()*6.
   stone.rod(p,add(p,0,h,0),.24,0x755a39,6,.129)
   for(let j=0;j<6;j++){
    const q=point(p[0],5+h,p[2],h*.37,tau*j/6)
    hedge(q[0],q[1],q[2],h*.6,j%3?0x43b864:0x8ccc44)
   }
   const v=f(-s*8.8,5,z)
   hedge(...v,3.2,i%4===1?0xfba299:0x57a743)
   stone.box(f(-s*10,1.4,z),1.9,2.9,.33,edge)
  }
 }

 // Gravity-driven waterfall sheets. Arc lengths are encoded into UVs and
 // inverted to time of flight in the shader. Narrow streaks elongate as
 // the water accelerates and erode to individual jets towards the bottom.
 function waterfall(top,end,w,span){
  for(let i=0;i<w;i++){
   const k=falls.push(top(i),snow,span*i/w,0)
   falls.push(top(i+1),snow,span*(i+1)/w,0)
   falls.push(end(i+1),edge,span*(i+1)/w,1)
   falls.push(end(i),edge,span*i/w,1)
   falls.i.push(k,k+1,k+2,k,k+2,k+3)
  }
 }
 function cascade(x,z,h,r){
  round(x,-102,z,r*.37,r*.5,h+97,0x295572,24,lens)
  round(x,h-6,z,r*.33,r,5,snow)
  round(x,h-1,z,r,r,1,navy)
  round(x,h,z,r,r,.42,0x02bdd9,24,beam)
  const count=34
  waterfall(i=>point(x,h+.28,z,r+.12,tau*i/count),i=>point(x,-94,z,r*1.3,tau*i/count),count,r*.52)
  round(x,h+1,z,r+.47,r+.47,.76,ice)
  round(x,h+1.8,z,r,r+.8,.46,gold)
  deck(x,z,h+6,r*.91,1)
 }
 for(const a of [[-139,46,43,24],[91,43,27,17],[102,-267,43,26],[301,-282,64,24],
  [331,22,67,27],[531,-116,49,22],[786,-209,38,24],[-105,254,43,38],
  [329,390,57,40],[176,195,38,34],[424,412,58,26],[509,85,66,53],[753,125,71,31]])cascade(...a)
 // The Skyfall bridge has a dry centre line for both directions. The lower
 // tips of its divided spill curtain break into spray off the racing line.
 const f=frame([281,24,-97],.27)
 stone.box(f(0,0,0),12,2.4,198,ice,.27)
 stone.box(f(0,1,0),12.5,.74,198,gold,.27)
 lens.box(f(0,3,0),11.5,3.4,198,0x3780ab,.27)
 stone.box(f(0,5,0),12.5,.72,198,snow,.27)
 for(const sign of [-1,1]){
  const [x,,z]=f(0,0,sign*91)
  cascade(x,z,24,19)
  for(const side of [-1,1]){
   const q=side*6.35
   waterfall(i=>f(q,.47,sign*(i+12)),i=>f(q*1.56,-24,sign*(i+17)),74,11)
   stone.rod(f(q,-.58,sign*56),f(q,-1.32,0),.31,edge)
   stone.rod(f(q,-.85,sign*56),f(q,-4.2,0),.21,gold)
  }
 }
 const waterTime={value:0},storm={value:0},skyFog={value:new T.Color(0xc8dcff)}
 const veil=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{waterTime,storm,skyFog},
  vertexShader:`
    varying vec2 plane;
    varying float dist,altitude;
    void main(){
      plane=uv;
      dist=distance(position,cameraPosition);
      altitude=position.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,
  fragmentShader:`
   uniform float waterTime,storm;
   uniform vec3 skyFog;
   varying vec2 plane;
   varying float dist,altitude;
   float n(vec2 p){
    vec3 v=fract(p.xyx*vec3(.103,.101,.098));
    v+=dot(v,v.yxz+33.33);
    return fract((v.x+v.y)*v.z);
   }
   float f(vec2 p){
    vec2 u=fract(p),i=floor(p);
    u=u*u*(3.-2.*u);
    return mix(mix(n(i),n(i+vec2(1.,0.)),u.x),mix(n(i+vec2(0.,1.)),n(i+1.),u.x),u.y);
   }
   void main(){
    float x=plane.x,v=plane.y;
    vec2 p=vec2(x*9.,sqrt(v+.01)*23.-waterTime*5.);
    float film=f(p*vec2(.62,.23));
    float jet=f(p*vec2(3.2,.43)+film*.72);
    float fine=f(p*vec2(11.,1.74));
    float a=.48*film+.36*jet+.16*fine;
    float wave=smoothstep(.12,.81,a);
    vec3 color=mix(vec3(.051,.387,.57),vec3(.87,1.,1.),wave);
    color+=.26*pow(1.-v,17.);
    float opacity=(1.-smoothstep(.46,1.,v))*smoothstep(.0,.34,a-v*.16);
    opacity*=smoothstep(-82.,-39.,altitude);
    color*=1.-storm*.44;
    float fog=(.00158+storm*.0022)*dist;
    gl_FragColor=vec4(mix(color,skyFog,1.-exp(-fog*fog)),opacity*.90);
    #include <colorspace_fragment>
   }
  `})
 veil.forceSinglePass=true

 // District identity on polished steel plaques, spanning the mist bridge,
 // twin pylon bases and the waterside promenade fascia.
 const marks=canvasMap('cloud-marks',2048,1024,ctx=>{
  const labels=['C L O U D      C I T Y','S K Y F A L L','W A K E    /    A E R O','0 8       C L O U D     C I T Y']
  for(let i=0;i<4;i++){
   const y=i*256
   ctx.fillStyle=i===2?'#eff6fd':'#102439';ctx.fillRect(0,y,2048,256)
   ctx.fillStyle=i===2?'#0b3449':'#ffffff'
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 164px Bahnschrift,Arial,sans-serif'
   ctx.fillText(labels[i],1024,y+135,1712)
   ctx.fillStyle=i===2?'#f99530':'#61e9f8'
   for(let j=0;j<3;j++)for(const dx of [127,1952]){
    const d=dx+j*30-48
    ctx.beginPath();ctx.moveTo(d,y+164);ctx.lineTo(d+26,y+87);ctx.lineTo(d+52,y+87);ctx.lineTo(d+26,y+164);ctx.fill()
   }
  }
 })
 function label(center,a,w,row){
  const f=frame(center,a),h=w/16
  const k=letters.push(f(-w*.5,-h,0),snow,0,1-(row+.99)/4)
  letters.push(f(w*.5,-h,0),snow,1,1-(row+.99)/4)
  letters.push(f(w*.5,h,0),snow,1,1-(row+.01)/4)
  letters.push(f(-w*.5,h,0),snow,0,1-(row+.01)/4)
  letters.i.push(k,k+1,k+2,k,k+2,k+3)
  stone.box(f(0,0,-.48),w+.41,h*2+.51,.8,steel,a)
 }
 for(const s of [-1,1]){
  // A smooth wing sweeps from the planted base to a jet of white water.
  const x=s*68
  round(x,-1,-112,24,24,13,cream)
  round(x,10,-112,24.75,24.75,.46,gold)
  round(x,11,-112,24.98,25,1.5,ice)
  waterfall(i=>point(x,10,-112,24.81,(i/20-.5)*2.8),i=>point(x,-86,-112,31,(i/20-.5)*2.8),21,9)
  label([x,9,-86.5],0,27,s===1?0:2)
  label([s*47.47,1.88,80],-s*Math.PI/2,21,2)
  for(let i=0;i<9;i++){
   const z=80+i*9
   const x=s*46
   const h=5+.6*sin(i*1.4)
   stone.rod([x,.38,z],[x,h,z],.108,steel,6,.068)
   beam.rod([x,h,z],[x,h+.57,z],.132,0x58f0ff,6)
  }
 }
 label(f(-6.43,.6,0),.27-PI/2,35,1)
 label(f(6.43,.6,0),.27+PI/2,35,1)
 letters.finish(scene,new T.MeshBasicMaterial({map:marks}), 'Cloud district signs',false)

 // The upper ridges rise just above the cloud layer. Correlated, tapering
 // spurs and pale ice on upper ledges preserve their shape in the distance.
 const mountains=new Batch()
 function massif(x,z,h,r){
  const rings=[]
  const faceCount=31,stops=13
  const seed=rand()*9
  for(let i=0;i<=stops;i++){
   const t=i/stops,rad=(.02+1.-t)**.925*r
   const ring=[]
   for(let j=0;j<faceCount;j++){
    const a=j/faceCount*tau
    const flank=.83+.197*cos(3*a+seed)+.13*sin(a*8+t*2.9)+.13*cos(a*11+seed)+.15*rand()
    const y=(h+106)*t-124+(.5-rand())*h*.125+rad*.12*cos(5*a+seed)
    const p=point(x+sin(3*t)*r*.18,y,z+cos(5*t)*r*.08,rad*flank,a)
    ring.push(p)
   }
   if(i)for(let j=0;j<faceCount;j++){
    const k=(j+1)%faceCount,last=rings[i-1]
    const u=.74+.19*cos(j*2.2)+.13*rand()
    const rock=tint(0x55688d,u)
    const blend=(t-.49+.195*sin(2.3*j)-.17*rand())*4.3
    const color=mix(rock,ice,Math.min(1.,Math.max(0.,blend)))
    mountains.face(last[j],last[k],ring[k],ring[j],color)
   }
   rings.push(ring)
  }
 }
 for(const [x,z,h,r] of [[-438,-329,268,141],[-409,-203,202,129],[486,-738,273,146],[351,-797,215,125],
  [1034,412,238,151],[922,521,187,132],[-219,722,228,135],[-368,638,180,151],[-484,214,310,157],
  [-586,22,219,161],[619,717,189,151],[1004,-387,263,139]])massif(x,z,h,r)
 const rocks=mountains.finish(scene,whiteMat,'Ridges',false)
 rocks.receiveShadow=false
 const water=falls.finish(scene,veil,'Cloudfalls',false)
 water.renderOrder=-3
 jobs.push(t=>{waterTime.value=t;storm.value=weather.amount;skyFog.value.copy(scene.parent.fog.color)})

 // Reuse vertex data while splitting index lists into coarse sectors so
 // neither the planar mirror nor the small moving shadow frustum has to
 // process the entire skyline. Normals stay continuous across boundaries.
 function tile(batch,mat,name,cast=false){
  const original=batch.finish(scene,mat,name,cast)
  scene.remove(original)
  const attrs=original.geometry.attributes,idx=batch.i,v=batch.v,parts=new Map()
  for(let i=0;i<idx.length;i+=3){
   const k=3*idx[i]
   const id=16*Math.floor((v[k]+225)/310)+Math.floor((v[k+2]+545)/310)
   if(!parts.has(id))parts.set(id,{bounds:new T.Box3(),faces:[]})
   const {bounds:{min,max},faces}=parts.get(id)
   for(let j=i;j<i+3;j++){
    const n=idx[j],x=v[n*3],y=v[n*3+1],z=v[n*3+2]
    faces.push(n)
    if(x<min.x)min.x=x;if(x>max.x)max.x=x
    if(y<min.y)min.y=y;if(y>max.y)max.y=y
    if(z<min.z)min.z=z;if(z>max.z)max.z=z
   }
  }
  for(const {bounds,faces} of parts.values()){
   const geometry=new T.BufferGeometry()
   for(const [key,attribute] of Object.entries(attrs))geometry.setAttribute(key,attribute)
   geometry.setIndex(faces)
   geometry.boundingBox=bounds
   geometry.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
   const mesh=new T.Mesh(geometry,mat)
   mesh.matrixAutoUpdate=false;mesh.name=name
   mesh.castShadow=cast;mesh.receiveShadow=cast
   scene.add(mesh)
  }
 }
 tile(stone,whiteMat,'Skyways • ceramic and gold',true)
 lens.finish(scene,glassMat,'Skyways • reflective curtain walls',false)
 beam.finish(scene,lightMat,'Skyways • lights',false)
 hedges.finish(scene,canopy,'Skyways • gardens',false)
 return t=>{cloudUpdate(t);for(const job of jobs)job(t)}
}
