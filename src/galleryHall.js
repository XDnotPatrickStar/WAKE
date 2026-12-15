// White Bay, upper deck. Distances in metres, floor at y=0, seaward view on -Z.
import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {stampLogo} from './craft.js'
import {money} from './career.js'
import softboxURL from './postcards/softbox.png'
import windowView from './postcards/hall.jpg'

const {sin,cos,PI}=Math,tau=2*PI
const v=(...a)=>new T.Vector3(...a)
const number=n=>String(n).padStart(2,'0')
const paper='#f4f0df',cyan='#76eee5'
function canvas(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h
 paint(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
function print(c,s,x,y,px,color=paper,align='center',max=1900){
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=color
 c.font='600 '+px+'px Bahnschrift,"Microsoft YaHei UI",Arial'
 c.fillText(s,x,y,max)
}
function wash(c,x,y,rx,ry,center,edge){
 c.save();c.translate(x,y);c.scale(rx,ry)
 const g=c.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,center);g.addColorStop(1,edge)
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}

// Polished stone. The floor's half-resolution planar reflection is filtered
// before mixing with mineral detail, grout lines and window-cast light.
function marble(){
 const s=Reflector.ReflectorShader
 const shader={...s,vertexShader:'varying vec2 p;\n'+s.vertexShader.replace('vUv =','p = position.xy; vUv ='),
 fragmentShader:`
 varying vec2 p;
 varying vec4 vUv;
 uniform sampler2D tDiffuse;
 float hash(vec2 a){ vec3 q=fract(vec3(a.xyx)*.1031); q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z); }
 float noise(vec2 a){
  vec2 q=floor(a),t=fract(a); t=t*t*(3.-2.*t);
  return mix(mix(hash(q),hash(q+vec2(1.,0.)),t.x),mix(hash(q+vec2(0.,1.)),hash(q+1.),t.x),t.y);
 }
 void main(){
  vec2 t=p/1.82+.5,grid=abs(fract(t)-.5);
  float bevel=smoothstep(.498-1.2*fwidth(t.x),.499,max(grid.x,grid.y));
  float n=noise(p*3.)+.38*noise(p*9.)+.15*noise(p*17.)+.08*noise(p*33.);
  float veins=abs(sin(dot(p,vec2(.89,1.6))+n*1.75));
  float stripe=smoothstep(.053,.112,veins);
  float gr=.54+.03*n+.025*hash(floor(t))-.035*(1.-stripe)-bevel*.07;
  float window=1.-smoothstep(2.45,3.0,abs(p.x-.42*p.y+2.4));
  float light=window*(.7+.3*smoothstep(.08,.24,abs(fract((p.x-.42*p.y+2.4)/1.72)-.5)));
  vec2 uv=vUv.xy/vUv.w;
  float spread=.0009+.002*min(4.,length(p));
  vec3 r=texture2D(tDiffuse,uv).rgb*2.;
  for(int i=0;i<8;i++){
   float a=float(i)*2.4;
   vec2 d=vec2(cos(a)*.66,sin(a))*spread*(.46+float(i)*.16);
   r+=texture2D(tDiffuse,uv+d).rgb;
  }
  vec3 tile=vec3(.89,.93,.96)*gr+light*.23;
  float occlusion=smoothstep(2.08,2.7,length(p-vec2(0.,-.2)));
  tile*=.63+.37*occlusion;
  gl_FragColor=vec4(mix(tile,r*.1,.21),1.);
  #include <colorspace_fragment>
 }`}
 const floor=new Reflector(new T.PlaneGeometry(22,16),{textureWidth:768,textureHeight:448,clipBias:.003,multisample:0,shader})
 floor.rotation.x=-PI/2
 return floor
}
// Baked by tools/bake-hall.mjs. The static reflection never needs runtime PMREM.
let failed=false
const env=softbox(),envStart=performance.now()
const sky=new T.TextureLoader().load(windowView)
sky.colorSpace=T.SRGBColorSpace
function softbox(){
 const t=new T.TextureLoader().load(softboxURL,undefined,undefined,()=>{failed=true})
 t.mapping=T.CubeUVReflectionMapping;t.colorSpace=T.SRGBColorSpace
 t.flipY=false;t.generateMipmaps=false;t.minFilter=T.LinearFilter
 return t
}

// Extract only mounted triangles. Each vertex of the gameplay model belongs
// to one rigid joint. Bake those local transforms into independent geometry.
function mounted(craft,helm=false){
 const m=craft.children.find(c=>c.isSkinnedMesh),g=m.geometry,skin=g.attributes.skinIndex
 const accepted=helm?['Helmet']:['Hull','Helm','Nozzle']
 const bones=m.skeleton.bones.map(b=>accepted.includes(b.name)?b:null)
 const ids=[],index=[],map=new Map()
 const end=Math.min(g.drawRange.count,g.index.count)
 for(let i=0;i<end;i++){
  const j=g.index.array[i]
  if(!bones[skin.getX(j)])continue
  if(!map.has(j)){map.set(j,ids.length);ids.push(j)}
  index.push(map.get(j))
 }
 const geo=new T.BufferGeometry()
 for(const name of ['position','normal','color','uv','finish']){
  const attr=g.attributes[name],size=attr.itemSize,buf=new Float32Array(ids.length*size)
  ids.forEach((j,i)=>{
   const off=j*size
   for(let k=0;k<size;k++)buf[i*size+k]=attr.array[off+k]
   if(!helm&&name==='position'){
    const joint=bones[skin.getX(j)]
    for(let k=0;k<3;k++)buf[i*size+k]+=joint.position.getComponent(k)
   }
  })
  geo.setAttribute(name,new T.BufferAttribute(buf,size))
 }
 geo.setIndex(index)
 return new T.Mesh(geo,m.material)
}

// Bake fixed cabinet trim, lighting and each rotating exhibit separately.
// No draw calls are added for individual trophy handles or shelf mouldings.
function batch(group){
 const batches=new Map()
 for(const m of [...group.children]){
  if(!m.isMesh||m.isReflector||m.material.map||m.material.vertexColors||m.material.transparent)continue
  m.updateMatrix()
  const geo=m.geometry
  geo.applyMatrix4(m.matrix)
  if(!batches.has(m.material))batches.set(m.material,[])
  batches.get(m.material).push(geo)
  group.remove(m)
 }
 for(const [mat,geos] of batches){
  const indexed=geos.every(g=>g.index)
  const inputs=indexed?geos:geos.map(g=>g.index?g.toNonIndexed():g)
  const combined=mergeGeometries(inputs)
  if(!indexed)inputs.forEach((g,i)=>{if(g!==geos[i])g.dispose()})
  group.add(new T.Mesh(combined,mat))
  for(const geo of geos)geo.dispose()
 }
}

export function galleryHall(model,sections,data){
 if(!env.image&&!failed){
  if(performance.now()-envStart<12000)return null
  failed=true
 }
 const hall=new T.Scene(),materials=new Set()

 hall.environment=failed?null:env;hall.environmentIntensity=1.42
 hall.background=new T.Color('#e5f3fb')
 function owned(m){materials.add(m);return m}
 const basic=color=>owned(new T.MeshBasicMaterial({color}))
 const metal=(color,r=.22,m=.82)=>owned(new T.MeshStandardMaterial({color,roughness:r,metalness:m}))
 const champagne=metal('#fee3a9',.23,.91),gold=metal('#ffbc3d',.18,.96)
 const satin=metal('#dddedf',.28),chrome=metal('#e2ecf5',.13,.97),glass=metal('#334555',.1,.74)
 const steel=metal('#233545',.29),black=metal('#161c23',.28,.5),dark=metal('#0f2131',.65,.1)
 const chalk=metal('#c2c7cb',.77,.04),mint=basic('#a8f9ed'),light=basic('#fff9d1')
 const unlit=metal('#5f747f',.54,.32)
 const colorMat=hex=>metal(hex,.19,.33)
 function place(parent,m,x=0,y=0,z=0,ry=0){
  m.position.set(x,y,z);m.rotation.y=ry;parent.add(m);return m
 }
 const group=(p,...args)=>place(p,new T.Group(),...args)
 const add=(p,g,m,...args)=>place(p,new T.Mesh(g,m),...args)
 const box=(p,w,h,d,m,...args)=>add(p,new T.BoxGeometry(w,h,d),m,...args)
 const disk=(p,r,h,m,y,x=0,z=0,r2=r)=>add(p,new T.CylinderGeometry(r,r2,h,64),m,x,y,z)
 const panel=(p,tex,w,h,...args)=>add(p,new T.PlaneGeometry(w,h),owned(new T.MeshBasicMaterial({map:tex})),...args)
 const circle=(p,r,w,m,y)=>{const a=add(p,new T.TorusGeometry(r,w,8,80),m,0,y);a.rotation.x=-PI/2;return a}
 const curve=(p,points,r,m)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>v(...a))),30,r,8,false),m)
 const contact=canvas(128,128,c=>wash(c,64,64,64,64,'#010609df','#00000000'))
 const shadowMat=owned(new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false}))
 function patch(p,x,y,z,w,d){
  const o=add(p,new T.PlaneGeometry(w,d),shadowMat,x,y,z)
  o.rotation.x=-PI/2
 }
 const sea=panel(hall,sky,16.32,8.5,0,.99,-14)
 sea.material.color.set('#e4f3fa')
 const floor=marble()
 hall.add(floor)
 const key=new T.DirectionalLight(0xffefd3,2.05)
 key.position.set(3,6,4);hall.add(key)
 const fill=new T.DirectionalLight(0xd2f5ff,2.12)
 fill.position.set(-4,4,-3);hall.add(fill)
 hall.add(new T.HemisphereLight(0xf7fcff,0xb6bdc9,1.4))
 // White Bay suspended soffit and tall frameless bays.
 box(hall,28,.12,14,chalk,0,4.42,0)
 box(hall,7.6,.37,.5,dark,0,4.06,-5.9)
 box(hall,7.8,.036,.5,light,0,3.86,-5.89)
 box(hall,8,.14,.39,satin,0,.07,-5.94)
 box(hall,8,.016,.39,mint,0,.13,-5.92)
 for(let s of [-1,1]){
  box(hall,.055,3.9,.067,satin,s*1.8,1.95,-6)
  box(hall,.29,4.4,.66,satin,s*3.24,2.2,-5.98)
  box(hall,.043,4.4,.69,light,s*3.15,2.2,-5.98)
  box(hall,.18,4.5,13,chalk,s*7.74,2.25,.56)
  for(let i=0;i<3;i++)box(hall,6,.022,.054,light,s*3.3,4.32,i*2.7-3.74)
 }
 const ceiling=group(hall,0,4.2,.2)
 disk(ceiling,4,.22,steel,.08);disk(ceiling,3.91,.17,light,.02)
 disk(ceiling,3.72,.2,chalk,.0);circle(ceiling,3.56,.04,light,-.09)
 batch(ceiling)
 // Central turntable. Empty saddle, actual fitted shell and modifications.
 const q=group(hall,0,0,.2)
 disk(q,2.21,.085,steel,.043,0,0,2.24)
 disk(q,2.14,.17,dark,.14);circle(q,2.16,.016,light,.18)
 disk(q,2.25,.074,satin,.237);disk(q,2.225,.027,steel,.282)
 circle(q,2.14,.007,champagne,.302);circle(q,2.2,.013,mint,.297)
 patch(q,0,.3,0,4.6,3.3)
 const stand=group(q)
 const boat=mounted(model)
 boat.castShadow=true
 place(stand,boat,0,.625,0)
 for(const side of [-1,1]){
  box(stand,.55,.21,.16,black,0,.4,side*.68)
  patch(stand,0,.305,side*.68,1.55,1.94)
 }
 patch(stand,0,.308,0,1.85,4.45)
 batch(q)
 sections[0].items[0].figures=[{object:stand,angle:-2.21}]
 sections[0].items[0].target=v(0,.95,.2)


 // Silhouettes echo each course. All seven sit on the same 37 cm foot.
 function signature(base,id,paint){
  function facet(m,x,y,z,w,h,angle=0){
   const gem=add(base,new T.OctahedronGeometry(1),m,x,y,z)
   gem.scale.set(w,h,w)
   gem.rotation.z=angle;gem.rotation.y=.37
  }
  function torus(m,r,w,x,y,z,rx=0,ry=0,rz=0){
   const ring=add(base,new T.TorusGeometry(r,w,12,72),m,x,y,z)
   ring.rotation.set(rx,ry,rz)
   return ring
  }
  function fin(m,vertices,z=0,d=.03){
   const outline=new T.Shape(vertices.map(p=>new T.Vector2(...p)))
   const g=new T.ExtrudeGeometry(outline,{depth:d,bevelThickness:.006,bevelSize:.006,bevelSegments:2})
   add(base,g,m,0,0,z-d/2)
  }
  if(id===0){
   // RIO — two offset swept fins and a pair of gold speed lines.
   fin(champagne,[[-.097,.146],[.06,.146],[.207,.725],[.025,.487]])
   fin(paint,[[-.018,.149],[.084,.149],[.201,.512],[.127,.46]],.038)
   fin(gold,[[-.093,.146],[-.126,.481],[-.013,.33],[-.057,.146]],-.032)
   for(const s of [0,.06])curve(base,[[-.195,.316+s,.01],[-.112,.364+s,.062],[.129,.381+s,.064]],.009,chrome)
  }else if(id===1){
   // LEE — interlinked turns with a suspended enamel core.
   for(const s of [-1,1]){
    torus(s<0?gold:paint,.151,.023,s*.074,.452+s*.061,0,0,s*.48,s*.34)
    curve(base,[[s*.048,.146,0],[s*.024,.229,.012],[s*.078,.296,0],[s*.145,.325,-.025]],.018,champagne)
   }
   facet(gold,0,.455,0,.045,.08,-.24)
   disk(base,.005,.24,champagne,.272)
  }else if(id===2){
   // NOVA — volcanic glass erupting from a fractured ridge.
   for(let i=0;i<7;i++){
    const a=i*tau/7,r=.075
    const g=add(base,new T.ConeGeometry(.052,.37+(i%3)*.071,5),i%2?gold:paint,cos(a)*r,.317,sin(a)*r)
    g.rotation.order='YXZ';g.rotation.y=-a;g.rotation.z=-.44
   }
   facet(paint,0,.536,0,.102,.225)
   torus(champagne,.142,.012,0,.346,0,1.3,0,.15)
  }else if(id===3){
   // SKYE — polished orbital rings set at opposing inclinations.
   disk(base,.03,.23,champagne,.248,0,0,.065)
   add(base,new T.SphereGeometry(.137,48,24),chrome,0,.479)
   torus(paint,.205,.018,0,.479,0,.58,.31)
   torus(champagne,.228,.012,0,.479,0,-.47,-.97)
   torus(paint,.14,.014,0,.479,0,1.26,.37)
   add(base,new T.SphereGeometry(.033,24,12),gold,.198,.508,-.061)
  }else if(id===4){
   // INDY — a narrow bridge between two sandstone pinnacles.
   fin(paint,[[-.12,.15],[-.184,.631],[-.093,.517],[-.044,.15]],-.016,.089)
   fin(gold,[[.056,.15],[.113,.711],[.187,.581],[.13,.147]],0,.095)
   fin(champagne,[[-.152,.163],[-.208,.434],[-.134,.363],[-.056,.15]],.049,.062)
   fin(paint,[[.032,.15],[.107,.579],[.152,.477],[.095,.15]],.058,.057)
   curve(base,[[-.147,.32,.03],[-.047,.452,.02],[.07,.449,.018],[.137,.386,.019]],.017,chrome)
   facet(gold,.005,.478,.009,.049,.103)
  }else if(id===5){
   // AZUL — a breaking wave and a cut emerald drop.
   for(let j=0;j<4;j++){
    const z=j*.048-.072
    curve(base,[[-.067,.149,z],[-.148,.328,z],[-.189,.496,z],[-.097,.635,z],[.052,.671-j*.019,z],[.169,.574-j*.02,z],[.158,.497-j*.018,z]],.023,j%2?paint:gold)
   }
   curve(base,[[.06,.146,0],[.012,.257,0],[.022,.328,0]],.025,champagne)
   facet(paint,.024,.393,0,.084,.121)
   torus(chrome,.136,.009,.024,.392,0,-.4,.19)
  }else{
   // KAI — an ascending wing pair from the high-altitude final.
   for(const s of [-1,1]){
    for(let k=0;k<3;k++){
     const low=.148+k*.049
     const top=.681-k*.122
     fin([gold,paint,champagne][k],[[s*.022,low],[s*.059,top-.165],[s*.227,top],[s*.115,low+.087]],(k-1)*.049,.037)
    }
   }
   facet(paint,0,.488,0,.063,.209)
   disk(base,.011,.215,satin,.252)
   torus(champagne,.11,.011,0,.607,0,1.42)
  }
 }
 // Event series cups, rival-specific kinetic sculptures and the final crown.
 function award(parent,variant,accent,cup,final){
  const base=group(parent)
  disk(base,.188,.018,satin,.009)
  disk(base,.184,.083,black,.059,0,0,.189)
  disk(base,.181,.011,champagne,.106);disk(base,.138,.015,accent,.119)
  disk(base,.115,.019,steel,.136)
  const tone=variant%3===1?chrome:gold
  if(cup){
   const profiles=[
    [[.106,.14],[.096,.155],[.035,.204],[.03,.264],[.075,.315],[.136,.342],[.177,.395],[.208,.47],[.236,.639]],
    [[.102,.14],[.077,.173],[.046,.22],[.048,.294],[.184,.412],[.19,.454],[.205,.494],[.179,.531],[.2,.641]],
    [[.099,.14],[.065,.203],[.076,.3],[.116,.375],[.155,.423],[.199,.475],[.218,.55],[.218,.634]],
    [[.108,.14],[.067,.249],[.062,.332],[.106,.455],[.131,.52],[.225,.573],[.243,.665]]
   ]
   const profile=profiles[variant%4], [r,h]=profile.at(-1)
   const vertices=profile.concat(profile.slice(4).reverse().map(([x,y])=>[x-.009,y-.006]),[[0,.325]])
   add(base,new T.LatheGeometry(vertices.map(a=>new T.Vector2(...a)),variant===4?10:56),tone)
   circle(base,r,.01,champagne,h);circle(base,r-.006,.006,accent,h-.032)
   circle(base,profile[2][0],.009,champagne,profile[2][1])
   if(variant!==1&&variant!==6){
    for(const s of [-1,1]){
     const width=variant%2?.27:.315
     curve(base,[[s*r*.9,h-.073,0],[s*width,h-.03,0],[s*width*.97,.465,0],[s*.158,.36,0],[s*.089,.332,0]],.015,champagne)
     if(variant>3)curve(base,[[s*r*.82,h-.09,.024],[s*.251,.532,.045],[s*.225,.429,.057],[s*.17,.407,.048]],.009,tone)
    }
   }
   // Engraved iris on the front face.
   const seal=group(base,0,.504,[.219,.205,.207,.161][variant%4])
   seal.rotation.x=[.23,-.1,.48,.43][variant%4]
   add(seal,new T.TorusGeometry(.055,.005,8,48),champagne)
   add(seal,new T.CircleGeometry(.055,36),steel,0,0,-.001)
   for(const s of [-1,1]){
    const fin=box(seal,.012,.043,.009,champagne,s*.016,.002,.005)
    fin.rotation.z=s*-.46
   }
  }else if(!final){
   signature(base,variant,accent)
  }else{
   const blades=9,twist=1.07,top=.74
   for(let j=0;j<blades;j++){
    const points=[],uv=[],faces=[]
    for(let k=0;k<=22;k++){
     const f=k/22,a=j*tau/blades+twist*f
     const radial=.058+.045*(1-f)+(.146+variant%3*.008)*f*f-.025*sin(PI*f)
     const w=.023*(1-f)+.058*sin(f*PI)**.9+.004
     const y=.145+(top-(j%2?.07:0)-.145)*f
     for(let l=0;l<4;l++){
      const offset=l===1||l===2?w:-w,d=radial+(l<2?.009:-.009)
      points.push(cos(a)*d-sin(a)*offset,y,sin(a)*d+cos(a)*offset);uv.push(l/3,f)
      if(k){
       const i=k*4+l,t=k*4+(l+1)%4
       faces.push(i-4,i,t,t,t-4,i-4)
      }
     }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(faces);g.computeVertexNormals()
    add(base,g,j%2?champagne:gold)
   }
   const gem=add(base,new T.IcosahedronGeometry(.102,0),gold,0,top-.065,0)
   gem.scale.y=1.34;gem.rotation.z=.38
   add(base,new T.TorusGeometry(.122,.008,12,60),champagne,0,top-.065,0)
   disk(base,.014,.37,satin,.345)
   circle(base,.179,.012,gold,.602);circle(base,.151,.009,champagne,.547)
  }
  batch(base)
  return base
 }
 function inscription(parent,item,width,y,z){
  function draw(c,w,h){
   c.fillStyle='#12232f';c.fillRect(0,0,w,h)
   print(c,item.granted?'◆':'◇',42,46,33,item.granted?'#f4ca7a':'#a1b0be')
   print(c,item.label,343,48,42,item.granted?paper:'#c4d0d7','center',508)
  }
  const tex=canvas(640,92,draw)
  item.relabel=()=>{draw(tex.image.getContext('2d'),640,92);tex.needsUpdate=true}
  panel(parent,tex,width,width*92/640,0,y,z)
 }
 const backdrop=canvas(512,512,(c,w,h)=>{
  c.fillStyle='#142330';c.fillRect(0,0,w,h)
  wash(c,256,-125,255,770,'#ffe8ba8c','#cfdae800')
  wash(c,256,565,268,165,'#b4dfe541','#cfdae800')
  for(let i=0;i<w;i+=9){c.fillStyle='#09172345';c.fillRect(i,0,2,h)}
 })
 const ghostMat=owned(new T.MeshStandardMaterial({color:0x7b939e,metalness:.26,roughness:.55,wireframe:false}))
 // The geometry never changes on unlock. Retain references to each original
 // finish and switch only the display case that changed.
 function lockable(item,sculpture){
  const finishes=[]
  sculpture.traverse(m=>{if(m.isMesh)finishes.push([m,m.material])})
  item.finish=locked=>{for(const [m,mat] of finishes)m.material=locked?ghostMat:mat}
  item.finish(!item.granted)
 }
 function pedestal(item,p,x,accent){
  const tray=group(p,x,.028,0)
  disk(tray,.226,.052,steel,.038)
  disk(tray,.21,.012,accent,.07)
  disk(tray,.215,.014,satin,.082)
  patch(tray,0,.011,0,.66,.66)
  batch(tray)
  const trim=tray.children.find(m=>m.material===accent)
  item.trim??=[]
  item.trim.push([trim,accent])
  if(!item.granted)trim.material=unlit
  return group(tray,0,.09,0)
 }
 function exhibit(parent,item,variant,isRival){
  const cell=group(parent,0,0,.062)
  const granted=item.granted
  const accent=colorMat(item.color)
  const cup=pedestal(item,cell,isRival?-.257:0,light)
  const sculpture=award(cup,variant,accent,!isRival,false)
  lockable(item,sculpture)
  item.figures=[{object:cup,angle:0}]
  if(isRival){
   sculpture.scale.setScalar(.88)
   const helmet=pedestal(item,cell,.257,accent)
   disk(helmet,.067,.27,steel,.14)
   disk(helmet,.108,.027,satin,.268)
   const id=item.rewards.find(id=>id.startsWith('helmet.'))
   const replica=place(helmet,model.userData.copyHelmet(Number(id.slice(7)),mounted),0,.459)
   replica.scale.setScalar(1.31)
   const paint=replica.material
   item.helmet=locked=>{replica.material=locked?ghostMat:paint}
   item.helmet(!granted)
   {
    // Signed band on each rider's display stand.
    const mark=canvas(380,188,(c,w,h)=>{
     c.fillStyle='#111d2b';c.fillRect(0,0,w,h)
     c.font='italic 900 104px "Segoe Script", "Brush Script MT", Georgia'
     c.textAlign='center';c.fillStyle=item.color
     c.fillText(item.driver,190,114,302)
     c.beginPath();c.moveTo(52,151);c.lineTo(334,129);c.lineTo(122,151);c.fill()
    })
    const sign=owned(new T.MeshBasicMaterial({map:mark}))
    item.signature=add(helmet,new T.CylinderGeometry(.068,.068,.08,32,1,true,-1.11,2.22),sign,0,.146,0,-2.45)
    item.signature.visible=granted
   }
   item.figures.push({object:helmet,angle:2.45})
  }
  inscription(cell,item,.85,-.068,.328)
  return cell
 }
 let redrawStats
 const rows=[.67,1.95]
 function cabinet(section,right){
  const side=right?1:-1
  const wall=group(hall,side*5.34,0,-4.62,-side*.64)
  box(wall,4.84,4.34,.25,steel,0,2.167,-.54)
  box(wall,4.8,.57,.96,dark,0,.285,-.094)
  box(wall,4.8,.07,.94,satin,0,.112,-.027)
  box(wall,4.8,.036,.94,light,0,.17,-.026)
  for(const s of [-1,1]){
   box(wall,.105,4.33,.91,satin,s*2.36,2.165,-.1)
   box(wall,.016,3.86,.08,light,s*2.295,2.16,.33)
  }
  const inset=group(wall)
  for(let row=0;row<2;row++)for(let col=0;col<4;col++){
   const id=row*4+col,x=(col-1.5)*1.144,y=rows[1-row]
   panel(inset,backdrop,1.143,1.269,x,y+.586,-.409)
   const current=section.items[id]
   const shelf=group(wall,x,y)
   box(wall,1.142,.136,.8,black,x,y-.068,-.019)
   box(wall,1.142,.02,.8,satin,x,y+.01,-.019)
   box(wall,1.144,.014,.796,light,x,y+1.116,-.019)
   box(wall,.78,.024,.21,light,x,y+1.094,.166)
   if(col<3)box(wall,.018,1.132,.78,satin,x+.572,y+.566,-.023)
   if(!current){
    const t=canvas(512,512,(c,w,h)=>{
     c.fillStyle='#182c3a';c.fillRect(0,0,w,h)
     stampLogo(c,97,184,318,62,paper,cyan)
     print(c,'R I V A L S     /     0 7',256,301,24,cyan)
    })
    panel(shelf,t,1.12,1.086,0,.555,-.32)
    continue
   }
   const exhibitObject=exhibit(shelf,current,id,right)
   current.target=exhibitObject.localToWorld(v(0,.42,0))
   current.yaw=wall.rotation.y
   // Pick the entire bay, including the empty space between an award
   // and its helmet. The raycaster can test invisible geometry.
   current.hit=add(shelf,new T.PlaneGeometry(1.14,1.275),black,0,.496,.401)
   current.hit.visible=false
  }
  box(wall,4.73,1.04,.8,steel,0,3.69,-.02)
  const banner=canvas(1536,222,(c,w,h)=>{
   c.fillStyle='#132635';c.fillRect(0,0,w,h)
   for(let i=-2;i<=2;i++){
    c.fillStyle=i===0?cyan:'#516477';c.fillRect(w/2+92*i-30,142,60,5)
   }
   c.fillStyle='#ccae74';c.fillRect(74,h-8,w-148,5)
  })
  panel(wall,banner,4.59,.665,0,3.538,.39)
  section.yaw=wall.rotation.y
  section.target=wall.localToWorld(v(0,1.78,0))
  batch(wall)
 }
 cabinet(sections[1],false)
 cabinet(sections[2],true)

 // Gold crown pavilion and illuminated lifetime statistics panel.
 for(const side of [-1,1]){
  const wall=group(hall,side*7.16,0,-.16,-side*PI/2)
  box(wall,6.2,4.29,.21,dark,0,2.15,-.43)
  for(let i=-24;i<=24;i++)box(wall,.031,4.29,.13,steel,.124*i,2.15,-.265)
  for(let s of [-1,1]){
   box(wall,.04,4.24,.18,light,s*2.34,2.13,-.24)
   box(wall,.18,4.3,.29,satin,s*2.8,2.15,-.21)
  }
  if(side===1){
   const item=sections[3].items[0]
   const stage=group(wall,0,0,.91)
   for(let i=0;i<3;i++){
    add(wall,new T.TorusGeometry(1.63-.075*i,.008,8,120),i===0?light:champagne,0,2.1,-.14)
   }
   disk(stage,.74,.052,satin,.033);disk(stage,.68,.69,glass,.384,0,0,.71)
   circle(stage,.692,.015,light,.129)
   disk(stage,.747,.045,champagne,.742)
   disk(stage,.747,.055,steel,.79)
   inscription(stage,item,.97,.475,.711)
   const crown=award(stage,0,champagne,false,true)
   crown.position.y=.814;crown.scale.setScalar(2.81)
   lockable(item,crown)
   item.figures=[{object:crown,angle:.24}]
   item.target=stage.localToWorld(v(0,1.716,0))
   item.yaw=wall.rotation.y
   batch(stage)
  }else{
   const item=sections[4].items[0]
   function paint(c,w,h){
    const s=data.stats
    const metrics=[
    ['参赛场次',s.races],['冠军次数',s.wins],['登上领奖台',s.podiums],
    ['累计里程',(s.meters/1000).toFixed(1)+' km'],['最高时速',s.peak.toFixed(1)+' km/h'],['比赛收入',money(s.earned)+' CR']
   ]

    c.fillStyle='#0e202f';c.fillRect(0,0,w,h)
    wash(c,1817,37,1197,890,'#1c6570','#12384700')
    stampLogo(c,148,126,336,66,paper,cyan)
    print(c,'C A R E E R    /    '+number(1+Math.floor(data.rep/200)),1885,169,49,cyan,'right')
    c.fillStyle='#52717c';c.fillRect(145,283,1740,2)
    for(let i=0;i<6;i++){
     const [label,value]=metrics[i],x=150+i%3*619,y=433+Math.floor(i/3)*309
     print(c,label,x,y,51,'#a8cbd4','left')
     print(c,value,x,y+117,97,paper,'left',513)
    }
    c.fillStyle=cyan;c.fillRect(148,1005,155,9)
   }
   const stats=canvas(2048,1120,paint)
   redrawStats=()=>{paint(stats.image.getContext('2d'),2048,1120);stats.needsUpdate=true}
   box(wall,4.4,2.44,.18,satin,0,2.08,-.066)
   panel(wall,stats,4.34,2.38,0,2.08,.03)
   item.target=wall.localToWorld(v(0,2.08,.03))
   item.yaw=wall.rotation.y
  }
  batch(wall)
 }
 batch(hall)
 return {
  hall,floor,
  refresh(next,labels){
   if(JSON.stringify(next.garage)!==JSON.stringify(data.garage)){
    const copy=mounted(model)
    boat.geometry.dispose()
    boat.geometry=copy.geometry
   }
   const statsDirty=next.rep!==data.rep||JSON.stringify(next.stats)!==JSON.stringify(data.stats)
   data=next
   if(statsDirty)redrawStats()
   sections.forEach((section,i)=>section.items.forEach((item,j)=>{
    const update=labels[i].items[j],changed=update.granted!==item.granted
    Object.assign(item,update)
    if(!changed)return
    item.finish(!item.granted)
    item.helmet?.(!item.granted)
    if(item.signature)item.signature.visible=item.granted
    for(const [mesh,mat] of item.trim||[])mesh.material=item.granted?mat:unlit
    item.relabel()
   }))
  },
  dispose(){
   floor.dispose()
   hall.traverse(o=>o.geometry?.dispose())
   const textures=new Set()
   for(const m of materials){if(m.map)textures.add(m.map);m.dispose()}
   for(const t of textures)t.dispose()
   hall.clear()
  }
 }
}
