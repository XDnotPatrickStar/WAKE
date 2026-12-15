import * as T from 'three'
import {canalDepth,lightClouds} from './clouds.js'
import {buildWeather,weather,setStorm} from './weather.js'
import {bands,islands,clamp,swell,mapId,surfZones} from './sim.js'

const daySun=new T.Vector3(.52,.78,-.36).normalize()
const eveningSun=new T.Vector3(-.116,.141,-1).normalize()
const moon=new T.Vector3(-.085,.228,-1).normalize()
function panorama(renderer,sunDir,evening=false,night=false){
 // Bake the cloud volume once into the sky and reflection probe.
 // At night a linear eight-bit target would posterise the deep blue gradient.
 const cube=new T.WebGLCubeRenderTarget(night?896:768,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
  type:night?T.HalfFloatType:T.UnsignedByteType})
 const cam=new T.CubeCamera(.1,20,cube),sky=new T.Scene()
 const mat=new T.ShaderMaterial({side:T.BackSide,defines:night?{MOONLIT:1}:evening?{SUNDOWN:1}:{},uniforms:{sun:{value:sunDir}},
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
 #ifdef MOONLIT
 // A sparse 3D lattice avoids seams at the edges of the six sky faces.
 float stars(vec3 p){
  vec3 cell=floor(p);
  vec3 q=fract(p)-.25-.5*vec3(hash(cell),hash(cell+13.4),hash(cell+17.2));
  return smoothstep(.88,.99,hash(cell+9.81))*exp(-dot(q,q)*62.);
 }
 vec3 nightSky(vec3 d,float y){
  float theta=length(d-sun);
  float city=n(d*3.6+18.);
  vec3 band=mix(vec3(.101,.056,.25),vec3(.419,.122,.095),smoothstep(.24,.77,city));
  vec3 col=mix(band,vec3(.034,.023,.156),smoothstep(-.015,.186,y));
  col=mix(col,vec3(.004,.009,.072),smoothstep(.10,.46,y));
  col=mix(col,vec3(.0015,.003,.024),smoothstep(.22,1.,y));
  col+=smoothstep(.076,.29,y)*(stars(d*75.)*vec3(1.05,1.32,1.75)+stars(d*142.+41.)*vec3(.81,.72,.55));
  vec3 ice=vec3(.42,.67,1.);
  col+=ice*(.138*exp(-theta*5.)+.49*exp(-theta*26.));
  // A mottled lunar disc with a soft edge and scattered light in its inner halo.
  vec3 uv=(d-sun)*31.;
  float grain=.56*n(uv*3.8)+.28*n(uv*7.)+.16*n(uv*17.);
  float albedo=.409+.47*smoothstep(.33,.66,grain)+.058*(1.-dot(uv,uv));
  col=mix(col,vec3(.79,.91,1.02)*albedo,1.-smoothstep(.030,.033,theta));
  col+=ice*.16*exp(-abs(theta-.031)*72.);
  if(y>.012){
   // Thin clouds lit from the horizon, with a cold rim facing the moon.
   vec3 q=vec3(d.xz*vec2(.33,.81)/max(.046,y)+vec2(8.1,2.3),21.);
   float a=.58*n(q)+.25*n(q*2.04)+.12*n(q*4.25)+.05*n(q*9.);
   float veil=smoothstep(.51,.713,a)*smoothstep(.016,.09,y)*(1.-smoothstep(.22,.87,y));
   vec3 wisps=mix(band*.54,vec3(.047,.065,.168),smoothstep(.025,.26,y));
   wisps+=ice*(.12+.27*exp(-theta*4.))*(1.-smoothstep(.54,.75,a));
   col=mix(col,wisps,veil*.69*smoothstep(.029,.104,theta));
  }
  return mix(vec3(.004,.014,.051),col,smoothstep(-.15,0.,d.y));
 }
 #endif
 void main(){
  vec3 d=normalize(dir);
  float mu=max(0.,dot(d,sun)),y=max(.0,d.y);
  #ifdef MOONLIT
  vec3 col=nightSky(d,y);
  #else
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
 if(mapId===7)return canalDepth()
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
 const geom=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(33600*3),3),info=new T.BufferAttribute(new Float32Array(33600*3),3)
 geom.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));geom.setAttribute('info',info.setUsage(T.DynamicDrawUsage))
 const mat=new T.ShaderMaterial({transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,side:T.DoubleSide,depthTest:false,depthWrite:false,forceSinglePass:true,
 vertexShader:`attribute vec3 info;varying vec3 v;varying float ownTrail;
 void main(){v=info;ownTrail=position.z;gl_Position=vec4(position.xy/96.,0.,1.);}`,
 fragmentShader:`varying vec3 v;varying float ownTrail;void main(){
  float d=abs(v.x),age=max(v.y,0.),w=.48+.31*age,r=(d-.63-age*3.45)/w;
  float a=v.z*pow(max(0.,1.-age/7.),2.)*smoothstep(.012,.105,age);
  float wave=a*.365*cos(r*1.57)*exp(-.42*r*r);
  float foam=a*(exp(-r*r*.8)*.92+1.25*exp(-d*d/(.28+age*3.8))+.33*smoothstep(0.,1.,-r));
  gl_FragColor=vec4(wave,foam,foam*ownTrail,0.);
 }`})
 const mesh=new T.Mesh(geom,mat);mesh.frustumCulled=false;scene.add(mesh)
 const centre=new T.Vector2()
 function draw(renderer,boats,t){
  centre.set(boats[0].x,boats[0].z)
  let n=0,player=0
  function vert(p,s){
   const age=t-p.t,w=(3.4+age*5.12)*s
   pos.setXYZ(n,p.x-centre.x+p.dx*w,p.z-centre.y+p.dz*w,player)
   info.setXYZ(n++,w,age,p.power)
  }
  for(const b of boats){
   player=b.id===0?1:0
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
varying vec2 slope;
varying vec3 wake;
varying float crest;
vec3 trailAt(vec2 p){
 vec2 a=(p-focus)/192.;
 return texture2D(trail,a+.5).rgb*(1.-smoothstep(.405,.496,max(abs(a.x),abs(a.y))));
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
varying vec2 slope;
varying vec3 wake;
varying float crest;
uniform sampler2D detail,bed,reflection,shadows;
uniform vec3 sun,fogCol;
uniform vec4 ribbon;
uniform bool dusk;
uniform vec2 screen;
uniform float t,screenRise;
uniform vec4 hulls[8];
uniform float cloud,rain,flash;
// Locally expanding capillary rings. Evaluate on the displaced water in
// world coordinates. The smooth falloff suppresses grazing-angle aliasing.
vec3 ring(vec2 p){
 vec2 at=floor(p);
 vec3 r=fract(at.xyx*vec3(.1031,.103,.0973));
 r+=dot(r,r.yxz+33.33);
 vec3 h=fract((r.xxy+r.yzz)*r.zyx);
 vec2 q=fract(p)-.5-(h.xy-.5)*.41;
 float v=length(q);
 float age=fract(t*1.74+h.z);
 float dist=v-.21*age;
 float a=exp(-dist*dist*1650.)*(1.-age)*smoothstep(.02,.12,age)*(.29+.72*h.x);
 return vec3(q/max(.01,v)*a,a);
}
float canal(vec2 p){return texture2D(bed,(p-vec2(275.,0.))/1360.+.5).r;}
float shore(vec2 p){if(circuit==7)return canal(p)*23.;return texture2D(bed,(p-vec2(180.,0.))/1024.+.5).r*127.5;}
void main(){
 vec2 p=world.xz; vec3 eye=cameraPosition-world;
 if(circuit==7&&canal(p)<.015)discard;
 float d=length(eye);eye/=d;
 vec4 a=texture2D(detail,p*.052+vec2(t*.015,t*.011));
 vec4 b=texture2D(detail,p.yx*.119-vec2(t*.021,t*.015));
 vec4 c=texture2D(detail,p*.28+vec2(t*.018,-t*.025));
 vec2 ripple=((a.rg+b.gr+c.rg)-1.5)*(.087+.045*min(1.,wake.g));
 float rings=0.;
 if(rain>.0&&d<24.){
  vec3 r=ring(p*2.27)+ring(p*2.27+.446);
  r*=rain*(1.-smoothstep(5.,24.,d))*smoothstep(.03,.29,eye.y);
  ripple+=r.xy*.11;
  rings=r.z;
 }
 ripple*=1.+.27*rain;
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
 if(circuit==7){
  deep=mix(vec3(.012,.278,.54),vec3(.005,.096,.342),smoothstep(2.,8.,dep));
  shallow=mix(vec3(.62,.97,1.),vec3(.031,.633,.71),smoothstep(.2,3.8,dep));
 }
 if(circuit==6){deep*=vec3(.77,.98,1.22);shallow*=vec3(.71,.97,1.16);}
 if(circuit==1){deep*=vec3(1.,.88,1.2);shallow*=vec3(.78,.85,1.12);}
 if(circuit==2){
  deep*=vec3(.9,1.07,.83);
  shallow=mix(vec3(.18,.39,.29),vec3(.01,.56,.39),smoothstep(.1,2.5,dep));
 }
 bool night=circuit==3;
 if(circuit==5){
  deep*=vec3(.82,.99,.72);
  shallow*=vec3(.64,.95,.79);
 }
 if(night){
  deep=mix(vec3(.003,.029,.103),vec3(.002,.009,.056),smoothstep(2.,12.,dep));
  shallow=mix(vec3(.061,.174,.236),vec3(.004,.097,.165),smoothstep(.1,2.6,dep));
 }
 shallow*=.68+.49*floorTex.b+smoothstep(.22,1.11,caust)*.94;
 vec3 col=mix(deep,shallow,exp(-.30*max(0.,dep-1.)/max(.43,-ray.y)));
 col*=.9+.19*dot(n,sun)+.18*crest;
 if(dusk)col=col*vec3(.97,.692,.80)+vec3(.007,.002,.022);
 col=mix(col,col*vec3(.62,.51,.63)+vec3(.007,.024,.037),cloud*(night?.45:1.));
 float occlusion=1.;
 for(int i=0;i<8;i++){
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
 vec3 trails=vec3(0.),refl;
 float fresnel=.043+.044*rain+.85*pow(1.-nv,4.45);
 if(night){
  // Integrate the bright parts of the reflected skyline along screen vertical.
  // Wave slopes scatter the lights sideways. Extent grows towards the camera.
  // Filter sub-pixel capillaries before tracing into the high-contrast light strips.
  vec2 smoothWave=-slope+(a.rg-.5)*.067+(b.gr-.5)*.024+(c.rg-.5)*.006;
  vec3 wave=mat3(viewMatrix)*vec3(smoothWave.x,0.,smoothWave.y);
  vec2 up=normalize(vec2(-viewMatrix[1].x,viewMatrix[1].y));
  float extent=clamp(screenRise*cameraPosition.y/d,.012,.56);
  float jitter=(a.g-.5)*.087+(b.r-.5)*.023;
  reflectUV=vec2(1.-uv.x,uv.y)+vec2(wave.x*.065,wave.z*.187)*clamp(34./d,.24,1.);
  vec2 spread=up*extent;
  reflectUV+=spread*(.08+jitter);
  // A small footprint at grazing angles preserves colour. Rougher fragments
  // use prefiltered levels to keep thin window rows from sparkling on/off.
  vec2 footprint=fwidth(reflectUV)*vec2(textureSize(reflection,0));
  float lod=clamp(log2(max(1.,max(footprint.x,footprint.y)))-.7,0.,2.5);
  refl=textureLod(reflection,clamp(reflectUV,.003,.997),lod).rgb;
  for(int i=0;i<5;i++){
   vec2 q=reflectUV+spread*(.153*float(i+1));
   vec3 lightTap=textureLod(reflection,clamp(q,.003,.997),lod).rgb;
   float bright=max(max(lightTap.r,lightTap.g),lightTap.b);
   trails+=lightTap*smoothstep(.17,.77,bright)*(1.-float(i)*.113);
  }
  trails*=.246*(.66+.62*c.b)*smoothstep(.006,.062,extent);
  fresnel=.146+.757*pow(1.-nv,3.32);
 }else refl=texture2D(reflection,clamp(reflectUV,.003,.997)).rgb;
 col=(mix(col*light,refl,fresnel)+trails)*occlusion;
 vec3 halfV=normalize(sun+eye);
 float spec=max(dot(n,halfV),0.);
 float glint=pow(spec,570.)*5.6+pow(spec,72.)*.34;
 float scatter=dot(normalize(n+vec3(c.r-.5,0.,c.g-.5)*.56),halfV);
 glint+=pow(max(0.,scatter),360.)*1.8;
 glint*=1.-cloud*.946;
 if(night){
  float stripe=pow(max(0.,dot(-normalize(eye.xz),normalize(sun.xz))),81.);
  col+=vec3(.477,.709,1.)*light*(.091*glint+stripe*(.017+.175*pow(max(0.,scatter),110.)));
  col=col/(1.+.58*col);
 }else if(dusk){
  float shine=pow(max(0.,dot(-normalize(eye.xz),normalize(sun.xz))),49.);
  float twinkle=pow(max(0.,scatter),122.);
  col+=light*(vec3(1.,.491,.108)*glint+vec3(.86,.229,.049)*shine*(.124+twinkle*1.7)*(1.-cloud));
 }else col+=light*vec3(1.,.946,.795)*glint;
 float edge=sandDist+.9*world.y;
 float surf=(1.-smoothstep(.5,5.5,edge))*(.84+.53*sin(3.*edge-t*2.3+a.b*4.));
 float froth=surf+1.37*(1.-exp(-.80*wake.g))+smoothstep(.49,.84,crest)*.48;
 vec4 fine=texture2D(detail,p*.86+.03*b.rg+t*.06);
 float mask=smoothstep(.14,1.28,froth+(a.b*.6+b.b+c.b*1.32+fine.b*1.45-2.185)*1.73-.065);
 mask*=smoothstep(.025,.33,froth);
 col=mix(col,night?vec3(.006,.283,.474):vec3(.027,.56,.61),smoothstep(.08,.95,froth)*.25);
 vec3 foamColor=dusk?vec3(.99,.814,.747):vec3(.86,.975,1.);
 if(night){
  foamColor=vec3(.124,.349,.526)*(.67+.41*smoothstep(.028,.48,dot(n,sun)))+.082*refl;
  mask*=.929;
 }
 foamColor=mix(foamColor,ribbon.rgb*(night?.89:1.16),ribbon.a*smoothstep(.03,.80,wake.b)*.85);
 foamColor*=1.-cloud*(night?.095:.262);
 col=mix(col,foamColor*(.76+.27*fine.b+.13*fine.a)*light,mask*.97);
 col+=vec3(.37,.64,.81)*(rings*(night?.103:.178)+flash*(.033+.15*nv));
 float fog=(night?.00195:circuit==7?.00163:.0019)+(night?.0019:.00254)*rain;
 col=mix(col,fogCol,1.-exp(-d*d*fog*fog));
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
 const sunDir=daySun.clone()
 const fill=scene.children.find(o=>o.isHemisphereLight)
 const defaults={fog:scene.fog.color.clone(),density:scene.fog.density,sun:sun.color.clone(),strength:sun.intensity,
  sky:fill?.color.clone(),ground:fill?.groundColor.clone(),ambient:fill?.intensity}
 let daylight=null,evening=null,midnight=null,requestedSunset=false,sky=-1,refresh=false
 const mirror=new T.PerspectiveCamera(),rt=new T.WebGLRenderTarget(800,450),wake=makeWake()
 const uniforms={ribbon:new T.Vector4(0,0,0,0),t:0,dusk:false,rain:0,cloud:0,flash:0,circuit:mapId,screenRise:1,amplitude:1,focus:wake.centre,reflection:rt.texture,detail:noiseTex(),bed:makeDepth(),trail:wake.target.texture,
 sun:sunDir,lightMatrix:sun.shadow.matrix,shadows:null,fogCol:scene.fog.color,screen:new T.Vector2(),hulls:Array.from({length:8},()=>new T.Vector4(2000,2000,1,0))}
 for(const k in uniforms)uniforms[k]={value:uniforms[k]}
 const front=buildWeather(scene,sun,fill,uniforms.detail.value)
 const material=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide})
 const mesh=new T.Mesh(oceanGrid(384),material);mesh.frustumCulled=false;mesh.renderOrder=2;scene.add(mesh)
 mesh.onBeforeRender=()=>{uniforms.shadows.value=sun.shadow.map?.texture||null}
 const up=new T.Vector3(),look=new T.Vector3()
 const clip=[new T.Plane(new T.Vector3(0,1,0),.21)]
 function setSunset(enabled){
  requestedSunset=!!enabled
  const night=mapId===3,dusk=!night&&requestedSunset
  const mode=night?2:(dusk?1:0)+(mapId===7?3:0)
  if(sky===mode)return
  sky=mode
  if(mapId===7)lightClouds(renderer,dusk)
  if(night)midnight??=panorama(renderer,moon,false,true)
  else if(dusk)evening??=panorama(renderer,eveningSun,true)
  else daylight??=panorama(renderer,daySun)
  scene.background=scene.environment=(night?midnight:dusk?evening:daylight).texture
  scene.environmentIntensity=night?.52:dusk?.58:.45
  scene.fog.color.set(night?0x403276:dusk?0xffb092:mapId===7?0xc3deff:defaults.fog)
  scene.fog.density=night?.00195:mapId===7?.00163:defaults.density
  sunDir.copy(night?moon:dusk?eveningSun:daySun)
  sun.color.set(night?0xd3e7ff:dusk?0xffb157:defaults.sun)
  sun.intensity=night?1.46:dusk?3.18:mapId===7?2.56:defaults.strength
  if(fill){
   fill.color.set(night?0x9ec0ff:dusk?0xffc7cc:defaults.sky)
   fill.groundColor.set(night?0x7a70ac:dusk?0x7898c6:defaults.ground)
   fill.intensity=night?1.51:dusk?1.59:defaults.ambient
  }
  if(rt.texture.generateMipmaps!==night){
   rt.dispose()
   rt.texture.generateMipmaps=night
   rt.texture.minFilter=night?T.LinearMipmapLinearFilter:T.LinearFilter
  }
  uniforms.dusk.value=dusk
  front.capture()
  renderer.shadowMap.needsUpdate=true
  refresh=true
 }
 setSunset(false)
 let grid=384,quality=2
 function resize(q){
  quality=q
  renderer.getDrawingBufferSize(uniforms.screen.value)
  const s=uniforms.screen.value,f=[.28,.43,.6][q];rt.setSize(Math.floor(s.x*f),Math.floor(s.y*f))
  const r=[224,320,384][q]
  if(grid!==r){mesh.geometry.dispose();mesh.geometry=oceanGrid(r);grid=r}
 }
 function update(cam,boats,t,fx,reflect){
  front.update(cam,t,sky===2,uniforms.dusk.value,quality)
  uniforms.t.value=t;uniforms.amplitude.value=swell
  uniforms.rain.value=weather.rain;uniforms.cloud.value=1-(1-weather.amount)**2;uniforms.flash.value=weather.flash
  uniforms.screenRise.value=cam.projectionMatrix.elements[5]*.5
  for(let j=0;j<8;j++){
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
  mesh.visible=false;fx.visible=false;front.rain.visible=false
  renderer.setRenderTarget(rt);renderer.clippingPlanes=clip
  renderer.render(scene,mirror)
  renderer.clippingPlanes=[];renderer.setRenderTarget(null)
  mesh.visible=true;fx.visible=true;front.rain.visible=weather.rain>0
 }
 function changeMap(){
  uniforms.bed.value.dispose()
  uniforms.bed.value=makeDepth()
  uniforms.circuit.value=mapId
  setSunset(requestedSunset)
  refresh=true
 }
 function setTrail(hex){
  const c=new T.Color(hex||0xffffff)
  uniforms.ribbon.value.set(c.r,c.g,c.b,hex?1:0)
 }
 return {resize,update,setSunset,setStorm,sunDir,changeMap,setTrail,get night(){return sky===2}}
}
