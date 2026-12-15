import * as T from 'three'
import {sea,mapId} from './sim.js'

// Length is measured between the centres of the two rounded collision caps.
const harbours=[[
  [-186,-28,.38,10,7.5],[166,-463,1.95,10,7.5],
  [592,71,-.34,18,6.3],[522,394,.34,10,7.5],
  [64,504,1.26,18,6.3],[-173,261,.74,10,7.5]
],[
  [-46,26,.1,18,6.3],[-79,-127,.45,10,7.5],[425,133,.25,18,6.3],
  [384,-331,-.17,10,7.5],[69,358,1.32,18,6.3],[347,271,1.2,10,7.5]
],[
  [-171,69,.73,10,7.5],[147,392,.75,10,7.5],[-47,-311,.9,18,6.3],
  [487,298,.29,10,7.5],[25,227,.45,18,6.3],[270,-253,.61,10,7.5]
],[
  [-24,6,0,18,6.3],[24,-47,3.14,18,6.3],[130,-314,1.57,18,6.3],
  [361,43,-.7,18,6.3],[701,-175,.46,18,6.3],[508,157,2.47,18,6.3]
],[
  [-38,101,.74,10,7.5],[-80,-412,1.75,18,6.3],[399,-149,-.31,10,7.5],
  [632,141,.12,18,6.3],[406,374,1.57,18,6.3],[180,260,.44,10,7.5]
],[],[
  [-8,345,.5,18,6.3],[142,-136,-.8,18,6.3],[439,-42,1.2,18,6.3],
  [686,-107,.1,10,7.5],[732,-72,.5,10,7.5],[285,202,2.23,18,6.3]
],[]]
export let moorings=[]
const {sin,cos,PI}=Math
const ivory=0xfffdf0,navy=0x113047,glass=0x1a485c,teak=0xc59059
const paint=[0xff5340,0x02c4bc,0xff9b18,0x165ac9,0xf84f35,0xffb516]

function vessel(i,material) {
  const v=[],c=[],ix=[]
  const color=new T.Color()
  function surface(a,b,d,e,col) {
    const k=v.length/3
    color.set(col)
    for(const p of [a,b,d,e]) {
      v.push(...p)
      c.push(color.r,color.g,color.b)
    }
    ix.push(k,k+1,k+2,k,k+2,k+3)
  }
  function box(x,y,z,w,h,l,col) {
    const point=(a,b,d)=>[x+a*w*.5,y+b*h*.5,z+d*l*.5]
    const top=[point(-1,1,1),point(1,1,1),point(1,1,-1),point(-1,1,-1)]
    const bottom=top.map(([a,b,d])=>[a,b-h,d])
    for(let k=0;k<4;k++) {
      const j=(k+1)%4
      surface(bottom[k],bottom[j],top[j],top[k],col)
    }
    surface(...top,col)
    surface(...bottom,col)
  }
  function hull(x,w,L,H,col) {
    const stations=[[-1,.014,1.29],[-.78,.59,1.14],[-.34,.93,1.025],[.15,1,1],[.71,.97,.94],[1,.85,.87]]
    function rib(j,s) {
      const [u,b,h]=stations[j]
      return [[x,-1.18,u*L*.8],[x+b*w*s*.84,.02,u*L*.97],[x+b*w*s*.87,.21,u*L*.98],
        [x+b*w*s*.97,H*h-.19,u*L],[x+b*w*s,H*h-.11,u*L],[x+b*w*s,H*h,u*L]]
    }
    for(let j=1;j<stations.length;j++){
      for(const side of [-1,1]) {
        const a=rib(j-1,side),b=rib(j,side)
        for(let k=0;k<5;k++)
          surface(a[k],a[k+1],b[k+1],b[k],[navy,col,ivory,navy,ivory][k])
      }
      surface(rib(j-1,-1)[5],rib(j-1,1)[5],rib(j,1)[5],rib(j,-1)[5],teak)
    }
    for(const j of [0,5]){
      const a=rib(j,-1),b=rib(j,1)
      for(let k=0;k<5;k++)surface(a[k],a[k+1],b[k+1],b[k],ivory)
    }
  }
  function bridge(x,y,z,w,h,l) {
    box(x,y+h*.18,z,w,h*.36,l,ivory)
    box(x,y+h*.64,z,w*.97,h*.64,l*.96,glass)
    box(x,y+h,z,w+.34,.19,l+.37,ivory)
    for(let s of [-1,1]) for(let j=-2;j<=2;j++)
      box(x+.48*w*s,y+.61*h,z+.235*l*j,.109,.78*h,.097,ivory)
    for(let s of [-1,1]) for(let j=-1;j<=1;j++)
      box(x+.26*w*j,y+.61*h,z+.48*l*s,.07,.78*h,.09,ivory)
  }
  if(moorings[i].length===10) {
    for(let s of [-1,1]) {
      hull(2.95*s,.84,8.6,1.44,paint[i])
      box(2.95*s,1,8.65,1.22,.14,.4,teak)
      for(let j=-3;j<=3;j++)box(3.32*s,1.82,1.89*j,.04,.8,.04,navy)
      box(3.32*s,2.2,0,.039,.041,11.41,navy)
    }
    box(0,1.32,1.41,5.91,.35,12.1,ivory)
    box(0,1.59,-5.68,5.15,.08,2.01,0xbdc8c9)
    box(0,1.61,-6.73,6.04,.14,.16,ivory)
    bridge(0,1.48,1.8,5,1.72,5.1)
    box(0,1.51,5.93,5.9,.048,2.88,teak)
    box(0,11.84,-1.43,.19,20.96,.26,navy)
    box(.3,4.14,2.31,.16,.16,7.65,navy)
    // Curved foresail and main, with battens and coloured head panels.
    for(const main of [true,false]) {
      function panel(t,u) {
        const l=(1-t)*(main?7.48:5.4)+.19
        const x=(main?.125:-.14)+l*(.17*u+.12*sin(u*PI))
        const y=main?4.27+17.75*t:2.45+15.64*t
        const z=main?-1.25+u*l:-1.63-u*l
        return [x,y+u*.38,z]
      }
      for(let j=0;j<16;j++)for(let k=0;k<6;k++) {
        const a=j/16,b=(j+1)/16,u=k/6,w=(k+1)/6
        const col=main&&(j>12||j===5||j===7)?paint[i]:j===6&&main?navy:j>13?0xffede3:ivory
        surface(panel(a,u),panel(a,w),panel(b,w),panel(b,u),col)
      }
    }
  } else {
    hull(0,3.15,12.04,2.23,navy)
    box(0,1.17,12.21,4.94,.24,1.02,teak)
    bridge(0,2.22,1.73,4.91,2.21,12.04)
    bridge(0,4.52,1.34,4.04,1.88,7.78)
    box(0,6.92,3.37,.32,1.29,.47,ivory)
    box(0,7.48,3.37,2.04,.28,.35,navy)
    box(0,7.57,3.4,.1,2.44,.1,navy)
    box(0,2.34,9,5.12,.27,3.06,teak)
    for(const s of [-1,1]){
      box(1.73*s,2.63,9.33,1.11,.42,2.13,paint[i])
      box(2.86*s,3.04,1.99,.054,.054,14.16,ivory)
      for(let j=-3;j<=4;j++)box(2.86*s,2.55,1+2*j,.052,1.05,.052,ivory)
      for(let j=-1;j<=2;j++)box(3.01*s,1.34,j*1.71,.12,.51,.87,navy)
    }
  }
  const hullCount=ix.length
  if(mapId===3){
    // Luminous cabin interiors and navigation lamps for the night anchorage.
    for(const [y,z,w,h,l] of [[2.22,1.73,4.91,2.21,12.04],[4.52,1.34,4.04,1.88,7.78]]){
      box(0,y+h*.64,z,w*.978,h*.44,l*.967,i%2?0xffd589:0xffebce)
    }
    box(-2.1,6.51,1.34,.22,.18,.28,0xff454c)
    box(2.1,6.51,1.34,.22,.18,.28,0x54ffbf)
    box(0,8.9,1.41,.19,.19,.19,ivory)
  }
  const g=new T.BufferGeometry()
  if(mapId===3){
    g.addGroup(0,hullCount,0)
    g.addGroup(hullCount,ix.length-hullCount,1)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setIndex(ix)
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,material)
  mesh.name='Anchorage '+i
  mesh.castShadow=true
  mesh.receiveShadow=true
  return mesh
}

// Bank a gull along the tangent of its air current. The two wing joints
// flex at different rates in short bouts of flapping between long glides.
function gulls(scene) {
  const birds=[]
  const routes=[
    [[-73,22,-19,41,5],[127,26,-331,48,4],[439,19,318,51,5],[313,32,-68,33,3],[61,15,158,27,2],[-47,10,255,32,1]],
    [[46,27,-36,37,4],[231,33,-332,42,4],[346,18,252,33,6],[366,38,-102,25,4],[-18,16,268,22,2]],
    [[-37,35,-18,31,5],[104,33,-359,43,4],[484,24,181,34,6],[377,21,-72,22,4],[14,28,179,19,2]],
    [], // the city runs after dark
    [[-4,18,101,22,4],[-157,42,-292,22,5],[221,27,-155,18,3],[508,28,-368,24,5],[574,41,174,21,5],[312,21,203,24,4]],
    [[2,18,37,15,6],[113,12,-34,12,5],[214,24,-311,15,5],[465,24,45,28,5],[134,19,264,21,6]],
    [[174,38,-258,34,3],[623,24,-37,49,3],[106,35,303,51,4],[28,43,-26,60,2]],
    [[-16,25,-92,51,5],[515,21,-107,51,6],[152,27,378,56,4]]
  ]
  for(const [x,y,z,r,n] of routes[mapId]) {
    for(let j=0;j<n;j++) birds.push([x,y+j*1.85,z,r+j*2.34,j*4.15+n,1.25+j*.054])
  }
  const verts=new Float32Array(birds.length*30*3),colors=[],indices=[]
  for(const [i] of birds.entries()) {
    const k=i*30
    const macaw=j=>j===5?0x271d18:j>=6&&(j-6)%12>=6?0x147de9:j>=6&&(j-6)%12>=3?0xffcf26:i%3===0?0x0edfb2:0xff3925
    for(let j=0;j<30;j++) colors.push(...new T.Color(mapId===5?macaw(j):j===5?0xf1b232:j>=6&&(j-6)%12>=9?0x283b4b:j>=6?0xd7e1e6:0xfefefe).toArray())
    for(let j=0;j<4;j++)indices.push(k+j,k+(j+1)%4,k+4,k+j,k+5,k+(j+1)%4)
    for(let s=0;s<2;s++)for(let j=0;j<3;j++){
      const b=k+6+s*12+j*3
      for(let a=b;a<b+2;a++)indices.push(a,a+3,a+1,a+1,a+3,a+4)
    }
  }
  const g=new T.BufferGeometry()
  const pos=new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage)
  g.setIndex(indices)
  g.setAttribute('position',pos)
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  mesh.name='Gulls'
  mesh.frustumCulled=false
  scene.add(mesh)
  return function update(t) {
    let i=0
    for(const [cx,cy,cz,r,id,size] of birds) {
      const phi=t*(.185+.012*cos(id))+id*.024+.72*cx
      const c=cos(phi),s=sin(phi)
      const x=cx+r*c,z=cz+r*s,y=cy+2.5*cos(.74*t+id)
      const flap=Math.max(0,cos(.98*t+id*.4))**4
      const wrist=.173+.35*sin(14*t+id)*flap
      const tip=.03+.55*sin(14*t+id-.6)*flap
      const bank=.189+.11*sin(phi*2+id)
      function put(u,v,w){
        pos.setXYZ(i++,x+size*(c*u-s*w),y+size*(v+u*bank),z+size*(s*u+c*w))
      }
      put(-.089,0,0);put(0,-.075,0);put(.089,0,0);put(0,.11,0)
      put(0,0,-.51);put(0,.042,mapId===5?.96:.422)
      for(let a=-1;a<=1;a+=2) {
        // Each span-wise station stores trailing, centre and leading vertices.
        for(let d=-1;d<=1;d++)put(.052*a,0,.18*d)
        for(let d=-1;d<=1;d++)put(.46*a,wrist,.145*d+.03)
        for(let d=-1;d<=1;d++)put(.77*a,.35*wrist+.65*tip,.111*d-.015)
        for(let d=-1;d<=1;d++)put(a,tip,.011*d-.17)
      }
    }
    pos.needsUpdate=true
  }
}

export function buildLife(scene) {
  moorings=harbours[mapId].map(([x,z,angle,length,width])=>({x,z,angle,length,width}))
  const hull=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const material=mapId===3?[hull,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})]:hull
  const fleet=moorings.map((p,i)=>{
    const mesh=vessel(i,material)
    scene.add(mesh)
    return mesh
  })
  const fly=mapId===3?null:gulls(scene)
  function update(t) {
    for(let i=0;i<fleet.length;i++) {
      const {x,z,angle:a}=moorings[i],s=sin(a),c=cos(a)
      const fore=sea(x-s*6,z-c*6,t),aft=sea(x+s*6,z+c*6,t)
      const left=sea(x-c*3,z+s*3,t),right=sea(x+c*3,z-s*3,t)
      fleet[i].position.set(x,(fore+aft+left+right)*.25,z)
      fleet[i].rotation.set((fore-aft)*.056,a,(right-left)*.096,'YXZ')
    }
    fly?.(t)
  }
  update(0)
  return update
}
