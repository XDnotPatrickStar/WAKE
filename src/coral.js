// A sailing festival in the lagoon. All permanent structures are founded
// inside the existing islands. The bridge clears the course centre by 15 m.
import * as T from 'three'
const {PI,sin,cos,sqrt,max}=Math
const tau=2*PI
const porcelain=0xfffdf2,hibiscus=0xff3e54,gold=0xffb32b,mint=0x00c7b5,marine=0x07495f,teak=0xdc8652

export function buildCoral(scene,islands,docks,{Batch,frame,rng,tint,canvasMap,shrub,palm,mats}){
 const rand=rng(9637)
 const wall=new Batch(),bloom=new Batch(true),fronds=new Batch(true)
 // Sculpt out stepped crescents on the slopes. Balconies shorten and step back
 // floor by floor. The end caps are round, from the deck down to the pilings.
 function resort(id,a,b,n,shift=0){
  const {x,z,r}=islands[id]
  const at=(u,h,d)=>[x+cos(u)*d,h,z+sin(u)*d]
  const windows=[0x23586a,0x1c5166,0x4998a0,0x4da9b4,0x3096a1,0x7bbecc]
  const palmDecks=[]
  for(let i=0;i<=n;i++){
   const k=i/n,y=7.9+3.67*i
   const start=a+(b-a)*(.27*k*k+shift*k),end=b-(b-a)*(.275*k*k-shift*k)
   const segments=Math.max(5,Math.round((end-start)*r/4.6))
   const radius=r*.875-1.06*i
   const pt=(t,dy,d)=>at(start+(end-start)*t,y+dy,radius+d+1.48*sin(t*6.28+i*.18)+.89*sin(PI*t*4))
   for(let j=0;j<segments;j++){
    const u=j/segments,v=(j+1)/segments
    const panel=(d,h,e,g,c)=>wall.face(pt(u,h,d),pt(v,h,d),pt(v,g,e),pt(u,g,e),c)
    panel(1,-.66,1,0,tint(porcelain,1.45))
    panel(1,-.66,-14,-.66,0xc4b39c)
    panel(-14,0,1,0,porcelain)
    if(i===0){
     panel(-5,-12,-5,-.1,0x715445)
     panel(-4.9,-5,-4.9,-1.5,marine)
     wall.rod(pt(u,-10,-1.2),pt(u,-.5,-1.2),.36,teak,6,.27)
     wall.rod(pt(u,-1.1,-1.2),pt(u,-.6,-1.2),.33,teak,6,.72)
    }
    if(i<n){
     panel(-3.2,0,-3.2,2.55,windows[Math.floor(rand()*windows.length)])
     panel(-3.2,2.55,-3.2,3.19,marine)
     wall.face(pt(u,0,-3.2),pt(u,0,-1.24),pt(u,3.2,-1.24),pt(u,3.2,-3.2),0xdee2db)
     panel(.93,.01,.93,.70,0x79b7bd)
     panel(.93,.70,.93,.86,porcelain)
     if((j+3*i)%6<3){
      const p=pt((u+v)*.5,.66,.98)
      shrub(bloom,p,3.32,1.26,rand,0x68cd36)
      shrub(bloom,[p[0],p[1]+.22,p[2]],2.63,.89,rand,(j+i)%3?tint(0xff235e,1.6):tint(0xff8041,1.4))
     }
    }else{
     panel(-4,0,-4,2.27,0x246a79)
     panel(-1,2.27,-1,2.62,teak)
     panel(-1,2.28,-13,2.28,0x966749)
     panel(-1,2.6,-13,2.6,0xfff6cd)
    }
   }
   for(const s of [0,1]){
    const p=pt(s,-y,-6)
    const top=[p[0],y-.65,p[2]]
    if(!i)wall.rod([p[0],-3,p[2]],top,5.66,0xb39170,16)
    if(i<n)wall.rod(top,[p[0],y+2.6,p[2]],5.8,0x217587,16,5.45)
    wall.rod(top,[p[0],y,p[2]],7.11,porcelain,18)
    if(i<n)for(let j=0;j<14;j++){
     const a=(s?end:start)+(s?1:-1)*PI*j/14
     const corner=(d,h)=>[p[0]+d*cos(a),y+h,p[2]+d*sin(a)]
     wall.rod(corner(5.8,-.3),corner(5.45,2.65),.087,j%3?porcelain:teak,4,.087,false)
     if(!i)wall.rod(corner(5.8,-9),corner(5.8,-.5),.19,teak,4)
    }
    if(i===n)palmDecks.push([pt(s,0,-.28),s?end:start])
   }
  }
  for(const [p,angle] of palmDecks)palm(wall,fronds,p,angle,5.4+rand()*2.8,rand)
 }
 resort(0,2.725,3.89,9,.09)
 resort(0,1.46,2.448,5,-.1)
 resort(1,3.4,5.19,5)
 resort(7,1.42,3.05,9,-.12)
 resort(9,2.12,4.61,6,.06)
 resort(10,3.64,5.37,5)
 wall.finish(scene,mats.solid,'Coral Bay · crescent terraces',false)
 bloom.finish(scene,mats.canopy,'Coral Bay · bougainvillea',false)
 fronds.finish(scene,mats.frond,'Coral Bay · rooftop palms',false)

 const bridge=new Batch(),f=frame([7.5,0,38.5],.186)
 const warm=0xff6744
 const arch=x=>17.45-5.15*(x/78)**2
 for(let i=0;i<44;i++){
  const x=3.5*i-77,X=x+3.5
  const strip=(z,y,Z,Y,c)=>bridge.face(f(x,arch(x)+y,z),f(X,arch(X)+y,z),f(X,arch(X)+Y,Z),f(x,arch(x)+Y,Z),c)
  strip(-4,0,4,0,teak)
  strip(-2,-1.73,2,-1.73,0xa16c56)
  for(const s of [-1,1]){
   strip(4*s,0,4*s,-.62,tint(porcelain,1.45))
   strip(4*s,-.62,2*s,-1.73,teak)
   strip(3.78*s,.13,3.78*s,.89,0x60b5ba)
   bridge.rod(f(x,arch(x),3.8*s),f(x,arch(x)+1.15,3.8*s),.058,porcelain,4)
   bridge.rod(f(x,arch(x)+1.15,3.8*s),f(X,arch(X)+1.15,3.8*s),.08,porcelain,5)
  }
 }
 for(const s of [-1,1]){
  for(const d of [-1,1]){
   bridge.rod(f(68*s,-3,d*1.75),f(68*s,11,d*1.75),1.31,porcelain,8,1.13)
   bridge.rod(f(68*s,5,d*1.75),f(50*s,arch(50)-1,d*2),1.15,porcelain,8,.63)
   bridge.rod(f(69*s,-2,d*1.75),f(67*s,arch(67)-1,d*1.75),1.18,porcelain,8,.79)
   const mast=[f(56*s,arch(56)-1,d*3.05),f(44*s,55,d*5)]
   bridge.rod(...mast,.73,porcelain,10,.23)
   bridge.rod(mast[1],f(69*s,arch(69),d*3.62),.094,marine,5)
   bridge.rod(mast[1],f(4*s,arch(4),d*3.62),.106,marine,5)
  }
  // Double curvature tension sails. Thin radial stripes pick out the hems.
  for(let j=0;j<3;j++){
   const start=[4,21,44][j],length=[19,25,23][j],h=[13,35,22][j]
   const color=[mint,hibiscus,gold][j]
   const point=(u,v)=>{
    const a=sin(v*PI)
    const x=start+length*v+(j===2?3:-3)*a+u*1.2
    const peak=j===2?1-v:v
    const y=arch(x)+2.1+peak**1.62*h+2.33*sin(peak*PI)
    return f(x*s,y+u*u*(1+3.7*a)-3*a,6.38*u+1.48*a)
   }
   for(let m=0;m<12;m++)for(let k=0;k<12;k++){
    const u=m/6-1,v=k/12
    const stripe=m===0||m===11||k===0||k===11
    const col=(k===2&&j===1)?gold:stripe?porcelain:color
    bridge.face(point(u,v),point(u+1/6,v),point(u+1/6,v+1/12),point(u,v+1/12),tint(col,(stripe?1.66:1.52)+.35*cos(3*u)))
   }
   for(const e of [-1,1]){
    for(let m=0;m<12;m++)bridge.rod(point(e,m/12),point(e,(m+1)/12),.095,porcelain,4)
    for(const v of [0,1]){
     const p=point(e,v),x=(start+length*v)*s
     bridge.rod(p,f(x,arch(x),3.75*e),.26,porcelain,6,.46)
    }
   }
  }
 }
 // A shaded belvedere receives the deck on the small western outcrop.
 for(const s of [-1,1]){
  const base=arch(77),p=h=>f(77*s,h,0)
  bridge.rod(p(-3),p(base-1.6),4.96,marine,16)
  bridge.rod(p(base-1.6),p(base),6.11,porcelain,16,7.1)
  for(let j=0;j<14;j++){
   const a=tau*j/14
   if(cos(a)<-.61)continue
   const q=h=>f((77+5.7*cos(a))*s,h,5.7*sin(a))
   bridge.rod(q(base),q(base+3.7),.17,teak)
   bridge.rod(q(-3),q(base-.5),.21,teak)
  }
  bridge.rod(p(base+3.5),p(base+3.72),7.2,porcelain,18)
  bridge.rod(p(base+3.72),p(base+4.2),7.2,mint,18,6)
  bridge.rod(p(base+4.2),p(base+7),6,porcelain,18,.2)
 }
 // A timber surround projects beyond the sail anchors, protecting the lettering.
 for(const s of [-1,1]){
  bridge.box(f(0,17.89,s*5.19),20.5,2.91,.61,teak,.186)
  for(const x of [-9,-3,3,9])bridge.box(f(x,17.3,s*4.42),.25,.38,2.25,marine,.186)
 }
 bridge.finish(scene,mats.solid,'Coral Bay · sailcloth walk')

 const logo=canvasMap('coral-gateway',1024,128,ctx=>{
  ctx.fillStyle='#074959';ctx.fillRect(0,0,1024,128)
  ctx.fillStyle='#fffcef';ctx.font='900 96px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText('CORAL  BAY',512,69)
  for(const s of [-1,1])for(let i=0;i<3;i++){
   const x=512+s*(350+i*46)
   ctx.fillStyle=['#ff5665','#ffbf2d','#00dec6'][i]
   ctx.beginPath();ctx.moveTo(x,31);ctx.lineTo(x+26,31);ctx.lineTo(x-3,97);ctx.lineTo(x-29,97);ctx.fill()
  }
 })
 const badge=new Batch(true)
 for(const s of [-1,1]){
  const i=badge.push(f(-s*10,16.64,s*5.6),porcelain,0,0)
  badge.push(f(s*10,16.64,s*5.6),porcelain,1,0)
  badge.push(f(s*10,19.14,s*5.6),porcelain,1,1)
  badge.push(f(-s*10,19.14,s*5.6),porcelain,0,1)
  badge.i.push(i,i+1,i+2,i,i+2,i+3)
 }
 badge.finish(scene,new T.MeshBasicMaterial({map:logo}),'Coral Bay · crest',false)

 // Each balloon has a lobed profile with stitched panels and a tapered skirt.
 // The position of the entire envelope, cords and basket is animated as one.
 const drift=[]
 function balloon(x,y,z,r,id){
  const b=new Batch()
  const palettes=[
   [hibiscus,warm,gold,porcelain],[marine,0x008db4,mint,porcelain],
   [0xaf1a57,hibiscus,0xff7867,gold],[0x123c8a,0x27b9f2,gold,porcelain]]
  const paint=palettes[id%palettes.length]
  const n=16,m=14
  const point=(u,v)=>{
   const a=u*tau/n+v*.46
   const radius=.05+sqrt(max(0,1-(v*2-1)**2))*(.59+.76*v)*(.947+.056*Math.abs(sin(PI*u)))
   return [r*cos(a)*radius,r*(2.55*v-1.5),r*sin(a)*radius]
  }
  for(let j=0;j<n;j++){
   for(let k=0;k<m;k++){
    const c=paint[k===0?0:k===1||k===m-2?2:k===2||k===m-3||j%4===2?3:j%4===0?0:1]
    for(let h=0;h<2;h++){
     const a=j+h*.5,u=k/m,v=(k+1)/m
     b.face(point(a,u),point(a+.5,u),point(a+.5,v),point(a,v),tint(c,k<2?1.78:1.46))
    }
   }
   if(j%4===0){
    const a=tau*j/n
    b.rod([cos(a)*r*.17,-1.46*r,sin(a)*r*.17],[cos(a)*r*.09,-1.79*r,sin(a)*r*.09],.04,0x58352a,4)
   }
  }
  const pole=h=>[0,h*r,0]
  b.rod(pole(-1.51),pole(-1.39),.137*r,paint[0],n,.24*r)
  b.rod(pole(.99),pole(1.05),.235*r,paint[1],n,.097*r)
  b.rod(pole(-1.62),pole(-1.42),r*.033,tint(0xffb337,2.5),6,r*.057)
  b.rod(pole(-1.91),pole(-1.75),r*.08,0xaf6135,8,r*.126)
  b.rod(pole(-1.79),pole(-1.75),r*.128,gold,8)
  const mesh=b.finish(scene,mats.solid,'Coral Bay · balloon '+id,false)
  mesh.matrixAutoUpdate=true
  drift.push({mesh,x,y,z,id})
 }
 ;[
  [-20,67,-86,15],[44,83,-178,19],[-212,93,-271,18],
  [132,80,-393,18],[324,64,-237,14],[561,92,-193,20],
  [413,78,28,18],[497,61,327,15],[317,86,425,22],
  [168,54,330,13],[-82,82,314,23],[-114,69,133,15]
 ].forEach((p,i)=>balloon(...p,i))
 // Manta kites flutter over the far turns. Bake all wing panels
 // and split tails into a single batch, then deform only its small vertex set.
 const fabric=new Batch(),lines=[]
 const kites=[
  [202,37,-309, .17,1.24,hibiscus,gold],
  [167,29,-322, .49,.74,marine,mint],
  [388,28,-97, 1.61,1,mint,marine],
  [425,41,-69, 2.14,1.15,gold,hibiscus],
  [420,36,256, 2.4,1.38,hibiscus,gold],
  [451,27,216, 2.9,.75,mint,marine],
  [216,32,322,-1.49,1.1,marine,mint],
  [52,30,306,-.82,.81,gold,hibiscus]
 ]
 for(const [x,y,z,a,size,base,accent] of kites){
  const start=fabric.v.length/3
  const row=[base,porcelain,accent,base,base,base,accent,porcelain]
  for(const s of [-1,1]){
   for(let j=0;j<=10;j++)for(let k=0;k<=8;k++){
    const u=j/10,v=k/8
    const depth=11*(1-u**1.74)
    const p=[s*11*u,2.54*sin(u*PI)+2.5*v+3*u,6.6*v*u+depth*v-6+6*u]
    const h=fabric.push(p,tint(u<.24&&k===2?marine:row[k%8],1.77))
    if(j*k)fabric.i.push(h-10,h-9,h,h-10,h,h-1)
   }
   for(let j=0;j<=18;j++){
    const d=j/18
    for(const w of [0,1]){
     const h=fabric.push([s*(.5+.63*w+3*d),2.32-10*d,4.4+20*d],j%6?base:porcelain)
     if(w&&j)fabric.i.push(h-3,h-2,h,h-3,h,h-1)
    }
   }
  }
  lines.push({start,end:fabric.v.length/3,x0:x,y0:y,z0:z,c:cos(a),s:sin(a),size})
 }
 const rays=fabric.finish(scene,mats.solid,'Coral Bay · manta kites',false)
 const positions=rays.geometry.getAttribute('position').setUsage(T.DynamicDrawUsage)
 const rest=positions.array.slice()
 rays.frustumCulled=false
 function flutter(t){
  for(const {start,end,x0,y0,z0,c,s,size} of lines){
   const phase=start+t*1.12,dy=2.13*sin(phase),bank=.21*cos(phase*.57)
   for(let i=start;i<end;i++){
    const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2]
    const ripple=sin(z*.41-t*3.6+start),trail=max(0,z-6)*.16
    const u=size*(x+trail*ripple),v=size*z
    positions.setXYZ(i,x0+u*c+v*s,y0+dy+size*(y+bank*x+(trail+.47)*ripple),z0+v*c-u*s)
   }
  }
  positions.needsUpdate=true
 }
 return t=>{
  flutter(t)
  for(const {mesh,x,y,z,id} of drift){
   const q=t*.078+id*3.82
   mesh.position.set(x+11*sin(q),y+6.5*cos(1.43*q),z+10*cos(q))
   mesh.rotation.set(.049*cos(q),id+t*.027,.066*sin(q*1.2))
  }
 }
}
