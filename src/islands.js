// Reefs, volcanic islands and the marina. All geometry is built once, in metres.
import * as THREE from 'three'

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
  }
}

function canvasMap(w,h,draw) {
  const c=document.createElement('canvas')
  c.width=w; c.height=h
  draw(c.getContext('2d'),rng(5271))
  const m=new THREE.CanvasTexture(c)
  m.colorSpace=THREE.SRGBColorSpace
  m.anisotropy=4
  return m
}
function materials() {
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
  const grain=new THREE.DataTexture(data,256,256)
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping
  grain.generateMipmaps=true
  grain.minFilter=THREE.LinearMipmapLinearFilter
  grain.magFilter=THREE.LinearFilter
  grain.needsUpdate=true
  const land=new THREE.MeshLambertMaterial({vertexColors:true})
  land.onBeforeCompile = shader=>{
    shader.uniforms.reefNoise={value:grain}
    const vary='varying vec3 reefPos, reefN;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n reefPos = position; reefN=normal;')
    shader.fragmentShader=vary+'uniform sampler2D reefNoise;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec3 q = normalize(reefN); q *= q;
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
  // One bowed, pinnate leaf texture wrapped over the 3D midrib.
  const leaf=canvasMap(256,768,(ctx,r)=>{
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
  const bush=canvasMap(1024,512,(ctx,r)=>{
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
  return {land,solid,frond,canopy}
}

function terrain(batch,o,rnd,remote) {
  const {r,h,x,z}=o
  const n=max(27,Math.round((remote?.88:2)*r)), m=max(12,Math.round((remote?.33:.71)*r))
  const a0=tau*rnd(), seed=100*rnd()
  const ns=(u,v,s)=>noise(u*s+seed,v*s+seed)
  const peaks=[]
  const count=r>35?6:3
  for(let i=0;i<count;i++) {
    const a=a0+tau*i/(count-1), d=i===0?.14:.28+rnd()*.33
    peaks.push([cos(a)*d,sin(a)*d,i===0?1:.3+rnd()*.52,i===0?.53:.23+rnd()*.24])
  }
  function sample(u,v,d) {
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
    const a=tau*i/n,d=radius(j),u=cos(a)*d,v=sin(a)*d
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
    const col=tint(mix(ground,sand,beach),(.92+rnd()*.155)*(1-min(.56,max(0,ao*.078))))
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

function populate(scene,o,index,mats) {
  const rnd=rng((o.seed || (index+1)*4217) ^ 358621)
  const b=new Batch(),land=new Batch(),foliage=new Batch(true),leaf=new Batch(true)
  const remote=index>=25
  const point=terrain(land,o,rnd,remote)
  const {r,h}=o
  const beacon=2.61
  const byBeacon=(a,d)=>index===0 && d>.695 && cos(a-beacon)>.995
  const occupied=[]
  function reserve(p,radius) {
    if(occupied.some(([q,n])=>hypot(q[0]-p[0],q[2]-p[2])<n+radius))return false
    occupied.push([p,radius])
    return true
  }
  if (index===0) {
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
  const resorts=[[2.34,2.89],[2.84],[.25],[1.76],[.28],[.64],[],[],[],[2.94],[],[-.72]][index]||[]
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
  if (r>=19) {
    // Dark understory and irregular overlapping crown silhouettes. Leave the
    // near-vertical streaks of bare rock visible through the higher treeline.
    for(let i=0;i<r*r*(remote?.066:.248);i++) {
      const a=tau*rnd(),d=.83*sqrt(rnd())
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
  } else if (r>6 && index%3===0) {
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
  if(!remote && r>=19) for(let j=0;j<r*.56;j++) {
    const a=rnd()*tau,d=.29+rnd()*.5,size=1.6+rnd()*r*.043
    if(!byBeacon(a,d)) {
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
  const mats=materials()
  islands.forEach((o,i)=>populate(scene,o,i,mats))
  for(let i=0;i<docks.length;i++) {
    const deck=new Batch()
    pier(deck,docks[i],rng(632+i))
    deck.finish(scene,mats.solid,'Pier '+i)
  }
}
