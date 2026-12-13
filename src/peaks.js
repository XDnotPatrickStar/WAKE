// Spire Canyon. The rock's footprint is the same disc used for shoals and contact.
// Erosion stations run up each cliff. Finer bedding and rain streaks are shaded
// in world space so the same stratum continues around ridges and across arches.
import * as T from 'three'
const {PI,cos,sin,max,min,abs,hypot}=Math
const tau=2*PI
let field
function sandstone(granite) {
  const grain=new T.DataTexture(field??=granite(),256,256)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.generateMipmaps=true
  grain.minFilter=T.LinearMipmapLinearFilter
  grain.magFilter=T.LinearFilter
  grain.needsUpdate=true
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  mat.addEventListener('dispose',()=>grain.dispose())
  mat.onBeforeCompile=s=>{
    s.uniforms.rockNoise={value:grain}
    const decl='varying vec3 cliffW, cliffN;\n'
    s.vertexShader=decl+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n cliffW=position; cliffN=normal;')
    s.fragmentShader=decl+'uniform sampler2D rockNoise;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 n=normalize(cliffN); n*=n;
      vec3 p=cliffW*vec3(.043,.056,.043);
      vec3 sand = texture2D(rockNoise,p.yz).rgb*n.x + texture2D(rockNoise,p.xz).rgb*n.y + texture2D(rockNoise,p.xy).rgb*n.z;
      vec2 cliff=vec2(dot(cliffW.xz,vec2(.013,.019)),cliffW.y*.005);
      vec3 channels=texture2D(rockNoise,cliff+vec2(sand.r*.012,sand.b*.007)).rgb;
      float bed=cliffW.y + 2.6*sin(dot(cliffW.xz,vec2(.015,.026))) + (sand.r-.5)*.93 + (channels.b-.5)*.77;
      float h=bed*.12+sin(bed*.79)*.16;
      float ledge=smoothstep(.45,.59,sin(h))*(1.-smoothstep(.75,1.,sin(h)));
      float clay=smoothstep(-.32,.07,cos(h*2.2));
      float vein=smoothstep(.62,.90,sin(1.5*bed+channels.b*8.));
      float iron=smoothstep(.19,.65,channels.r);
      // Wind and runoff cut across sediment. Blend sharp faults with
      // granular detail, using derivatives to roll off distant fissures.
      vec2 rockUV=vec2((cliffW.x*.83+cliffW.z*.66),cliffW.y);
      vec3 fleck=texture2D(rockNoise,rockUV*.177).rgb;
      vec3 crack=texture2D(rockNoise,rockUV*vec2(.033,.014)+sand.rb*.025).rgb;
      vec3 grit=texture2D(rockNoise,(cliffW.zy-cliffW.xy*vec2(.78,.13))*.62).rgb;
      float seam=abs(fract(.49+bed*.26+(crack.r-.5)*.44+fleck.r*.18)-.5);
      float seam2=abs(fract(.49+bed*1.64+sin(rockUV.x*.45+bed*.31)*.56)-.5);
      float notch=(1.-smoothstep(.004,.06,seam))+.32*(1.-smoothstep(.005,.14,seam2));
      float fissure=1.-smoothstep(.006,.038,abs(crack.b-.43+.048*(fleck.r-.5)));
      float nearRock=1.-smoothstep(.07,.61,length(fwidth(cliffW)));
      float damage=nearRock*(.41*notch+.52*fissure*smoothstep(.48,.76,channels.b));
      float relief=(fleck.r-.5)*1.4+(grit.r-.5)*.92+(crack.r-.5)*.88;
      float tooth=(sand.r-.5)*1.48+(sand.g-.5)*.33+(sand.b-.5)*.52+relief-damage;
      vec3 bands = mix(vec3(.72,.57,.59),vec3(1.08,1.12,1.09),iron)
                 * mix(vec3(.89,.80,.80),vec3(1.08,1.22,1.29),clay)
                 * (1.-.16*vein);
      bands+=ledge*vec3(.19,.4,.54);
      float base=smoothstep(2.,4.1,cliffW.y+1.18*sand.b);
      vec3 rim=mix(vec3(.26,.27,.34),vec3(1.24,1.43,1.78),smoothstep(.31,1.47,cliffW.y+.6*sand.b));
      diffuseColor.rgb*=mix(rim,mix(bands,vec3(1.13,1.3,1.53),n.y),base)*max(.115,1.+tooth);
      float rockOffset=(relief*.038-damage*.131+(sand.r-.5)*.47+(sand.b-.5)*.28)*nearRock;
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 u=dFdx(-vViewPosition),v=dFdy(-vViewPosition);
      vec3 bx=cross(v,normal),by=cross(normal,u);
      float jac=dot(u,bx);
      vec3 offsetGradient=dFdx(rockOffset)*bx+dFdy(rockOffset)*by;
      normal=normalize(normal-sign(jac)*offsetGradient/max(.00001,abs(jac)));
    `)
  }
  return mat
}

export function buildPeaks(scene,islands,{Batch,frame,rng,tint,mix,granite}){
  const land=sandstone(granite)
  const matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  // A mesa, the isolated finials along its sides and fallen capstone debris
  // share one indexed buffer. Culling is local to the individual cliff.
  function stack(b,rnd,x,z,r,h,y0,base,shape,n) {
    const block=shape==='talus',butte=shape==='mesa',spire=shape==='tower'
    const upper=.39+.31*rnd()
    const bench=.18+.23*rnd()
    const neck=spire?.24+rnd()*.23:upper
    const lift=rnd()*.21+.56
    const profile=block ? [[0,.91],[.45,1],[.9,.69],[1,.57]] :
      butte ? [[0,.99],[.027,.98],[.034,.95],[.062,1],[.083,.92],[.132,.915],[bench-.026,.83],[bench,.81],
        [bench+.011,.69],[bench+.075,.67],[lift-.11,.61],[lift-.04,.66],[lift,.65],
        [lift+.009,upper*.79],[.86,upper*.77],[.94,upper*.72],[.96,upper*.81],[.99,upper*.8],[1,upper*.74]] :
      [[0,.98],[.13,.89],[bench,.75],[bench+.03,.67],[lift-.068,neck*1.16],
        [lift,neck],[.89,neck*.76],[.91,neck],[.976,neck*1.03],[1,neck*.93]]
    const phase=rnd()*tau,phase2=rnd()*tau
    const lean=(spire?.32:butte?.17:.22)*rnd(),dx=lean*cos(phase),dz=lean*sin(phase)
    const grooves=Array.from({length:n},()=>rnd())
    const count=b.v.length/3
    const cap=mix(base,0xffca86,block?.16:.56)
    for(let k=0;k<profile.length;k++){
      const [v,scale]=profile[k]
      const sunlit=k>=profile.length-2
      const shadow=k>0&&k<profile.length-1&&profile[k+1][1]>scale*1.08
      const color=sunlit?cap:shadow?tint(base,.65):base
      for(let j=0;j<n;j++){
        const a=tau*j/n+phase2
        const g=grooves[j]
        const erosion=1+(g-.55)*.31+.15*cos(4*a+phase)+.08*cos(a*2+phase2)+.07*sin(a*3+v*6)
        const f=v<.05&&!block?1.006+(g-.5)*.053:min(1.018,scale*(erosion+(rnd()-.5)*.09))
        const y=y0+h*v*(1+.028*sin(a*3+phase)+.017*cos(a*7+phase2)+.023*sin(a*2+phase2))
        const index=b.push([x+r*(sin(a)*f+v*dx),y,z+r*(cos(a)*f+v*dz)],tint(color,(.57+.56*g)*(.87+.22*rnd())))
        if(k){
          const other=j===n-1?index-j:index+1
          b.i.push(index-n,other-n,index,index,other-n,other)
        }
      }
    }
    const top=b.push([x+r*dx,y0+h*1.023,z+r*dz],cap)
    const ring=count+(profile.length-1)*n
    for(let j=0;j<n;j++)b.i.push(ring+j,ring+(j+1)%n,top)
  }

  // Cleavage arches connect pairs of actual collision pillars. Clearance at
  // the lowest point of the middle 38 m exceeds the chase-camera height.
  function arch(a,b) {
    const {x,z}=a,dx=b.x-x,dz=b.z-z,len=hypot(dx,dz)
    const ridge=new Batch()
    const point=frame([x,0,z],-Math.atan2(dz,dx))
    const rnd=rng(a.seed)
    const n=15,segments=36
    for(let i=0;i<=segments;i++){
      const u=i/segments,t=Math.sin(PI*u)**.63
      const top=32+4.2*t+1.2*sin(u*17)+.7*sin(u*30)
      const bottom=5+19*t+1.8*cos(u*11)
      for(let j=0;j<n;j++){
        const a=tau*j/n,w=1+.05*sin(a*5)+.06*cos(a*9)+.09*rnd()
        const y=(top+bottom)*.5+(top-bottom)*.5*cos(a)*w
        const p=point(u*len,y,sin(a)*(12-6*t)*w+1.7*sin(u*8))
        const k=ridge.push(p,tint(0xd06d3f,(.82+.27*rnd())*(1+.5*cos(a))))
        if(i){
          const q=j===n-1?k-j:k+1
          ridge.i.push(k-n,q-n,k,k,q-n,q)
        }
      }
    }
    ridge.finish(scene,land,'Sandstone bridge')
  }

  const green=new Batch()
  function plant(x,y,z,size,rnd) {
    const stem=[x,y-.28*size,z],top=[x,y+size,z]
    const shade=mix(0x345435,0x849441,rnd())
    if(rnd()<.23){
      // Ribbed saguaro and upturned arms.
      green.rod(stem,top,.069*size,shade,6,.059*size)
      for(let s of [-1,1]){
        const a=rnd()*PI,foot=y+size*(.24+rnd()*.26)
        const knee=[x+size*s*.18*sin(a),foot+.058*size,z+size*s*.18*cos(a)]
        green.rod([x,foot,z],knee,size*.048,shade,5)
        green.rod(knee,[knee[0],foot+size*(.16+.32*rnd()),knee[2]],.051*size,shade,5,.045*size)
      }
    }else{
      for(let k=0;k<10;k++){
        const a=k*2.4,d=(.11+.23*rnd())*size
        green.face(stem,[x+d*sin(a),y+d*(.5+rnd()),z+d*cos(a)],
          [x+.067*size*cos(a),y,z-.067*size*sin(a)],null,tint(shade,1+rnd()))
      }
    }
  }
  for(const [index,o] of islands.entries()){
    const {x,z,r,h}=o
    const b=new Batch(),rnd=rng(o.seed),remote=r>110||h>180
    const base=mix(0xb45631,0xf29d5c,rnd()*.83)
    stack(b,rnd,x,z,r,h+6,-6,base,r>32?'mesa':'tower',remote?17:r>32?37:24)
    for(let i=0;i<(remote?2:r>30?5:2);i++){
      const a=tau*(i+rnd()*.63)/5,spread=r*(.43+rnd()*.25)
      const w=(r-spread)*(.64+.32*rnd())
      stack(b,rnd,x+sin(a)*spread,z+cos(a)*spread,w,h*(.28+rnd()*.65),-3,
        tint(base,.81+.39*rnd()),'tower',remote?9:14)
    }
    if(!remote)for(let k=0;k<r*(index<5?.91:.32);k++){
      const a=tau*rnd(),R=(.89+.08*rnd())*r
      const w=min(r*.19,1.4+rnd()*4.8)
      const height=w*(.63+2.12*rnd())
      const bx=x+R*sin(a),bz=z+R*cos(a)
      stack(b,rnd,bx,bz,w,height+2,-2,tint(base,.72+.46*rnd()),'talus',7)
      if(w>1.6)for(let j=0;j<3;j++)plant(bx+(rnd()-.5)*w*.41,height*.88,bz+(rnd()-.5)*w*.41,1.2+rnd()*3.2,rnd)
    }
    b.finish(scene,land,'Spire '+index,!remote)
  }
  green.finish(scene,matte,'Century plants')
  arch(islands[60],islands[61])
  arch(islands[64],islands[65])

  // The same line crosses the water twice. Cars disappear inside the solid
  // rock at the ends of the railway, then wrap while hidden in the tunnels.
  const bridge=new Batch(),coach=new Batch()
  const rail=0x2e3337,red=0xd33b1e,vermilion=0xfa6128,ivory=0xffefd3
  const level=20,Z=38
  bridge.box([274,level-.77,Z],776,1.5,6,0x353034)
  for(const s of [-1,1]){
    const z=Z+s*2.62
    bridge.box([274,level-.51,z],776,.89,.85,vermilion)
    bridge.box([274,level+.19,Z+s*1.01],776,.39,.25,rail)
    for(const [start,end,count] of [[-65,75,18],[139,258,14],[325,550,28],[550,651,12]]){
      const arc=u=>[start+(end-start)*u,level-14+8.4*sin(PI*u)**.91,z]
      for(let i=0;i<count;i++){
        const p=arc(i/count),q=arc((i+1)/count)
        const r=[p[0],level-1.32,z],t=[q[0],level-1.32,z]
        bridge.rod(p,q,.81,red,6)
        bridge.rod(p,r,.33,red,5)
        bridge.rod(i%2?q:p,i%2?r:t,.31,vermilion,5)
        bridge.rod(p,[p[0],p[1],Z],.32,red,5)
        if(i%3===0)bridge.rod(p,[p[0],level-1.2,Z],.19,red,4)
      }
    }
    // Elevated service walkway and guardrail.
    bridge.box([274,level+.96,z],776,.13,.13,ivory)
    for(let x=-106;x<651;x+=6)bridge.box([x,level+.45,z],.14,1.1,.14,rail)
  }
  for(const x of [-65,75,139,258,325,550,651]){
    bridge.box([x,8,Z],8,24,8,0x65534c)
    for(const y of [8,19])bridge.box([x,y,Z],9.6,1.9,9.6,0x8c7162)
  }
  for(let x=-102;x<651;x+=4)bridge.box([x,level-.51,Z],.58,.92,7.2,0x62382a)
  bridge.finish(scene,matte,'Rio line • twin trestles')

  const brass=0xffab14,glass=0x143345
  for(let k=-1;k<=1;k++){
    const x=k*15.6
    // Rounded observation car. The end coaches narrow to wraparound cabs.
    const section=[[-1.51,.65,rail],[1.51,.65,rail],[1.84,1.08,red],[1.92,1.86,brass],
      [1.92,2.21,ivory],[1.92,2.68,vermilion],[1.9,4.17,glass],[1.71,4.65,brass],
      [1.28,4.89,ivory],[.62,5.02,ivory],[-.62,5.02,ivory],[-1.28,4.89,ivory],
      [-1.71,4.65,brass],[-1.9,4.17,brass],[-1.92,2.68,glass],[-1.92,2.21,vermilion],
      [-1.92,1.86,ivory],[-1.84,1.08,brass],[-1.51,.65,red]]
    const sections=k===0?[[-7.5,1,1],[7.5,1,1]]:[[-7.5,1,1],[4.7,1,1],[6,.96,.92],[7.14,.82,.73],[8,.6,.59],[8.44,.31,.51],[8.61,.01,.47]]
    const toPoint=([u,f,h],[z,y])=>[x+u*(k||1),.64+(y-.64)*h,z*f]
    for(let i=1;i<sections.length;i++)for(let j=1;j<section.length;j++){
      const a=sections[i-1],b=sections[i],c=section[j-1],d=section[j]
      coach.face(toPoint(a,c),toPoint(b,c),toPoint(b,d),toPoint(a,d),d[2])
    }
    coach.box([x,2.44,0],k?9:15.11,3.55,3.41,rail)
    for(let s of [-1,1]){
      for(let i=-3;i<=3;i++){
        if(i*k===3)continue
        const side=x+1.955*i
        coach.box([side,3.43,1.918*s],.13,1.51,.078,ivory)
        coach.box([side-.98,3.94,1.917*s],1.72,.28,.051,0x387994)
      }
      if(k){
        coach.box([x+7.85*k,2.22,1.19*s],.59,.33,.27,0xfffddd,.58*k*s)
        coach.box([x-5.28*k,2.77,1.93*s],1.13,2.98,.052,vermilion)
        coach.box([x-5.28*k,3.41,1.962*s],.72,1.45,.038,glass)
      }
      const axle=x+4.25*s
      coach.box([axle,.86,0],3.24,.81,3.36,rail)
      coach.box([x+2.66*s,5.17,0],3.1,.39,1.9,0x644b3b)
      for(let w of [-1,1])coach.rod([axle+w,.62,-1.8],[axle+w,.62,1.8],.61,0x26272a,12)
    }
  }

  const car=coach.finish(scene,matte,'Canyon Express')
  const convoy=[car,car.clone(),car.clone()]
  scene.add(...convoy.slice(1))
  const drift=[]
  function balloon(x,y,z,scale,accent,trim){
    const b=new Batch()
    const shape=[[3.8,1.87],[6,2.33],[10,4.61],[14,7.42],[17.4,8.42],
      [20,8.3],[22.8,7.31],[24.92,5.31],[26.23,2.67],[26.63,.02]]
    function shell(i,j){
      const [h,r]=shape[j],angle=tau*i/48,w=r*(i%3?1:.953)
      return [w*cos(angle),h,w*sin(angle)]
    }
    for(let i=0;i<48;i++)for(let j=0;j<shape.length-1;j++){
      const stripe=Math.floor(i/3)
      const shade=j===0||j===8?trim:(j===4||j===2)?(stripe%2?ivory:trim):stripe%2?(stripe%4===1?accent:ivory):accent
      b.face(shell(i,j),shell(i,j+1),shell(i+1,j+1),shell(i+1,j),tint(shade,i%3===1?1.14:.84))
    }
    b.box([0,.47,0],1.94,1.27,1.94,0x67372a)
    b.box([0,1,0],2.1,.26,2.1,brass)
    for(let s of [-1,1])for(let t of [-1,1])b.rod([s*.86,1,t*.86],[s*1.3,4,t*1.3],.064,rail,4)
    const m=b.finish(scene,matte,'Balloon')
    m.scale.setScalar(scale)
    drift.push({m,x,y,z})
  }
  balloon(-29,49,-48,1.31,0xff5723,brass)
  balloon(3,69,-65,1.01,0x029ca9,0x0f3444)
  balloon(390,40,-147,1.32,brass,red)
  balloon(578,61,118,1,0xd62947,0x643280)
  balloon(123,37,268,.87,0x05b8d1,0x143452)

  return t=>{
    for(let j=0;j<convoy.length;j++){
      const m=convoy[j]
      m.position.set(-95+(55+t*18+j*248)%744,level,Z)
      m.updateMatrix()
    }
    for(const {m,x,y,z} of drift){
      m.position.set(x+8*sin(.078*t+z),y+3*sin(.22*t+x),z+6*cos(.113*t-z))
      m.rotation.set(.042*sin(.31*t+x),t*.049,.036*cos(.24*t))
      m.updateMatrix()
    }
  }
}
