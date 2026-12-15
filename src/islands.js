// Reefs, volcanic islands and the marina. All geometry is built once, in metres.
import * as THREE from 'three'
import {mapId} from './sim.js'
import {buildCloudCity} from './cloudcity.js'
import {buildWhiteBay} from './whitebay.js'
import {buildCity} from './city.js'
import {buildRainforest} from './rainforest.js'
import {buildPeaks} from './peaks.js'

const { sin, cos, floor, abs, min, max, sqrt, PI, hypot } = Math
const tau = 2 * PI
const sat = x => min(1, max(0, x))
const lerp = (a, b, t) => a + (b - a) * t
const hermite = x => x*x*(3-2*x)
const fade = (a, b, x) => hermite(sat((x-a)/(b-a)))
function rng(seed) {
  let s = seed | 0
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
}
const samples = Float32Array.from({ length: 65536 }, rng(3527))
function noise(x, z, mask = 255) {
  const i = floor(x), j = floor(z)
  const u = hermite(x-i), v = hermite(z-j)
  const a = i & mask, b = (i+1) & mask, c = (j & mask)<<8, d = ((j+1) & mask)<<8
  return lerp(lerp(samples[a+c],samples[b+c],u),lerp(samples[a+d],samples[b+d],u),v)
}
const colors = new Map()
function rgb(hex) {
  if (typeof hex !== 'number') return hex
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex).toArray())
  return colors.get(hex)
}
const scale = (v,k) => [v[0]*k,v[1]*k,v[2]*k]
const tint = (c,k) => scale(rgb(c),k)
function mix(c,d,t) {
  const a=rgb(c), b=rgb(d)
  return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]
}
const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const off = (p,x,y,z) => [p[0]+x,p[1]+y,p[2]+z]
function frame(p,a) {
  const c=cos(a),s=sin(a)
  return (x,y,z)=>off(p,x*c+z*s,y,z*c-x*s)
}

// One indexed batch per material per island. No objects or draw calls per leaf.
class Batch {
  constructor(uv=false) {
    this.v=[]; this.i=[]; this.c=[]; this.t=uv?[]:null
  }
  push(p,col,u=0,v=0) {
    this.v.push(...p)
    this.c.push(...rgb(col))
    if (this.t) this.t.push(u,v)
    return this.v.length/3-1
  }
  face(a,b,c,d,col) {
    const k=this.push(a,col)
    this.push(b,col); this.push(c,col)
    this.i.push(k,k+1,k+2)
    if (d) {
      this.push(d,col)
      this.i.push(k,k+2,k+3)
    }
  }
  box(p,w,h,d,col,a=0) {
    const f=frame(p,a)
    w*=.5; h*=.5; d*=.5
    const v=[f(-w,-h,d),f(w,-h,d),f(w,-h,-d),f(-w,-h,-d)]
    const u=v.map(q=>off(q,0,h*2,0))
    for(let i=0;i<4;i++) {
      const j=(i+1)%4
      this.face(v[i],v[j],u[j],u[i],col)
    }
    this.face(...u,col)
    this.face(v[3],v[2],v[1],v[0],col)
  }
  rod(a,b,r,col,n=6,r2=r,cap=true) {
    const dir = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize()
    const u = new THREE.Vector3(...(abs(dir.x)>.9?[0,0,1]:[1,0,0])).cross(dir).normalize()
    const v = new THREE.Vector3().crossVectors(dir,u)
    const k=this.v.length/3
    for (let j=0;j<n;j++) {
      const t=tau*j/n
      const d = u.clone().multiplyScalar(cos(t)).addScaledVector(v,sin(t)).toArray()
      this.push(add(a,scale(d,r)),col)
      this.push(add(b,scale(d,r2)),col)
      const l=k+2*j,m=k+2*((j+1)%n)
      this.i.push(l,m,l+1,m,m+1,l+1)
    }
    if (cap) {
      const t=this.push(b,col)
      for(let j=0;j<n;j++) this.i.push(t,k+j*2+1,k+((j+1)%n)*2+1)
    }
  }
  finish(scene,mat,name,cast=true) {
    if (!this.i.length) return
    const g=new THREE.BufferGeometry()
    g.setIndex(this.i)
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.v,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3))
    if (this.t) g.setAttribute('uv',new THREE.Float32BufferAttribute(this.t,2))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const mesh=new THREE.Mesh(g,mat)
    mesh.name=name
    mesh.castShadow=cast
    mesh.receiveShadow=true
    mesh.matrixAutoUpdate=false
    scene.add(mesh)
    return mesh
  }
}

// Procedural paints are deterministic. Keep their source pixels across map
// switches, but create fresh, disposable GPU resources for the active course.
const paintSources=new Map()
function canvasMap(key,w,h,draw) {
  let c=paintSources.get(key)
  if(!c){
    c=document.createElement('canvas')
    c.width=w; c.height=h
    draw(c.getContext('2d'),rng(5271))
    paintSources.set(key,c)
  }
  const m=new THREE.CanvasTexture(c)
  m.colorSpace=THREE.SRGBColorSpace
  m.anisotropy=4
  return m
}
let grainSource
function granite() {
  // Seamless granite detail. The same noise tile breaks up sand, basalt and grass.
  const data=new Uint8Array(256*256*4)
  for(let z=0;z<256;z++) for(let x=0;x<256;x++) {
    const p=(z*256+x)*4
    const f=k=>noise(x*k/256,z*k/256,k-1)
    data[p]=255*(.28*f(8)+.25*f(16)+.22*f(32)+.15*f(64)+.1*f(128))
    data[p+1]=255*f(256)
    data[p+2]=255*(.55*f(4)+.45*f(16))
    data[p+3]=255
  }
  return data
}
function materials() {
  const grain=new THREE.DataTexture(grainSource??=granite(),256,256)
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping
  grain.generateMipmaps=true
  grain.minFilter=THREE.LinearMipmapLinearFilter
  grain.magFilter=THREE.LinearFilter
  grain.needsUpdate=true
  const land=new THREE.MeshLambertMaterial({vertexColors:true})
  land.addEventListener('dispose',()=>grain.dispose())
  land.onBeforeCompile = shader=>{
    shader.uniforms.reefNoise={value:grain}
    const vary='varying vec3 reefPos, reefN;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n reefPos = position; reefN=normal;')
    shader.fragmentShader=vary+'uniform sampler2D reefNoise;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec3 q = normalize(reefN); q *= q;
      if(diffuseColor.r>1.18){
        vec2 seam=vec2((reefPos.x+reefPos.z)*.061,reefPos.y*.22);
        float crust=texture2D(reefNoise,seam).r;
        float heat=smoothstep(1.36,3.41,diffuseColor.r+4.*(crust-.52));
        totalEmissiveRadiance+=mix(vec3(.51,.016,.004),vec3(2.19,.48,.012),heat)*smoothstep(.32,.52,crust);
        diffuseColor.rgb=vec3(.21,.021,.005);
      }
      vec3 p = reefPos * vec3(.046,.035,.046);
      vec3 n = texture2D(reefNoise,p.zy).rgb*q.x + texture2D(reefNoise,p.xz).rgb*q.y + texture2D(reefNoise,p.xy).rgb*q.z;
      float beach = smoothstep(.43,.76,diffuseColor.r)*smoothstep(.22,.55,diffuseColor.g);
      vec2 joint = vec2(reefPos.x*0.7 + reefPos.z*.94, reefPos.y*.23);
      vec3 t = texture2D(reefNoise,joint*.032+n.rr*.028).rgb;
      float seams = 1. - smoothstep(.02,.16,abs(t.r-.5));
      float strata = sin(reefPos.y*2.3 + n.b*3.8 + t.r*.7) * .105;
      float basalt = (1.-q.y) * (1.-beach);
      float grit = (n.r-.5)*1.94 + (n.g-.5)*.48 + (n.b-.5)*.57;
      diffuseColor.rgb *= max(.20,1. + grit * mix(1.,.29,beach) + basalt*((t.b-.5)*1.45 - .37*seams + strata));
      diffuseColor.rgb *= mix(vec3(.31,.78,.8),vec3(1.),smoothstep(-1.,.29,reefPos.y));
    `)
  }
  const solid=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
  return {land,solid,...plantMaterials()}
}
function plantMaterials() {
  // One bowed, pinnate leaf texture wrapped over the 3D midrib.
  const leaf=canvasMap('palm',256,768,(ctx,r)=>{
    ctx.fillStyle='#e7edba'
    ctx.beginPath(); ctx.moveTo(125,768); ctx.lineTo(131,768); ctx.lineTo(128,1); ctx.fill()
    for(let i=0;i<52;i++) for(const side of [-1,1]) {
      const t=(i+r()*.8)/52, y=760-t*690, len=110*Math.pow(sin(PI*t),.55)*(.73+.4*r())
      const x=128+side*len, v=y-40-55*r()
      const c=floor(138+113*r())
      ctx.fillStyle='rgb('+c+','+c+','+(c*.87)+')'
      ctx.beginPath()
      ctx.moveTo(128,y)
      ctx.quadraticCurveTo(128+side*len*.73,y-20,x,v)
      ctx.quadraticCurveTo(128+side*len*.5,y-32,128,y-14)
      ctx.fill()
    }
  })
  const frond=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map:leaf,alphaTest:.37})
  const bush=canvasMap('canopy',1024,512,(ctx,r)=>{
    // Interlocking overlapping crowns, painted back to front with sunlit tips.
    for(let tree=0;tree<2;tree++) {
      ctx.save()
      ctx.translate(512*tree+256,260)
      for(let i=0;i<120;i++) {
        const a=r()*tau, d=sqrt(r())*171
        const x=d*cos(a),y=d*sin(a),s=24+38*r()
        const v=76+(.5-y/365)*81+49*r()
        for(let j=0;j<32;j++) {
          const b=r()*tau, f=sqrt(r())*s
          const u=f*cos(b),w=f*sin(b)
          const g=floor(min(255,max(25,v-w*1.27-37+50*r())))
          ctx.fillStyle='rgb('+floor(g*(.86+.14*r()))+','+g+','+floor(g*.82)+')'
          ctx.beginPath()
          ctx.ellipse(x+u,y+w,6+11*r(),5+6*r(),r()*PI,0,tau)
          ctx.fill()
        }
      }
      ctx.restore()
    }
  })
  const canopy=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,map:bush,alphaTest:.43})
  return {frond,canopy}
}

function terrain(batch,o,rnd,remote,volcano) {
  const {r,h,x,z}=o
  const n=max(27,Math.round((remote?.88:2)*r)), m=max(12,Math.round((remote?.33:.71)*r))
  const a0=tau*rnd(), seed=100*rnd()
  const cosine=Float64Array.from({length:n},(_,i)=>cos(tau*i/n))
  const sine=Float64Array.from({length:n},(_,i)=>sin(tau*i/n))
  const ns=(u,v,s)=>noise(u*s+seed,v*s+seed)
  const peaks=[]
  const count=r>35?6:3
  for(let i=0;i<count;i++) {
    const a=a0+tau*i/(count-1), d=i===0?.14:.28+rnd()*.33
    peaks.push([cos(a)*d,sin(a)*d,i===0?1:.3+rnd()*.52,i===0?.53:.23+rnd()*.24])
  }
  function sample(u,v,d) {
    if(volcano){
      const spurs=sin(27*Math.atan2(v,u)+d*11+ns(u,v,5)*4.2)
      const summit=fade(0,.124,d)
      const scar=(ns(u,v,7)-.5)*11+(ns(v,u,32)-.5)*5
      const cone=h*max(0,1.15-1.3*d)**1.47-32*(1-summit)
      return (max(0,cone+scar+spurs*3.2)+1.2)*fade(1.04,.76,d)
    }
    const warpX=(ns(u,v,4)-.5)*.27+(ns(u,v,16)-.5)*.085
    const warpZ=(ns(v,u,6)-.5)*.23+(ns(v,u,13)-.5)*.083
    let k=0
    for(const [a,b,g,w] of peaks) {
      const dst=hypot(u-a+warpX,v-b+warpZ)/w
      k=max(k,g*fade(1.18,.24,dst))
    }
    const rough=ns(u,v,22)
    const shoulder=(.5-ns(u,v,3))*.23
    const shore=fade(.858+shoulder*.32,.626+shoulder,d)
    const rim=(.68+min(1.85,r*.016))*fade(1.02,.76,d)
    k=max(k,.19*fade(.92,.37,d))*.92+ns(u,v,9)*.087+rough*.075
    k+=sin(k*26)*.026
    if(r<19) return h*(k*.59+.36)*fade(1.01,.53,d)+.15
    return rim+min(1,k)*shore*(h-1.65)
  }
  const radius=j=>j<=m?j/m:1+.045*(j-m)
  const at=(i,j)=>j*n+((i%n+n)%n)
  for(let j=0;j<=m+1;j++) for(let i=0;i<n;i++) {
    const d=radius(j),u=cosine[i]*d,v=sine[i]*d
    const y=j<=m?sample(u,v,d):-3.7
    batch.push([x+u*r,y,z+v*r],0)
    if (j>0) {
      const A=at(i,j-1),B=at(i+1,j-1),C=at(i+1,j),D=at(i,j)
      if (j>1) batch.i.push(A,B,C)
      batch.i.push(A,C,D)
    }
  }
  const Y=(i,j)=>batch.v[at(i,max(0,min(j,m+1)))*3+1]
  for(let j=0;j<=m+1;j++) for(let i=0;i<n;i++) {
    const k=at(i,j)*3, d=radius(j), y=Y(i,j)
    const a=batch.v[k]/r,b=batch.v[k+2]/r
    const gradient=hypot((Y(i,j+1)-Y(i,j-1))*m/(2*r),
      (Y(i+1,j)-Y(i-1,j))*n/(2*tau*r*max(.04,d)))
    const ao=Y(i+1,j)+Y(i-1,j)+Y(i,j+1)+Y(i,j-1)-4*y
    const patches=ns(a,b,10)*.62+ns(a,b,28)*.38
    const moss=fade(3.7,.97,gradient+2*(patches-.5))*fade(1.4,3.16,y)
    const stone=mix(0x574940,0xcbbfa8,.19+.62*ns(a,b,35)+.13*sin(y*1.63))
    const jungle=mix(0x144b38,0x74ac33,patches)
    const ground=mix(stone,jungle,moss)
    const sand=mix(0xc09566,0xffedc5,fade(.04,.71,y))
    const beach=r>=19?fade(.764,.874,d+.065*(patches-.5))*(1-fade(2.6,4.5,y)):0
    let col=tint(mix(ground,sand,beach),(.92+rnd()*.155)*(1-min(.56,max(0,ao*.078))))
    if(mapId===2){
      col=mix(tint(col,.51),0x375446,.19)
      if(volcano){
        const theta=tau*i/n
        const fissure=theta*6+d*3.37+.37*sin(17*d)+.46*ns(a,b,16)
        const molten=fade(.33,.044,abs(sin(fissure)))*fade(.84,.38,d)
        const heat=max(molten,fade(.157,.087,d))
        col=mix(col,0x312533,.85*fade(.81,.39,d))
        if(heat>0)col=add(col,scale([3.39,.22,.004],heat))
      }
    }
    for(let l=0;l<3;l++) batch.c[k+l]=col[l]
  }
  // Use barycentric coordinates on the actual triangles at steep edges.
  const point=(a,d)=>{
    const u=a/tau*n,v=min(1,max(0,d))*m
    const i=floor(u),j=floor(v)
    const du=u-i,dv=v-j
    const A=at(i,j)*3,B=at(i+1,j+1)*3,C=(du>dv?at(i+1,j):at(i,j+1))*3
    const interp=k=>batch.v[A+k]*(1-max(du,dv))+batch.v[B+k]*min(du,dv)+batch.v[C+k]*abs(du-dv)
    return [interp(0),interp(1),interp(2)]
  }
  const ao=new Float32Array((m+2)*n)
  point.shadow=(a,d,p,size,strength=.65)=>{
    if(remote) return
    const w=size/r, u=a/tau*n,v=d*m, h=min(n*.5,w*n/(tau*max(.06,d-w)))
    for(let j=max(0,floor(v-w*m));j<=min(m,v+w*m+1);j++) for(let i=floor(u-h);i<=u+h+1;i++){
      const t=at(i,j), k=t*3
      const dx=batch.v[k]-p[0],dy=(batch.v[k+1]-p[1])*.52,dz=batch.v[k+2]-p[2]
      const weight=1-(dx*dx+dy*dy+dz*dz)/(size*size)
      if(weight>0)ao[t]=max(ao[t],strength*weight*weight)
    }
  }
  point.bake=()=>{
    for(let i=0;i<ao.length;i++) if(ao[i]>0) {
      batch.c[3*i]*=1-ao[i]
      batch.c[3*i+1]*=1-.97*ao[i]
      batch.c[3*i+2]*=1-.84*ao[i]
    }
  }
  return point
}

const icosa = [0,1].map(i=>new THREE.IcosahedronGeometry(1,i).getAttribute('position').array)
function rock(batch,p,r,h,d,a,rnd) {
  const f=frame(p,a), points=icosa[r>1.9?1:0]
  const c=mix(0x70605a,0xbaa88d,rnd()),lean=rnd()*.54-.27
  const offset=rnd()*64
  for(let i=0;i<points.length;i+=3) {
    const x=points[i],y=points[i+1],z=points[i+2]
    const v=.86+.35*noise(offset+x*1.52+y,z*3+offset)
    const k=batch.push(f((x+y*lean)*v*r,min(.88,y)*v*h,z*d*v),
      tint(c,(.41+.65*fade(-.45,.77,y))*v))
    batch.i.push(k)
  }
}

function shrub(batch,p,r,h,rnd,color) {
  const phi=rnd()*PI
  const u0=rnd()<.5?0:.5
  const col=tint(color,1.2+rnd()*.44)
  const low=tint(col,.24)
  for(let i=0;i<2;i++) {
    const f=frame(p,phi+i*PI/2)
    const k=batch.push(f(-r,-h*.27,0),low,u0,0)
    batch.push(f(r,-h*.27,0),low,u0+.5,0)
    batch.push(f(r,h*1.13,0),col,u0+.5,1)
    batch.push(f(-r,h*1.13,0),col,u0,1)
    batch.i.push(k,k+1,k+2,k,k+2,k+3)
  }
}

function palm(wood,leaf,p,a,h,rnd) {
  const f=frame(p,PI*.5-a)
  const lean=(.08+rnd()*.46)*h, sway=h*(rnd()-.5)*.19
  const point=t=>f(sway*t*t,t*h-.53,lean*sin(t*1.5))
  const thickness=.087+h*.009
  for(let j=0;j<8;j++) {
    const t=j/8
    wood.rod(point(t),point(t+.127),thickness*(1.35-.65*t),
      mix(0x785037,0xcd9d67,rnd()*.52+.26*t),5,thickness*(1.13-.57*t),false)
  }
  const top=point(1)
  const L=(2.3+h*.19)*(.84+rnd()*.24)
  wood.rod(off(top,0,-.5,0),off(top,0,.26,0),.24,0x515727,5,.16)
  for(let j=0;j<14;j++) {
    const t=j/14
    const theta=2.399963*j+a
    const crown=frame(top,theta)
    const length=L*(.78+rnd()*.35)*(1-.33*t*t)
    const droop=length*(t*.96+.05+rnd()*.16)
    const arch=length*(.52+t*.19)
    const hue=j>11?mix(0x87862a,0x996637,rnd()):mix(0x357424,0xb4cc3c,rnd()*.88+.08)
    const wind=(rnd()-.5)*.29*length
    for(let i=0;i<=5;i++) {
      const u=i/5,y=arch*u-droop*u*u*1.55
      const x=wind*u*u,z=length*u
      const w=length*.174
      const col=tint(hue,.46+u*.66)
      const b=leaf.push(crown(x-w,y-w*.43,z),col,0,u)
      leaf.push(crown(x,y,z),tint(col,1.42),.5,u)
      leaf.push(crown(x+w,y-w*.43,z),col,1,u)
      if(i) for(let k=b;k<=b+1;k++) leaf.i.push(k-3,k,k+1,k-3,k+1,k-2)
    }
  }
  return top
}

const white=0xfff9e8, navy=0x17364a, red=0xf44129, timber=0x724630
function lighthouse(b,p) {
  const tower=(h,H,r,R,c)=>b.rod(off(p,0,h,0),off(p,0,H,0),r,c,24,R)
  tower(-4,1.1,5.2,5.2,0x847668)
  tower(1.1,1.65,4.7,4.7,white)
  for(let i=0;i<5;i++) tower(1.65+i*4,5.65+i*4,3.7-.31*i,3.39-.31*i,i%2?red:white)
  tower(21.65,22.6,2.25,3.1,white)
  tower(22.6,22.91,3.3,3.3,navy)
  tower(22.91,23.65,2.05,2.05,red)
  tower(23.65,26.75,1.88,1.88,0x42707a)
  tower(26.75,27,2.16,2.16,navy)
  tower(27,28.57,2.38,.27,red)
  tower(28.57,30.84,.098,.068,navy)
  for(let j=0;j<18;j++) {
    const f=frame(p,tau*j/18)
    b.rod(f(0,22.91,3.16),f(0,24.04,3.16),.046,navy,4)
    b.rod(f(0,24.04,3.16),frame(p,tau*(j+1)/18)(0,24.04,3.16),.055,navy,4)
    if(j%2===0) b.rod(f(0,23.65,1.9),f(0,26.75,1.9),.12,navy,5)
  }
  for(let j=0;j<4;j++) {
    const a=PI*.5*j,f=frame(p,a)
    for(let i=0;i<3;i++) {
      b.box(f(0,3.4+i*8,3.57-.62*i),.77,1.56,.35,navy,a)
      b.box(f(0,2.62+i*8,3.67-.62*i),1.04,.13,.52,0xfdf3d9,a)
    }
  }
}
function bungalow(b,p,a,col) {
  const f=frame(p,a)
  b.box(f(0,.88,0),7.6,.31,5.2,0xaf7442,a)
  b.box(f(0,2.36,-.49),6.46,2.8,4.01,col,a)
  for(const x of [-3.45,0,3.45]) for(const z of [-2.21,2.21]) {
    b.box(f(x,.12,z),.21,7.63,.21,white,a)
    b.box(f(x,.08,z),.31,1.62,.31,timber,a)
  }
  b.box(f(0,2.2,1.55),1.26,2.32,.13,navy,a)
  for(const x of [-1.93,1.93]) {
    b.box(f(x,2.53,1.58),1.36,1.28,.13,navy,a)
    b.box(f(x,2.53,1.67),.08,1.28,.11,white,a)
    b.box(f(x,1.88,1.61),1.6,.12,.32,white,a)
    b.box(f(x,1.92,2.3),2.84,.13,.13,white,a)
    for(const dx of [-.87,.87]) b.box(f(x+dx,2.52,1.58),.31,1.38,.14,tint(col,.49),a)
    for(let j=-3;j<=3;j++) b.box(f(x+.402*j,1.45,2.3),.076,.87,.076,white,a)
    const side=Math.sign(x)
    b.box(f(side*3.26,2.49,-.52),.13,1.34,1.9,white,a)
    b.box(f(side*3.34,2.49,-.52),.07,1.19,1.71,navy,a)
    b.box(f(side*3.4,2.49,-.52),.08,1.19,.09,white,a)
  }
  for(let j=0;j<8;j++) b.box(f(0,.97-j*.19,2.6+j*.255),1.46,.17,.29,0xaf7442,a)
  b.box(f(0,3.88,0),8.52,.21,5.97,0x784b2a,a)
  for(let j=0;j<5;j++) {
    const y=3.89+j*.4,d=3.23-j*.61,w=4.47-j*.44
    const c=mix(0x9a6739,0xd9a655,.26+(j%2?.19:0)+j*.062)
    for(const s of [-1,1]) {
      b.face(f(-w,y,s*d),f(w,y,s*d),f(w-.56,y+.49,s*(d-.8)),f(.56-w,y+.49,s*(d-.8)),c)
      b.face(f(w*s,y,-d),f(w*s,y,d),f(s*(w-.56),y+.49,d-.8),f(s*(w-.56),y+.49,.8-d),c)
    }
  }
  b.box(f(0,5.89,0),4.24,.18,.97,0xd6a059,a)
}
function parasol(b,p,a,col) {
  const f=frame(p,a)
  b.rod(f(0,-.32,0),f(0,2.65,0),.05,white,6)
  const top=f(0,2.57,0)
  for(let j=0;j<12;j++) {
    const u=tau*j/12,v=tau*(j+1)/12
    const l=f(1.68*cos(u),1.99,1.68*sin(u)),r=f(1.68*cos(v),1.99,1.68*sin(v))
    const c=j%2?white:col
    b.face(top,l,r,null,c)
    b.face(l,r,off(r,0,-.16,0),off(l,0,-.16,0),c)
  }
  for(const x of [-.93,.93]) {
    b.box(f(x,.26,.65),.78,.15,1.84,white,a)
    b.box(f(x,.37,.65),.68,.11,1.57,col,a)
    b.face(f(x-.38,.33,-.07),f(x+.38,.33,-.07),f(x+.38,.84,-.67),f(x-.38,.84,-.67),white)
  }
}

function pier(b,d,rnd) {
  const {x,z,angle:a,width:w,length:l}=d
  const f=frame([x,1.39,z],a)
  const count=Math.ceil(l/.32)
  b.box(f(0,-.24,0),w-.17,.4,l,timber,a)
  for(let i=0;i<count;i++) {
    b.box(f(0,0,((i+.5)/count-.5)*l),w,.136,l/count-.012,mix(0x9a5f34,0xe9b878,rnd()*.66+.22),a)
  }
  const n=Math.ceil(l/4.4),hd=x=>w*.5*x
  const ring=(u,y,t,r,color)=>{
    const at=v=>f(u,y+r*sin(v),t+r*cos(v))
    for(let i=0;i<12;i++) b.rod(at(i*tau/12),at((i+1)*tau/12),r*.285,
      color===red&&i%3===0?white:color,5,r*.285,false)
  }
  for(const s of [-1,1]) {
    b.box(f(hd(s),-.2,0),.18,.38,l,0xb57b45,a)
    for(let j=0;j<=n;j++) {
      const t=l*(j/n-.5),u=hd(s)
      b.rod(f(u,-4.5,t),f(u,.99,t),.18,timber,8)
      b.rod(f(u,.68,t),f(u,1.01,t),.192,white,8)
      b.rod(f(u,-.89,t),f(u,-.27,t),.224,0x292d32,8)
      if(j<n&&j%2===0)ring(u+s*.18,-.46,t+l/n*.5,.45,0x212026)
      if(j===1||j===n-1)ring(u+s*.24,.39,t,.346,red)
      if(j<n) for(let k=0;k<4;k++) {
        const point=T=>f(u,.69-.28*sin(T*PI),t+T*l/n)
        b.rod(point(k/4),point((k+1)/4),.032,0xdacbb0,4)
      }
      if(j===0||j===n) {
        b.rod(f(u,1,t),f(u,5.55,t),.054,white,6)
        for(let k=0;k<6;k++) {
          const v=(k+1)*.41
          const cloth=(q,dy)=>f(u+.29*q+sin(q*3)*.17,5.42-.126*q+.091*sin(q*3)-dy*(1.1-q*.12),t+q)
          b.face(cloth(v,0),cloth(v-.41,0),cloth(v-.41,1),cloth(v,1),k===1?white:(s<0?red:0x14bbaa))
        }
      }
    }
  }
}


// Working container port. Quay dimensions match the stadium-shaped collision
// volumes used by the simulation. Crane arms are high enough to race underneath.
function buildPort(scene,mats,docks){
  let b=new Batch()
  const lights=new Batch(),tram=new Batch(),rnd=rng(3930)
  const paint=[0xe34631,0x058ea2,0x15538a,0xe8a617,0xff7328,0xc4cbd2]
  const steel=0x3b5461,smoke=0x213445,yellow=0xffb315,aqua=0x15e6ea,rust=0xea461a
  function container(f,a,x,y,z){
    const color=paint[floor(rnd()*paint.length)]
    const box=(dx,dy,dz,w,h,d,c)=>b.box(f(x+dx,y+dy,z+dz),w,h,d,c,a)
    box(0,0,0,2.43,2.61,11.91,color)
    for(const s of [-1,1]){
      for(let j=-7;j<=7;j++){
        const p=(dy,v)=>f(x+1.232*s,y+dy,z+j*.74+v)
        b.face(p(-1.16,-.15),p(-1.16,.15),p(1.16,.15),p(1.16,-.15),tint(color,.62))
      }
      for(const dx of [-.82,.82])box(dx,0,5.98*s,.061,2.33,.075,0xd5d2c6)
      box(.33,.56,5.98*s,.54,.26,.034,white)
    }
  }
  for(const [i,d] of docks.entries()){
    const {x,z,length:l,width:w,angle:a}=d,f=frame([x,0,z],a)
    const sign=i===0?1:-1
    const box=(x,y,z,w,h,d,c)=>b.box(f(x,y,z),w,h,d,c,a)
    box(0,-.31,0,w,5.15,l,0x536470)
    box(0,2.17,0,w+.23,.51,l,0xb7b0a4)
    for(const side of [-1,1]){
      b.rod(f(0,-3,l*.5*side),f(0,2.42,l*.5*side),w/2,0x758594,24)
      box(side*(w*.5+.08),.81,0,.22,.76,l,smoke)
      box(side*(w*.5+.08),1.62,0,.24,.15,l,yellow)
      box(side*(w*.5-1),2.46,0,.25,.12,l,white)
      for(let k=-l/2;k<l/2;k+=5.5){
        box(side*(w*.5+.12),.53,k,.68,3.09,.92,0x242d37)
        box(side*(w*.5+.12),1.73,k,.71,.33,.94,yellow)
      }
    }
    for(let p=-l/2+7;p<l/2-6;p+=12.6)for(let col=0;col<3;col++){
      const rows=1+floor(2.6*rnd())
      for(let level=0;level<rows;level++)container(f,a,sign*(2.92*col-10),3.76+level*2.68,p)
    }
    // Trussed lifting gantry with stays, spreader, suspended load and cab.
    const t=i===0?-20:i===1?14:0, c=i%2?yellow:rust
    const arm=(p,q,r,col)=>b.rod(f(sign*p[0],p[1],t+p[2]),f(sign*q[0],q[1],t+q[2]),r,col)
    for(const side of [-1,1]){
      const dz=side*6
      for(const dx of [1,10]){
        box(sign*dx,3.15,t+dz,1.64,1.53,4,steel)
        arm([dx,3,dz],[6+(dx-5.5)*.52,22,dz*.27],.92,c)
      }
      box(sign*5.8,12,t+dz*.64,8.1,.59,.95,c)
      arm([5,24,side],[6,37,side],.69,c)
      arm([6,37,side],[-13,24,side],.14,steel)
      arm([6,37,side],[36,24,side],.14,steel)
      arm([6,37,side],[23,24,side],.12,steel)
      box(sign*13,22,t+side*1.68,57,.95,.48,c)
      box(sign*13,24.4,t+side*1.68,57,.39,.42,c)
      for(let j=-15;j<40;j+=2)arm([j,(j+15)%4===0?22:24.4,side*1.68],[j+2,(j+15)%4===0?24.4:22,side*1.68],.17,c)
    }
    box(6*sign,37,t,2.1,.7,3.2,white)
    box(-11*sign,22.64,t,6.8,4.2,4.7,steel)
    box(9*sign,20.22,t,3.8,3.45,5,white)
    box(9*sign,20.47,t,3.94,1.74,5.14,0x0e536c)
    const reach=i===0?37:i===1?31:27
    box(reach*sign,21.52,t,4.6,.68,4.3,smoke)
    for(const dx of [-1,1])for(const dz of [-1.6,1.6])arm([reach+dx,21.5,dz],[reach+dx,16,dz*2.4],.056,steel)
    box(sign*reach,15.85,t,2.6,.51,11.33,yellow)
    container(f,a,sign*reach,14.26,t)
    b.finish(scene,mats.solid,'Container terminal '+i)
    b=new Batch()
  }

  // The double-sided cable-stayed viaduct straddles both crossing approaches.
  const X=178.5,Z=-50
  b.box([X,18,Z],15,2.4,352,0xd4dbd9)
  b.box([X,16.74,Z],11,.95,352,steel)
  for(let j=-20;j<=20;j++){
    b.box([X,16.32,Z+8.4*j],13.4,.85,.68,0x667e8d)
    if(j%2===0)lights.box([X,15.86,Z+8.4*j],6.4,.09,.29,0xffeda9)
  }
  for(let j=-2;j<=2;j++)b.box([X+j*2.9,16.34,Z],.38,1.48,352,0x233c4c)
  for(const s of [-1,1]){
    const x=X+s*6.76
    b.box([x,19.6,Z],.69,1.1,352,rust)
    lights.box([x+s*.36,19.87,Z],.058,.18,352,0xffcd47)
    b.box([X+s*1.25,19.49,Z],.3,.29,352,smoke)
    for(const dir of [-1,1]){
      const z=Z+dir*99
      const foot=[X+s*10,18,z],head=[X+s*1.66,66,z]
      b.rod([X+s*10,-2,z],foot,2.98,white,8,2.3)
      b.rod(foot,head,2.3,rust,8,1.01)
      b.rod([X+s*10,18,z+1],[X+s*1.66,66,z+1],.27,white)
      b.box([X,67,z],6,2,2.7,white)
      b.box([X,12,z],25,3.5,5.5,white)
      b.box([X,20,Z+dir*161],13,6,30,steel)
      b.box([X,24,Z+dir*161],15,2,32,white)
      for(let j=0;j<10;j++)for(const side of [-1,1]){
        const start=[X+s*(2.36+.34*j),64-1.68*j,z]
        const d=(13+(9-j)*8.45)*(dir===side?.73:1)
        b.rod(start,[x,19.6,z+side*d],.112,white,5)
      }
    }
  }
  // A short shuttle actually traverses the bridge so the crossing has a moving landmark.
  for(let i=-1;i<=1;i++){
    const p=i*13.6
    tram.box([X,21.4,p],3.49,3.38,13.1,white)
    tram.box([X,21.9,p],3.52,1.36,13.14,0x073447)
    tram.box([X,20.58,p],3.56,.51,13.18,aqua)
    for(let j=-2;j<=2;j++)tram.box([X,21.91,p+j*2.39],3.62,1.4,.19,0x112632)
  }
  b.finish(scene,mats.solid,'Twin Port · skyway')
  lights.finish(scene,new THREE.MeshBasicMaterial({vertexColors:true}),'Skyway markers',false)
  const shuttle=tram.finish(scene,mats.solid,'Harbour express')
  shuttle.matrixAutoUpdate=true
  return t=>{shuttle.position.z=Z+137*sin(t*.218)}
}

// Full-height window bays use repeating UVs and reflect the scene probe.
function portGlass(){
  const windows=canvasMap('glass',256,512,(c,r)=>{
    c.fillStyle='#36566b'; c.fillRect(0,0,256,512)
    for(let i=0;i<8;i++)for(let j=0;j<16;j++){
      const x=i*32,y=j*32
      c.fillStyle=r()<.1?'#eec591':r()<.17?'#63809d':r()<.36?'#a5c7d4':'#d3e5ed'
      c.fillRect(x+1,y+2,30,28)
      c.fillStyle='rgba(27,72,103,.40)'
      c.fillRect(x+1,y+2,30,6)
      c.fillStyle='rgba(247,253,255,.6)'
      c.fillRect(x,30+y,32,2)
    }
  })
  windows.wrapS=windows.wrapT=THREE.RepeatWrapping
  return new THREE.MeshStandardMaterial({map:windows,vertexColors:true,metalness:.33,roughness:.22})
}

// Blue curtain walls, wraparound balconies and tower roof machinery. Hold
// the station and bridge axes clear down the centre of the two built-up islands.
function skyline(scene,b,o,rnd,material){
  const dark=0x24425c,facades=new Batch(true)
  for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
    if(j===0||hypot(j,k)>2.47)continue
    const x=o.x+j*o.r*.282+3*rnd(),z=o.z+k*o.r*.275
    const h=17+47*rnd()**2+(Math.abs(j)===1&&k===0?42:0)
    const w=11+7*rnd(),d=11+8*rnd(),glass=mix(0x3478ae,0xc6f1f6,rnd())
    const corners=[[x-w/2,z+d/2],[x+w/2,z+d/2],[x+w/2,z-d/2],[x-w/2,z-d/2]]
    for(let i=0;i<4;i++){
      const [a,c]=corners[i],[A,C]=corners[(i+1)%4],u=(i%2?d:w)/17,v=h/46
      const l=facades.push([a,0,c],tint(glass,.43),0,0)
      facades.push([A,0,C],tint(glass,.43),u,0)
      facades.push([A,h,C],glass,u,v)
      facades.push([a,h,c],glass,0,v)
      facades.i.push(l,l+1,l+2,l,l+2,l+3)
    }
    b.box([x,h,z],w+.75,1,d+.75,white)
    b.box([x,h+1.37,z],w*.52,2.31,d*.69,dark)
    b.box([x,5,z],w+3.4,6,d+3.1,dark)
    b.box([x,8,z],w+4.1,.44,d+3.7,white)
    for(let i=11.5;i<h;i+=(j+k)%2?11.5:5.75)b.box([x,i,z],w+1.21,.41,d+1.21,i%2>.5?white:dark)
    for(const s of [-1,1])for(const t of [-1,1])b.box([x+s*w*.48,h*.5,z+t*d*.48],.91,h,.91,white)
    if(h>52){
      b.rod([x,h,z],[x,h+13,z],.51,white,6,.12)
      b.rod([x,h+12,z],[x,h+14,z],.21,red,6)
    }
  }
  facades.finish(scene,material,'Harbour skyline')
}


// Twin eroded arches use the same narrow passages as the standing wave sets.
// Both spring points are on the solid islands; the centre has 25+ m of headroom.
function buildCaldera(scene,mats,o){
  const rnd=rng(6391),cliffs=new Batch(),falls=new Batch(true),tips=new Batch(true)
  const mist=[]
  function arch(x,z,yaw,span,dir){
    const f=frame([x,0,z],yaw),segments=64,sides=32
    const start=cliffs.v.length/3,crowns=[]
    const crest=u=>8+26*sqrt(max(0,1-u*u))
    for(let k=0;k<=segments;k++){
      const t=PI*k/segments,u=-cos(t),y=crest(u)-13*abs(u)**32
      const radius=8.8+2.5*cos(t*3.9)+3.5*u*u
      for(let j=0;j<sides;j++){
        const a=tau*j/sides
        const r=radius*(.85+.35*noise(31*u,4*sin(a))+.12*cos(a*3+t*7))
        const dx=cos(a)*r*u,dy=r*cos(a)*sin(t),dz=r*sin(a)
        const c=mix(0x282633,0x81715e,rnd()*.4+.44*fade(-5,7,dy))
        cliffs.push(f(span*u+dx,y+dy,1.35*dz),tint(c,.87+.21*sin(y+dy)))
        if(k>0){
          const l=start+k*sides+j,r=start+k*sides+(j+1)%sides
          cliffs.i.push(l-sides,r-sides,l,l,r-sides,r)
        }
      }
      if(k%2===1&&abs(u)<.92){
        const p=f(span*u,y+radius*.83,4*rnd()-2)
        crowns.push(p)
        for(let i=0;i<3;i++)shrub(tips,off(p,rnd()*5-2.5,2.1,rnd()*5-2.5),3.36,3.27,rnd,0x639528)
      }
    }
    // Append the rock vertices only after completing the indexed arch grid.
    for(const p of crowns)rock(cliffs,p,3.63,1+rnd()*4.21,4.65,rnd()*PI,rnd)
    // Curtains split into thinner streams over the lip. UVs scroll with
    // increasing world speed towards the bottom to mimic falling water.
    for(const s of [-1,1]){
      const x=s*(span-10),z=dir*3
      const top=crest(x/span)+5
      const width=s===dir?13:8
      const drop=(u,v)=>f(x+u*width*(1.06+.36*v)+.52*sin(u*9+v*5),top-(top+2)*v*v,z+dir*(2+14*v+1.1*cos(6*u)))
      const rows=18,cols=24
      for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
        const v=i/rows,u=j/cols-.5
        const c=mix(0x8fe3e5,0xffffff,.41+.59*v)
        const id=falls.push(drop(u,v),c,u+.5,1-v)
        if(i>0&&j>0)falls.i.push(id-cols-2,id-cols-1,id,id-cols-2,id,id-1)
      }
      for(let j=0;j<5;j++)mist.push(f(x+(rnd()-.5)*width,1,z+dir*(15+3*rnd())))
    }
  }
  arch(0,71,.406,48,1)
  arch(366,-14,.046,44,-1)
  cliffs.finish(scene,mats.land,'Basalt spans')
  tips.finish(scene,mats.canopy,'Arch crowns',false)
  const sheet=canvasMap('waterfall',256,512,(ctx,r)=>{
    for(let j=0;j<1800;j++){
      const x=r()*256,y=r()*512,len=32+r()*160
      const a=(.025+r()*.36)*sin(x*PI/256)*(.68+.32*sin(x*.17))
      ctx.fillStyle='rgba(234,255,255,'+a+')'
      for(const q of [y,y-512])ctx.fillRect(x,q,1+4*r(),len)
    }
  })
  sheet.wrapT=THREE.RepeatWrapping
  const cascade=new THREE.MeshBasicMaterial({map:sheet,vertexColors:true,transparent:true,opacity:.92,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true})
  falls.finish(scene,cascade,'Spillways',false)
  const puff=canvasMap('smoke',128,128,ctx=>{
    const pixels=ctx.createImageData(128,128)
    for(let j=0;j<128;j++)for(let i=0;i<128;i++){
      const x=i/64-1,z=j/64-1
      const n=noise(3*x+6,3*z)+noise(8*x,8*z)*.46+noise(19*x,19*z)*.16
      pixels.data.set([255,255,255,255*sat((1-hypot(x,z))*n*1.73-.07)],4*(i+j*128))
    }
    ctx.putImageData(pixels,0,0)
  })
  // Small billboard pools, shared maps, continuous time even during a replay.
  const sprites=[]
  for(let j=0;j<12+mist.length;j++){
    const mat=new THREE.SpriteMaterial({map:puff,transparent:true,depthWrite:false})
    const mesh=new THREE.Sprite(mat)
    scene.add(mesh)
    sprites.push({mesh,origin:mist[j-12],phase:j<12?j/12:rnd()})
  }
  return t=>{
    sheet.offset.y=t*.677
    for(const {mesh,origin,phase} of sprites){
      const u=(phase+t*(origin?.577:.061))%1
      const radius=origin?6+10*u:34+70*u
      if(origin){
        mesh.position.set(origin[0]+3*u,origin[1]+6*u,origin[2]+3*u)
        mesh.material.opacity=.58*sin(PI*u)
      }else{
        mesh.position.set(o.x+u*u*83+10*sin(phase*42),o.h+u*117,o.z+u*32+8*cos(phase*23))
        mesh.material.color.setHex(u<.12?0xff8d36:0x67575c)
        mesh.material.opacity=.88*fade(0,.13,u)*(1-fade(.36,1,u))
      }
      mesh.material.rotation=phase*7+u
      mesh.scale.set(radius,radius,1)
    }
  }
}

function populate(scene,o,index,mats) {
  const rnd=rng((o.seed || (index+1)*4217) ^ 358621)
  const b=new Batch(),land=new Batch(),foliage=new Batch(true),leaf=new Batch(true)
  const remote=index>=(mapId===2?27:mapId===1?16:25)
  const volcano=mapId===2 && index===0
  const point=terrain(land,o,rnd,remote,volcano)
  const {r,h}=o
  const city=mapId===1 && index<2
  if(city){
    skyline(scene,b,o,rnd,mats.glass)
    // Framed by low, irregular waterfront greenery below the high-rise district.
    for(let j=0;j<46;j++){
      const a=tau*(j+rnd()*.4)/46,d=.82+rnd()*.095
      if(Math.abs(cos(a)*o.r+o.x-178.5)<14)continue
      const p=point(a,d)
      if(j%3===0)palm(b,leaf,p,a+rnd()-.5,7.5+rnd()*4,rnd)
      shrub(foliage,p,3.4,2.6,rnd,0x78a23b)
      point.shadow(a,d,p,3.7,.84)
    }
  }
  const beacon=2.61
  const byBeacon=(a,d)=>mapId===0 && index===0 && d>.695 && cos(a-beacon)>.995
  const occupied=[]
  function reserve(p,radius) {
    if(occupied.some(([q,n])=>hypot(q[0]-p[0],q[2]-p[2])<n+radius))return false
    occupied.push([p,radius])
    return true
  }
  if (mapId===0 && index===0) {
    const p=point(beacon,.867)
    lighthouse(b,p)
    reserve(p,7.7)
    point.shadow(beacon,.867,p,9,.95)
    for(let i=0;i<13;i++) {
      rock(land,point(beacon+(rnd()-.5)*.12,.902+.036*rnd()),
        2+rnd()*2,.7+rnd()*2,2+rnd(),rnd()*tau,rnd)
    }
  }
  // Beach club, small settlements and strings of parasols on the sheltered bays.
  const resorts=mapId===2||mapId===1&&index<4?[]:[[2.34,2.89],[2.84],[.25],[1.76],[.28],[.64],[],[],[],[2.94],[],[-.72]][index]||[]
  const paint=[0x10bfbc,0xff7355,0xffc841,0x06a9cf]
  for (const shore of resorts) {
    const n=r>76?(shore>2.5?2:3):1
    for(let i=0;i<n;i++) {
      const a=shore+(i-(n-1)/2)*14/r,d=.853+rnd()*.022
      const p=point(a,d)
      if(reserve(p,5.1)) {
        bungalow(b,p,PI*.5-a,paint[(index+i+floor(shore*10))%4])
        point.shadow(a,d,p,7.8,.98)
      }
    }
    for(let i=-n;i<=n;i++) {
      const a=shore+(.31+i)*5.67/r
      const d=r>70?.923:.91,p=point(a,d)
      if(reserve(p,2)) {
        parasol(b,p,PI*.5-a,paint[(index+i+n)%4])
        point.shadow(a,d,p,3.8,.78)
      }
    }
    for(let j=0;j<=n;j++) {
      const a=shore+(j-n/2)*14/r
      const p=point(a,.816)
      if(!byBeacon(a,.816)&&reserve(p,1.36)) {
        palm(b,leaf,p,a+rnd()-.5,10+rnd()*6,rnd)
        point.shadow(a,.816,p,4,.68)
      }
    }
  }
  if (r>=19 && !city) {
    // Dark understory and irregular overlapping crown silhouettes. Leave the
    // near-vertical streaks of bare rock visible through the higher treeline.
    for(let i=0;i<r*r*(remote?.066:.248);i++) {
      const a=tau*rnd(),d=.83*sqrt(rnd())
      if (volcano&&d<.67)continue
      const p=point(a,d),[x,y,z]=p
      const slope=abs(y-point(a,d+.027)[1])/(.027*r)
      if (slope>2.27+rnd()*1.5 || byBeacon(a,d)) continue
      const sunlit=cos(a+.59)*.19+.49+rnd()*.57
      const crown=(1.64+min(3.95,r*.063)*rnd())*(remote?1.33:1)
      const col=mix(0x146549,0xa4db42,sat(sunlit-.32+noise(.081*x,.081*z)*.41-y/h*.24))
      shrub(foliage,[x,y-.47*crown,z],crown,crown*(1.21+rnd()*.75),rnd,col)
      point.shadow(a,d,p,crown*1.7,.91)
    }
    const groves=remote?0:3+floor(r*.069)
    for(let i=0;i<groves;i++) {
      const center=(i+rnd()*.63)*tau/groves
      for(let j=0;j<5;j++) {
        const a=center+(rnd()-.5)*min(.66,34/r),d=.73+rnd()*.194
        const base=point(a,d)
        if (byBeacon(a,d)||base[1]>11||!reserve(base,1.57)) continue
        palm(b,leaf,base,a+rnd()*2.71-1.36,6.9+rnd()*8.2,rnd)
        point.shadow(a,d,base,4,.74)
        if(d<.876) shrub(foliage,base,2.4,1.85,rnd,0x76af28)
      }
    }
  } else if (!city && r>6 && index%3===0) {
    palm(b,leaf,point(tau*rnd(),.48),rnd()*tau,7.2,rnd)
  }
  // Wave-worn boulder clusters occupy the same collision footprint as the shore.
  const clusters=remote?0:r<19?5:max(5,floor(r*.135))
  for(let i=0;i<clusters;i++) {
    const center=tau*rnd()
    if(resorts.some(a=>cos(center-a)>cos(19/r)))continue
    for(let j=0;j<9;j++) {
      const a=center+(rnd()-.5)*min(1.6,21/r)
      const size=r<19?.64+rnd()*r*.26:.52+rnd()**2*4.6
      const d=1-size*.95/r-rnd()*(r<19?.41:.134)
      const p=point(a,d)
      if(!byBeacon(a,d)) {
        rock(land,p,size,size*(.48+rnd()),size*.91,a+rnd()*2,rnd)
        point.shadow(a,d,p,max(2.6,size*1.83),.87)
      }
    }
  }
  if(!city && !remote && r>=19) for(let j=0;j<r*.56;j++) {
    const a=rnd()*tau,d=.29+rnd()*.5,size=1.6+rnd()*r*.043
    if(!byBeacon(a,d)&&(!volcano||d>.69)) {
      const p=point(a,d)
      rock(land,p,size,size*(1.28+rnd()),size*.8,a,rnd)
      point.shadow(a,d,p,size*1.72,.84)
    }
  }
  point.bake()
  land.finish(scene,mats.land,'Coast '+index,!remote)
  b.finish(scene,mats.solid,'Grove '+index)
  foliage.finish(scene,mats.canopy,'Forest '+index,false)
  leaf.finish(scene,mats.frond,'Fronds '+index)
}

export function buildIslands(scene, islands, docks=[]) {
  if(mapId===7)return buildCloudCity(scene,{Batch,frame,rng,tint,mix,canvasMap,shrub,plantMaterials})
  if(mapId===6)return buildWhiteBay(scene,islands,docks,{Batch,frame,rng,tint,mix,canvasMap,palm,shrub,plantMaterials})
  if(mapId===5)return buildRainforest(scene,islands,{Batch,frame,rng,tint,mix,noise,materials,shrub,palm,rock,canvasMap})
  if(mapId===4)return buildPeaks(scene,islands,{Batch,frame,rng,tint,mix,granite})
  if(mapId===3)return buildCity(scene,islands,docks,{Batch,frame,rng,tint,mix,canvasMap})
  const mats=materials()
  if(mapId===1)mats.glass=portGlass()
  islands.forEach((o,i)=>populate(scene,o,i,mats))
  if(mapId===1)return buildPort(scene,mats,docks)
  for(let i=0;i<docks.length;i++) {
    const deck=new Batch()
    pier(deck,docks[i],rng(632+i))
    deck.finish(scene,mats.solid,'Pier '+i)
  }
  if(mapId===2)return buildCaldera(scene,mats,islands[0])
}
