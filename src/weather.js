import * as T from 'three'

// Shared by the ocean, lens and sound mixer. All event times use the race
// clock so pausing the game also pauses the storm front and distant thunder.
export const weather={amount:0,rain:0,flash:0,thunder:0,pan:0,flashes:true}
export function setStorm(amount,flashes=true){
 // Menu transitions damp toward zero; retire both passes at the visual limit.
 weather.amount=amount>.001?Math.min(amount,1):0
 weather.rain=T.MathUtils.clamp((weather.amount-.21)/.79,0,1)
 weather.flashes=flashes
}

// A branching high-voltage channel in angular sky space. Draw once per
// strike and let the sky shader scatter the light through the cloud base.
function lightning(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const c=canvas.getContext('2d')
 const tex=new T.CanvasTexture(canvas)
 let seed=0
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function branch(x,y,targetX,targetY,width,depth){
  const count=depth===0?70:depth===1?24:8
  const path=new Path2D()
  path.moveTo(x,y)
  for(let k=count;k>0;k--){
   const stepY=(targetY-y)/k
   x+=(targetX-x)/k+(rnd()-.5)*stepY*2.3
   y+=stepY
   path.lineTo(x,y)
   if(depth<2&&k>3&&rnd()<.114){
    const r=depth?47:130
    branch(x,y,x+(rnd()-.5)*r*1.6,y+(.27+.82*rnd())*r,width*.56,depth+1)
   }
  }
  c.strokeStyle='#fff';c.lineJoin='round';c.lineCap='round'
  for(const [opacity,span] of [[.045,10],[.16,3],[.95,1]]){
   c.globalAlpha=opacity*width*.41;c.lineWidth=width*span;c.stroke(path)
  }
 }
 return {tex,draw(v){
  seed=v
  c.globalAlpha=1;c.fillStyle='#000';c.fillRect(0,0,512,512)
  branch(256,0,171+159*rnd(),512,2.45,0)
  tex.needsUpdate=true
 }}
}

const overcast=`
uniform samplerCube clearSky;
uniform sampler2D clouds,bolt;
uniform float strength,rain,flash,t;
uniform vec3 fogCol;
uniform vec2 strike;
uniform bool dusk,midnight;
varying vec3 direction;
void main(){
 vec3 d=normalize(direction);
 float y=max(d.y,0.);
 vec3 base=textureCube(clearSky,d).rgb;
 vec2 wind=vec2(.024,.009)*t;
 // Two turbulent layers with differing heights and speeds. Compress the
 // projection below the cloud shelf to avoid swimming at grazing angles.
 vec2 p=d.xz*(.055/(y+.045));
 float field=texture2D(clouds,p+wind).b;
 vec2 low=p*vec2(1.79,2.34)+wind*1.52+.027*field;
 float vapour=.58*field+.26*texture2D(clouds,low).b+.16*texture2D(clouds,low*2.43-wind*.67).b;
 float billow=smoothstep(.26,.63,vapour);
 float cover=smoothstep(.245,.62,vapour+.29*strength);
 float rim=texture2D(clouds,p+wind+vec2(-.007,.014)).b-field;
 vec3 edge=midnight?vec3(.079,.095,.194):mix(vec3(.43,.568,.655),vec3(.24,.364,.425),rain);
 if(dusk)edge=mix(vec3(.87,.331,.174),vec3(.417,.233,.21),rain);
 vec3 core=midnight?vec3(.0035,.007,.032):mix(vec3(.052,.103,.144),vec3(.023,.048,.076),rain);
 float dark=clamp(.73*billow-.43*rim+.28*smoothstep(.03,.48,y),0.,1.);
 vec3 col=mix(edge,core,dark);
 // A slightly warmer gap over the horizon and rain shafts below the shelf.
 float gap=exp(-9.*y)*(1.-.73*billow);
 float curtain=texture2D(clouds,d.xz*2.+wind*2.).b;
 col+=edge*gap*.42;
 col=mix(col,fogCol,exp(-y*(11.+curtain*8.))*.9);
 col=mix(col,fogCol,rain*exp(-y*9.)*(.08+.58*curtain));
 float lid=mix(.41,.91,cover)+.09*strength;
 col=mix(base,col,clamp(lid*min(1.,strength*2.4),0.,1.));
 // Let a diffuse moon halo shine through the thinner rain clouds at night.
 if(midnight){
   float radius=length(d-normalize(vec3(-.085,.228,-1.)));
   col+=base*smoothstep(.47,1.,strength)*exp(-radius*10.)*(.71-.46*billow);
 }
 if(flash>.001){
  float facing=dot(d.xz,strike);
  vec2 uv=vec2(dot(d.xz,vec2(strike.y,-strike.x))*1.48+.5,1.-y*1.72);
  float f=texture2D(bolt,clamp(uv,.0,1.)).r;
  float glow=exp(-13.*length(vec2(uv.x-.5,(uv.y-.54)*.47)));
  float channel=f*smoothstep(.004,.09,y)*(1.-smoothstep(.32,.56,y))*(.62+.38*(1.-billow));
  col+=vec3(.62,.86,1.)*flash*(.074+max(facing,0.)*(.86*glow+channel*3.4));
 }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`

// Wrap near and distant rain in world space. The angle and length of each
// streak follow the projected relative velocity, including rear-view shots.
const streaks=`
uniform vec3 eyeSpeed;
uniform float t,rain;
attribute vec4 seed;
varying vec2 st;
varying float alpha;
void main(){
 vec3 extent=mix(vec3(14.,9.,14.),vec3(52.,19.,52.),step(.4,seed.w));
 vec3 speed=vec3(2.8+rain*4.5,-12.-seed.w*9.,.8+rain*1.7);
 vec3 p=mod(seed.xyz*extent+t*speed-cameraPosition,extent)-extent*.5;
 vec3 q=mat3(viewMatrix)*p;
 float z=-q.z;
 if(z<.42||p.y+cameraPosition.y<-.16){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec3 v=mat3(viewMatrix)*(speed-eyeSpeed);
 vec2 projected=v.xy+v.z*q.xy/z;
 float span=length(projected);
 vec2 dir=projected/max(span,.0001);
 float sz=max(.0062,z*.00223);
 float len=min(.24+.26*rain,span*(.008+.010*seed.y));
 q.xy+=position.x*sz*vec2(dir.y,-dir.x)+position.y*len*dir;
 st=uv;
 float edge=max(abs(p.x),abs(p.z))*2./extent.x;
 alpha=(.27+.35*seed.z)*smoothstep(.47,1.7,z)*(1.-smoothstep(.72,1.,edge))*smoothstep(0.,.16,rain);
 gl_Position=projectionMatrix*vec4(q,1.);
}`

export function buildWeather(scene,sun,fill,noise){
 const bolt=lightning()
 const u={strength:0,rain:0,flash:0,t:0,midnight:false,dusk:false,clouds:noise,clearSky:null,
  strike:new T.Vector2(),bolt:bolt.tex,fogCol:scene.fog.color,eyeSpeed:new T.Vector3()}
 for(const k of Object.keys(u))u[k]={value:u[k]}
 const sky=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
  uniforms:u,side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 direction;
   void main(){direction=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
  fragmentShader:overcast
 }))
 sky.name='Monsoon sky';sky.frustumCulled=false;sky.renderOrder=90;sky.visible=false
 const mesh=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1)
 mesh.setIndex(quad.index);mesh.setAttribute('position',quad.attributes.position);mesh.setAttribute('uv',quad.attributes.uv)
 const count=8600
 let seed=173
 const a=Float32Array.from({length:count*4},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
 mesh.setAttribute('seed',new T.InstancedBufferAttribute(a,4))
 const rain=new T.Mesh(mesh,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:streaks,fragmentShader:`varying vec2 st;varying float alpha;uniform bool midnight;uniform float flash;
   void main(){
    float fade=1.-abs(st.y*2.-1.);
    vec3 col=midnight?vec3(.31,.445,.71):vec3(.62,.809,.93);
    gl_FragColor=vec4(col+flash*.3,alpha*fade*(1.-abs(2.*st.x-1.)));
    #include <colorspace_fragment>
   }`}))
 rain.name='Wind-driven rain';rain.renderOrder=30;rain.frustumCulled=false;rain.visible=false
 scene.add(sky,rain)
 const rest={sun:new T.Color(),sky:new T.Color(),ground:new T.Color(),fog:new T.Color()}
 const last=new T.Vector3(),heading=new T.Vector3(),c=new T.Color()
 let prev=-1,interval=-1,dirty=false
 function capture(){
  rest.sun.copy(sun.color);rest.strength=sun.intensity
  rest.sky.copy(fill.color);rest.ground.copy(fill.groundColor);rest.hemi=fill.intensity
  rest.fog.copy(scene.fog.color);rest.density=scene.fog.density
  rest.env=scene.environmentIntensity
  u.clearSky.value=scene.background
 }
 function update(cam,t,night,dusk,quality){
  const w=weather.amount,r=weather.rain
  if(!w&&!dirty)return
  dirty=!!w
  sky.visible=dirty;rain.visible=r>0
  const dt=t-prev
  const vel=u.eyeSpeed.value
  if(dt<=0||dt>.26||prev<0)vel.set(0,0,0)
  else vel.copy(cam.position).sub(last).multiplyScalar(1/dt).clampLength(0,74)
  last.copy(cam.position);prev=w?t:-1
  mesh.instanceCount=Math.floor(count*(.22+.78*r)*[.59,.81,1][quality])
  // A single soft flash at uneven intervals, followed by delayed thunder.
  const cycle=Math.floor(t/10.8),age=t-cycle*10.8-1.4-(cycle*1.913%3.7)
  if(dt<0||!w)interval=-1
  const charge=T.MathUtils.smoothstep(w,.48,.88)
  const lit=charge>0&&age>=0&&age<1.5
  if(lit&&interval!==cycle){
   interval=cycle
   cam.getWorldDirection(heading)
   const azimuth=Math.atan2(heading.x,heading.z)+Math.sin(cycle*34+1)*.31
   u.strike.value.set(Math.sin(azimuth),Math.cos(azimuth))
   bolt.draw(cycle+1173)
   weather.pan=u.strike.value.x*cam.matrixWorld.elements[0]+u.strike.value.y*cam.matrixWorld.elements[2]
  }
  const sec=age-.85
  weather.thunder=sec<0?0:charge*(Math.exp(-sec*5.1)+.48*Math.exp(-sec*.74)*(.82+.18*Math.cos(sec*10.)))
  const flash=weather.flash=weather.flashes&&lit?charge*T.MathUtils.smoothstep(age,0,.085)*Math.exp(-Math.max(0,age-.085)*3.3):0
  u.midnight.value=night;u.dusk.value=dusk;u.strength.value=w
  u.rain.value=r;u.t.value=t;u.flash.value=flash
  const cloud=1-(1-w)**2
  const fog=scene.fog
  fog.color.copy(rest.fog).lerp(c.set(night?0x333464:dusk?0xa79094:0x81a6b3),cloud)
  fog.color.lerp(c.set(0xc2d6f1),flash*(night?.24:.39))
  fog.density=rest.density+(night?.0019:.00254)*r
  scene.environmentIntensity=rest.env*(1.-.53*cloud)+.16*flash
  sun.color.copy(rest.sun).lerp(c.set(0xcde5fe),cloud*.91)
  sun.intensity=rest.strength*(1-cloud*.67)+flash*1.15
  fill.color.copy(rest.sky).lerp(c.set(night?0x98b2f7:0xb8d6f9),cloud)
  fill.groundColor.copy(rest.ground).lerp(c.set(night?0x6169a9:0x7199b2),cloud)
  fill.intensity=rest.hemi*(1.+cloud*.10)+flash*.77
 }
 return {capture,update,rain}
}
