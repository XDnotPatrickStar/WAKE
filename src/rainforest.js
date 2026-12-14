// Storm Rainforest. Circular footprints are shared with the depth map and
// collision solver. The banks, canopy and roots are batched in river sectors.
import * as T from 'three'
const {sin,cos,PI,max,min,abs,pow}=Math
const tau=PI*2
const sat=x=>max(0,min(1,x))
const offset=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]

export function buildRainforest(scene,islands,tools){
 const {Batch,frame,rng,tint,mix,noise,materials,shrub,palm,rock,canvasMap}=tools
 const mats=materials(),forest=new Map(),rngProp=rng(7312)
 const sun=scene.parent?.children.find(o=>o.isDirectionalLight)
 const moss=new Batch(true),stone=new Batch(),ruins=new Batch(),trim=new Batch()
 const ferns=new Batch(true),pines=new Batch()
 const falls=new Batch(true),spray=new Batch(true)
 const sandstone=0xa6845b,brass=0xffbb39,cedar=0x664429,dark=0x271e1a
 const forestColors=[0x447e1a,0x7fa62f,0x287e44,0x3b8c2b,0x7bb12c,0x3e871e,0x14734b,0x7aab24]
 const pick=r=>forestColors[Math.floor(r()*forestColors.length)]
 // Six falls appear at different angles along the racing line.
 const fallsAt=new Map([[1,[.58,42]],[5,[-1.69,23]],[20,[.27,37]],[15,[-.18+PI,28]],[36,[.5,22]],[31,[1.96,29]]])
 const riparian=new Set([0,1,2,3,4,5,6,7,8,9,10,18,20,23,24,30,31,37,39,41])
 function cliff(o,index){
  const {x,z,h,r}=o,far=index>=46
  const code=far?'far':Math.floor((x+40)/235)+'/'+Math.floor(z/235)
  if(!forest.has(code))forest.set(code,{earth:new Batch(),plants:new Batch(true)})
  const {earth,plants}=forest.get(code),rand=rng(o.seed),s=rand()*42
  const fall=fallsAt.get(index)
  const u=far?32:Math.floor(min(68,23+r*.49)),v=far?11:Math.floor(min(24,10+h*.19))
  const stoneColor=mix(0x343037,0x51493a,rand())
  const green=mix(0x29501c,0x447720,rand())
  const ring=[]
  function shelf(a,t){
   const p=cos(a),q=sin(a),m=noise(s+3*p,5*q+2*t),n=noise(p*16+s+1.5*t,q*16+s+3*t)
   const fluting=(m-.5)*.19+(n-.5)*.054
   const offsetR=sat(t*5)*(.46+.35*t)*fluting
   const smooth=fall?sat(8*(Math.sin(a+fall[0])-.77)):0
   let width=1-.24*min(t*3.3,1)-.13*t-.09*pow(t,8)+offsetR
   width+=sat(t*5)*(.045*sin(15*t+4*m)+.02*cos(33*t))
   if(index===0)width=1-.29*t+.018*sin(16*a)
   if(far)width=1-.8*t**1.39+offsetR
   width+=(.88-width)*smooth*sat(t*9)
   const height=h*t*(1+(.49*(m-.48)+.07*(n-.45))*(1-smooth))
   return [x+r*p*width,height,z+r*q*width]
  }
  const rows=[-1,0,.033,...Array.from({length:v},(_,i)=>(i+1)/v),2,3]
  for(const [j,level] of rows.entries()){
   const t=sat(level),row=[]
   for(let i=0;i<u;i++){
    const a=i*tau/u,p=shelf(a,t)
    if(level<0)p[1]=-5
    if(level>1){
     const w=level===2?.53:0
     p[0]=x+(p[0]-x)*w;p[2]=z+(p[2]-z)*w
     p[1]=h*.96+(p[1]-h*.96)*w
    }
    const k=noise(s+4*cos(a),8*t+6*sin(a))
    const jungle=sat(k*1.7-.67+.52*cos(t*15.7)+t*.32+sat((t-.88)*10))
    const ground=mix(stoneColor,green,jungle)
    const sunlit=.41+.48*k+.19*cos(26*t+3*k)
    const col=level<=0?0x2c3026:tint(ground,(.68+t*.55)*sunlit*(.84+rand()*.55))
    row.push(earth.push(p,col))
   }
   if(j)for(let i=0;i<u;i++){
    const l=(i+1)%u,pr=ring[j-1]
    earth.i.push(pr[i],row[i],row[l])
    if(level!==3)earth.i.push(pr[i],row[l],pr[l])
   }
   ring.push(row)
  }
  function tree(p,size){
   const a=rand()*tau
   const top=offset(p,1.4*cos(a),size,1.4*sin(a))
   const col=pick(rand)
   if(!far){
    pines.rod(offset(p,0,-max(4,h*.21),0),top,.036*size,0x503e27,5,.018*size,false)
    if(size>9)for(let j=0;j<3;j++){
     const u=a+2.1*j
     pines.rod(offset(top,0,-size*.52,0),offset(top,.3*size*cos(u),-1,.3*size*sin(u)),size*.018,cedar,4,.05,false)
    }
   }
   const w=size*(.43+.25*rand())
   shrub(plants,offset(top,0,-w*.37,0),w,w*(.72+.34*rand()),rand,col)
   if(!far)for(let i=0;i<3;i++){
    const theta=a+i*2.05
    shrub(plants,offset(top,w*.52*cos(theta),-w*(.38+rand()*.44),w*.52*sin(theta)),w*.85,w*.61,rand,mix(pick(rand),col,.66))
   }
  }
  const number=max(24,Math.round(r*(far?1.5:3.25)))
  for(let i=0;i<number;i++){
   const a=(i+rand())*tau/number,t=rand(),p=shelf(a,t)
   const size=far?15+15*rand():min(r*.25,3.25+rand()*7.9)
   if(fall&&sin(a+fall[0])>.97&&t>.37)continue
   if(!index&&abs(p[0]-x)<39&&p[2]>z-35)continue
   if(t>.97&&!far)tree(p,size+7)
   else shrub(plants,p,size,size*(.61+rand()*.44),rand,pick(rand))
  }
  const banks=far?0:Math.floor(r*.93)+7
  for(let i=0;i<banks;i++){
   const a=(i+rand())*tau/banks,p=shelf(a,.014)
   const h=rand()+1
   if(!index&&abs(p[0]-x)<11&&p[2]>z)continue
   if(i%3===0){
    const radius=min(1.8,r*.04)*h
    rock(earth,p,radius,radius*.74,radius*1.1,a,rand)
   }
   shrub(plants,p,h*2.85,h*1.65,rand,pick(rand))
   if(i%9===0&&riparian.has(index)&&r>17){
    palm(pines,ferns,p,a,7+rand()*10,rand)
    if(i%18===0)palm(pines,ferns,offset(p,1,0,-1),a+1.7,6+rand()*6,rand)
   }else if(i%7===0&&r>24)tree(p,7+rand()*8)
  }
  if(!far&&r>=34)for(let i=0;i<r*.45;i++){
   const a=rand()*tau,w=rand()*.53
   const p=[x+cos(a)*r*w,h*.93,z+sin(a)*r*w]
   if(!index&&abs(p[0]-x)<40)continue
   tree(p,11+rand()*12)
  }
 }
 for(const [i,o] of islands.entries())cliff(o,i)
 for(const [k,{earth,plants}] of forest){
  earth.finish(scene,mats.land,'Moss terraces '+k,false)
  plants.finish(scene,mats.canopy,'Rainforest layers '+k,false)
 }
 // Vines loop from the bridges and spill over the old stonework.
 function vine(p,L,r=rngProp){
  const a=r()*tau,n=Math.ceil(L/1.25),w=.83*r()
  let last=p
  for(let j=1;j<=n;j++){
   const here=offset(p,w*sin(4*j/n+a),-L*j/n,.7*w*cos(a+4*j/n))
   stone.rod(last,here,.072,0x304319,4,.053,false)
   const v=r()*.54+.18
   shrub(moss,here,v,.85,r,pick(r));last=here
  }
 }
 function footbridge(x,z,yaw,half,high,slack){
  const f=frame([x,0,z],yaw)
  const n=Math.ceil(half*2/.72)
  const xy=(j,v,d)=>{
   const u=2*j/n-1
   return f(u*half,high+slack*u*u+v,d)
  }
  for(let i=0;i<n;i++){
   const p=xy(i+.5,0,0)
   stone.box(p,2*half/n*.96,.26,2.93+rngProp()*.24,tint(0xa56935,.56+rngProp()*.62),yaw)
   for(const side of [-1,1]){
    const q=(j,v)=>xy(j,v,1.39*side)
    if(i%2===0){
     const j=min(n,i+2)
     stone.rod(q(i,-.19),q(i,1.94),.075,dark,4,.06)
     for(const v of [0,1.65])stone.rod(q(i,v),q(j,v),v?.074:.15,cedar,5,.11,false)
     if(side>0){
      const color=[0xf5b435,0xf74e1e,0x1adccc,0xf5f4df][(i/2)%4]
      trim.face(q(i+.09,1.61),q(j,1.61),q(i+.97,.45+rngProp()*.28),null,color)
      if(i%8===2)vine(q(i,-.02),1.5+rngProp()*3.6)
     }
    }
    if(i%4===0){
     const cable=j=>q(j,3.5+8.2*(2*j/n-1)**2)
     stone.rod(cable(i),cable(min(n,i+4)),.11,dark,6,.11,false)
     stone.rod(cable(i),q(i,.37),.048,0xba9251,4,.048,false)
    }
   }
  }
  for(const side of [-1,1]){
   const X=(half-7)*side,y=high+slack*(X/half)**2
   for(const d of [-1.65,1.65]){
    stone.rod(f(X,0,d),f(X,y+11,d),.57,cedar,8,.39)
    for(const v of [1,3,9,10])stone.rod(f(X,y+v,d),f(X,y+v+.33,d),.5,brass,8)
   }
   stone.box(f(X,y+9,0),.82,.74,6.7,cedar,yaw)
  }
 }
 footbridge(4,76,-.045,49,10.2,8.5)
 footbridge(434,29,1.67,63,11.3,7.6)

 function sanctuary(x,y,z,a,scale){
  const base=frame([x,y,z],a)
  const f=(u,v,w)=>base(scale*u,scale*v,scale*w)
  const block=(u,v,w,l,h,d,color)=>ruins.box(f(u,v,w),l*scale,h*scale,d*scale,color,a)
  const jade=0x00887b
  block(0,2.2,0,78,5.8,69,0x715033)
  // Recessed courses, chiseled seams, and gold lip stones interrupt each terrace.
  for(let i=0;i<8;i++){
   const w=73-6*i
   block(0,2+i*4,0,w,4,w*.89,tint(sandstone,.7+.28*rngProp()))
   block(0,4+i*4,0,w+1,.76,w*.89+.73,0xc69354)
   block(0,3.5+i*4,0,w+.18,.28,w*.89+.23,0x493621)
   for(let s of [-1,1]){
    for(let j=1;j<Math.floor(w/5);j++){
     block(-w*.5+j*5,1.9+i*4,s*w*.445,.145,3.25,.12,0x48351e)
     block(s*w*.5,1.9+i*4,w*.445-j*4.45,.12,3.25,.145,0x48351e)
    }
    block(0,4.38+i*4,s*w*.445,w,.19,.6,0xd2ac69)
    block(0,1.29+i*4,s*w*.445,w,.11,.18,0x4c350e)
   }
   for(let j=0;j<7;j++){
    const x=(rngProp()-.5)*w
    if(abs(x)<10)continue
    const p=f(x,4+i*4,w*.445-.12)
    shrub(moss,p,2.4*scale,1.95*scale,rngProp,pick(rngProp))
    if(j%2===0)vine(p,5*scale)
   }
  }
  // A continuous staircase from the wharf up to the sun disc.
  for(let i=0;i<86;i++){
   const v=.43*(i-8),w=60.4-i*.55
   block(0,v/2-2,w,14,v+4.1,.62,0x99734b)
   block(0,v,w,12,.18,.59,0xe1bb7d)
   for(const side of [-1,1])block(side*6.5,v+.4,w,1.3,1.5,.65,i%8===0?brass:0x65563b)
  }
  block(0,39,0,21,14,16,0x907044)
  for(const s of [-1,1]){
   block(s*8,39.4,0,6,15,19,sandstone)
   for(const side of [-1,1]){
    block(s*7,39.3,side*9.5,3.5,13,2,jade)
    for(let j=0;j<6;j++)block(s*7,33.1+j*2.4,side*9.7,3.86,.28,2.2,brass)
    block(0,38.5,side*8.17,9,11,.58,dark)
   }
   for(let i=0;i<4;i++){
    const k=11-i
    block(s*26,32.8+i*1.75,12,k,2,k,sandstone)
    block(s*26,33.8+i*1.75,12,k+.17,.28,k+.17,brass)
   }
   block(s*26,19,12,10,27,10,sandstone)
   for(let j=0;j<9;j++){
    block(s*26,7+j*3,12,10.4,.54,10.4,j%2?0x60462c:0xcf9c61)
   }
   for(let side of [-1,1]){
    const u=s*26,v=side*17.14
    block(u,25,v,8,9,1.4,0x263833)
    block(u,25,v+side,6.5,8,1.4,0x217760)
    for(let m of [-1,1]){
     block(u+2*m,26,v+side*2,2.8,1.23,2.1,0xfedb6e)
     block(u+m*1.85,24.93,v+side*2,.98,.91,2.1,dark)
     block(u+3*m,23.85,v+side*2,1,1.5,1.1,brass)
    }
    block(u,24,v+side*2,1.4,2.68,2.3,0xd3a970)
    block(u,22,v+side*2,4,.85,2.1,brass)
    block(u,28,v+side*2,8,1.2,1.85,brass)
    block(u,29,v+side*2,2,2.5,1.85,0xe4b474)
   }
   for(let j=0;j<5;j++){
    const u=s*(10+5.2*j)
    if(j>2)shrub(moss,f(u,5,32),3,5,rngProp,0x487f2d)
    shrub(moss,f(u,2,44-2*j),3.8,3,rngProp,0x629327)
    if(j%2===0)vine(f(u,10,31),5.3)
   }
   stone.rod(f(s*26,39,12),f(s*26,47,12),3.6*scale,0xe8ad46,4,.05)
  }
  for(let i=0;i<7;i++){
   block(0,46.8+1.95*i,0,28-i*3,2.1,23-i*2.6,tint(0x756038,1-i*.06))
   block(0,47.4+1.95*i,0,29-i*3,.62,24-i*2.6,i%2?jade:brass)
  }
  stone.rod(f(0,60,0),f(0,69,0),3.7*scale,brass,4,.12)
  // Gilded rays and a deeply recessed teal disc over the entrance.
  const disc=(r,d,c)=>trim.rod(f(0,47,d),f(0,47,d+.42),scale*r,c,28)
  disc(6.7,12,dark);disc(6,12.52,brass);disc(4.7,13,jade);disc(3.4,13.5,0xffd965);disc(2.5,14,0x835229);disc(1.92,14.5,0x18aaa4);disc(.92,15,0xffe585)
  for(let i=0;i<16;i++){
   const b=tau*i/16
   const pt=(a,r)=>f(r*cos(a),47+r*sin(a),12.4)
   trim.face(pt(b-.14,6),pt(b+.14,6),pt(b,8.8),null,brass)
  }
 }
 sanctuary(23,0,-108,0,1)
 // Northern passage: pylons stand on the banks either side of gate 11.
 function ruin(x,z,a,span){
  const f=frame([x,0,z],a)
  for(const side of [-1,1])for(let j=0;j<8;j++){
   const p=f(side*span,j*2+1,0),w=9-j*.46
   stone.box(p,w,2.09,w,mix(sandstone,0x293527,.4*rngProp()),a)
   stone.box(offset(p,0,.83,0),w+.4,.32,w+.4,j%3?0x484736:brass,a)
   if(j===7){
    for(const s of [-1,1]){
     const q=f(side*span,11.3,s*3.6)
     stone.box(q,3.85,7,.67,0x16877b,a)
     for(const k of [-1,1])stone.box(f(side*span+1.61*k,11.3,s*3.93),.4,7,.32,brass,a)
    }
   }
  }
  for(let i=0;i<4;i++){
   const w=2*span+12-i*1.82
   stone.box(f(0,17+i*2,0),w,2.24,11-.5*i,sandstone,a)
   stone.box(f(0,17+i*2.2,0),w+.84,.47,12-.46*i,i===1?brass:0x674d31,a)
  }
  for(const side of [-1,1])for(let i=-12;i<=12;i++){
   const u=i*span/12
   stone.box(f(u,20,side*5.16),3,3.8,1.85,i%2?0x226658:0x116355,a)
   stone.box(f(u,20,side*6.07),1.15,1.15,.27,brass,a)
   stone.box(f(u,17,side*5.95),2,1.7,.41,0x4f3931,a)
  }
  for(let i=-14;i<=14;i++){
   const p=f(span*i/14,24,0)
   shrub(moss,p,6,4+rngProp()*4,rngProp,pick(rngProp))
   if(abs(i)>7)vine(offset(p,0,0,-5),8+rngProp()*6)
  }
  for(let j=0;j<5;j++)stone.box(f(0,24.2+j*2,0),21-j*3,2.2,17-2*j,j%2?0x8d542b:brass,a)
 }
 ruin(279,-368,1.54,48)
 // Water sheets use physical distance ~ time² to accelerate over the brink.
 // Spray is a single batch of soft camera-facing particles.
 for(const [index,[a,width]] of fallsAt){
  const o=islands[index],f=frame([o.x,0,o.z],a)
  const depth=max(12,o.r*.24)
  for(let layer=0;layer<2;layer++){
   const m=25,n=33
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const u=i/n-.5,t=j/m
    const x=u*width*(1+.23*t)+sin(18*u+t*3.4)*.61
    const lip=(.795*o.r)+.86*cos(8*u)+.64*sin(20*u)+2.2*layer
    const p=f(x,o.h+1.65-(o.h+4)*t*t+.19*sin(11*u),lip+t*depth)
    const col=mix(0xb3f7ec,0xffffff,.12+.7*t)
    const id=falls.push(p,col,u+.5+.061*layer,1-t+.11*layer)
    if(i&&j)falls.i.push(id-n-2,id-n-1,id,id-n-2,id,id-1)
   }
  }
  for(let i=0;i<26;i++){
   const p=f(width*(rngProp()-.5),.5,o.r*.795+depth+2+rngProp()*3)
   const size=6+rngProp()*12
   const k=spray.push(p,[size,i*.038,0],0,0)
   spray.push(p,[size,i*.038,0],1,0)
   spray.push(p,[size,i*.038,0],1,1)
   spray.push(p,[size,i*.038,0],0,1)
   spray.i.push(k,k+1,k+2,k,k+2,k+3)
  }
 }
 const sheet=canvasMap('jungle-fall',384,512,(ctx,rnd)=>{
  for(let j=0;j<2400;j++){
   const x=rnd()*384,y=rnd()*512,L=15+125*rnd()
   const angle=x*PI/384
   const alpha=(.025+.53*rnd())*pow(sin(angle),.58)*(.8+.48*sin(angle*36))
   ctx.fillStyle='rgba(205,247,255,'+alpha+')'
   for(const p of [y,y-512])ctx.fillRect(x,p,1+2.5*rnd(),L)
  }
 })
 sheet.wrapT=T.RepeatWrapping;sheet.wrapS=T.RepeatWrapping
 const water=new T.MeshBasicMaterial({map:sheet,vertexColors:true,transparent:true,opacity:.83,side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
 const cloud=canvasMap('jungle-spray',128,128,c=>{
  const img=c.createImageData(128,128)
  for(let z=0;z<128;z++)for(let x=0;x<128;x++){
   const a=x/64-1,b=z/64-1
   const n=noise(4*a,4*b)+.73*noise(8*a,8*b)+.31*noise(21*a,21*b)
   img.data.set([237,255,255,255*sat((1-Math.hypot(a,b))*n)],4*(128*z+x))
  }
  c.putImageData(img,0,0)
 })
 const time={value:0}
 const mist=new T.MeshBasicMaterial({map:cloud,transparent:true,depthWrite:false,opacity:.39})
 mist.onBeforeCompile=s=>{
  s.uniforms.plumeClock=time
  s.vertexShader='attribute vec3 color; uniform float plumeClock; varying float life;\n'+s.vertexShader.replace('#include <project_vertex>',`
   life=fract(plumeClock*(.41+.13*color.y)+color.y);
   vec4 mvPosition=modelViewMatrix*vec4(position,1.);
   mvPosition.xy+=(uv-.5)*color.x*(.53+life);
   mvPosition.xy+=vec2(life*life*5.,life*6.);
   gl_Position=projectionMatrix*mvPosition;`)
  s.fragmentShader='varying float life;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.a*=sin(life*3.14159);')
 }
 pines.finish(scene,mats.solid,'Mangroves and palm trunks',false)
 stone.finish(scene,mats.solid,'Ruined gateway and rope spans')
 ruins.finish(scene,mats.land,'Carved terraces')
 trim.finish(scene,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'Sun discs and pennants',false)
 moss.finish(scene,mats.canopy,'Trailing moss',false)
 ferns.finish(scene,mats.frond,'Coconut fronds',false)
 falls.finish(scene,water,'Monsoon falls',false)
 spray.finish(scene,mist,'Drifting mist',false)
 return t=>{
  time.value=t;sheet.offset.y=t*.645
  const daylight=sat((sun?.intensity??2.3)/2.3)
  mats.canopy.color.setRGB(.5+.5*daylight,.66+.34*daylight,.77+.23*daylight)
  water.color.setRGB(.48+.52*daylight,.65+.35*daylight,.71+.29*daylight)
 }
}
