// White Bay. All dimensions in metres. The same quays and land parcels drive
// navigation, depth, collision and scenery. Static surfaces are baked by sector.
import * as T from 'three'
import {rank} from './sim.js'

const {sin,cos,PI,abs}=Math
const tau=PI*2,ivory=0xfaf9f3,ice=0xe4f0f6,navy=0x0b2236,slate=0x24435a,metal=0x97adb9,teal=0x079ea8,mint=0x15e6c9
const detail={vertexColors:true,side:T.DoubleSide}
const plus=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]

// Painted crowd atlas. The tops of the cards are animated independently in
// the vertex shader. Windows, aisles and rails are separate architectural meshes.
function crowdSheet(ctx,rnd){
 const tops=['#fcfcf6','#b5d6e4','#49849c','#173449','#10aeb1','#f3c641','#ff6544','#2c5586','#f9f4e5']
 for(let i=0;i<64;i++){
  ctx.save()
  ctx.translate(96*(i%8),Math.floor(i/8)*136)
  const shirt=tops[Math.floor(rnd()*tops.length)]
  const skin=['#b77958','#ffdec1','#935f43','#da936a','#f9c599'][i%5]
  const y=42+rnd()*19
  function circle(x,y,r,color){
   ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
  }
  function line(x,y,u,v,w,color){
   ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round'
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
  }
  for(const s of [-1,1]){
   const lift=rnd()>.68
   line(48+s*17,y+16,48+s*32,lift?y-5:y+36,12,shirt)
   line(48+s*32,lift?y-5:y+36,48+s*(lift?40:19),lift?8:y+46,9,skin)
  }
  const cloth=ctx.createLinearGradient(23,0,75,0)
  cloth.addColorStop(0,'#162737');cloth.addColorStop(.36,shirt);cloth.addColorStop(.86,shirt);cloth.addColorStop(1,'#173143')
  line(48,y+24,48,y+54,49,cloth)
  line(48,y+4,48,y+10,14,skin)
  circle(48,y-9,14,skin)
  line(37,y-20,59,y-21,11,i%3?'#25252a':shirt)
  if(i%4)line(38,y-10,58,y-10,5,'#152839')
  ctx.restore()
 }
}

function branding(ctx){
 const draw=(row,bg,fg,text,size,slope=0)=>{
  const y=row*128
  ctx.save()
  ctx.fillStyle=bg;ctx.fillRect(0,y,2048,128)
  ctx.translate(1024,y+67);ctx.transform(1,0,slope,1,0,0)
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg
  ctx.font='900 '+size+'px "Bahnschrift","Arial",sans-serif'
  ctx.fillText(text,0,0,1980)
  ctx.restore()
 }
 const ink='#0a253e',paper='#f9fbfa'
 draw(0,ink,paper,'W H I T E    B A Y      /      A R E N A',111)
 draw(1,paper,ink,'WAKE      /      GRAND PRIX      /      WAKE',98,-.19)
 draw(2,ink,paper,'W A K E      /      R A C I N G      C L U B',86)
 draw(3,ink,'#15e6c9','P I T      /      L A N E                0 1   –   0 8',90)
 draw(4,'#00878b',paper,'W H I T E    B A Y      •      M A R I N A',85)
 draw(5,ink,paper,'W B      /      R A C E    C O N T R O L',98)
 draw(6,paper,ink,'0 1           0 2           0 3           0 4           0 5           0 6           0 7           0 8',89)
 draw(7,ink,paper,'W A K E      /      G R A N D    P R I X',94,-.16)
}

export function buildWhiteBay(scene,islands,docks,{Batch,frame,rng,tint,mix,canvasMap,palm,shrub,plantMaterials}){
 const rand=rng(198907)
 const shellMat=new T.MeshLambertMaterial(detail)
 const glassMat=new T.MeshStandardMaterial({...detail,metalness:.44,roughness:.15,envMapIntensity:1.16})
 // Blue-silver laminated glass. Horizon and canopy reflections follow each
 // camera, with a slight shift from pane to pane along the curtain wall.
 glassMat.onBeforeCompile=shader=>{
  const vary='varying vec3 wbWorld;\n'
  shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   wbWorld=position;
  `)
  shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 direction=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float pane=floor((wbWorld.z+wbWorld.x)/3.46);
   float shift=fract(pane*.755+floor(wbWorld.y*.204)*.37)-.5;
   float sky=smoothstep(-.2,.18,direction.y+.048*shift);
   float horizon=1.-smoothstep(0.,.31,abs(direction.y-.088+shift*.042));
   float glint=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
   vec3 coastal=mix(vec3(.001,.018,.028),vec3(.018,.055,.13),sky);
   coastal+=horizon*vec3(.059,.126,.157)+glint*sky*vec3(.04,.063,.081);
   float sill=smoothstep(.04,.32,abs(fract(wbWorld.y*.204)-.5));
   outgoingLight=outgoingLight*.44+coastal*(.70+.33*shift-.19*sill);
   #include <opaque_fragment>
  `)
 }
 // Soft contact shade at the waterline and a narrow band of reflected light
 // beneath the canopies. No extra lights or screen-sized buffers required.
 shellMat.onBeforeCompile=shader=>{
  const vary='varying vec3 wbPos,wbNormal;\n'
  shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   wbPos=position; wbNormal=normal;
  `)
  shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float splashZone=smoothstep(.35,3.5,wbPos.y);
   float faceY=wbNormal.y*faceDirection;
   float sheen=(1.-smoothstep(0.,1.,abs(wbPos.y-1.4)))*(1.-abs(faceY));
   outgoingLight*=mix(vec3(.42,.64,.74),vec3(1.),splashZone);
   outgoingLight+=sheen*vec3(.004,.035,.036);
   float underside=smoothstep(.1,.9,-faceY)*smoothstep(8.,16.,wbPos.y);
   outgoingLight*=1.+underside*(.15+.24*sin(wbPos.y*.85));
   #include <opaque_fragment>
  `)
 }
 const inkMat=new T.MeshBasicMaterial({...detail,map:canvasMap('wb-banner',2048,1024,branding)})
 const ledMat=new T.MeshBasicMaterial(detail)
 const crowdMat=new T.MeshBasicMaterial({...detail,map:canvasMap('wb-crowd',768,1088,crowdSheet),alphaTest:.38})
 const wave={value:0}
 crowdMat.onBeforeCompile=shader=>{
  shader.uniforms.cheer=wave
  shader.vertexShader='uniform float cheer;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float a=position.x*.7+position.z*.3+floor(uv.x*8.);
   float h=fract(uv.y*8.);
   transformed.y+=h*(.11*sin(cheer*6.+a)+.32*pow(max(0.,sin(cheer*2.2+position.z*.08)),8.));
  `)
 }
 const {frond,canopy}=plantMaterials()
 let shell,glass,led,crowd,print,fronds,tips
 function begin(){
  shell=new Batch();glass=new Batch();led=new Batch()
  crowd=new Batch(true);print=new Batch(true);fronds=new Batch(true);tips=new Batch(true)
 }
 function seal(name){
  shell.finish(scene,shellMat,name)
  glass.finish(scene,glassMat,name+' / glazing',false)
  led.finish(scene,ledMat,name+' / lights',false)
  print.finish(scene,inkMat,name+' / graphics',false)
  crowd.finish(scene,crowdMat,name+' / spectators',false)
  fronds.finish(scene,frond,name+' / trees',false)
  tips.finish(scene,canopy,name+' / garden',false)
 }
 // Indexed colour and UV ranges, preserving atlas gutters for distant mips.
 function panel(batch,p,q,r,s,c,u0,v0,u1,v1){
  const i=batch.push(p,c,u0,v0)
  batch.push(q,c,u1,v0);batch.push(r,c,u1,v1);batch.push(s,c,u0,v1)
  batch.i.push(i,i+1,i+2,i,i+2,i+3)
 }
 function sign(p,q,h,row,start=.002,end=.998){
  panel(print,p,q,plus(q,0,h,0),plus(p,0,h,0),0xffffff,start,1-(row+.982)/8,end,1-(row+.018)/8)
 }
 // Follow the curve of a seawall so the centres of long panels remain clear.
 function marquee(at,h,row){
  for(let i=0;i<4;i++)sign(at(i/4),at((i+1)/4),h,row,.002+.249*i,.002+.249*(i+1))
 }
 function people(p,q,h,shade=1){
  const u=Math.floor(rand()*8)/8,v=Math.floor(rand()*8)/8
  panel(crowd,p,q,plus(q,0,h,0),plus(p,0,h,0),tint(0xffffff,shade),u+.002,v+.002,u+.123,v+.123)
 }
 // Smooth shared normals along a swept surface and sharp joints at the seams.
 function skin(batch,fn,n,m,col){
  const k=batch.v.length/3
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
   const t=i/n,u=j/m,p=fn(t,u)
   batch.push(p,typeof col==='function'?col(t,u):col)
   if(i&&j){
    const a=k+(i-1)*(m+1)+j-1,b=a+m+1
    batch.i.push(a,b,a+1,a+1,b,b+1)
   }
  }
 }
 function sweep(fn,n,m,d,top,edge=ice,under=slate){
  skin(shell,fn,n,m,top)
  skin(shell,(t,u)=>plus(fn(t,u),0,-d,0),n,m,under)
  for(const v of [0,1]){
   skin(shell,(t,u)=>plus(fn(t,v),0,-u*d,0),n,1,edge)
   skin(shell,(t,u)=>plus(fn(v,t),0,-u*d,0),m,1,edge)
  }
 }
 function lamp(p,angle,h=25){
  const f=frame(p,angle)
  shell.rod(p,f(0,h,0),.29,metal,7,.13)
  shell.rod(f(0,h-5,0),f(0,h,3),.12,ice)
  shell.box(f(0,h,1.5),5.6,1.98,.53,navy,angle)
  for(let i=0;i<6;i++)for(let j=0;j<2;j++)led.box(f((i-2.5)*.89,h+j*.88-.43,1.808),.78,.73,.13,0xf9fefb,angle)
 }
 function camera(p,a){
  const f=frame(p,a)
  shell.rod(p,f(0,4,0),.12,slate)
  shell.box(f(0,4,0),.69,.57,1.2,ice,a)
  shell.rod(f(0,4,.52),f(0,4,1.1),.25,navy,9)
  led.box(f(.27,4.31,0),.13,.11,.15,0xff5133,a)
 }
 function balustrade(a,b,h,n=8){
  const A=plus(a,0,h,0),B=plus(b,0,h,0)
  shell.rod(A,B,.058,ice,4)
  shell.rod(plus(a,0,.5*h,0),plus(b,0,.5*h,0),.028,metal,3)
  for(let i=0;i<=n;i++){
   const x=a.map((v,k)=>v+(b[k]-v)*i/n)
   shell.rod(x,plus(x,0,h,0),.042,metal,4)
  }
 }
 const tree=(x,y,z,h)=>palm(shell,fronds,[x,y,z],tau*rand(),h,rand)
 const hedge=p=>shrub(tips,p,2.9,1.66+rand()*1.51,rand,rand()<.27?0x97ba54:0x508747)
 function pier(p){
  const {x,z,length:L,width:w}=p
  shell.box([x,-2,z],w,7,L,slate)
  shell.box([x,1.49,z],w+.12,.16,L+.16,teal)
  shell.box([x,2.06,z],w+.25,1,L+.27,0xc9d9de)
  shell.box([x,2.58,z],w+.34,.17,L+.41,ivory)
  const s=Math.sign(x)
  for(let j=-L*.5+2;j<L*.5;j+=7){
   shell.box([x-s*(w*.5+.18),1.07,z+j],.45,2.73,.87,navy)
   shell.box([x-s*(w*.5+.43),1.81,z+j],.045,.23,.43,metal)
  }
  // Water-facing ends of both promenades, with raised, planted beds.
  for(const side of [-1,1]){
   const z0=z+side*(L*.5-9)
   const size=w*.38
   shell.box([x,2.91,z0],size*2,1,11.5,ice)
   shell.box([x,3.45,z0],size*2-1,.16,10.56,0x658254)
   for(let k=-size+2;k<size-1;k+=2.7)for(const d of [-1,1]){
    hedge([x+k,3.42,z0+d*(2.12+.76*rand())])
   }
   for(let k=-size+4;k<size;k+=10)tree(x+k,3.55,z0,10+rand()*6)
   const end=z+side*(L*.5-.5)
   balustrade([x-w*.5+2,2.69,end],[x+w*.5-2,2.69,end],1.14,14)
   sign([x-side*14.3,1.58,end+side*.79],[x+side*14.3,1.58,end+side*.79],1,4)
  }
  const rear=x+s*(w*.5-6)
  shell.box([rear,2.82,z],6,.51,L-42,0x719867)
  for(let i=-L*.5+24;i<L*.5-23;i+=4){
   hedge([rear,3,z+i])
   if((i+L*.5)%12<4)tree(rear,3,z+i,9+rand()*4)
  }
 }
 begin()
 pier(docks[0])
 // The west grandstand. A continuous wing twists up at midspan, its
 // cantilever supported from the rear to leave every sightline clear.
 const grandZ=13,grandL=364
 const wing=(t,u)=>{
  const a=sin(PI*t),b=sin(t*tau)
  const width=30+22*a
  return [-83+u*width+3*b,22+3.5*a+u*(1.2+7*a*a)+2.9*sin(u*PI)+.95*b,grandZ+(t-.5)*(grandL-33+u*32)]
 }
 sweep(wing,96,12,.99,ivory,ice,(t,u)=>mix(0x345260,0xb9c6c8,.25+.58*u))
 skin(led,(t,u)=>plus(wing(t,1),.035,-.74-.12*u,0),72,1,0xf0ffff)
 // Structural ribs and cable stays, paired with sharp skylight slots.
 for(let j=0;j<=26;j++){
  const t=j/26,foot=wing(t,.055),bg=plus(foot,-3,-foot[1]+2,1)
  shell.rod(bg,plus(foot,1,7,0),.66,ice,7,.28)
  shell.rod(plus(bg,0,5,0),plus(wing(t,.48),0,-1,0),.36,metal,6,.24)
  shell.rod(plus(foot,1,7,0),wing(t,.78),.105,metal,5,.052)
  skin(shell,(u,v)=>plus(wing(t,.97*u),0,-1-(1-u)*.64,-.18+.36*v),13,1,slate)
  skin(shell,(u,v)=>plus(wing(t,.97*u),0,-1-(1-u)*.64*v,.18),13,1,ice)
  if(j%2===0)skin(led,(u,v)=>plus(wing(t,.88*u),0,-1.72+.62*u,v*.17-.09),13,1,0xdbf6ff)
  if(j%2===1)skin(shell,(u,v)=>plus(wing(t,.10+.65*u),0,.08,v*.75),16,1,0xadbdc6)
 }
 shell.box([-71,7.69,grandZ],21.95,10.07,grandL-31,slate)
 glass.box([-72.8,16.61,grandZ],13,6.83,grandL-38,0x36627d)
 shell.box([-72.8,20.02,grandZ],16,.79,grandL-36,ice)
 shell.box([-68,14.56,grandZ],10,.17,grandL-38,metal)
 for(let i=-160;i<=160;i+=5)shell.box([-66,16.49,grandZ+i],.37,6.85,.17,metal)
 for(let section=0;section<18;section++){
  const z=grandZ+(section-8.5)*18.4
  const step=.558,run=1.06
  const hue=section%3===0?0x256b90:0x305275
  for(let r=0;r<19;r++){
   const x=-42.2-run*r,y=4.45+step*r
   shell.box([x,y-.32,z],1.13,.63,18.4,r%2?hue:mix(hue,navy,.42))
   shell.box([x,y-.22,z+8.44],1.1,.55,1.42,metal)
   shell.box([x+.24,y-.12,z+8.44],.58,.34,1.42,ice)
   for(let j=0;j<22;j++){
    if(rand()>.91)continue
    const a=z-8.26+j*.759
    people([x+.16,y-.09,a+.95],[x-.035,y-.09,a-.1],1.31+rand()*.37,1.06-r*.022)
   }
  }
  if(section%2===0){
   balustrade([-40.8,4.16,z+9.2],[-61.2,14.58,z+9.2],1.05,5)
   if(section%4===0)camera([-36.45,2.71,z],PI*.48)
  }
  shell.box([-41.35,3.81,z],1.36,2.5,18.44,ice)
  sign([-40.57,3.42,z+9.12],[-40.57,3.42,z-9.12],1.37,[1,7,2,7][section%4])
  if(section%3===0)shell.box([-40.39,4.16,z+8.62],.24,1.43,1.1,mint)
 }
 for(const z of [-149,-71,12,95,176])lamp([-83,2.58,z],PI*.5,38)
 seal('White Bay / west stand')
 begin()
 // An asymmetric double bow carries a glazed skywalk. Both arch soffits
 // are swept as continuous ribbons with a tapered hollow at the crown.
 const bz=-33
 const span=(t,u)=>[(t-.5)*119,15.7+.48*sin(PI*t),bz+(u-.5)*11]
 sweep(span,32,1,1.36,ice,ivory,slate)
 sweep((t,u)=>plus(span(t,u),0,5.1,0),32,1,.61,metal,ice)
 for(const s of [-1,1]){
  const ribbon=(t,u)=>{
   const a=sin(t*PI)
   return [(t-.5)*101,2.5+45*a+u*(2.8+1.9*cos(t*PI)),bz+s*(5.9+7.1*a)+10*(t-.5)+u*s*2]
  }
  sweep(ribbon,88,2,1.95,ivory,ice,metal)
  skin(led,(t,u)=>plus(ribbon(t,.18),0,-1.85-u*.13,s*.06),60,1,0xebffff)
  const front=(t,y)=>plus(span(t,s===1?1:0),0,y,s*.1)
  skin(glass,(t,u)=>front(t,u*4.92),30,1,0x386580)
  for(let i=0;i<=40;i++){
   const t=i/40
   shell.rod(plus(front(t,0),0,0,s*.12),plus(front(t,4.65),0,0,s*.12),.118,metal,4)
   if(i%2===0&&i>=6&&i<=34&&abs(i-20)>5){
    const k=(t-.5)*.982+.5
    shell.rod(front(t,4.72),ribbon(k,.05),.097,metal,4)
    shell.rod(front(t,4.72),ribbon(k+(i<20?.043:-.043),.05),.061,ice,4)
   }
  }
  shell.box([0,18,bz+s*5.88],37,6.72,.57,ivory)
  shell.box([0,18,bz+s*6.2],36.58,6.15,.45,navy)
  sign([-17.82*s,16.39,bz+s*6.56],[17.82*s,16.39,bz+s*6.56],3.11,0)
  for(const dir of [-1,1])led.box([17.61*dir,18,bz+s*6.59],.21,2.8,.11,mint)
  for(const side of [-1,1])for(let j=0;j<5;j++){
   led.box([side*(21+j*1.65),15.23,bz+s*5.73],1.04,.37,.14,0xfaffff)
  }
 }
 for(const x of [-41.7,41.7]){
  shell.rod([x,1,bz], [x,15,bz],1.71,ice,8,2.2)
  shell.rod([x,5,bz], [x*.72,15,bz],.82,metal,7,1.21)
 }
 // Suspended camera trolley running across the start sector.
 const rig=frame([-13,14,152],0)
 for(const x of [-38,38]){
  shell.rod([x,3,152],[x,17,152],.51,ice,7,.29)
  for(const z of [-1,1])shell.rod(rig(0,0,z),[x,17,152],.046,metal,4)
 }
 shell.box(rig(0,0,0),1.18,.78,2.16,navy)
 shell.rod(rig(0,0,0),rig(0,-1.17,0),.24,navy)
 shell.rod(rig(0,-1.2,-.48),rig(0,-1.2,.62),.46,ivory,12)
 shell.rod(rig(0,-1.2,.55),rig(0,-1.2,.84),.33,navy,12)
 seal('White Bay / sky gallery')
 begin()
 pier(docks[1])
 // Pit boxes behind the floating docks; high-gloss garage doors sit inset
 // below a four-level, unbroken balcony wrapping the hospitality suites.
 // Spare craft cradled in the pit boxes. All hulls share the pit draw call.
 function parked(z,color){
  const f=frame([31.9,1.34,z],-.44)
  const chine=(t,u)=>f((1.85-3.5*t),.43+.18*(1-t)**5,(u-.5)*(1.23-.25*t**3-1.09*(1-t)**4))
  skin(shell,chine,15,1,navy)
  for(const side of [0,1]){
   const p=(t,u)=>{
    const offset=(.5-side)*u*.49
    return plus(chine(t,side),offset*sin(-.44),.07-.52*u,offset*cos(-.44))
   }
   skin(shell,(t,u)=>p(t,-.11-.36*u),14,1,color)
   skin(shell,(t,u)=>p(t,u),14,1,navy)
   shell.rod(f(.38,.55,0),f(.19,1.4,(side-.5)*.46),.078,metal)
  }
  shell.rod(f(.23,1.34,-.5),f(.23,1.34,.5),.052,navy)
  shell.rod(f(.24,.75,0),f(1.58,.54,0),.42,color,9,.16)
  shell.rod(f(-1.27,.71,0),f(.27,.85,0),.28,navy,9,.22)
  shell.box(f(0,.06,0),3.5,.27,.76,slate,-.44)
 }
 shell.box([32,.37,122],8,.94,83,slate)
 shell.box([32,.93,122],8.15,.32,83.14,metal)
 sign([27.87,.55,81],[27.87,.55,122],.56,4)
 sign([27.87,.55,122],[27.87,.55,163],.56,4)
 for(let i=0;i<8;i++){
  const z=87+i*10.2
  if(i!==3&&i!==6)parked(z+.32,[teal,ice,0xe78249,navy][i%4])
  shell.box([27.83,.74,z+2.6],.32,1.12,.52,navy)
  shell.box([28.63,1.2,z+2.6],.54,.28,.44,metal)
  shell.box([32,1.18,z],7.99,.21,1.11,ivory)
  shell.box([32,1.12,z+4.34],7.99,.09,.21,mint)
  shell.box([39,4.52,z],5.43,4.28,.59,metal)
  shell.box([41.42,4.36,z+5.1],.64,4.09,9.36,navy)
  for(let j=0;j<4;j++)shell.box([40.98,3.11+j*.74,z+5.1],.36,.16,8.88,slate)
  led.box([40.76,6.21,z+5.1],.21,.12,7.76,0xe8f1ff)
 }
 glass.box([55,4.59,126.5],26,4.49,85,0x1f3648)
 shell.box([39,4.61,168.6],5.43,4.28,.59,metal)
 for(let j=0;j<8;j++)shell.box([42.7+j*3.55,4.67,169.12],.43,4.23,.51,metal)
 sign([35.98,6.55,87],[35.98,6.55,168.6],1.9,6)
 sign([35.98,8.52,85],[35.98,8.52,124],1.97,3)
 sign([35.98,8.52,124],[35.98,8.52,168],1.97,2)
 shell.box([49,8.35,126],25.74,3.87,84.5,ivory)
 for(const [z,L,n] of [[-113,92,2],[53,237,3]]){
  const h=z>0?10.23:2.56
  if(z>0){
   glass.box([55,6,12],28,8,147,0x375771)
   for(let j=0;j<31;j++)shell.box([40,6,-60+j*4.76],.62,8,.5,metal)
   shell.box([48,9.81,10],21,1.12,149,ivory)
  }
  for(let i=0;i<n;i++){
   const y=h+i*4.92,w=28+i*.9
   const c=56-i*.88
   glass.box([c,y+2.28,z],w,4.54,L,0x346079)
   for(let j=0;j<=Math.floor(L/3.45);j++){
    shell.box([c-w*.5-.06,y+2.28,z-.5*L+j*3.45],.25,4.53,.14,metal)
   }
   shell.box([c-1.45,y+4.19,z],w+4.47,.43,L+1.4,ice)
   shell.box([c-1.71,y+.06,z],w+5.9,.52,L+2,ivory)
   balustrade([c-w*.5-4.48,y+.31,z-L*.5],[c-w*.5-4.48,y+.31,z+L*.5],1.14,Math.floor(L/3))
   for(let j=0;j<L;j++){
    if(rand()<.64)continue
    const x=c-w*.5-3.36,a=z-L*.5+j
    people([x,y+.35,a],[x,y+.35,a+1.3],1.96,.85)
   }
  }
  const roof=(t,u)=>[38+38*u-12*sin(PI*t)*(1-u),h+n*4.92+1.67*sin(t*PI)+3.8*(1-u)**3*sin(t*PI),z+(t-.5)*(L+6)]
  sweep(roof,44,9,.91,ivory,ice,0x627683)
  skin(shell,(t,u)=>plus(roof(t,.27+.25*u),0,.084,0),44,4,0x93a8b5)
  for(let j=0;j<30;j++){
   const t=j/29
   skin(shell,(u,v)=>plus(roof(t,.21+.36*u),0,.14,.34*v),7,1,ice)
   if(j%2===0)skin(led,(u,v)=>plus(roof(t,.01+.41*u),0,-1,.24*v),7,1,0xd3ebf7)
  }
  for(let j=0;j<15;j++)shell.rod(plus(roof(j/14,0),0,-.84,0),[53,h+n*4.92-.57,z+(j/14-.5)*L],.19,slate,5)
 }
 // Oval race-control mast and glazed observation floors.
 const cx=53,cz=-115
 function drum(x,z,y,rx,rz,h,c,b=shell,rake=0){
  skin(b,(t,u)=>[x+(rx+rake*u)*cos(t*tau),y+h*u,z+(rz+rake*u)*sin(t*tau)],64,1,c)
  skin(b,(t,u)=>[x+(rx+rake)*cos(t*tau)*u,y+h,z+(rz+rake)*sin(t*tau)*u],64,1,c)
  if(y>3.5&&b===shell)skin(b,(t,u)=>[x+rx*cos(t*tau)*u,y,z+rz*sin(t*tau)*u],64,1,metal)
 }
 drum(cx,cz,3,9,11,51,ice,shell,-3)
 for(let i=0;i<24;i++){
  const a=tau*i/24
  shell.rod([cx+8.2*cos(a),16.5,cz+10.2*sin(a)],[cx+11*cos(a),29.2,cz+13*sin(a)],.27,metal,6,.45)
 }
 drum(cx,cz,31,12,15,12,metal,glass,2.8)
 for(let k=0;k<5;k++){
  const y=29+5.22*k,extra=k===4?1.1:k*.78
  drum(cx,cz,y,14+extra,17+extra,4.82,0x2c526d,glass,.39)
  drum(cx,cz,y-.4,16+extra,19+extra,1.05,ivory)
  for(let j=0;j<26;j++){
   const x=cos(j*tau/26),z=sin(j*tau/26)
   shell.rod([cx+(14+extra)*x,y,cz+(17+extra)*z],[cx+(14.58+extra)*x,y+5.22,cz+(17.58+extra)*z],.128,metal,4)
  }
 }
 drum(cx,cz,54.61,17.74,20.45,1.63,ivory)
 drum(cx,cz,56.21,12,13,.36,navy)
 for(const a of [0,1,2])shell.rod([cx+a*2,56,cz],[cx+a*2,68-a*3,cz],.29,metal,6,.13)
 camera([36.85,2.74,-79],-1.9)
 camera([36.85,2.74,62],-1.76)
 seal('White Bay / race control')
 // The public paddock and satellite stands sit on low circular caissons.
 // Shared geometry follows each seawall, including the technical hairpins.
 function terrace(p,index){
  const {x,z,r}=p
  drum(x,z,-5,r,r,6.25,slate)
  drum(x,z,1.15,r+.13,r+.13,.25,teal)
  drum(x,z,1.43,r+.29,r+.29,1.21,0xcedce1,shell,-.26)
  drum(x,z,2.67,r+.19,r+.19,.24,ivory)
  drum(x,z,2.94,r-5,r-5,.46,0x61915d)
  const angle=[2.85,.74,2.33,-.85][index]
  const edge=(a,d,y)=>[x+sin(a)*(r-d),y,z+cos(a)*(r-d)]
  for(let i=0;i<40;i++){
   const a=i*tau/40,b=a+.14
   shell.box(edge(a,-.25,.61),1.16,2.63,.76,navy,a)
   if(i%5===2)camera(edge(a,1.96,2.89),a)
   if(cos(a-angle)<-.51){
    const q=edge(a,7.05,3.34)
    if(i%2===0)tree(...q,6+7*rand())
    for(let n=0;n<4;n++)hedge(edge(a+.037*n,6+rand()*3,3.35))
   }
   if(i%2)sign(edge(a,-.58,1.54),edge(b,-.58,1.54),.96,index%2?7:4)
  }
  const deck=(t,d,h)=>edge(angle+(t-.5)*3.84,d,h)
  for(let j=0;j<2;j++){
   const y=3.38+j*4.66
   drum(x,z,y,r*.52,r*.52,4.08,0x395872,glass,1.13)
   drum(x,z,y+4.11,r*.59,r*.59,.65,ice)
   for(let i=0;i<31;i++){
    const a=i*tau/31
    shell.rod(edge(a,r*.47,y),edge(a,r*.47-1.15,y+4.11),.21,ice,5)
   }
  }
  const rows=index===3?8:13
  const seats=Math.floor((r-11)*3.84/.83)
  for(let j=0;j<rows;j++){
   const y=4.61+j*.661
   skin(shell,(t,u)=>deck(t,6.15+j+u,y),60,1,0x274768)
   skin(shell,(t,u)=>deck(t,6.1+j,y-.78*u),60,1,slate)
   for(let i=0;i<seats;i++){
    if(i%19<2||rand()>.94)continue
    people(deck(i/seats,6.42+j,y-.05),deck((i+1.24)/seats,6.42+j,y-.05),1.36+.3*rand(),.95)
   }
  }
  skin(shell,(t,u)=>deck(t,6,2.96+1.85*u),60,1,ivory)
  for(let i=0;i<8;i++)marquee(t=>deck((i+.01+.98*t)/8,5.6,3.22),1.36,i%2?4:7)
  const roof=(t,u)=>deck(t,28-(22+4.5*sin(PI*t))*u,15.16+u*1.47+2.9*sin(PI*u*.82)+2.7*sin(PI*t))
  sweep(roof,64,9,.89,ivory,ice,metal)
  for(let i=0;i<=16;i++){
   const t=i/16
   shell.rod(deck(t,22,3),plus(roof(t,.1),0,1,0),.49,ice,6,.3)
   shell.rod(deck(t,23,7.4),plus(roof(t,.66),0,-.74,0),.25,metal)
  }
  for(const t of [.14,.87])lamp(deck(t,18,3.4),angle+(t-.5)*3.84,25)
 }
 for(let i=0;i<4;i++){
  begin()
  const p=islands[i]
  terrace(p,i)
  const {x,z}=p
  if(i===0||i===2){
   // Thin stainless ribs forming two off-axis open shells.
   for(const s of [-1,1]){
    const sail=(t,u)=>{
     const a=t*PI*.58,w=22*(1-t)+2
     return [x+s*(4+18*cos(a)),12+33*sin(a)+u*4,z+(u-.5)*w+7*s*t]
    }
    sweep(sail,36,2,1.08,ivory,metal,slate)
    for(let j=0;j<=8;j++)shell.rod(sail(.02,j/8),sail(.97,j/8),.14,metal)
   }
  }else if(i===1){
   drum(x,z,12.8,13,13,2,ice)
   drum(x,z,14.74,12.6,12.6,3.68,0x39587b,glass)
   // The orbital beacon is open to the sky, visible from both directions.
   for(const s of [-1,1]){
    const hoop=(t,u)=>{
     const a=t*tau,w=21+2.3*u
     return [x+w*cos(a),38+w*sin(a),z+s*3+7*cos(a)]
    }
    sweep(hoop,88,1,2.11,ivory,metal,ice)
    skin(led,(t,u)=>plus(hoop(t,u*.23),0,-1.16,s*.12),88,1,0x4cd7de)
   }
   drum(x,z,18.24,14.35,14.35,1.15,ivory)
  }
  seal('White Bay / pavilion '+i)
 }
 // The outer bay is deliberately open; clubhouses sit well back from the course.
 // The tall tapered observation spire marks the far end of the first sweep.
 // Stacked observation decks sit between three curved structural fins.
 function spire(x,z){
  const y=9
  drum(x,z,3.36,20,20,7,0x29546b,glass)
  drum(x,z,10.32,22,22,.96,ivory)
  drum(x,z,y,8,8,53,0x315771,glass,-2)
  for(let k=0;k<3;k++){
   const a=tau*k/3-.7
   const h=65+k*8
   const p=(t,u)=>{
    const d=5+19*(1-t)**2
    const f=frame([x,y+h*t,z],a+.55*t)
    return f((u-.5)*(9-6*t),4*u,d+1.3*cos(u*PI))
   }
   sweep(p,26,4,2,ivory,ice,metal)
   skin(led,(t,u)=>plus(p(t,.02),.06*sin(a),-1.16-u*.35,.06*cos(a)),26,1,mint)
   for(let i=0;i<9;i++)shell.rod(p(i*.067,0),p(i*.067,1),.089,metal,4)
  }
  for(let j=0;j<3;j++){
   const r=11+j*.93
   drum(x,z,46+4.98*j,r,r,4.96,0x335c75,glass,.84)
   drum(x,z,46+4.98*j,r+1,r+1,.67,ivory)
  }
  drum(x,z,60.5,15,15,1.21,ivory)
 }
 // Shade cloth curves between paired masts at the yacht club and rowing centre.
 function sails(x,z,a,r){
  const f=frame([x,3.32,z],a)
  glass.box(f(0,3.15,0),r*.83,6.62,r*.53,0x275269,a)
  shell.box(f(0,6.45,0),r*.92,.94,r*.59,ivory,a)
  for(let j=-4;j<=4;j++)for(const s of [-1,1]){
   shell.box(f(j*r*.098,3.25,s*r*.272),.38,6.5,.37,metal,a)
  }
  for(let j=-1;j<=1;j++){
   const sheet=(t,u)=>f((j+t-.5)*r*.37,
    8.81+2.5*sin(t*PI)+9*(u+t-2*t*u)+(j===0?2:0),r*.82*(u-.5))
   sweep(sheet,12,12,.36,ivory,ice,0x8b9fbc)
   for(const k of [0,1]){
    const tip=sheet(k,1-k)
    const base=f((j+k-.5)*r*.364,0,r*.72*(.5-k))
    shell.rod(base,plus(tip,0,2,0),.41,ivory,7,.19)
    shell.rod(plus(tip,0,2,0),sheet(1-k,1-k),.076,metal)
    shell.rod(plus(tip,0,2,0),sheet(k,k),.076,metal)
   }
  }
 }
 for(const [j,sector] of [[6,7,12,13],[4,8,9],[5,11],[10]].entries()){
  begin()
  for(const i of sector){
   const {x,z,r}=islands[i]
   drum(x,z,-5,r,r,7.3,slate)
   drum(x,z,1.62,r+.35,r+.35,.84,0xbacecd)
   drum(x,z,2.42,r+.47,r+.47,.53,ivory)
   drum(x,z,2.87,r-6,r-6,.5,0x79a463)
   const n=1+(i%4),a=(i-6)*.52
   const edge=(b,d,y)=>[x+sin(b)*(r-d),y,z+cos(b)*(r-d)]
   for(let k=0;k<16;k++){
    const b=k*tau/16
    const p=edge(b,-.25,.66)
    shell.box(p,.76,2.8,1.08,navy,b)
    if(k%3===1)marquee(t=>edge(b+.017+.351*t,-.69,1.69),.95,k%2?2:4)
    tree(...edge(b+rand()*.23,10+rand()*5.5,3.28),7+rand()*10)
    for(let h=0;h<6;h++)hedge(edge(b+tau*h/96,7+rand()*3,3.36))
    if(k%4===0)camera(edge(b,2.2,2.91),b)
    balustrade(edge(b,1,2.9),edge(b+tau/16,1,2.9),.98,3)
   }
   if(i===10){spire(x,z);continue}
   if(i===8||i===11||i===6){sails(x,z,a,r);continue}
   for(let level=0;level<n;level++){
    const y=3.32+level*4.87
    const c=[x+cos(level*2.2)*5,y+2.3,z+sin(level*2.2)*4]
    glass.box(c,r*.76,4.84,r*.52,0x497188,a)
    shell.box(plus(c,0,2.21,0),r*.94,.71,r*.66,ivory,a)
    for(const s of [-1,1])for(let k=0;k<10;k++){
     shell.box(frame(c,a)((k-4.5)*r*.08,0,s*r*.261),.26,4.89,.43,ice,a)
    }
   }
  }
  seal('White Bay / clubhouse '+j)
 }
 begin()
 // A second, low-profile observation gallery bridges the technical esses.
 const footA=[347,-243],footB=[477,-83]
 const spanAngle=Math.atan2(footB[0]-footA[0],footB[1]-footA[1])
 const walk=(t,u)=>{
  const middle=[footA[0]+(footB[0]-footA[0])*t,14.5+2.7*sin(t*PI),footA[1]+(footB[1]-footA[1])*t]
  return frame(middle,spanAngle)((u-.5)*10+11*sin(t*PI),0,0)
 }
 sweep(walk,60,3,1.56,ice,ivory,slate)
 sweep((t,u)=>plus(walk(t,u),0,4.56+1.55*sin(2*PI*t+u),0),60,6,.71,ice,ivory,metal)
 for(const u of [0,1]){
  skin(glass,(t,y)=>plus(walk(t,u),0,y*(4.43+1.55*sin(2*PI*t+u)),0),60,1,0x316885)
  for(let j=0;j<=32;j++){
   const t=j/32
   shell.rod(walk(t,u),plus(walk(t,u),0,4.46+1.55*sin(2*PI*t+u),0),.12,ice)
  }
 }
 for(const k of [.08,.92]){
  const tip=plus(walk(k,.5),0,24,0)
  shell.rod(plus(walk(k,.5),0,-11.5,0),tip,1.44,ice,8,.58)
  for(let j=0;j<8;j++)for(const u of [0,1])shell.rod(tip,walk(k+(.5-k)*(.2+j*.105),u),.08,metal,4)
 }
 seal('White Bay / east gallery')

 // Real, player-specific standings. Redraw only on overtakes and full seconds.
 begin()
 const board=document.createElement('canvas'),ctx=board.getContext('2d')
 board.width=960;board.height=384
 const texture=new T.CanvasTexture(board)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const matrix=new Batch(true)
 function screen(x,z,y,a,w){
  const f=frame([x,y,z],a),h=w*.4
  shell.box(f(0,0,-.62),w+.92,h+.97,1.15,navy,a)
  shell.box(f(0,.08,-1.35),w+1.01,h+.98,.54,ice,a)
  panel(matrix,f(-w/2,-h/2,.14),f(w/2,-h/2,.14),f(w/2,h/2,.14),f(-w/2,h/2,.14),0xffffff,0,0,1,1)
  for(const s of [-1,1]){
   shell.rod(f(s*w*.3,0,-1.31),f(s*w*.3,-y+2.61,-4.27),.52,metal)
   shell.rod(f(s*w*.3,-h*.5,-1.53),f(s*w*.3,-y+2.61,-3.5),.41,ice)
  }
 }
 screen(-34.3,90,13,1.16,24)
 screen(32.45,51,15.95,-1.21,23)
 screen(-35.33,-127,13,2.05,20)
 matrix.finish(scene,new T.MeshBasicMaterial({...detail,map:texture}),'White Bay / live timing',false)
 seal('White Bay / monitors')
 let last='',next=0
 return function update(t,boats,phase,elapsed=0,drivers=[]){
  wave.value=t
  if(last&&t<next&&next-t<.12)return
  next=t+.10
  const racing=boats?.length>1&&phase!=='menu'&&boats.every(b=>Number.isInteger(b.passed))
  const field=racing?boats.slice().sort((a,b)=>rank(b)-rank(a)||a.id-b.id):[]
  const key=racing?field.map(b=>b.id).join('')+'/'+Math.floor(elapsed):'title'
  if(last===key)return
  last=key
  ctx.fillStyle='#061b31';ctx.fillRect(0,0,960,384)
  ctx.fillStyle='#15e6c9';ctx.fillRect(22,23,9,52)
  ctx.fillStyle='white';ctx.font='bold italic 50px Bahnschrift,Arial'
  ctx.fillText('WAKE',54,66)
  ctx.fillStyle='#abceda';ctx.font='36px Bahnschrift,Arial'
  ctx.fillText(racing?'LIVE   /   TIMING':'W H I T E    B A Y',273,62)
  ctx.fillStyle='#51e5ed'
  ctx.fillText(racing?Math.floor(elapsed/60)+':'+String(Math.floor(elapsed%60)).padStart(2,'0'):'GP',780,62)
  if(!racing){
   ctx.fillStyle='white';ctx.font='bold italic 122px Bahnschrift,Arial'
   ctx.fillText('GRAND PRIX',59,236,850)
   ctx.fillStyle='#15e6c9';ctx.fillRect(60,283,838,8)
   ctx.fillStyle='white';ctx.font='bold 29px Bahnschrift,Arial'
   ctx.fillText('W H I T E   B A Y      /      I N T E R N A T I O N A L',65,346)
  }
  for(const [i,b] of field.entries()){
   const pilot=drivers[b.id],x=27+(i>3?464:0),y=146+(i%4)*68
   ctx.fillStyle=b.id?'#16344c':'#d8ff46'
   ctx.fillRect(x,y-44,442,59)
   ctx.fillStyle=b.id?'white':'#102337';ctx.font='bold 42px Bahnschrift,Arial'
   ctx.fillText('P'+(i+1),x+17,y)
   ctx.fillText(b.id?(pilot?.name||'RIDER'):'YOU',x+221,y,196)
   ctx.fillStyle=pilot?.color||'#50dbea';ctx.fillRect(x+94,y-44,99,59)
   ctx.fillStyle='#061b31';ctx.fillText(pilot?.num??String(b.id+1),x+116,y,70)
  }
  texture.needsUpdate=true
 }
}
