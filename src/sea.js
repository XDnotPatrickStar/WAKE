import * as T from 'three'
import {bands,islands,clamp,swell,mapId,surfZones} from './sim.js'

const daySun=new T.Vector3(.52,.78,-.36).normalize()
const eveningSun=new T.Vector3(-.116,.141,-1).normalize()
function panorama(renderer,sunDir,evening=false){
 // Bake the cloud volume once into the sky and reflection probe.
 const cube=new T.WebGLCubeRenderTarget(768,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const cam=new T.CubeCamera(.1,20,cube),sky=new T.Scene()
 const mat=new T.ShaderMaterial({side:T.BackSide,defines:evening?{SUNDOWN:1}:{},uniforms:{sun:{value:sunDir}},
 vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 dir;uniform vec3 sun;
 float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float n(vec3 p){
   vec3 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
   vec3 s=vec3(1,0,0);
   return mix(mix(mix(hash(a),hash(a+s),f.x),mix(hash(a+s.yxz),hash(a+s+s.yxz),f.x),f.y),
    mix(mix(hash(a+s.zyx),hash(a+s+s.zyx),f.x),mix(hash(a+s.zyx+s.yxz),hash(a+1.),f.x),f.y),f.z);
 }
 float density(vec3 p){
  float h=p.y;
  float a=n(p)*.56+n(p*2.12+.4)*.26+n(p*4.39)*.125+n(p*9.2)*.06+n(p*18.8)*.03;
  return clamp((a-.514-abs(h-1.3)*.34)*9.,0.,1.);
 }
 void main(){
  vec3 d=normalize(dir);
  float mu=max(0.,dot(d,sun)),y=max(.0,d.y);
  #ifdef SUNDOWN
  // Optical depth increases rapidly near the horizon. In the anti-solar
  // direction the warm band gives way to a cooler violet afterglow.
  float east=pow(max(0.,dot(d.xz,sun.xz)),3.);
  vec3 horizon=mix(vec3(.88,.38,.365),vec3(1.,.50,.17),east);
  vec3 col=mix(horizon,vec3(.53,.204,.35),smoothstep(.03,.35,y));
  col=mix(col,vec3(.063,.096,.314),smoothstep(.08,.64,y));
  col=mix(col,vec3(.013,.024,.115),smoothstep(.5,1.,y));
  col+=vec3(.34,.084,.016)*pow(mu,4.)+vec3(.74,.238,.046)*pow(mu,29.);
  #else
  vec3 col=mix(vec3(.69,.891,.99),vec3(.055,.43,.864),1.-exp(-y*5.9));
  col=mix(col,vec3(.009,.125,.498),pow(y,.7));
  col+=vec3(.3,.25,.19)*pow(mu,8.)+vec3(.66,.59,.44)*pow(mu,250.);
  #endif
  if(d.y>.007){
   vec3 sum=vec3(0.); float a=0.;
   #ifdef SUNDOWN
   // Interleave the cloud samples along each view ray to hide layer banding.
   float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
   #endif
   for(int i=0;i<22;i++){
    float h=.85+float(i)*.044;
    #ifdef SUNDOWN
    h+=.044*jitter;
    #endif
    vec3 p=d*(h/max(d.y,.015));
    #ifdef SUNDOWN
    p.xz=p.xz*vec2(.57,.86)+vec2(7.22,-4.41);
    #else
    p.xz=p.xz*.52+vec2(11.2,-6.75);
    #endif
    float w=density(p);
    if(w>.001){
     float shade=density(p+sun*.103);
     float k=(1.-a)*w*.49;
     #ifdef SUNDOWN
     float rim=clamp(.56-.67*shade+.48*w+(.97-h)*.26,0.,1.);
     vec3 shadow=mix(vec3(.141,.080,.216),vec3(.506,.112,.139),east);
     vec3 edge=mix(vec3(1.08,.407,.339),vec3(1.65,.711,.219),east);
     vec3 cloud=mix(shadow,edge,smoothstep(.14,.83,rim));
     cloud+=vec3(.50,.186,.061)*pow(mu,9.)*(.67+rim);
     #else
     vec3 cloud=mix(vec3(.45,.606,.773),vec3(1.27,1.23,1.15),clamp(.68-shade*.66+(h-1.2)*1.45+.6*w,0.,1.));
     #endif
     sum+=k*cloud; a+=k;
    }
    if(a>.996)break;
   }
   #ifdef SUNDOWN
   col=mix(col,col*(1.-a)+sum,smoothstep(.006,.122,y)*.98*(1.-.76*pow(mu,130.)));
   #else
   col=mix(col,col*(1.-a)+sum,smoothstep(.015,.145,y)*.96);
   #endif
  }
  #ifdef SUNDOWN
  float theta=length(d-sun);
  col+=vec3(.9,.42,.107)*exp(-theta*12.)+vec3(1.,.35,.157)*exp(-theta*45.);
  col=mix(col,vec3(1.,1.,.808),1.-smoothstep(.025,.0285,theta));
  col=mix(vec3(.026,.105,.153),col,smoothstep(-.16,.0,d.y));
  #else
  col+=smoothstep(.99984,.99993,mu)*vec3(1.);
  col=mix(vec3(.036,.297,.39),col,smoothstep(-.16,.0,d.y));
  #endif
  gl_FragColor=vec4(col,1.);
 }`})
 const mesh=new T.Mesh(new T.BoxGeometry(10,10,10),mat);sky.add(mesh);cam.update(renderer,sky)
 mat.dispose();mesh.geometry.dispose()
 return cube
}
function noiseTex(){
 // Periodic multi-scale surface normals, foam and a refractive caustic atlas.
 const n=512,buf=new Uint8Array(n*n*4),h=new Float32Array(n*n)
 let seed=3254
 function rnd(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
 for(let f=4;f<=256;f*=2){
  const grid=Float32Array.from({length:f*f},()=>rnd()-.5),mask=f-1
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   let px=x*f/n,py=y*f/n,i=px|0,j=py|0,u=px-i,v=py-j
   u=u*u*(3-2*u);v=v*v*(3-2*v)
   const a=j*f,b=((j+1)&mask)*f,l=(i+1)&mask
   h[y*n+x]+=((grid[a+i]*(1-u)+grid[a+l]*u)*(1-v)+(grid[b+i]*(1-u)+grid[b+l]*u)*v)*(4/f)**.66
  }
 }
 const f=16,pts=Array.from({length:f*f},()=>[rnd(),rnd()])
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const j=y*n+x,k=j*4
  buf[k]=255*clamp(.5+6*(h[y*n+((x+1)%n)]-h[y*n+((x+n-1)%n)]))
  buf[k+1]=255*clamp(.5+6*(h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x]))
  buf[k+2]=255*clamp(.5+h[j]*.79)
  let a=9,b=9,px=x*f/n+h[j]*.32,py=y*f/n+h[(j+97312)%h.length]*.34
  for(let u=Math.floor(px)-1;u<=Math.floor(px)+1;u++)for(let v=Math.floor(py)-1;v<=Math.floor(py)+1;v++){
   const p=pts[(u&15)+(v&15)*16],d=(px-u-p[0])**2+(py-v-p[1])**2
   if(d<a){b=a;a=d}else if(d<b)b=d
  }
  buf[k+3]=255*Math.exp(-12*(Math.sqrt(b)-Math.sqrt(a)))
 }
 const tex=new T.DataTexture(buf,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
function makeDepth(){
 const size=1024,data=new Uint8Array(size*size);data.fill(255)
 for(const p of islands){
  const r=p.r+136,x=p.x+332,z=p.z+512
  for(let j=Math.max(0,Math.floor(z-r));j<Math.min(size,z+r);j++)for(let i=Math.max(0,Math.floor(x-r));i<Math.min(size,x+r);i++){
   let d=Math.sqrt((i-x)**2+(j-z)**2)-p.r
   data[i+j*size]=Math.min(data[i+j*size],Math.max(0,d*2))
  }
 }
 const tex=new T.DataTexture(data,size,size,T.RedFormat)
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex
}
function makeWake(){
 const target=new T.WebGLRenderTarget(1024,1024,{type:T.HalfFloatType,depthBuffer:false})
 const scene=new T.Scene(),cam=new T.Camera()
 const geom=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(24000*3),3),info=new T.BufferAttribute(new Float32Array(24000*3),3)
 geom.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));geom.setAttribute('info',info.setUsage(T.DynamicDrawUsage))
 const mat=new T.ShaderMaterial({transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,side:T.DoubleSide,depthTest:false,depthWrite:false,forceSinglePass:true,
 vertexShader:`attribute vec3 info;varying vec3 v;
 void main(){v=info;gl_Position=vec4(position.xy/96.,0.,1.);}`,
 fragmentShader:`varying vec3 v;void main(){
  float d=abs(v.x),age=max(v.y,0.),w=.48+.31*age,r=(d-.63-age*3.45)/w;
  float a=v.z*pow(max(0.,1.-age/7.),2.)*smoothstep(.012,.105,age);
  float wave=a*.365*cos(r*1.57)*exp(-.42*r*r);
  float foam=a*(exp(-r*r*.8)*.92+1.25*exp(-d*d/(.28+age*3.8))+.33*smoothstep(0.,1.,-r));
  gl_FragColor=vec4(wave,foam,0.,0.);
 }`})
 const mesh=new T.Mesh(geom,mat);mesh.frustumCulled=false;scene.add(mesh)
 const centre=new T.Vector2()
 function draw(renderer,boats,t){
  centre.set(boats[0].x,boats[0].z)
  let n=0
  function vert(p,s){
   const age=t-p.t,w=(3.4+age*5.12)*s
   pos.setXYZ(n,p.x-centre.x+p.dx*w,p.z-centre.y+p.dz*w,0)
   info.setXYZ(n++,w,age,p.power)
  }
  for(const b of boats){
   const a=b.wake.nodes
   for(let i=1;i<a.length;i++){
    const p=a[i-1],q=a[i]
    if(q.cut||Math.abs(p.x-centre.x)>138||Math.abs(p.z-centre.y)>138||n+6>=pos.count)continue
    vert(p,-1);vert(p,1);vert(q,1);vert(q,1);vert(q,-1);vert(p,-1)
   }
  }
  pos.needsUpdate=info.needsUpdate=true;geom.setDrawRange(0,n)
  renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.render(scene,cam);renderer.setRenderTarget(null)
 }
 return {target,centre,draw}
}
const vert=`
uniform int circuit;
uniform float t;
uniform vec2 focus;uniform float amplitude;
uniform sampler2D trail;
uniform mat4 lightMatrix;
varying vec3 world,shadow;
varying vec2 slope,wake;
varying float crest;
vec2 trailAt(vec2 p){
 vec2 a=(p-focus)/192.;
 return texture2D(trail,a+.5).rg*(1.-smoothstep(.405,.496,max(abs(a.x),abs(a.y))));
}
void main(){
 vec2 p=position.xz+focus; float h=0.;
 slope=vec2(0.);
 ${bands.map(([kx,kz,w,a,phase])=>`{
 vec2 k=vec2(${kx},${kz});
 float u=dot(k,p)-t*${w}+${phase},s=sin(u);
 h+=${a}*(s+.15*s*s-.075);
 slope+=${a}*k*cos(u)*(1.+.3*s);
 }`).join('\n')}
 if(circuit==1){h*=.84;slope*=.84;}
 if(circuit==2){
 ${surfZones.map(([x,z,kx,kz,w,a,falloff])=>`{
  vec2 k=vec2(${kx},${kz}),d=p-vec2(${x},${z});
  float f=max(0.,1.-dot(d,d)*${falloff});
  float u=dot(k,d)-t*${w};
  h+=${a}*f*f*sin(u);
  slope+=${a}*f*(f*k*cos(u)-4.*${falloff}*d*sin(u));
 }`).join('\n')}
 }
 h*=amplitude;slope*=amplitude;crest=h;
 wake=trailAt(p);
 if(dot(p-focus,p-focus)<17000.){
 vec2 e=vec2(.19,0.);
 slope+=vec2(trailAt(p+e).r-trailAt(p-e).r,trailAt(p+e.yx).r-trailAt(p-e.yx).r)/.38;
 }
 world=vec3(p.x,h+wake.r,p.y);
 shadow=(lightMatrix*vec4(world,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const frag=`
#include <packing>
uniform int circuit;
varying vec3 world,shadow;
varying vec2 slope,wake;
varying float crest;
uniform sampler2D detail,bed,reflection,shadows;
uniform vec3 sun,fogCol;
uniform bool dusk;
uniform vec2 screen;
uniform float t;
uniform vec4 hulls[6];
float shore(vec2 p){return texture2D(bed,(p-vec2(180.,0.))/1024.+.5).r*127.5;}
void main(){
 vec2 p=world.xz; vec3 eye=cameraPosition-world;
 float d=length(eye);eye/=d;
 vec4 a=texture2D(detail,p*.052+vec2(t*.015,t*.011));
 vec4 b=texture2D(detail,p.yx*.119-vec2(t*.021,t*.015));
 vec4 c=texture2D(detail,p*.28+vec2(t*.018,-t*.025));
 vec2 ripple=((a.rg+b.gr+c.rg)-1.5)*(.087+.045*min(1.,wake.g));
 vec3 n=normalize(vec3(-slope.x+ripple.x,1.,-slope.y+ripple.y));
 float nv=clamp(dot(n,eye),.01,1.);
 vec3 ray=refract(-eye,n,.7502);
 float sandDist=shore(p);
 float dep=clamp(.88+sandDist*.123+world.y,.14,16.);
 vec2 sand=p+ray.xz*dep/max(-ray.y,.32);
 float reef=texture2D(detail,sand*.014).b;
 dep=clamp(.78+shore(sand)*(.062+.105*reef)+world.y,.15,14.);
 vec2 wav=texture2D(detail,sand*.065+t*.012).rg-.5;
 vec4 floorTex=texture2D(detail,sand*.11+wav*.013);
 float caust=texture2D(detail,sand*.058+wav*.018+vec2(.011*t,0.)).a;
 caust+=texture2D(detail,sand.yx*.064+wav*.021-vec2(.008*t,.011*t)).a;
 vec3 deep=mix(vec3(.002,.174,.245),vec3(.002,.048,.137),smoothstep(2.,12.,dep));
 vec3 shallow=mix(vec3(.48,.79,.58),vec3(.015,.625,.56),smoothstep(.1,2.6,dep));
 if(circuit==1){deep*=vec3(1.,.88,1.2);shallow*=vec3(.78,.85,1.12);}
 if(circuit==2){
  deep*=vec3(.9,1.07,.83);
  shallow=mix(vec3(.18,.39,.29),vec3(.01,.56,.39),smoothstep(.1,2.5,dep));
 }
 shallow*=.68+.49*floorTex.b+smoothstep(.22,1.11,caust)*.94;
 vec3 col=mix(deep,shallow,exp(-.30*max(0.,dep-1.)/max(.43,-ray.y)));
 col*=.9+.19*dot(n,sun)+.18*crest;
 if(dusk)col=col*vec3(.97,.692,.80)+vec3(.007,.002,.022);
 float occlusion=1.;
 for(int i=0;i<6;i++){
  vec4 h=hulls[i];vec2 delta=p-h.xy;
  vec2 uv=vec2(dot(delta,h.zw)*.63,dot(delta,vec2(-h.w,h.z))*1.41);
  occlusion*=1.-.87*exp(-dot(uv,uv)*1.1);
 }
 float border=max(abs(shadow.x-.5),abs(shadow.y-.5));
 float light=1.;
 if(border<.499){
  float v=unpackRGBAToDepth(texture2D(shadows,shadow.xy));
  vec2 o=vec2(.00055,0.);
  float k=shadow.z-.00052;
  float shade=.24*step(v,k)+.19*(step(unpackRGBAToDepth(texture2D(shadows,shadow.xy+o)),k)+step(unpackRGBAToDepth(texture2D(shadows,shadow.xy-o)),k)+step(unpackRGBAToDepth(texture2D(shadows,shadow.xy+o.yx)),k)+step(unpackRGBAToDepth(texture2D(shadows,shadow.xy-o.yx)),k));
  light-=.38*shade*(1.-smoothstep(.42,.5,border));
 }
 vec2 uv=gl_FragCoord.xy/screen;
 vec2 distortion=(n.xz+vec2(0.,.08*world.y))*.127*clamp(24./d,.24,1.);
 vec2 reflectUV=vec2(1.-uv.x,uv.y)+distortion;
 vec3 refl=texture2D(reflection,clamp(reflectUV,.003,.997)).rgb;
 float fresnel=.043+.85*pow(1.-nv,4.45);
 col=mix(col*light,refl,fresnel)*occlusion;
 vec3 halfV=normalize(sun+eye);
 float spec=max(dot(n,halfV),0.);
 float glint=pow(spec,570.)*5.6+pow(spec,72.)*.34;
 float scatter=dot(normalize(n+vec3(c.r-.5,0.,c.g-.5)*.56),halfV);
 glint+=pow(max(0.,scatter),360.)*1.8;
 if(dusk){
  float shine=pow(max(0.,dot(-normalize(eye.xz),normalize(sun.xz))),49.);
  float twinkle=pow(max(0.,scatter),122.);
  col+=light*(vec3(1.,.491,.108)*glint+vec3(.86,.229,.049)*shine*(.124+twinkle*1.7));
 }else col+=light*vec3(1.,.946,.795)*glint;
 float edge=sandDist+.9*world.y;
 float surf=(1.-smoothstep(.5,5.5,edge))*(.84+.53*sin(3.*edge-t*2.3+a.b*4.));
 float froth=surf+1.37*(1.-exp(-.80*wake.g))+smoothstep(.49,.84,crest)*.48;
 vec4 fine=texture2D(detail,p*.86+.03*b.rg+t*.06);
 float mask=smoothstep(.14,1.28,froth+(a.b*.6+b.b+c.b*1.32+fine.b*1.45-2.185)*1.73-.065);
 mask*=smoothstep(.025,.33,froth);
 col=mix(col,vec3(.027,.56,.61),smoothstep(.08,.95,froth)*.25);
 col=mix(col,(dusk?vec3(.99,.814,.747):vec3(.86,.975,1.))*(.76+.27*fine.b+.13*fine.a)*light,mask*.97);
 col=mix(col,fogCol,1.-exp(-d*d*.00000361));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`
function oceanGrid(res){
 const geom=new T.PlaneGeometry(2,2,res,res);geom.rotateX(-Math.PI*.5)
 const pos=geom.attributes.position
 for(let i=0;i<pos.count;i++){
  let x=pos.getX(i),z=pos.getZ(i),r=Math.max(Math.abs(x),Math.abs(z))
  const s=24+68*r*r+1520*r**13
  pos.setXYZ(i,x*s,0,z*s)
 }
 return geom
}
export function buildSea(scene,renderer,sun){
 const sunDir=daySun.clone(),daylight=panorama(renderer,sunDir)
 scene.background=daylight.texture;scene.environment=daylight.texture;scene.environmentIntensity=.45
 const fill=scene.children.find(o=>o.isHemisphereLight)
 const defaults={fog:scene.fog.color.clone(),sun:sun.color.clone(),strength:sun.intensity,
  sky:fill?.color.clone(),ground:fill?.groundColor.clone(),ambient:fill?.intensity}
 let evening=null,refresh=false
 const mirror=new T.PerspectiveCamera(),rt=new T.WebGLRenderTarget(800,450),wake=makeWake()
 const uniforms={t:0,dusk:false,circuit:mapId,amplitude:1,focus:wake.centre,reflection:rt.texture,detail:noiseTex(),bed:makeDepth(),trail:wake.target.texture,
 sun:sunDir,lightMatrix:sun.shadow.matrix,shadows:null,fogCol:scene.fog.color,screen:new T.Vector2(),hulls:Array.from({length:6},()=>new T.Vector4(2000,2000,1,0))}
 for(const k in uniforms)uniforms[k]={value:uniforms[k]}
 const material=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide})
 const mesh=new T.Mesh(oceanGrid(384),material);mesh.frustumCulled=false;mesh.renderOrder=2;scene.add(mesh)
 mesh.onBeforeRender=()=>{uniforms.shadows.value=sun.shadow.map?.texture||null}
 const up=new T.Vector3(),look=new T.Vector3()
 const clip=[new T.Plane(new T.Vector3(0,1,0),.21)]
 function setSunset(enabled){
  const dusk=!!enabled
  if(uniforms.dusk.value===dusk)return
  if(dusk&&!evening)evening=panorama(renderer,eveningSun,true)
  scene.background=scene.environment=(dusk?evening:daylight).texture
  scene.environmentIntensity=dusk?.58:.45
  scene.fog.color.set(dusk?0xffb092:defaults.fog)
  sunDir.copy(dusk?eveningSun:daySun)
  sun.color.set(dusk?0xffb157:defaults.sun)
  sun.intensity=dusk?3.18:defaults.strength
  if(fill){
   fill.color.set(dusk?0xffc7cc:defaults.sky)
   fill.groundColor.set(dusk?0x7898c6:defaults.ground)
   fill.intensity=dusk?1.59:defaults.ambient
  }
  uniforms.dusk.value=dusk
  renderer.shadowMap.needsUpdate=true
  refresh=true
 }
 let grid=384
 function resize(q){
  renderer.getDrawingBufferSize(uniforms.screen.value)
  const s=uniforms.screen.value,f=[.28,.43,.6][q];rt.setSize(Math.floor(s.x*f),Math.floor(s.y*f))
  const r=[224,320,384][q]
  if(grid!==r){mesh.geometry.dispose();mesh.geometry=oceanGrid(r);grid=r}
 }
 function update(cam,boats,t,fx,reflect){
  uniforms.t.value=t;uniforms.amplitude.value=swell
  for(let j=0;j<6;j++){
   const h=uniforms.hulls.value[j],b=boats[j]
   if(b)h.set(b.x,b.z,Math.sin(b.heading),-Math.cos(b.heading))
   else h.set(2000,2000,1,0)
  }
  wake.draw(renderer,boats,t)
  if(!reflect&&!refresh)return
  refresh=false
  mirror.copy(cam,false);mirror.position.y*=-1
  cam.getWorldDirection(look);look.y*=-1
  up.set(0,1,0).applyQuaternion(cam.quaternion);up.y*=-1;mirror.up.copy(up);mirror.lookAt(look.add(mirror.position))
  mesh.visible=false;fx.visible=false
  renderer.setRenderTarget(rt);renderer.clippingPlanes=clip
  renderer.render(scene,mirror)
  renderer.clippingPlanes=[];renderer.setRenderTarget(null)
  mesh.visible=true;fx.visible=true
 }
 function changeMap(){
  uniforms.bed.value.dispose()
  uniforms.bed.value=makeDepth()
  uniforms.circuit.value=mapId
  refresh=true
 }
 return {resize,update,setSunset,sunDir,changeMap}
}
