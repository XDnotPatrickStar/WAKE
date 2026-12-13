import * as T from 'three';
import { sea, track, mapId } from './sim.js';
import { stampLogo } from './craft.js';

const orange=0xff5010, graphite=0x18212c, black=0x090e19, white=0xfffefa, lime=0xd8ff2e;
const PI=Math.PI, TAU=2*PI;
const strip=[24,24,2000,190], arrows=[24,246,2000,394], wrap=[24,680,980,940], tower=[1044,680,980,940];

// A single texture sheet for all the vinyl, race lettering and corner boards.
function printing() {
  const atlas=document.createElement('canvas');
  atlas.width=atlas.height=2048;
  const c=atlas.getContext('2d');
  const ink='#101722', flame='#ff5010', white='#ffffff', highlight='#d8ff2e';
  c.fillStyle=white;
  c.fillRect(0,0,2048,2048);
  function tile(rect,bg) {
    const [x,y,w,h]=rect;
    c.save();
    c.translate(x,y);
    c.beginPath();
    c.rect(-4,-4,w+8,h+8);
    c.clip();
    c.fillStyle=bg;
    c.fillRect(-4,-4,w+8,h+8);
  }
  function logo(x,y,w,h,angle=0) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    stampLogo(c,0,0,w,h);
    c.restore();
  }
  function chevron(x,y,w,h,color) {
    c.fillStyle=color;
    c.beginPath();
    for(const [u,v] of [[0,0],[.53,0],[1,.5],[.53,1],[0,1],[.47,.5]])c.lineTo(x+w*u,y+h*v);
    c.closePath();
    c.fill();
  }
  tile(strip,ink);
  for (const side of [-1,1]) {
    c.save();
    if(side>0){c.translate(2000,0);c.scale(-1,1)}
    c.transform(1,0,-.27,1,53,0);
    c.fillStyle=flame;
    c.fillRect(-62,-5,235,202);
    for(let i=0;i<5;i++) for(let j=0;j<8;j++){
      c.fillStyle=(i+j)%2?white:ink;
      c.fillRect(174+j*38,i*38,38.6,38.6);
    }
    c.fillStyle=highlight;
    c.fillRect(480,-2,18,200);
    c.fillRect(506,-2,8,200);
    c.restore();
  }
  logo(600,24,790,138);
  c.restore();
  tile(arrows,ink);
  for(let i=0;i<5;i++)chevron(40+390*i,32,353,330,highlight);
  c.fillStyle=white;
  c.fillRect(0,0,2000,9);
  c.fillRect(0,385,2000,9);
  c.restore();
  tile(wrap,white);
  for(const x of [0,490,980]){
    const direction=x===490?1:-1;
    chevron(x-138*direction,278,165*direction,365,ink);
    chevron(x-20*direction,278,165*direction,365,ink);
  }
  for(const x of [244,736]){
    c.fillStyle=ink;
    c.fillRect(x-71,-5,142,960);
    logo(x-46,784,625,92,-PI/2);
  }
  c.restore();
  tile(tower,flame);
  for(const x of [0,490,980]){
    c.fillStyle=ink;
    c.fillRect(x-154,-5,308,960);
    c.fillStyle=highlight;
    c.fillRect(x-155,-5,15,960);
    c.fillRect(x+140,-5,15,960);
    logo(x-87,838,735,174,-PI/2);
  }
  c.restore();
  const tex=new T.CanvasTexture(atlas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

// Small indexed-mesh builder. Each batch is drawn in a single submission.
function shape(){
  const xyz=[],uv=[],rgb=[],index=[];
  function grid(rows,color,tile=null,reverse=false){
    const start=xyz.length/3,n=rows[0].length,c=new T.Color(color);
    for(let i=0;i<rows.length;i++)for(let j=0;j<n;j++){
      xyz.push(...rows[i][j]);
      rgb.push(c.r,c.g,c.b);
      let u=j/(n-1);
      if(reverse)u=1-u;
      if(tile)uv.push((tile[0]+tile[2]*u)/2048,1-(tile[1]+tile[3]*(1-i/(rows.length-1)))/2048);
      else uv.push(.003,.997);
      if(i&&j) {
        const a=start+(i-1)*n+j-1;
        index.push(a,a+1,a+n,a+1,a+1+n,a+n);
      }
    }
  }
  function revolution(profile,color,n=16,x=0,z=0,tile=null){
    grid(profile.map(([h,r])=>Array.from({length:n+1},(_,i)=>{
      const a=TAU*i/n-PI;
      return [x+r*Math.sin(a),h,z+r*Math.cos(a)];
    })),color,tile);
  }
  function box(x,y,z,w,h,d,color,graphic=null,both=false){
    const l=x-w*.5,r=x+w*.5,a=y-h*.5,b=y+h*.5,f=z+d*.5,k=z-d*.5;
    grid([[[l,a,f],[r,a,f]],[[l,b,f],[r,b,f]]],color,graphic);
    grid([[[r,a,k],[l,a,k]],[[r,b,k],[l,b,k]]],graphic&&!both?graphite:color,both?graphic:null,graphic===arrows);
    for(const m of [l,r])grid([[[m,a,f],[m,a,k]],[[m,b,f],[m,b,k]]],graphite);
    for(const m of [a,b])grid([[[l,m,f],[r,m,f]],[[l,m,k],[r,m,k]]],graphite);
  }
  function end(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  return {grid,revolution,box,end};
}

function startLine(w){
  const m=shape(), radius=2.15, height=5.2;
  // The gantry is an inflatable tube with rounded, segmented shoulders.
  const axis=[];
  for(const s of [-1,1])for(let j=0;j<=12;j++){
    const a=PI*(s<0?j:12-j)/24;
    axis.push([s*(w-radius+radius*Math.cos(a)),height+radius*Math.sin(a),-s*Math.cos(a),-Math.sin(a)]);
  }
  const section=(p,r)=>Array.from({length:29},(_,i)=>{
    const a=TAU*i/28;
    return [p[0]+p[2]*Math.sin(a)*r,p[1]+p[3]*Math.sin(a)*r,Math.cos(a)*r];
  });
  m.grid(axis.map(p=>section(p,1.19)),graphite);
  for(const s of [-1,1]){
    const x=s*w;
    m.revolution([[-.76,.93],[-.25,1.56],[.22,1.59],[.39,1.45],[.41,1.15]],black,28,x);
    m.revolution([[.13,1.607],[.25,1.602],[.28,1.581]],orange,28,x);
    m.revolution([[.38,1.24],[.51,1.32],[.85,1.32],[.94,1.185]],white,28,x);
    m.revolution([[.91,1.19],[5.21,1.19]],white,32,x,0,tower);
    for(const y of [1,5.15])m.revolution([[y-.10,1.19],[y-.05,1.215],[y+.05,1.215],[y+.10,1.19]],graphite,28,x);
    for(let j=0;j<4;j++){
      const pos=i=>axis[s<0?i:axis.length-1-i];
      const first=j*3;
      m.grid([section(pos(first),1.203),section(pos(first+1),1.203),section(pos(first+2),1.203)],j===0?white:orange);
    }
  }
  const width=2*(w-radius+.41);
  m.box(0,7.35,0,width,2.35,2.412,white,strip,true);
  for(const y of [6.17,8.53])m.box(0,y,0,width+.02,.102,2.452,orange);
  return m.end();
}

function gateMarkers() {
  const sleeve=shape(),body=shape();
  sleeve.revolution([[-.48,.72],[-.23,1.01],[.08,1.07],[.27,1.02],[.34,.93],[.34,.74]],graphite,20);
  sleeve.revolution([[.085,1.079],[.166,1.064]],white,20);
  body.revolution([[.31,.86],[.49,.87],[.56,.8]],white,20);
  sleeve.revolution([[.51,.81],[.64,.811],[.8,.803]],white,20);
  sleeve.revolution([[.8,.805],[.92,.793]],black,20);
  body.revolution([[.92,.79],[3.39,.659]],white,24,0,0,wrap);
  sleeve.revolution([[3.39,.66],[3.51,.655]],black,20);
  sleeve.revolution([[3.51,.656],[3.76,.64]],white,20);
  body.revolution([[3.76,.64],[3.99,.626],[4.12,.552],[4.19,.445],[4.208,0]],white,20);
  return [sleeve.end(),body.end()];
}
function floats(){
  const m=shape();
  m.revolution([[-.31,.24],[-.07,.41],[.12,.412],[.19,.398]],graphite,12);
  m.revolution([[.19,.398],[.32,.376]],white,12);
  m.revolution([[.32,.376],[.52,.329],[.61,.26],[.66,.17],[.675,0]],orange,12);
  return m.end();
}
function warning(){
  const m=shape();
  m.box(0,2.6,0,10.8,2.15,.158,white,arrows,true);
  m.box(0,1.46,0,10.84,.122,.174,orange);
  for(const x of [-4.34,4.34]){
    m.revolution([[-.44,.6],[0,.86],[.31,.828],[.42,.68],[.45,.1]],black,12,x);
    m.revolution([[.18,.856],[.32,.842]],orange,12,x);
    m.revolution([[.44,.09],[1.48,.086]],0xbfc8d2,8,x);
  }
  return m.end();
}
function froth(){
  const cn=document.createElement('canvas');
  cn.width=cn.height=128;
  const c=cn.getContext('2d');
  let seed=124;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<1600;i++) {
    const a=TAU*rand(),r=36+24*rand()**2,sz=.5+rand()*2;
    c.fillStyle='rgba(240,255,255,'+(.45*(61-r)/30)+')';
    c.beginPath();
    c.ellipse(64+r*Math.cos(a),64+r*Math.sin(a),sz*.56,sz*2.5,a,0,TAU);
    c.fill();
  }
  const map=new T.CanvasTexture(cn);
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map,depthWrite:false,transparent:true,opacity:.85});
}

export function buildCourse(scene,gates) {
  const group=new T.Group();
  group.name='WAKE • course';
  scene.add(group);
  const vinyl=new T.MeshStandardMaterial({map:printing(),vertexColors:true,side:T.DoubleSide,roughness:.46,metalness:.035});
  const night=mapId===3
  // Light the vinyl pattern itself, preserving dark sponsor lettering.
  if(night)vinyl.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      vec3 dye=diffuseColor.rgb;
      float chroma=max(dye.r,max(dye.g,dye.b))-min(dye.r,min(dye.g,dye.b));
      totalEmissiveRadiance+=dye*(.32+1.18*smoothstep(.21,.9,chroma));`)
  }
  const start=gates[0],count=gates.length;
  const arch=new T.Mesh(startLine(start.w),vinyl);
  arch.castShadow=arch.receiveShadow=true;
  group.add(arch);
  const posts=[],markers=[],bends=[];
  for(let i=0;i<count;i++){
    const current=gates[i],prev=gates[(i+count-1)%count],next=gates[(i+1)%count];
    for(const s of [-1,1]) {
      posts.push({x:current.x+s*current.w*current.rx,z:current.z+s*current.w*current.rz,yaw:-current.angle,i,s});
    }
    for(const u of [.333,.667]){
      const p=track(i+u),q=track(i+u+.01),a=Math.atan2(q.x-p.x,p.z-q.z);
      const w=current.w+(next.w-current.w)*u+.36;
      for(const s of [-1,1]) markers.push({x:p.x+s*w*Math.cos(a),z:p.z+s*w*Math.sin(a)});
    }
    const delta=Math.atan2(next.x-current.x,current.z-next.z)-Math.atan2(current.x-prev.x,prev.z-current.z);
    const bend=Math.atan2(Math.sin(delta),Math.cos(delta));
    if(Math.abs(bend)>.37){
      const s=Math.sign(bend);
      bends.push({x:current.x-s*current.rx*(current.w+6)+current.fx*8,z:current.z-s*current.rz*(current.w+6)+current.fz*8,
        yaw:-current.angle+s*(.48+.48*Math.abs(bend)),s});
    }
  }
  function batch(geometry,length,material=vinyl){
    const m=new T.InstancedMesh(geometry,material,length);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.castShadow=m.receiveShadow=material===vinyl;
    m.frustumCulled=false;
    group.add(m);
    return m;
  }
  const forms=gateMarkers();
  const sleeves=batch(forms[0],posts.length-2),bodies=batch(forms[1],posts.length-2);
  const guides=batch(floats(),markers.length),corners=batch(warning(),bends.length);
  const foam=batch(new T.PlaneGeometry(2,2).rotateX(-PI/2),posts.length+markers.length,froth());
  foam.renderOrder=4;
  if(night){foam.material.color.set(0x86bffa);foam.material.opacity=.52}
  const buoy=new T.Object3D(),color=new T.Color();
  // Paired luminous scanner collars mark the eight speed-trap gates.
  const collars=batch(new T.TorusGeometry(1.14,.079,6,32).rotateX(Math.PI/2),32,new T.MeshBasicMaterial({color:0x4afffb}));
  let previous=-2,lastTrap=false;
  function update(t,nextGate,sprint=false) {
    if(!group.visible)return;
    collars.visible=sprint
    if(sprint!==lastTrap){previous=-2;lastTrap=sprint}
    let ring=0
    const left=sea(posts[0].x,posts[0].z,t),right=sea(posts[1].x,posts[1].z,t);
    arch.position.set(start.x,(left+right)/2,start.z);
    arch.rotation.set(0,-start.angle,(right-left)/(2*start.w),'YXZ');
    for(let j=0;j<posts.length;j++){
      const p=posts[j],x=p.x,z=p.z,h=sea(x,z,t);
      const slopeX=(sea(x+1,z,t)-sea(x-1,z,t))*.5;
      const slopeZ=(sea(x,z+1,t)-sea(x,z-1,t))*.5;
      buoy.position.set(x,h,z);
      if(j>=2){
        // The two halves of the wrap point in opposite directions.
        buoy.rotation.set(-slopeZ*.29,p.yaw+(p.s===1?PI:0),slopeX*.29,'ZXY');
        buoy.scale.setScalar(1);
        buoy.updateMatrix();
        sleeves.setMatrixAt(j-2,buoy.matrix);
        bodies.setMatrixAt(j-2,buoy.matrix);
        const sensor=sprint&&p.i%3===1
        if(previous!==nextGate)bodies.setColorAt(j-2,color.setHex(sensor?0x04f9ff:p.i===nextGate?lime:night?0xff531f:orange).multiplyScalar(p.i===nextGate?1.74:1.12));
        if(sensor){
          for(const a of [0,.36]){
            buoy.position.y=h+1.68+.94*Math.sin(3.7*t)+a
            buoy.updateMatrix();collars.setMatrixAt(ring++,buoy.matrix)
          }
        }
      }
      buoy.position.y+=.045;
      buoy.rotation.set(-slopeZ,t*.27+j,slopeX,'ZXY');
      buoy.scale.setScalar((j<2?2.68:1.83)+.07*Math.sin(t*2.3+j));
      buoy.updateMatrix();
      foam.setMatrixAt(j,buoy.matrix);
    }
    if(previous!==nextGate){
      bodies.instanceColor.needsUpdate=true;
      const trim=arch.geometry.attributes.color;
      color.setHex(nextGate===0?lime:orange).multiplyScalar(nextGate===0?1.6:1);
      for(let j=trim.count-48;j<trim.count;j++)trim.setXYZ(j,color.r,color.g,color.b);
      trim.needsUpdate=true;
      previous=nextGate;
    }
    for(let j=0;j<markers.length;j++){
      const m=markers[j];
      buoy.position.set(m.x,sea(m.x,m.z,t),m.z);
      buoy.rotation.set(.085*Math.sin(2*t+j),j,.12*Math.cos(3*t+j));
      buoy.scale.setScalar(1);
      buoy.updateMatrix();
      guides.setMatrixAt(j,buoy.matrix);
      buoy.position.y+=.027;
      buoy.scale.setScalar(.762);
      buoy.updateMatrix();
      foam.setMatrixAt(posts.length+j,buoy.matrix);
    }
    for(let j=0;j<bends.length;j++){
      const b=bends[j],dx=4.34*Math.cos(b.yaw),dz=-4.34*Math.sin(b.yaw);
      const a=sea(b.x-dx,b.z-dz,t),c=sea(b.x+dx,b.z+dz,t);
      buoy.position.set(b.x,(a+c)*.5,b.z);
      buoy.rotation.set(-.052,b.yaw,(c-a)/8.68,'YXZ');
      if(b.s<0)buoy.rotateY(PI);
      buoy.scale.setScalar(1);
      buoy.updateMatrix();
      corners.setMatrixAt(j,buoy.matrix);
    }
    if(sprint)collars.instanceMatrix.needsUpdate=true;
    for(const m of [sleeves,bodies,guides,corners,foam])m.instanceMatrix.needsUpdate=true;
  }
  update(0,-1);
  return {group,update};
}
