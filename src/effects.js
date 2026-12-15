import * as THREE from 'three';
import {mapId} from './sim.js'
import {weather} from './weather.js'

const sat = x => Math.max(0, Math.min(1, x));
const mix = (a,b,t) => a + (b-a) * t;
const rnd = Math.random;
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
const MAX_BOATS = 8, MAX_SPRAY = 11264, MAX_GLASS = 304;
const boostOf = b => b.classic ? 0 : sat(b.boost || 0);

// Periodic turbulent density field plus a second, finer breakup octave. All
// three spray layers share one small mipmapped texture, generated at startup.
function frothMap() {
  const n=256, data=new Uint8Array(n*n*4), band=new Float32Array(n*n);
  let seed=4291;
  for (let i=0;i<band.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    band[i]=seed/4294967296;
  }
  function noise(x,y,f) {
    x*=f; y*=f;
    const i=x|0, j=y|0, a=(i+1)%f, b=(j+1)%f;
    let u=x-i, v=y-j; u*=u*(3-2*u); v*=v*(3-2*v);
    return mix(mix(band[j*n+i],band[j*n+a],u),mix(band[b*n+i],band[b*n+a],u),v);
  }
  for (let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const x=i/n, y=j/n, k=4*(j*n+i);
    const lo=noise(x,y,8)*.6+noise(x,y,16)*.4;
    const hi=noise(x,y,32)*.5+noise(x,y,64)*.3+noise(x,y,128)*.2;
    data[k]=255*(.49*lo+.51*hi);
    data[k+1]=255*hi;
    data[k+2]=255*lo;
    data[k+3]=255;
  }
  const map=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.generateMipmaps=true;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}

function batch(group, name, segmentX, segmentY, count, attrs, uniforms, vertexShader, fragmentShader, order, glass=false) {
  const shape=new THREE.PlaneGeometry(1,1,segmentX,segmentY);
  const meshGeometry=new THREE.InstancedBufferGeometry();
  meshGeometry.setIndex(shape.index);
  meshGeometry.setAttribute('position',shape.attributes.position);
  meshGeometry.setAttribute('uv',shape.attributes.uv);
  meshGeometry.instanceCount=0;
  const stride=attrs.length*4;
  const data=new THREE.InstancedInterleavedBuffer(new Float32Array(stride*count),stride);
  data.setUsage(THREE.DynamicDrawUsage);
  attrs.forEach((attr,i)=>meshGeometry.setAttribute(attr,new THREE.InterleavedBufferAttribute(data,4,i*4)));
  const mat=new THREE.ShaderMaterial({
    vertexShader,fragmentShader:'uniform float squall;uniform bool midnight;\n'+fragmentShader,uniforms,transparent:true,depthWrite:false,
    depthTest:!glass, side:THREE.DoubleSide, forceSinglePass:true, toneMapped:false
  });
  const mesh=new THREE.Mesh(meshGeometry,mat);
  mesh.name=name;
  mesh.frustumCulled=false;
  mesh.renderOrder=order;
  group.add(mesh);
  return {mesh,data,array:data.array,stride,count,cursor:0};
}

function upload(pool, first) {
  const {data,cursor,count,stride}=pool;
  if (cursor===first) return;
  data.clearUpdateRanges();
  if (cursor-first>=count) data.addUpdateRange(0,count*stride);
  else {
    const start=first%count, n=cursor-first, head=Math.min(count-start,n);
    data.addUpdateRange(start*stride,head*stride);
    if(n>head) data.addUpdateRange(0,(n-head)*stride);
  }
  data.needsUpdate=true;
  pool.mesh.geometry.instanceCount=Math.min(count,cursor);
}

// The continuous hull sheets carry the contact line through the gaps between
// individual droplets. The crown curls outboard, then fractures as it thins.
const sheetVertex=`
  attribute vec4 anchor, strength;
  uniform float clockT;
  uniform sampler2D froth;
  varying vec2 st;
  varying vec4 vals;
  void main() {
    float s=strength.x, pace=strength.y, load=strength.z, phase=strength.w;
    float u=uv.x, v=uv.y;
    float flow=clockT*(0.49+pace*1.46);
    bool jet=abs(s)<.5;
    vec2 q=vec2(.76*u-flow+.17*phase,v*.34+.41*phase-.18*flow);
    float n=texture2D(froth,q).b-.5;
    float grow=pow(u,.78);
    float force=load*(.22+.78*pace);
    float x,z,y;
    if (jet) {
      z=1.47+u*(1.8+pace*3.6);
      x=(2.*v-1.)*(.104+grow*(.27+.35*pace)+n*.12);
      y=.053+(.14+.16*pace)*sin(3.14159*grow)+(.09+.52*grow)*n;
      y+=.081*(1.-abs(v*2.-1.))-.18*u*u;
    } else {
      z=-.68+u*(3.55+pace*2.17)+v*v*.53*grow;
      x=s*(.36+.25*smoothstep(.0,.21,u)+.71*u*u+
           (.10+grow*(.75+1.67*force))*v*(1.+n*.27));
      y=-.095+(v*v*.48+v*.52)*grow*(.49+1.46*force)*(1.+.73*n);
      y+=.065*n-.40*u*u;
      z+=n*.17*v;
    }
    float sn=sin(anchor.w), cs=cos(anchor.w);
    vec3 p=anchor.xyz+vec3(cs*x-sn*z,y,sn*x+cs*z);
    st=uv;
    vals=vec4(q,jet?1.:0.,load*smoothstep(0.,.21,pace));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;
const sheetFragment=`
  varying vec2 st;
  varying vec4 vals;
  uniform sampler2D froth;
  void main() {
    vec3 a=texture2D(froth,vals.xy).rgb;
    vec3 b=texture2D(froth,vec2(vals.x*1.53+.05*a.r,vals.y*4.24+a.b*.14)).rgb;
    float n=.58*a.r+.42*b.r;
    float rim=mix(st.y,abs(st.y*2.-1.),vals.z);
    float alpha=(1.-smoothstep(.65,.99,rim-(n-.5)*1.47))*
                (1.-smoothstep(.53,1.01,st.x-(n-.5)*.71))*smoothstep(.0,.12,st.x);
    float frac=smoothstep(.31,.67,n+.16*(b.g-.5));
    float foam=clamp(.19+.77*frac+.29*rim+.22*vals.z,.0,1.);
    vec3 c=mix(vec3(.14,.66,.75),vec3(.96,1.,1.),foam);
    alpha*=min(1.,vals.w)*(.21+.62*frac);
    alpha*=mix(smoothstep(.02,.36,st.y+.7*(n-.5)),1.-smoothstep(.19,.91,st.x),vals.z);
    if(!midnight)c*=mix(vec3(1.),vec3(.64,.746,.82),squall);
    if(midnight)c*=mix(vec3(.073,.25,.60),vec3(.11,.48,.81),vals.z*.76+frac*.24);
    gl_FragColor=vec4(c,alpha);
    #include <colorspace_fragment>
  }
`;

// Ballistic launch states are written once. Analytic drag and gravity run in
// the vertex stage, including camera-relative velocity for exposure streaks.
const sprayVertex=`
  attribute vec4 born, motion, look;
  uniform float clockT;
  uniform vec3 eyeSpeed;
  varying vec2 card;
  varying vec4 style;
  void main(){
    float age=clockT-born.w;
    if (age<0. || age>=motion.w) {gl_Position=vec4(2.,2.,2.,1.);return;}
    float life=age/motion.w;
    float type=look.y, seed=look.w;
    float drag=mix(1.2,3.4,step(1.5,type))+.54*seed;
    float dragK=exp(-age*drag);
    float d=(1.-dragK)/drag;
    float g=type>1.5?3.6:12.;
    vec3 p=born.xyz+motion.xyz*d;
    p.y-=.5*g*age*age;
    vec4 eye=modelViewMatrix*vec4(p,1.);
    vec3 slope=mat3(viewMatrix)*(motion.xyz*dragK-vec3(.0,g*age,.0)-eyeSpeed);
    vec2 dv=slope.xy+slope.z*eye.xy/max(.1,-eye.z);
    float span=length(dv);
    vec2 dir=dv/max(.001,span);
    float w=look.x;
    float alpha=look.z*(1.-smoothstep(.28,1.,life))*smoothstep(.06,.74,-eye.z);
    alpha*=smoothstep(-.22,.025,p.y-born.y+.04);
    float h;
    if(type<.5){
      w=max(w,-eye.z*.00165);
      h=w+min(.215,span*.0034)*(.55+.58*seed);
    }else{
      float phi=seed*6.28318+(seed-.5)*life*3.3;
      dir=vec2(cos(phi),sin(phi));
      w*=type<1.5?.71+1.18*life:.65+1.53*life;
      h=w*(.68+.56*seed);
    }
    eye.xy+=position.x*w*vec2(dir.y,-dir.x)+position.y*h*dir;
    card=position.xy*2.;
    style=vec4(type,alpha,seed,life);
    gl_Position=projectionMatrix*eye;
  }
`;
const sprayFragment=`
  varying vec2 card;
  varying vec4 style;
  uniform sampler2D froth;
  void main() {
    float r2=dot(card,card);
    if(r2>1.)discard;
    float opacity=style.y;
    vec3 c=vec3(.93,.99,1.);
    if(style.x<.5){
      opacity*=1.-smoothstep(.07,1.,r2);
      c=mix(vec3(.54,.91,1.),vec3(1.),smoothstep(.2,.72,style.z));
    }else{
      vec2 uv=.235*card+vec2(style.z,.21+style.z*.77)+style.w*.034;
      vec3 n=texture2D(froth,uv).rgb;
      if(style.x<1.5) {
        float q=n.r+.23*(n.g-.5)-.29*r2;
        opacity*=smoothstep(.27,.58,q)*(1.-smoothstep(.45,1.,r2));
        c=mix(vec3(.48,.83,.93),vec3(.99,1.,1.),smoothstep(.24,.6,n.r));
      }else{
        opacity*=(1.-r2)*(1.-r2)*(.35+1.11*n.r);
      }
    }
    if(!midnight)c*=mix(vec3(1.),vec3(.68,.77,.86),squall);
    if(midnight)c*=mix(vec3(.067,.235,.51),vec3(.35,.57,.83),style.x<.5?.79:.25*style.z);
    gl_FragColor=vec4(c,opacity);
    #include <colorspace_fragment>
  }
`;

const glassVertex=`
  attribute vec4 seedXY, lifeData;
  uniform float clockT, ratio;
  uniform vec3 vanishing;
  varying vec2 st;
  varying vec3 info;
  void main(){
    float age=clockT-seedXY.w;
    if(age<0. || age>=lifeData.x){gl_Position=vec4(2.,2.,2.,1.);return;}
    float life=age/lifeData.x;
    vec2 p=seedXY.xy;
    float w=seedXY.z, h=w;
    float alpha=lifeData.y;
    vec2 axis=vec2(.0,1.);
    if(lifeData.z>1.5){
      // Follow the projected travel direction on turns. Looking back reverses
      // the flow instead of leaving forward-facing streaks on the rear view.
      vec2 ray=p-vanishing.xy;
      axis=normalize(ray*vec2(ratio,1.));
      float u=vanishing.z<0.?1.-life:life;
      float f=.59+.31*u+.30*u*u;
      float boost=lifeData.z-2.;
      p=vanishing.xy+ray*f;
      w*=.76+.27*f;
      h=(.07+.136*lifeData.w)*(.84+1.06*boost)*f;
      alpha*=smoothstep(.015,.21,life)*(1.-smoothstep(.64,1.,life));
      alpha*=smoothstep(.55,.76,max(abs(p.x),abs(p.y)));
    }else if(lifeData.z>.5){
      axis=normalize(p*vec2(ratio,1.));
      p*=1.+life*.53;
      h*=9.+15.*lifeData.w;
      alpha*=sin(3.14159*life);
    }else{
      p.y-=life*life*(.02+.14*lifeData.w);
      p.x*=1.+.027*life;
      h*=1.+life*.9;
      alpha*=smoothstep(.0,.042,life)*(1.-smoothstep(.19,1.,life));
    }
    p+=(position.x*w*vec2(axis.y,-axis.x)+position.y*h*axis)/vec2(ratio,1.);
    st=2.*position.xy;
    info=vec3(alpha,lifeData.z,lifeData.w);
    gl_Position=vec4(p,0.,1.);
  }
`;
const glassFragment=`
  varying vec2 st;
  varying vec3 info;
  void main(){
    vec2 p=st;
    p.x*=1.+.11*p.y;
    float r=length(p);
    if(r>1.) discard;
    float a=info.x;
    vec3 c=vec3(1.);
    if(info.y>1.5){
      float core=1.-smoothstep(.0,.9,abs(st.x));
      float tip=smoothstep(-1.,.22,st.y)*(1.-smoothstep(.38,1.,st.y));
      a*=core*tip;
      c=mix(vec3(.57,.89,1.),vec3(1.),info.z);
    }else if(info.y>.5) {
      a*=(1.-r)*(1.-r);
    } else {
      float edge=smoothstep(.36,.83,r)*(1.-smoothstep(.78,1.,r));
      float spec=1.-smoothstep(.0,.34,length(p-vec2(-.26,.53)));
      float lit=clamp(.38-.64*p.y+.26*p.x+spec,.0,1.);
      a*=.028+.47*edge+.88*spec;
      c=mix(vec3(.015,.12,.19),vec3(.97,1.,1.),lit);
    }
    if(midnight)c*=mix(vec3(.15,.41,.83),vec3(.65,.17,.79),info.z);
    gl_FragColor=vec4(c,a);
    #include <colorspace_fragment>
  }
`;

export function createEffects(scene,camera) {
  const group=new THREE.Group();
  group.name='WAKE:spray';
  scene.add(group);
  const uniforms={
    squall:{value:0},midnight:{value:false},clockT:{value:0}, froth:{value:frothMap()}, ratio:{value:1},
    eyeSpeed:{value:new THREE.Vector3()},vanishing:{value:new THREE.Vector3(0,.22,1)}
  };
  const sheets=batch(group,'Hull spray',24,7,MAX_BOATS*3,['anchor','strength'],uniforms,sheetVertex,sheetFragment,5);
  const spray=batch(group,'Water beads',1,1,MAX_SPRAY,['born','motion','look'],uniforms,sprayVertex,sprayFragment,6);
  const glass=batch(group,'Lens',1,1,MAX_GLASS,['seedXY','lifeData'],uniforms,glassVertex,glassFragment,151,true);
  const history=new Map();
  const lastEye=new THREE.Vector3(), localVelocity=new THREE.Vector3(), inverse=new THREE.Quaternion();
  const audio=createSound();
  let time=0, rainRate=0, lensRate=0, lastPlayer, lastSpray=-10, lastLens=-10, lastKick=-10;

  function bead(x,y,z,age,vx,vy,vz,life,diam,type,alpha) {
    const a=spray.array, k=spray.stride*(spray.cursor++%MAX_SPRAY);
    a[k]=x; a[k+1]=y; a[k+2]=z; a[k+3]=time-age;
    a[k+4]=vx; a[k+5]=vy; a[k+6]=vz; a[k+7]=life;
    a[k+8]=diam; a[k+9]=type; a[k+10]=alpha; a[k+11]=rnd();
  }
  function lens(n,strength,streak=false,rain=false) {
    lastLens=time;
    for(let j=0;j<n;j++){
      const phi=rnd()*Math.PI*2;
      const d=streak?.74+rnd()*.36:rain?.47+rnd()*.61:.35+rnd()*.92;
      const a=glass.array, k=glass.stride*(glass.cursor++%MAX_GLASS);
      a[k]=d*Math.cos(phi); a[k+1]=d*Math.sin(phi);
      a[k+2]=streak?.002+rnd()*.007:rain?.011+.041*Math.pow(rnd(),1.7):.006+.058*Math.pow(rnd(),3)*strength;
      a[k+3]=time+rnd()*(streak?.02:.11);
      a[k+4]=streak?.11+rnd()*.15:rain?.78+rnd()*1.24:.52+rnd()*1.19;
      a[k+5]=streak?strength*.34:(.32+rnd()*.52)*strength;
      a[k+6]=streak?1:0; a[k+7]=rnd();
    }
  }
  // Fine glints of windblown spray use the lens batch. Seed the outer edges
  // of the viewport instead of drawing rays over the rider and checkpoints.
  function streaks(n,weight,boost) {
    if(!n)return;
    lastLens=time;
    for(let j=0;j<n;j++) {
      const a=glass.array, k=glass.stride*(glass.cursor++%MAX_GLASS);
      const s=rnd()>.5?1:-1, wide=rnd()<.1;
      if(rnd()<.76) {
        a[k]=s*(.9+.17*rnd());
        a[k+1]=1.95*rnd()-1.;
      } else {
        a[k]=s*(.46+.51*rnd());
        a[k+1]=(rnd()<.6?-1:1)*(.92+.12*rnd());
      }
      a[k+2]=(.0038+.0056*rnd())*(wide?2.4:1.);
      a[k+3]=time-.018*rnd();
      a[k+4]=(.182+.093*rnd())*(1.-.29*boost);
      a[k+5]=(.23+.33*rnd())*weight*(wide?.39:1.);
      a[k+6]=2+boost; a[k+7]=rnd();
    }
  }
  function clear(){
    spray.array.fill(0); glass.array.fill(0);
    spray.data.needsUpdate=glass.data.needsUpdate=true;
    spray.cursor=glass.cursor=0;
    lastSpray=lastLens=-10;
    rainRate=lensRate=0;
    spray.mesh.geometry.instanceCount=glass.mesh.geometry.instanceCount=0;
    history.clear();
  }
  function update(dt,t,boats,playing) {
    dt=Math.max(0,Math.min(.10,dt));
    time+=dt;
    const self=boats[0];
    const previous=history.get(self);
    if(lastPlayer!==self || (previous && Math.hypot(self.x-previous.x,self.z-previous.z)>14)) clear();
    lastPlayer=self;
    uniforms.midnight.value=mapId===3;
    uniforms.squall.value=weather.amount;
    uniforms.clockT.value=time;
    uniforms.ratio.value=camera.aspect;
    const eyeVel=uniforms.eyeSpeed.value;
    eyeVel.copy(camera.position).sub(lastEye).multiplyScalar(1/Math.max(dt,.001)).clampLength(0,74);
    lastEye.copy(camera.position);
    const oldSpray=spray.cursor, oldGlass=glass.cursor;
    if(playing&&weather.rain>0){
      // Impact beads accumulate near the edges and drain down the visor.
      const speed=sat(self.speed/54);
      rainRate+=weather.rain*dt*(18+speed*22)*(self.reduceFx?.27:1.);
      if(rainRate>=1){
        lens(Math.floor(rainRate),.71+.22*weather.rain,false,true);
        rainRate%=1;
      }
    }
    let count=0;
    for(let i=0;i<Math.min(boats.length,MAX_BOATS);i++) {
      const b=boats[i];
      const speed=Math.min(67,Math.abs(b.speed)), power=sat(speed/34);
      const boost=boostOf(b), fast=b.classic?0:sat((speed-35)/26);
      const jetSpeed=speed-11*fast;
      const thrust=sat(b.throttle), air=sat(b.air), load=1.-sat(air*2.5);
      const impact=sat(b.impact), heading=b.heading;
      const skid=Math.max(-.81,Math.min(.81,b.slip*.058-b.steer*.31));
      const dst=Math.hypot(b.x-camera.position.x,b.z-camera.position.z);
      const lod=i===0?1:sat(23/(dst+5))*sat((152-dst)/66);
      let h=history.get(b);
      if(!h){
        h={x:b.x,z:b.z,y:b.y,a:heading,impact:0,rate:0,next:0,boost:0,kick:0};
        history.set(b,h);
      }
      if (Math.hypot(b.x-h.x,b.z-h.z)>12) {
        h.x=b.x; h.z=b.z; h.y=b.y; h.a=heading;
      }
      const hit=impact>.13 && impact>h.impact+.07 && time>h.next ? impact : 0;
      h.kick*=Math.exp(-dt*6.8);
      if(boost>.14 && h.boost<=.14 && playing && (i || time-lastKick>.56)){
        h.kick=1;
        if(!i){
          lastKick=time;
          if(!b.reduceFx)streaks(24,.95,1);
        }
      }
      h.boost=boost;
      if(hit) {
        h.next=time+.175;
        if(i===0&&playing) {
          lens(Math.round(hit*26),hit);
          audio.splash(hit);
        }
      }
      if (dst<195 && load>.025 && (speed>2.1 || thrust>.04)) {
        for (let side=-1;side<=1;side++){
          if(side!==0 && speed<2.1) continue;
          const k=count++*8, a=sheets.array;
          a[k]=b.x; a[k+1]=b.y; a[k+2]=b.z; a[k+3]=heading;
          a[k+4]=side;
          a[k+5]=side===0 ? Math.max(.39*thrust,power)+.29*fast+.29*boost+.26*h.kick :
            power+.11*fast+.058*boost;
          a[k+6]=load*(1.+side*skid+.36*impact);
          a[k+7]=i*.241+side*.682;
        }
      }
      h.rate+=dt*lod*load*((Math.max(0,jetSpeed-.55))*(i===0?121:58)+thrust*75+boost*510+h.kick*1850);
      const n=h.rate|0;
      h.rate-=n;
      const burst=Math.round(hit*(i===0?315:195)*lod);
      const diff=turn(heading-h.a);
      for(let j=0;j<n+burst;j++) {
        const landing=j>=n;
        const f=landing?1:(j+rnd())/n, age=dt*(1.-f);
        const a=h.a+f*diff, sn=Math.sin(a),cs=Math.cos(a);
        const side=rnd()>.5?1:-1;
        const r=rnd();
        const type=r<.71+.064*fast?0:r<.926+.017*fast?1:2;
        const jet=!landing && (rnd()<.167+.05*boost+.12*h.kick || speed<2.2);
        let out,back,push,forward,up;
        if(landing) {
          back=rnd()*2.63-1.28; out=.29+rnd()*.33;
          push=(2.+rnd()*11.)*(.42+hit);
          up=(2.+rnd()*8.)*(.26+.88*hit);
          forward=speed*.48+(rnd()-.5)*9.;
        } else if(jet) {
          back=1.55+rnd()*.24; out=rnd()*.138;
          push=rnd()*(1.42+.119*jetSpeed+boost*2.1+h.kick*4.);
          up=rnd()*(1.79+.11*jetSpeed+boost*1.3+h.kick*2.);
          forward=-1.34-(.36+.52*rnd())*(speed+thrust*7.+boost*12.);
        } else {
          back=rnd()*2.05-.59;
          out=.43+rnd()*.16;
          const pressure=(.7+.48*rnd())*(1.+skid*side*.68)*(1.+impact*.38);
          push=(1.+jetSpeed*(.22+.25*rnd())+boost*1.5)*pressure;
          up=(.6+jetSpeed*(.06+.163*rnd()))*pressure;
          forward=speed*(.092+.49*rnd())-1.2;
          if(type===2) {up*=.76; push*=.89;}
          if(type===1) {up*=.71; push*=.86;}
        }
        const x=mix(h.x,b.x,f)+cs*side*out-sn*back;
        const z=mix(h.z,b.z,f)+sn*side*out+cs*back;
        const y=mix(h.y,b.y,f)+.026+rnd()*.09;
        const vx=sn*forward+cs*side*push;
        const vz=-cs*forward+sn*side*push;
        const strength=landing?.61+.44*hit:sat(.16+power*1.22+.35*impact+(jet?.45*thrust:0));
        const size=(type===0?.01+rnd()*.04:type===1?.135+.325*rnd():.44+.85*rnd())*
                   (.57+.55*strength)*(jet?.87:1.)*(i===0?1.:1.36);
        const opacity=(type===0?.62+rnd()*.36:type===1?.44+rnd()*.4:.13+.21*rnd())*strength;
        const life=(type===2?.45+rnd()*.47:.21+rnd()*.30)*(landing?1.42:1.);
        bead(x,y,z,age,vx,up,vz,life,size,type,opacity);
      }
      if (i===0 && playing) {
        const wind=sat((speed-22.)/(b.classic?16:24));
        const rush=Math.max(boost,.57*(b.draftFx||0))*sat((speed+7)/31);
        if(!b.classic && (wind>0 || rush>0)){
          localVelocity.set(b.vx,0,b.vz).applyQuaternion(inverse.copy(camera.quaternion).invert());
          const v=uniforms.vanishing.value, z=Math.max(5,Math.abs(localVelocity.z));
          const k=1.-Math.exp(-dt*9.5);
          v.x=mix(v.x,.25*Math.tanh(3.5*localVelocity.x/z),k);
          v.y=mix(v.y,.39*Math.tanh(3.8*localVelocity.y/z),k);
          v.z=localVelocity.z>0?-1:1;
        }
        const rate=b.classic?wind*wind*38:wind*wind*155+fast*64+rush*184+h.kick*94;
        lensRate+=rate*dt*(b.reduceFx?.105:1.);
        if(lensRate>=1) {
          const n=lensRate|0;
          if(b.classic)lens(n,wind,true);
          else streaks(n,sat(.18+.55*wind+.36*rush+.44*h.kick)*(b.reduceFx?.45:1.),sat(rush+.26*fast+h.kick));
          lensRate-=n;
        }
        if(rnd()<dt*load*power*(.22+Math.abs(skid)*2.6)) lens(2,.46);
      } else if(i>0 && playing && self && dst<12 && speed>9){
        const dx=camera.position.x-b.x,dz=camera.position.z-b.z;
        const sx=dx*Math.cos(heading)+dz*Math.sin(heading);
        const sz=dz*Math.cos(heading)-dx*Math.sin(heading);
        if(sz>1.6 && Math.abs(Math.abs(sx)-.46*sz)<2.2 && rnd()<dt*6.) lens(4,.69);
      }
      h.x=b.x; h.y=b.y; h.z=b.z; h.a=heading; h.impact=impact;
    }
    sheets.mesh.geometry.instanceCount=count;
    if(count) sheets.data.needsUpdate=true;
    if(spray.cursor!==oldSpray) lastSpray=time;
    spray.mesh.visible=time-lastSpray<1.23;
    glass.mesh.visible=playing && time-lastLens<1.9;
    upload(spray,oldSpray);
    upload(glass,oldGlass);
    audio.update(dt,t,boats,playing,camera);
  }
  return {group,update,unlock:audio.unlock,setVolume:audio.setVolume,cue:audio.cue,get mixer(){return audio.mixer}};
}

// A three-cylinder four-stroke: one cycle every two revolutions. Uneven pulse
// levels and a resonant exhaust preserve a rough idle at low pump speed.
function firingWave(ctx,bright) {
  const r=new Float32Array(100), i=new Float32Array(100);
  for(let k=1;k<r.length;k++){
    const level=k%3===0?1.:k%3===2?.19:.125;
    const profile=bright ?
      (.13+.88*Math.exp(-((k-15)**2)/65)+.6*Math.exp(-((k-25)**2)/175)):
      (.99*Math.exp(-k*.092)+.18*Math.exp(-((k-8)**2)/16));
    const p=.2*k+.18*Math.sin(k*8.39)+(k%3===0?0:1.73*k);
    r[k]=level*profile*Math.cos(p);
    i[k]=level*profile*Math.sin(p);
  }
  return ctx.createPeriodicWave(r,i);
}

function createSound() {
  // Device discovery can block for hundreds of ms. Reserve one silent context
  // during startup; connect sources and request playback only on user input.
  const Audio=globalThis.AudioContext || globalThis.webkitAudioContext;
  let idle;
  if(Audio)try{
    idle=new Audio({latencyHint:'interactive'});
    if(idle.state==='running')idle.suspend().catch(()=>{});
  }catch{} // Gesture-only platforms retry on unlock.
  let ctx,master,mixBus,mixer,noiseBuffer,vol=.72,wind,surfL,surfR,hiss,rumble,wash,impact,waterL,waterR;
  let rainL,rainR,thunder,crackle;
  let charge, rotor, compressor, jetWash, crossL, crossR, passing;
  let spool=0, lastBoost=0, lastCharge=-10;
  const engines=[];
  function connect(source,pan=0) {
    const gain=ctx.createGain(), stereo=ctx.createStereoPanner();
    gain.gain.value=0;
    stereo.pan.value=pan;
    source.connect(gain).connect(stereo).connect(mixBus);
    return {gain:gain.gain,pan:stereo.pan};
  }
  function filter(kind,freq,q) {
    const f=ctx.createBiquadFilter();
    f.type=kind; f.frequency.value=freq; f.Q.value=q;
    return f;
  }
  function noise(kind,freq,q,pan=0) {
    const source=ctx.createBufferSource();
    source.buffer=noiseBuffer; source.loop=true;
    const color=filter(kind,freq,q);
    source.connect(color);
    const tap=connect(color,pan);
    source.start(0,rnd()*noiseBuffer.duration);
    return {...tap,freq:color.frequency};
  }
  // A lightly modulated blade tone rides under the broader intake noise.
  // Phase jitter and the second off-axis partial keep it from sounding like
  // an unchanging sine wave at full throttle.
  function turbine(pan) {
    const shaft=ctx.createOscillator(),turbulence=ctx.createBufferSource();
    shaft.frequency.value=335;
    shaft.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(5),new Float32Array([0,1,.21,.06,.03])));
    const mod=filter('lowpass',23,.65),depth=ctx.createGain();
    depth.gain.value=183;
    turbulence.buffer=noiseBuffer;
    turbulence.loop=true;
    turbulence.connect(mod).connect(depth).connect(shaft.frequency);
    const tap=connect(shaft,pan);
    shaft.start();
    turbulence.start(0,rnd()*noiseBuffer.duration);
    return {...tap,freq:shaft.frequency};
  }
  function engine(index,firing,intake) {
    const voice=ctx.createOscillator();
    voice.setPeriodicWave(firing);
    voice.frequency.value=12;
    const pipe=filter('lowpass',1200,.58);
    const body=filter('peaking',index?360:270,1.2);
    body.gain.value=4.5;
    voice.connect(body).connect(pipe);
    const out=connect(pipe);
    voice.start();
    let intakeHz,bite,fm;
    if(index===0){
      const grit=ctx.createOscillator();
      grit.setPeriodicWave(intake);
      grit.frequency.value=12;
      const air=ctx.createGain();
      air.gain.value=.14;
      grit.connect(air).connect(pipe);
      grit.start();
      intakeHz=grit.frequency;
      bite=air.gain;
      // Slight cyclic and turbulent variation avoids a steady synthetic note.
      const jitter=ctx.createBufferSource();
      jitter.buffer=noiseBuffer; jitter.loop=true;
      const flutter=filter('lowpass',16,.7), width=ctx.createGain();
      width.gain.value=9.;
      jitter.connect(flutter).connect(width);
      width.connect(voice.frequency);
      width.connect(intakeHz);
      fm=width.gain;
      jitter.start();
    }
    return {...out,cutoff:pipe.frequency,hz:voice.frequency,intakeHz,bite,fm,rpm:1450};
  }
  function unlock() {
    if(!Audio)return;
    if(!ctx) {
      ctx=idle||new Audio({latencyHint:'interactive'});idle=null;
      ctx.resume().catch(()=>{});
      master=ctx.createGain();
      master.gain.value=vol;
      mixBus=ctx.createDynamicsCompressor();
      mixBus.threshold.value=-13.;
      mixBus.knee.value=12.;
      mixBus.ratio.value=3.4;
      mixBus.attack.value=.008;
      mixBus.release.value=.19;
      // Transparent below the knee. Catch coincident engine pulses, impacts
      // and the launch transient even at maximum user volume.
      const safety=ctx.createWaveShaper(),curve=new Float32Array(2049);
      for(let i=0;i<curve.length;i++){
        const x=i/1024-1,a=Math.abs(x);
        curve[i]=a<.72?x:Math.sign(x)*(.72+.235*Math.tanh((a-.72)/.235));
      }
      safety.curve=curve;
      // The music and effects buses share a clock and a final peak guard.
      mixer=ctx.createGain();
      mixBus.connect(master).connect(mixer);
      mixer.connect(safety).connect(ctx.destination);
      noiseBuffer=ctx.createBuffer(1,4*ctx.sampleRate,ctx.sampleRate);
      const d=noiseBuffer.getChannelData(0);
      for(let i=0;i<d.length;i++)d[i]=rnd()*2.-1.;
      const exhaust=firingWave(ctx,false), intake=firingWave(ctx,true);
      for(let i=0;i<MAX_BOATS;i++) engines.push(engine(i,exhaust,intake));
      surfL=noise('lowpass',690,.4,-.72);
      surfR=noise('lowpass',725,.4,.72);
      wind=noise('bandpass',320,.62);
      hiss=noise('bandpass',3400,.68);
      rumble=noise('lowpass',130,.88);
      wash=noise('bandpass',780,.58);
      waterL=noise('highpass',1760,.9,-.76);
      waterR=noise('highpass',1650,.9,.76);
      impact=noise('lowpass',430,1.1);
      rainL=noise('bandpass',4800,.57,-.8);
      rainR=noise('bandpass',4300,.58,.8);
      thunder=noise('lowpass',104,1.3);
      crackle=noise('bandpass',310,.75);
      charge=noise('bandpass',460,.85);
      rotor=turbine(-.21);
      compressor=turbine(.26);
      jetWash=noise('bandpass',1520,2.35);
      crossL=noise('bandpass',1220,1.18,-.91);
      crossR=noise('bandpass',1310,1.18,.91);
      passing=noise('bandpass',1240,1.12);
      if(typeof document!=='undefined'){
        document.addEventListener('visibilitychange',()=>{
          set(master.gain,document.hidden?0:vol,.018);
        });
      }
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{});
  }
  const set=(param,value,delay=.055)=>param.setTargetAtTime(value,ctx.currentTime,delay);
  function setVolume(v) {
    vol=sat(v);
    if(master)set(master.gain,vol,.022);
  }
  function tone(hz,end,gain,duration,delay=0,wave='sine') {
    if(!ctx)return;
    const osc=ctx.createOscillator(), env=ctx.createGain(), start=ctx.currentTime+delay;
    osc.type=wave;
    osc.frequency.setValueAtTime(hz,start);
    osc.frequency.exponentialRampToValueAtTime(end,start+duration);
    env.gain.setValueAtTime(0,start);
    env.gain.linearRampToValueAtTime(gain,start+.007);
    env.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(env).connect(mixBus);
    osc.start(start); osc.stop(start+duration+.01);
  }
  function burst(tap,peak,decay) {
    const p=tap.gain, n=ctx.currentTime;
    p.cancelScheduledValues(n);
    p.setValueAtTime(p.value,n);
    p.linearRampToValueAtTime(peak,n+.009);
    p.exponentialRampToValueAtTime(.0001,n+decay);
  }
  function splash(force) {
    if(!ctx)return;
    burst(impact,1.18*force,.39);
    burst(wash,1.12*force,.84);
    tone(107,39,.17*force,.23,0,'triangle');
  }
  function ignition(speed) {
    const start=ctx.currentTime;
    // Separate short low-end impact, opening pressure valve and the rising
    // impeller. The looped layers take over as the first pressure wave fades.
    tone(137,51,.37,.485,0,'triangle');
    tone(78,42,.228,.52,.011);
    tone(330+speed*5.1,1320+speed*6,.062,.49,.027);
    charge.freq.cancelScheduledValues(start);
    charge.freq.setValueAtTime(255,start);
    charge.freq.exponentialRampToValueAtTime(1830,start+.122);
    charge.freq.exponentialRampToValueAtTime(695,start+.49);
    charge.gain.cancelScheduledValues(start);
    charge.gain.setValueAtTime(0,start);
    charge.gain.linearRampToValueAtTime(1.04,start+.022);
    charge.gain.exponentialRampToValueAtTime(.67,start+.136);
    charge.gain.exponentialRampToValueAtTime(.0001,start+.61);
  }
  function cue(name) {
    if(!ctx)return;
    switch(name) {
      case 'aerial':
        tone(98,98,.18,1.5,0,'triangle');tone(147,147,.12,1.1,.24);break;
      case 'grid': tone(196,392,.12,.24,0,'triangle');break;
      case 'replay': burst(wash,.44,.64);tone(435,94,.21,.61,0,'triangle');break;
      case 'podium':
        [293.66,369.99,440,587.33,880].forEach((f,i)=>tone(f,f,.18,1.5,.12*i,'triangle'));
        burst(wash,.36,1.25);break;
      case 'draft':
        tone(288,576,.23,.16,0,'triangle');
        tone(432,864,.24,.13,.042,'triangle');
        break;
      case 'get':
        [740,1108,1480].forEach((n,i)=>tone(n,n*1.02,.14,.22,i*.047,'triangle'));
        break;
      case 'use': tone(139,695,.20,.32,0,'triangle');tone(278,1112,.10,.27,.03);break;
      case 'tideWarn':
        [560,740,935].forEach((f,i)=>tone(f,f*1.13,.16,.18,i*.155,'triangle'));
        break;
      case 'warn': tone(812,609,.146,.15,0,'triangle');tone(812,609,.146,.15,.16,'triangle');break;
      case 'score': tone(622,622,.11,.13);tone(932,932,.13,.23,.07);break;
      case 'hit': burst(wash,.82,.45);tone(235,60,.25,.29,0,'triangle');break;
      case 'block': tone(930,1220,.13,.27);tone(1220,1750,.08,.25,.04);break;
      case 'select': tone(760,1130,.096,.098); tone(1340,1320,.043,.14,.027); break;
      case 'tick': tone(554,550,.19,.23,0,'triangle'); tone(1108,1100,.061,.17); break;
      case 'go': tone(1108,1108,.22,.58,0,'triangle'); tone(1661,1650,.079,.54); break;
      case 'gate': tone(880,904,.105,.19); tone(1320,1338,.089,.25,.058); break;
      case 'crash':
        burst(impact,1.64,.41);
        burst(wash,.42,.31);
        tone(175,41,.21,.3,0,'triangle');
        tone(390,80,.096,.19,.02,'triangle');
        break;
      case 'finish':
        [554.37,659.26,830.61,1108.73,1318.51,1661.22].forEach((f,i)=>{
          tone(f,f,.155,.96,i*.096,'triangle');
          tone(f*.5,f*.5,.118,1.42,i*.096);
        });
        break;
    }
  }
  function update(dt,t,boats,playing,camera) {
    if(!ctx || ctx.state==='suspended') return;
    const p=boats[0], active=playing&&!!p;
    const boost=active?boostOf(p):0;
    if(boost>.14 && lastBoost<=.14 && ctx.currentTime-lastCharge>.56){
      ignition(p.speed);
      lastCharge=ctx.currentTime;
    }
    if(active)lastBoost=boost;
    spool=active?mix(spool,boost,1.-Math.exp(-dt*(boost>spool?5.1:2.85))):0;
    const right=camera.matrixWorld.elements;
    let passLevel=0,passPan=0,passFreq=1220;
    for(let i=0;i<engines.length;i++) {
      const b=boats[i], e=engines[i];
      if(!b || !active){
        set(e.gain,0,.085);
        e.rpm=1450;
        continue;
      }
      const dx=b.x-p.x,dz=b.z-p.z;
      const distance=Math.max(1.,Math.hypot(dx,dz));
      const pan=(dx*right[0]+dz*right[2])/distance;
      const approach=((p.vx-b.vx)*dx+(p.vz-b.vz)*dz)/distance;
      const doppler=343/(343-Math.max(-101,Math.min(101,approach)));
      const power=sat(b.speed/37), throttle=sat(b.throttle), air=sat(b.air);
      const drive=throttle**.71;
      const force=boostOf(b), upper=b.classic?0:Math.max(0,b.speed-37)/24;
      const motor=1430+power*1720+(4140+power*1010)*drive+air*(420+drive*700)
                -b.impact*670+(b.brake||0)*760+Math.sin(t*12+i)*28
                -Math.min(280,Math.abs(b.slip)*31)+(b.vy||0)*18-(b.wakeHit||0)*510
                +upper*(870+570*drive)+force*(195+470*drive);
      const rpm=b.classic?Math.min(8860,motor):motor<10900?motor:10900+850*Math.tanh((motor-10900)/850);
      e.rpm=mix(e.rpm,rpm,1.-Math.exp(-dt*(rpm>e.rpm?9.:4.6)));
      const hz=e.rpm*(1.-(i%3)*.009)*doppler/120;
      const level=i===0?.394:.205*sat(1.-distance/85)/(1.+.082*distance);
      set(e.hz,hz,.024);
      set(e.cutoff,(530.+power*620+throttle*1780+air*550+upper*490+force*320)/(1.+distance*.019));
      const dip=i?0:.31*Math.exp(-9*(ctx.currentTime-lastCharge));
      set(e.gain,level*(.4+.29*power+.58*drive-.135*force-dip),dip>.14?.012:.047);
      if(i) {
        set(e.pan,pan*.87);
        // Let a fast overtake sweep across the stereo field with the hull.
        // Track the strongest pass instead of summing all nearby spray.
        const rel=Math.hypot(p.vx-b.vx,p.vz-b.vz);
        const proximity=sat(1-distance/23);
        const loudness=proximity*proximity*sat((rel-3)/24)*(.6+.4*power);
        if(loudness>passLevel){
          passLevel=loudness; passPan=pan; passFreq=(945+power*780)*doppler;
        }
      }
      else {
        set(e.intakeHz,hz*1.006,.029);
        set(e.bite,.07+.31*drive+.14*air,.066);
        set(e.fm,7.4+throttle*17.+air*8.+force*4.);
      }
    }
    const speed=active?sat(p.speed/38):0, water=active?1.-sat(p.air):0;
    const fast=active&&!p.classic?sat((p.speed-35)/26):0;
    const gust=speed*speed*(.95+.055*Math.cos(t*3.1)+.041*Math.sin(t*1.8));
    const storm=active?weather.amount:0, rain=active?weather.rain:0;
    const strike=active?weather.thunder:0;
    set(rainL.gain,rain*(.081+.013*Math.sin(2.5*t)),.19);
    set(rainR.gain,rain*(.083+.011*Math.sin(3.1*t+1)),.19);
    set(thunder.gain,2.75*strike,.042);
    set(crackle.gain,.68*strike*strike,.024);
    set(crackle.pan,weather.pan*.67);
    set(thunder.freq,93+strike*45,.092);
    set(wind.gain,storm*(.24+.09*Math.sin(.94*t))+.75*gust+.084*fast+.068*boost,.126);
    set(wind.freq,290+gust*440+fast*218+boost*236,.11);
    set(rumble.gain,.49*gust+.19*speed*water+boost*.25);
    set(hiss.gain,.079*gust+speed*.115*water+.034*boost+.018*fast,.094);
    set(hiss.freq,2450+speed*2430+fast*640+boost*420,.17);
    const side=active?Math.max(-.72,Math.min(.72,p.slip*.082-p.steer*.27)):0;
    const rpm=engines[0].rpm;
    const blade=(180+rpm*.029+spool*(796+198*fast))*(1.+.005*Math.sin(t*17));
    set(rotor.freq,blade,.037);
    set(compressor.freq,blade*1.514+12*Math.sin(t*3.42),.072);
    set(rotor.gain,spool*(.026+.019*boost),.039);
    set(compressor.gain,spool*spool*.018,.048);
    set(jetWash.freq,blade*1.36+145,.052);
    set(jetWash.gain,spool*(.134+.049*water)+boost*.085,.04);
    const rush=(fast*.147+boost*.156)*(.57+.43*gust);
    set(crossL.freq,860+fast*858+spool*612+240*Math.sin(t*3.64)+side*380,.097);
    set(crossR.freq,1020+fast*745+spool*785+310*Math.cos(t*4.03)-side*380,.08);
    set(crossL.gain,rush*(1.-.6*side)*(.98+.142*Math.sin(6.4*t)),.089);
    set(crossR.gain,rush*(1.+.6*side)*(.96+.149*Math.cos(5.9*t)),.089);
    set(passing.gain,passLevel*.32,.041);
    set(passing.pan,passPan*.86,.037);
    set(passing.freq,passFreq,.03);
    const spray=.057*water*(speed+boost*.39+fast*.25+(active?p.throttle*.26+p.impact*.85+(p.wakeHit||0)*1.6:0));
    set(waterL.gain,spray*(1.-side)*(.92+.09*Math.sin(17*t)));
    set(waterR.gain,spray*(1.+side)*(.92+.09*Math.cos(13*t)));
    set(surfL.gain,.112+.051*Math.sin(.78*t)+speed*.11*water,.16);
    set(surfR.gain,.108+.049*Math.sin(.81*t+1.7)+speed*.11*water,.16);
  }
  return {unlock,setVolume,cue,update,splash,get mixer(){return mixer}};
}
