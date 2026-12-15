// Three long freighters replace existing solid quay footprints. All cranes,
// cables and the loading gallery pass over the buoy lines with room to spare.
import * as T from 'three'
const {sin,cos,PI}=Math, tau=2*PI
const marine=0x0a2846, blue=0x0d5975, ice=0xeef3f4, red=0xe73e21, steel=0x415467,
      yellow=0xffb219,glass=0x092634,teal=0x00bdb3
export function buildHarbour(scene,docks,{Batch,frame,canvasMap,mats,container}){
 const pier=new Batch(),white=new Batch()
 function sign(name,x,y,z,w,h,angle,bg='#07283f',ink='#fff4dd'){
  const map=canvasMap('pier-'+name,1024,144,c=>{
   c.fillStyle=bg;c.fillRect(0,0,1024,144)
   c.fillStyle=ink;c.font='italic 1000 111px Arial';c.textAlign='center'
   c.fillText(name,512,112,765)
   for(let i=0;i<3;i++)for(const s of [-1,1]){
    const x=512+s*(422+i*27)
    c.beginPath();c.moveTo(x-19,119);c.lineTo(x+8,25);c.lineTo(x+25,25);c.lineTo(x-2,119);c.fill()
   }
  })
  const board=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  board.position.set(x,y,z);board.rotation.y=angle
  scene.add(board)
 }
 // Curved bow, flared waterline, raised forecastle, gangways and radar mast.
 for(const id of [0,4,5]){
  const {x,z,angle:a,length:l,width:w}=docks[id],f=frame([x,0,z],a),b=new Batch()
  const r=w*.492,d=l/2,paint=id===0?marine:id===4?blue:0x232f3d
  const box=(x,y,z,w,h,d,col)=>b.box(f(x,y,z),w,h,d,col,a)
  const hull=[[-3,.85,red],[.56,.94,red],[1.32,.97,paint],[8.4,1,paint],[8.77,1,teal],[9.39,1,paint],[9.61,1,ice]]
  const profile=[[-d-r,0],[-d-r*.86,.29],[-d,.74],[-d+9,.95],[-d+16,1],[d-6,1],[d,.93],[d+.58*r,.64],[d+.64*r,0]]
  for(let j=1;j<profile.length;j++){
   const section=(i,h,s)=>{
    const [y,m]=hull[h],[z,k]=profile[i]
    return f(s*r*k*m,y,z*m)
   }
   for(const s of [-1,1]){
    for(let h=1;h<hull.length;h++){
     const pts=[section(j-1,h-1,s),section(j-1,h,s),section(j,h,s),section(j,h-1,s)]
     b.face(...(s===1?pts:pts.reverse()),hull[h-1][2])
    }
    b.rod(section(j-1,6,s),section(j,6,s),.14,ice)
   }
   b.face(section(j-1,6,-1),section(j,6,-1),section(j,6,1),section(j-1,6,1),steel)
  }
  for(const s of [-1,1]){
   const rot=a+s*PI/2
   sign('O C E A N   /   '+(17+id),...f(s*r,5.38,-d*.24),26,3.92,rot)
   for(let j=-6;j<=6;j++)box(s*r,8.14,j*3.6,.09,.16,1.8,ice)
   for(let j=-3;j<4;j++){
    box(s*(r-.1),5.9,d*.38+j*.65,.16,1.16,.32,ice)
    box(s*(r-.2),2.6,d*.38+j*.65,.17,.18,.55,red)
   }
  }
  for(let i=0;i<Math.floor((l-28)/12.5);i++)for(let k=-3;k<=3;k++)
   for(let h=0;h<2+(i+k+8+id)%3;h++)container(b,f,a,k*2.6,10.97+h*2.64,-d+18+i*12.5)
  const aft=d-8
  box(0,15.4,aft,15,11.6,11,ice)
  for(let j=0;j<4;j++){
   box(0,11+j*2.69,aft,15.1,1.01,11.1,glass)
   box(0,12+j*2.69,aft,16.2,.23,11.8,ice)
  }
  box(0,22,aft,w*.88,3.2,10,ice)
  box(0,22.48,aft,w*.89,1.63,10.11,glass)
  box(0,23.9,aft,w*.93,.49,11,ice)
  for(let k=-4;k<=4;k++)box(k*2.34,22.52,aft,.13,1.76,10.3,ice)
  box(0,27.6,aft,.54,7.6,.54,ice);box(0,29,aft,7,.21,.3,ice)
  box(0,27,aft,5,.32,.45,steel);box(0,31.52,aft,3,.62,.7,ice)
  for(const s of [-1,1]){
   box(6*s,17,d+1.35,3.4,14,4.6,red)
   box(6*s,23.71,d+1.35,3.6,2.1,4.8,marine)
   b.rod(f(s*8,10,d+2),f(s*8,18,d+2),.5,ice)
  }
  b.finish(scene,mats.solid,'Overseas · '+id)
 }
 // Twin orange travelling gantries. Open lower chords and diagonal stays.
 for(const [i,{x,z,angle:a,length:l}] of docks.entries()){
  if([0,4,5].includes(i))continue
  const f=frame([x,0,z],a)
  const side=i===3?-1:1
  const p=(x,y,z)=>f(side*x,y,z)
  const box=(x,y,z,w,h,d,c)=>pier.box(p(x,y,z),w,h,d,c,a)
  const rod=(a,b,r,c=red)=>pier.rod(p(...a),p(...b),r,c,6)
  for(const t of i===1?[1]:[-1,1]){
   const dz=t*(l*.5-10)
   for(const s of [-1,1]){
    const x=s*8
    rod([x,2,dz],[x*.64,29,dz],1.32)
    rod([x*.64,29,dz],[1.5,58,dz],1.1)
    rod([1.5,58,dz],[-38,29,dz],.19,steel)
    rod([1.5,58,dz],[-18,29,dz],.14,steel)
    rod([1.5,58,dz],[31,29,dz],.18,steel)
    box(x,4,dz,3,3,4,marine)
   }
   box(0,57,dz,3.96,4.2,2.8,ice)
   box(0,58,dz,4,1.25,2.9,red)
   box(0,29,dz,84,1.67,2.6,red)
   box(0,32,dz,84,.76,2,red)
   for(let k=-41;k<41;k+=3)rod([k,29,dz],[k+3,32,dz],.26)
   box(-19,26.25,dz,6,4,3.8,yellow);box(-19,26.69,dz,6.08,2,3.89,glass)
   for(const s of [-1,1])rod([-30+s,28,dz],[-30+s,18,dz],.096,steel)
   box(-30,17.88,dz,3,.7,12,yellow)
   container(pier,f,a,-30*side,16.12,dz)
   box(29,25.72,dz,13,5,5.7,marine)
   for(const s of [-1,1])sign('T P   /   0'+(1+i),...p(29,25.72,dz+s*2.87),12.6,2.24,a+(s<0?PI:0))
  }
 }
 // The suspended transfer gantry spans the start channel between vessel
 // and terminal. Keep the ship's container stack below the running rails.
 const z=96
 for(const s of [-1,1]){
  const x=s*46
  for(const j of [-1,1]){
   pier.rod([x,s<0?10:2,z+j*10],[x,44,z+j*3],1.26,yellow,8)
   pier.rod([x,44,z+j*3],[s*13,26,z+j*3],.23,marine)
  }
  pier.box([x,42,z],3.6,6,8,ice);pier.box([x,42,z],3.7,2.25,8.1,red)
  const p=z+s*3
  pier.box([0,26,p],116,1.1,.96,yellow)
  pier.box([0,31,p],116,1.25,.96,yellow)
  for(let j=-14;j<=14;j++){
   const y=26+(j%2?0:5)
   pier.rod([j*4,y,p],[j*4+4,57-y,p],.52,yellow,5)
  }
  sign('TWIN  PORT',0,28.6,p+s*.72,38,5.75,s>0?0:PI)
  for(let j=-3;j<=3;j++)white.box([j*5,25.31,p],3,.32,.8,0xffefa6)
 }
 pier.box([0,25.89,z],116,.49,6,steel)
 const hook=new Batch()
 for(let j of [-1,1])for(let k of [-1,1])hook.rod([j*5,25,z+k*1.2],[j*5,19,z+k*1.2],.087,marine)
 hook.box([0,18.92,z],12.3,.55,3.2,yellow)
 container(hook,frame([0,0,z],PI/2),PI/2,0,17.32,0)
 const cargo=hook.finish(scene,mats.solid,'Cross-channel transfer');cargo.matrixAutoUpdate=true
 // Port Eye: the two spoke planes and individual level gondolas rotate as
 // two batches. Wheel axis lies entirely above the north harbour island.
 const eye=new T.Group()
 scene.add(eye);eye.position.set(92,78,-206);eye.rotation.y=-.67
 const truss=new Batch(),rim=new Batch(),pod=new Batch()
 for(const s of [-1,1]){
  for(const side of [-1,1]){
   truss.rod([side*17,-77,s*10],[0,0,s*6],2.56,ice,10,1.78)
   truss.rod([side*15,-72,s*10],[0,0,s*6],1.33,red,10,.89)
  }
  truss.rod([0,0,0],[0,0,s*8],4.7,red,28,3.87)
  truss.rod([0,0,s*8],[0,0,s*9],3,ice,28,2.77)
 }
 const point=(a,r,d)=>[r*cos(a),r*sin(a),d]
 const count=36
 for(let j=0;j<count;j++){
  const a=tau*j/count,b=a+tau/count
  for(const s of [-1,1]){
   const z=2.2*s
   rim.rod(point(a,50,z),point(b,50,z),.72,red)
   rim.rod(point(a,46,z),point(b,46,z),.52,ice)
   rim.rod(point(a,50,z),point(b,46,z),.36,red)
   rim.rod(point(a,50,z),point(a,46,z),.36,red)
   rim.rod(point(a+.4,3,s*5),point(a,46,z),.119,ice,4)
   rim.rod(point(a-.4,3,s*5),point(a,46,z),.119,ice,4)
  }
  rim.rod(point(a,50,-2.2),point(a,50,2.2),.59,red)
 }
 truss.finish(eye,mats.solid,'Port Eye · supports',false)
 const ring=rim.finish(eye,mats.solid,'Port Eye · spokes',false)
 ring.matrixAutoUpdate=true
 pod.box([0,0,0],3.78,3.66,5.64,red)
 pod.box([0,.18,0],4.14,2.35,5.8,glass)
 pod.box([0,1.51,0],4.16,.4,5.84,ice)
 for(const x of [-1.76,0,1.76])pod.box([x,.12,0],.19,2.52,5.93,ice)
 const sample=pod.finish(eye,mats.solid,'Cabin',false)
 const cars=new T.InstancedMesh(sample.geometry,mats.solid,count)
 eye.remove(sample);eye.add(cars)
 const transform=new T.Matrix4()
 cars.boundingSphere=new T.Sphere(new T.Vector3(),55)
 // Observatory above the southern hairpin. Striped shaft with radial antennas.
 const tower=(y,r,h,c,top=r)=>pier.rod([87,y,179],[87,y+h,179],r,c,40,top)
 tower(0,10,61,ice,5.6)
 for(let j=0;j<4;j++)tower(32+j*8,8.1-j*.5,3.4,red,7.92-j*.5)
 tower(58,7,6,marine,15);tower(64,15,1,ice);tower(65,12,5,blue,14)
 for(let j=0;j<30;j++){
  const a=j*tau/30
  pier.rod([87+12*cos(a),65,179+12*sin(a)],[87+14*cos(a),70,179+14*sin(a)],.21,steel)
 }
 tower(70,15,1.2,ice);tower(71.2,13,2,red);tower(73.2,8,3,ice)
 tower(76,1,16,red,.21);tower(92,.39,1,yellow)
 for(const s of [-1,1]){
  pier.rod([87+s*6,76,179],[87+s*6,84,179],.42,marine)
  pier.box([87+s*6,84,179],4,.59,1.5,ice)
 }
 // Distant windbreak, visible in both directions down the long channels.
 const rotors=[]
 for(const [x,z] of [[-258,12],[-254,-104],[-287,-219],[6,-539],[119,-617],[246,-596],[585,-410],[609,169],[688,44],[489,395],[382,461]]){
  const h=78+11*sin(x)
  pier.rod([x,-5,z],[x,h,z],3.7,ice,10,1.57)
  pier.rod([x,-4,z],[x,10,z],4,yellow,10,3.71)
  pier.box([x,h,z],5,5,11,ice)
  const rotor=new Batch()
  for(let j=0;j<3;j++){
   const a=tau*j/3
   rotor.rod([0,0,0],point(a,11,0),1.1,ice,5,2.26)
   rotor.rod(point(a,11,0),point(a+.045,41,0),2.26,ice,5,.63)
   rotor.rod(point(a+.045,41,0),point(a+.048,45,0),.63,red,5,.28)
  }
  const mesh=rotor.finish(scene,mats.solid,'Wind farm',false)
  mesh.matrixAutoUpdate=true;mesh.position.set(x,h,z+6.2)
  rotors.push(mesh)
 }
 pier.finish(scene,mats.solid,'Twin Port · customs')
 white.finish(scene,new T.MeshBasicMaterial({vertexColors:true}),'Work lights',false)
 return t=>{
  ring.rotation.z=t*.063
  for(let i=0;i<count;i++){
   const a=tau*i/count+ring.rotation.z
   cars.setMatrixAt(i,transform.makeTranslation(50*cos(a),50*sin(a),0))
  }
  cars.instanceMatrix.needsUpdate=true
  cargo.position.x=24*sin(t*.25)
  for(const m of rotors)m.rotation.z=t*.95+m.position.x
 }
}
