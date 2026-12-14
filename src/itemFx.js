// Two draw calls for all supply markers, rings, water spirals, shield bands and spray shards.
import * as T from 'three'
import {sea,clamp} from './sim.js'
const TAU=Math.PI*2
const cyan=new T.Color('#50f6ff'),pink=new T.Color('#ff42bf'),lime=new T.Color('#e4ff58')
const purple=new T.Color('#c78aff'),red=new T.Color('#ff526f'),white=new T.Color(1,1,1)
const amber=new T.Color('#ffb648'),sun=new T.Color(1.8,1.1,.33)
const near=(p,b)=>(p.x-b.x)**2+(p.z-b.z)**2<205**2

// Two-sided, bevelled enamel badge. Keep the lightning legible as it rocks on its axis.
function badge(){
 const pos=[],col=[],ink=new T.Color('#261247'),deep=new T.Color('#911486')
 function tri(a,b,c,tint){
  pos.push(...a,...b,...c)
  for(let i=0;i<3;i++)col.push(tint.r,tint.g,tint.b)
 }
 function profile(r,z){
  return [[-.12,1],[.12,1],[1,.12],[1,-.12],[.12,-1],[-.12,-1],[-1,-.12],[-1,.12]].map(([x,y])=>[r*x,r*y,z])
 }
 for(const s of [-1,1]){
  let previous=profile(1.32,0)
  for(const [r,z,tint] of [[1.32,.15,deep],[1.23,.24,white],[.91,.24,pink],[.86,.25,deep],[.01,.25,ink],[0,.25,ink]]){
   const p=profile(r,z*s)
   for(let i=0;i<8;i++){
    const k=(i+1)%8
    tri(previous[i],previous[k],p[i],tint)
    tri(p[i],p[k],previous[k],tint)
   }
   previous=p
  }
  const bolt=[[.13,.74],[-.42,-.1],[-.10,-.1],[-.19,-.74],[.43,.13],[.09,.13]].map(([x,y])=>[x*s,y,.26*s])
  for(const [a,b,c] of [[0,1,5],[1,2,5],[5,2,4],[2,3,4]])tri(bolt[a],bolt[b],bolt[c],white)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
 const mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),48)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.frustumCulled=false
 return mesh
}

// Dynamic, depth-tested triangles with per-vertex opacity. Only append nearby effects.
function ribbons(){
 const geo=new T.BufferGeometry(),capacity=48000
 const xyz=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 const rgba=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',xyz);geo.setAttribute('color',rgba)
 const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false})
 mat.forceSinglePass=true
 const mesh=new T.Mesh(geo,mat)
 mesh.frustumCulled=false;mesh.renderOrder=6
 let n=0
 function v(x,y,z,color,a){
  xyz.setXYZ(n,x,y,z);rgba.setXYZW(n,color.r,color.g,color.b,a);n++
 }
 function arc(x,y,z,r,w,h,col,alpha,angle=0,len=TAU,segments=24,drop=0,lift=0){
  let x0,y0,z0,x1,y1,z1
  for(let i=0;i<=segments;i++){
   const u=i/segments,a=angle+len*u,c=Math.cos(a),s=Math.sin(a),d=r-drop*u
   const xx=x+d*c,zz=z+d*s,yy=(y===null?sea(xx,zz,time)+.11:y)+u*lift
   const bx=xx-w*c,bz=zz-w*s,by=yy+h
   if(i){
    v(x0,y0,z0,col,alpha);v(xx,yy,zz,col,alpha);v(x1,y1,z1,col,.2*alpha)
    v(x1,y1,z1,col,.2*alpha);v(xx,yy,zz,col,alpha);v(bx,by,bz,col,.2*alpha)
   }
   x0=xx;y0=yy;z0=zz;x1=bx;y1=by;z1=bz
  }
 }
 function shards(x,y,z,u,col){
  for(let i=0;i<14;i++){
   const a=i*2.4,c=Math.cos(a),s=Math.sin(a),r=(i%4+1.2)*u
   const xx=x+r*c,zz=z+r*s,yy=y+u*(3+Math.cos(i*1.6)*3)-3.9*u*u
   const w=.18*(1-u)
   v(xx,yy+.3,zz,col,1-u);v(xx+w*s,yy,zz-w*c,white,1-u);v(xx-w*s,yy,zz+w*c,col,1-u)
  }
 }
 function spray(x,z,r,spin){
  const fill=r/8
  for(let i=0;i<68;i++){
   const u=(time*1.93+i*.694)%1,d=r*(.4+.52*(i*.417%1))*(1-.52*u)
   const a=spin*(time*2.7+u*1.6)+i*2.4,cs=Math.cos(a),sn=Math.sin(a)
   const xx=x+d*cs,zz=z+d*sn,w=(.024+(i%4)*.023)*fill
   const yy=sea(xx,zz,time)+.18+fill*(2.8+4*Math.abs(Math.sin(i*13)))*u*(1-u)
   v(xx-w*sn,yy,zz+w*cs,white,.98)
   v(xx+w*sn,yy,zz-w*cs,purple,.89)
   v(xx+w*cs*2,yy+w*3,zz+w*sn*2,white,.12)
  }
 }
 // A broken crown closes around the leading rider over the warning period.
 // Between its ticks the approaching gate stays visible to the chase camera.
 function crown(b,u){
  const {x,y,z}=b,r=2.2+4.1*(1-u)**2,phase=time*2.8+u*u*3
  const intensity=.72-.24*Math.cos(5*TAU*u)
  arc(x,null,z,r,.35,.25,amber,.94,0,TAU,48)
  arc(x,y+.28,z,r,.3,.77,amber,.32)
  for(let i=0;i<8;i++){
   const a=phase+i*TAU/8,h=.44+.35*u,sw=i%2===0?.74:.33
   arc(x,y+.27,z,r,.05,.18,sun,intensity,a,.61,5)
   arc(x,y+.46,z,r,.04,.08,white,.93,a,.61,5)
   for(const s of [-1,1]){
    arc(x,y+h,z,r,.09,.12,amber,.96,a+.3,s*.22,3,0,sw)
    arc(x,y+h,z,r,.03,.08,sun,.84,a+.3,s*.22,3,0,sw)
   }
  }
 }
 function plume(b,color){
  const nodes=b.wake.nodes
  if(nodes.length<2)return
  for(const sign of [-1,1]){
   let x,y,z,last
   for(let i=0;i<Math.min(nodes.length,13);i++){
    const node=nodes[nodes.length-1-i]
    if(i&&last.cut)break
    const shift=sign*(.68+.065*i),xx=node.x+node.dx*shift,zz=node.z+node.dz*shift
    const yy=sea(xx,zz,time)+.37+i*.038,a=1-i/13
    if(i){
     v(x,y,z,color,a);v(xx,yy,zz,color,a);v(x,y+.43,z,white,0)
     v(x,y+.43,z,white,0);v(xx,yy,zz,color,a);v(xx,yy+.43,zz,white,0)
     if(b.tide){
      const w=.45*sign
      const ox=x+node.dx*w,oz=z+node.dz*w,px=xx+node.dx*w,pz=zz+node.dz*w
      v(x,y,z,sun,a);v(xx,yy,zz,sun,a);v(ox,y+.07,oz,amber,.15*a)
      v(ox,y+.07,oz,amber,.15*a);v(xx,yy,zz,sun,a);v(px,yy+.07,pz,amber,.15*a)
     }
     const u=(time*4.2+i*.37)%1,w=.056*a
     const sx=xx+node.dx*sign*u*.58,sy=yy+u*(1-u)*2.9,sz=zz+node.dz*sign*u*.58
     v(sx-w*node.dx,sy,sz-w*node.dz,white,a)
     v(sx+w*node.dx,sy,sz+w*node.dz,color,a)
     v(sx+.52*node.dz,sy+.19,sz-.52*node.dx,lime,0)
    }
    x=xx;y=yy;z=zz;last=node
   }
  }
 }
 let time=0
 function start(t){n=0;time=t}
 function end(){
  const count=Math.min(n,capacity)
  for(const attr of [xyz,rgba]){
   attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true
  }
  geo.setDrawRange(0,count)
  mesh.visible=count>0
 }
 return {mesh,start,end,arc,shards,plume,spray,crown}
}

export function itemEffects(scene){
 const group=new T.Group(),marker=badge(),temp=new T.Object3D()
 const {mesh,start,end,arc,shards,plume,spray,crown}=ribbons()
 group.name='WAKE • item race'
 group.add(mesh,marker);scene.add(group)
 group.update=(items,t,boats)=>{
  const player=boats[0],fx=Math.sin(player.heading),fz=-Math.cos(player.heading)
  start(t)
  let count=0
  for(const box of items.boxes){
   if(box.cd||!near(box,player))continue
   const {x,z,gate,offset}=box,wave=t*3+offset*.4+gate,y=sea(x,z,t)
   // An unclaimed marker should never pass through the chase camera.
   const dx=x-player.x,dz=z-player.z,d=Math.hypot(dx,dz)
   const scale=dx*fx+dz*fz<0?clamp((d-10)*.4):clamp((d-1.6)*.33)
   if(!scale)continue
   temp.scale.setScalar(scale)
   temp.position.set(x,y+1.90+.19*Math.sin(wave),z)
   temp.rotation.set(.08*Math.sin(wave),Math.atan2(player.x-x,player.z-z)+.51*Math.sin(wave*.71),.13*Math.cos(wave),'YXZ')
   temp.updateMatrix()
   marker.setMatrixAt(count++,temp.matrix)
   arc(x,y+.2,z,1.36,.25,.21,pink,.97)
   arc(x,y+.3,z,1.13,.91,1.32,pink,.26)
   for(let j=0;j<3;j++)arc(x,y+.49,z,1.46,.02,.12,white,.96,wave+j*TAU/3,1.36,8)
  }
  marker.count=count;marker.instanceMatrix.needsUpdate=true
  for(const f of items.fields){
   if(f.type==='tide'){
    const target=boats.find(b=>b.id===f.target.id)??f.target
    if(near(target,player)&&!target.shield)crown(target,f.age/f.delay)
    continue
   }
   if(!near(f,player))continue
   if(f.type==='vortex'){
    const {x,z,r,spin}=f
    if(!r)continue
    arc(x,null,z,r,r*.046,r*.035,purple,.91,0,TAU,38)
    arc(x,null,z,r,r,0,purple,.22,0,TAU,38)
    for(let j=0;j<3;j++){
     const a=t*3.5*spin+j*TAU/3
     arc(x,null,z,r,r*.089,r*.049,purple,.96,a,spin*5.7,48,r*.88,.073)
     arc(x,null,z,r*.98,r*.018,r*.027,white,.86,a,spin*5.1,40,r*.82,.075)
    }
    spray(x,z,r,spin)
   }else if(!f.r){
    const b=boats.find(o=>o.id===f.b.id)??f.b,y=b.y+.25
    for(let j=0;j<3;j++){
     const u=(f.age*1.85+j/3)%1
     arc(b.x,y+u*1.62,b.z,3.15-u*1.8,.12,.22,red,.94)
    }
   }else{
    const {x,z,r}=f,segments=Math.min(168,Math.floor(24+2.6*r))
    arc(x,null,z,r,2.3,.98,red,.93,0,TAU,segments)
    arc(x,null,z,r-.26,.45,.66,white,.9,0,TAU,segments)
    arc(x,null,z,r-2,1.74,.51,red,.64,0,TAU,segments)
   }
  }
  for(const b of boats){
   if(!near(b,player))continue
   const {x,y,z}=b
   if(b.shield){
    const alpha=clamp(b.shield*3)
    arc(x,y+.19,z,2.0,.18,2.02,cyan,.23*alpha)
    arc(x,y+.28,z,2.04,.08,.31,cyan,.98*alpha)
    arc(x,y+2.1,z,1.75,.86,.65,cyan,.18*alpha)
    for(let j=0;j<4;j++){
     const a=t*3.2+TAU*j/4
     arc(x,y+.42,z,1.99,.01,.45,cyan,.85*alpha,a,1.27,8,.04,.46)
     arc(x,y+1.25,z,1.98,.01,.09,white,.88*alpha,a+.55,1.24,8,.05,.39)
    }
   }
   if(b.overdrive){
    const tint=b.tide?amber:lime
    plume(b,tint)
    for(const side of [-1,1]){
     const a=b.heading+side*1.46-.87
     arc(x,y+.18,z,1.67,.31,.24,tint,.95,a,1.74,12)
     if(b.tide){
      const u=(t*3.2)%1
      arc(x,y+.18,z,1.82+u*1.25,.15,.17,sun,1-u,a,1.74,12)
      arc(x,y+.44,z,1.53,.06,.08,sun,.91,a,1.74,12)
     }
    }
   }
  }
  for(const flash of items.flashes)if(near(flash,player)){
   const {x,z}=flash,u=flash.age/.46,color=flash.color==='#ff42bf'?pink:flash.color==='#ff526f'?red:flash.color==='#ffb648'?amber:purple
   const y=sea(x,z,t)
   shards(x,y+1,z,u,color)
   arc(x,y+.26,z,1+u*3,.32,.24,color,1-u)
   if(color===amber){
    const r=2+10*u
    arc(x,null,z,r,1.4,1.2,amber,1-u,0,TAU,44)
    arc(x,null,z,r-.3,.32,.95,sun,1-u,0,TAU,44)
   }
  }
  end()
 }
 return group
}
