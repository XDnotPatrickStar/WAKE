import * as T from 'three'
import {skyBanks} from './tracks.js'
import {weather} from './weather.js'

// The mask is a signed, sub-metre edge ramp. Rasterising the two splines instead
// of the distant, low-LOD water grid keeps the waterfalls and outer rim watertight.
export function canalDepth(){
 const n=2048,c=document.createElement('canvas')
 c.width=n;c.height=n
 const ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.scale(n/1360,n/1360);ctx.translate(405,680)
 ctx.lineJoin='round';ctx.beginPath()
 for(const bank of skyBanks){
  ctx.moveTo(...bank[0])
  for(const p of bank)ctx.lineTo(...p)
  ctx.closePath()
 }
 ctx.fillStyle='white';ctx.fill('evenodd')
 ctx.globalCompositeOperation='source-atop'
 for(let i=31;i>=1;i--){
  ctx.lineWidth=2*i
  ctx.strokeStyle='rgb('+i*8+','+i*8+','+i*8+')'
  ctx.stroke()
 }
 const px=ctx.getImageData(0,0,n,n).data,b=new Uint8Array(n*n)
 for(let i=0;i<n*n;i++)b[i]=px[i*4+3]===255?px[i*4]:0
 const tex=new T.DataTexture(b,n,n,T.RedFormat)
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

// Integrate a billowing density field into two directional scattering
// atlases. R and B contain sunlight from opposite sides, G the overhead
// contribution, A optical opacity. Geometry, parallax and shading are live.
let atlas
const daylight={value:1}
export function lightClouds(renderer,dusk){
 daylight.value=dusk?0:1
 if(atlas)return
 const layers=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 atlas=new T.WebGLRenderTarget(896,780,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:false})
 let seed=72
 const data=Uint8Array.from({length:128**2*4},()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>24))
 const tex=new T.DataTexture(data,128,128)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
 const mat=new T.ShaderMaterial({uniforms:{noiseTex:{value:tex}},vertexShader:`
 varying vec2 tile;
 void main(){tile=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
 uniform sampler2D noiseTex;
 varying vec2 tile;
 float n(vec3 p){
   vec3 cell=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   vec2 uv=(cell.xy+vec2(19.,41.)*cell.z+f.xy+.5)/128.;
   return mix(texture2D(noiseTex,uv).r,texture2D(noiseTex,uv+vec2(19.,41.)/128.).r,f.z)-.5;
 }
 float body(vec3 p,float seed){
   vec3 q=p*vec3(1.1,1.4,1.23);
   q.y+=.165+.075*sin(p.x*4.7+seed*4.)+.1*sin(p.x*6.+1.);
   q.x*=.48;
   vec3 a=p+vec3(13.,7.,9.)+seed*8.;
   float f=.67*n(a*2.1)+.326*n(a*4.34)+.146*n(a*9.07)+.062*n(a*19.1);
   return .75-length(q)+f;
 }
 void main(){
   vec2 uv=vec2(tile.x,fract(tile.y*2.));
   float seed=floor(tile.y*2.);
   float k=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
   vec3 light=vec3(0.);
   float alpha=0.;
   for(int i=0;i<38;i++){
     vec3 p=vec3((uv.x-.5)*4.25,uv.y*2.-1.,-1.09+.058*(float(i)+k));
     float d=body(p,seed);
     if(d>-.08){
       vec3 a=p+seed*8.;
       d+=.036*n(a*43.)+.015*n(a*96.)+.01*n(a*174.);
       if(d>0.){
         vec3 value=vec3(body(p+vec3(-.137,.085,-.02),seed),body(p+vec3(.0,.146,-.05),seed),body(p+vec3(.137,.085,-.02),seed));
         vec3 lit=clamp(.28+(d-value)*2.31+p.y*.24-d*1.04,0.,1.);
         float w=(1.-alpha)*(1.-exp(-d*7.1));
         light+=lit*w;alpha+=w;
       }
     }
     if(alpha>.993)break;
   }
   float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
   gl_FragColor=vec4(light/max(alpha,.01),alpha*smoothstep(.0,.084,edge));
 }`})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 layers.add(quad)
 const before=renderer.getRenderTarget()
 renderer.setRenderTarget(atlas);renderer.render(layers,camera);renderer.setRenderTarget(before)
 mat.dispose();quad.geometry.dispose();tex.dispose()
}

export function buildClouds(scene,rand){
 const time={value:0},rain={value:0}
 // Even the steepest flyover looks down onto a second turbulent cloud
 // deck. A pair of creeping frequencies keeps the view moving at rest.
 const base=new T.Mesh(new T.PlaneGeometry(3900,3900),new T.ShaderMaterial({
  uniforms:{time,rain,day:daylight},vertexShader:`
   varying vec3 world;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }
  `,fragmentShader:`
   varying vec3 world;
   uniform float time,rain,day;
   float h(vec2 p){
    vec3 q=fract(p.xyx*vec3(.103,.105,.097));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   float n(vec2 p){
    vec2 i=floor(p),v=fract(p);
    v=v*v*(3.-2.*v);
    return mix(mix(h(i),h(i+vec2(1.,0.)),v.x),mix(h(i+vec2(0.,1.)),h(i+1.),v.x),v.y);
   }
   float layer(vec2 p){
    return .54*n(p)+.26*n(p*2.11)+.119*n(p*4.84)+.055*n(p*9.16)+.032*n(p*19.);
   }
   void main(){
    vec2 p=world.xz*.016+vec2(time*.017,0.);
    float v=layer(p);
    v+=.55*(v-layer(p+vec2(.27,-.14)));
    float f=smoothstep(.17,.83,v);
    vec3 tint=mix(mix(vec3(.189,.132,.246),vec3(.989,.515,.408),f),mix(vec3(.193,.335,.59),vec3(1.1,1.14,1.18),f),day);
    tint=mix(tint,tint*.45+vec3(.07,.12,.21),rain);
    gl_FragColor=vec4(tint,1.);
    #include <colorspace_fragment>
   }
  `}))
 base.rotation.x=-Math.PI/2
 base.position.y=-93;scene.add(base)

 const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
  uniforms:{time,day:daylight,rain,atlas:{value:atlas.texture}},
  vertexShader:`
  attribute vec3 tile;
  varying vec2 vUv;
  varying float sideSun,farFade,tileId,facing,range;
  uniform float time,day;
  void main(){
   vec3 p=position;
   float id=tile.z;
   p.x+=sin(id+time*.024)*13.;
   p.y+=sin(id+time*.09)*2.35;
   vec2 n=normalize(cameraPosition.xz-p.xz);
   vec2 dx=vec2(n.y,-n.x);
   float d=distance(cameraPosition.xz,p.xz);
   p.xz+=dx*(uv.x-.5)*tile.x;
   p.y+=(uv.y-.5)*tile.y;
   vec2 sun=normalize(mix(vec2(-.116,-1.),vec2(.52,-.36),day));
   sideSun=dot(dx,sun);
   facing=max(0.,-dot(sun,n));
   farFade=smoothstep(83.,157.,d)*(1.-smoothstep(1140.,1390.,d));
   tileId=mod(id,2.);
   range=d;
   vUv=uv;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   if(farFade<.001)gl_Position=vec4(2.,2.,2.,1.);
  }`,
  fragmentShader:`
  uniform sampler2D atlas;
  uniform float time,day,rain;
  varying vec2 vUv;
  varying float sideSun,farFade,tileId,facing,range;
  void main(){
   vec2 q=vUv;
   q.y+=.011*sin(time*.12+q.x*15.);
   q.x+=.004*sin(time*.22-q.y*11.+q.x*6.);
   vec4 fog=texture2D(atlas,vec2(q.x,(q.y+tileId)*.5));
   if(fog.a<.015)discard;
   float lum=mix(fog.g,mix(fog.r,fog.b,step(0.,sideSun)),abs(sideSun)*(.94-.30*day));
   float f=pow(facing,4.);
   vec3 dark=mix(vec3(.161,.096,.243)+f*vec3(.33,.039,.014),vec3(.185,.321,.606),day);
   vec3 lit=mix(vec3(.905,.345,.414)+f*vec3(.57,.247,-.168),vec3(1.055,1.088,1.124),day);
   vec3 color=mix(dark,lit,smoothstep(.061,.991,lum));
   color+=vec3(1.,.67,.317)*pow(facing,32.)*.87*(1.-day)*(.9-fog.a*.35);
   vec3 haze=mix(vec3(.793,.319,.36),vec3(.739,.839,.971),day);
   color=mix(color,haze,.055+.31*smoothstep(240.,1120.,range));
   color=mix(color,color*.34+vec3(.08,.125,.197),rain);
   gl_FragColor=vec4(color,farFade*fog.a);
   #include <colorspace_fragment>
  }`})
 mat.forceSinglePass=true
 // Standing billows at the rim of the city leave slivers of blue sky
 // between the towers. A lower layer blankets the chasms below the canals.
 const vertices=[],coords=[],dims=[],index=[]
 function bank(x,y,z,w,id){
  const k=vertices.length/3
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
   vertices.push(x,y,z);coords.push(u,v);dims.push(w,w*.478,id)
  }
  index.push(k,k+1,k+2,k,k+2,k+3)
 }
 for(let j=0;j<32;j++){
  const a=j*Math.PI/16,r=842+rand()*148,w=448+357*rand()
  bank(260+Math.sin(a)*r,-38+103*rand(),Math.cos(a)*r,w,j)
 }
 for(let j=0;j<32;j++){
  const a=j*Math.PI/16,r=541+rand()*181
  bank(250+Math.sin(a)*r,-66+43*rand(),Math.cos(a)*r,309+267*rand(),j+37)
 }
 for(let j=0;j<26;j++)bank(rand()*880-195,-78-rand()*25,rand()*1080-530,223+157*rand(),j+79)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
 g.setAttribute('tile',new T.Float32BufferAttribute(dims,3));g.setIndex(index)
 const sheets=new T.Mesh(g,mat)
 sheets.frustumCulled=false;sheets.renderOrder=-6;scene.add(sheets)
 return t=>{time.value=t;rain.value=weather.amount}
}
