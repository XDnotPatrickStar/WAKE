import * as T from 'three'
import {mapId,maps,clamp,wrap,sea,islands,docks} from './sim.js'
import {stampLogo} from './craft.js'

const mix=(a,b,u)=>a+(b-a)*u
const ease=u=>{u=clamp(u);return u*u*(3-2*u)}
const START_SHOT=2.75,GRID_SHOT=2.15,REPLAY=2.56,PODIUM=4.2
const fields=['x','y','z','vx','vy','vz','heading','pitch','roll','steer','speed','slip','air','throttle','boost','impact','draftFx','wakeHit']
const timing=['passed','finish','storm','recoveryLimit']
const takeLength=70

// A fixed-size pose buffer captures the simulated finish; water trails use the
// same time stamps, clipped to the current replay frame. Race state stays live
// and never gets rewound, including when the player skips the shot.
function recorder(){
 const ring=Array.from({length:takeLength},()=>({t:0,cars:Array.from({length:8},()=>({}))}))
 let last=-Infinity,n=0
 function reset(){
  if(n)for(const f of ring)for(const car of f.cars)car.wake=null
  last=-Infinity;n=0
 }
 function write(boats,t,force=false){
  if(t<last)reset()
  if(!force&&t-last<.019)return
  const f=ring[n++%takeLength];last=f.t=t
  for(const b of f.cars)b.on=false
  for(const b of boats){
   const copy=f.cars[b.id]
   for(const k of fields)copy[k]=b[k]||0
   for(const k of timing)copy[k]=b[k]
   copy.on=true;copy.wake=b.wake;copy.classic=b.classic
  }
 }
 function play(boats,time){
  write(boats,time,true)
  const shots=[]
  for(let j=n-1;j>=Math.max(0,n-takeLength);j--){
   const f=ring[j%takeLength],last=shots.at(-1)
   if(f.t<time-1.24||last&&(f.cars[0].wake!==last.cars[0].wake||last.t-f.t>.1))break
   if(!last||f.t<last.t)shots.push(f)
  }
  shots.reverse()
  // A final elimination can remove the runner-up on the last tick.
  const grid=shots[Math.max(0,shots.length-2)].cars
  const cast=grid.flatMap((c,id)=>c.on?[{id,classic:c.classic,reduceFx:true,wake:{nodes:[]}}]:[])
  const start=shots[0].t
  function sample(progress){
   const t=mix(start,time,progress)
   let next=1
   while(next<shots.length-1&&shots[next].t<t)next++
   const f=shots[next-1],g=shots[next]||f
   for(const m of cast){
    const a=f.cars[m.id],b=g.cars[m.id],c=grid[m.id]
    const u=clamp((t-f.t)/Math.max(.0001,g.t-f.t))
    const pose=u>=1&&b.on?b:a.on?a:b.on?b:c
    for(const k of timing)m[k]=pose[k]
    if(a.on&&b.on&&a.wake===b.wake){
     for(const k of fields)m[k]=mix(a[k],b[k],u)
     m.heading=a.heading+wrap(b.heading-a.heading)*u
    }else{
     for(const k of fields)m[k]=pose[k]
    }
    const list=m.wake.nodes;list.length=0
    for(const p of (a.on?a:c).wake.nodes){if(p.t>t)break;list.push(p)}
   }
   return t
  }
  return {cast,sample,span:time-start}
 }
 return {write,play,reset}
}

function overlay(){
 const panel=document.createElement('div')
 panel.id='broadcastFilm';panel.hidden=true
 panel.innerHTML=`<div class="filmRibbon"><canvas width="550" height="108"></canvas><span></span></div>
 <div class="filmTag"></div>
 <div class="filmLegend"><div></div><strong></strong><span></span></div>
 <button type="button" title="跳过演出"><kbd>Enter</kbd> 跳过 <svg viewBox="0 0 20 16"><path d="M2 2l6 6-6 6m8-12 6 6-6 6"/></svg></button>
 <div class="filmProgress"></div><div class="filmFade"></div>`
 const light=document.createElement('div')
 light.id='gridLamps';light.hidden=true
 light.innerHTML='<i></i><i></i><i></i>'
 document.body.append(panel,light)
 const el=q=>panel.querySelector(q)
 stampLogo(el('canvas').getContext('2d'),0,0,550,108,'#fff','#0bdbc0')
 function caption(kicker,title,body,tag){
  el('.filmRibbon span').textContent=kicker
  el('.filmTag').textContent=tag
  el('.filmLegend div').textContent=body
  el('.filmLegend strong').textContent=title
 }
 function show(visible){
  panel.hidden=!visible
  document.body.toggleAttribute('data-ceremony',visible)
  if(visible)light.hidden=true
 }
 function shot(name,info,drivers){
  panel.dataset.shot=name
  const map=maps[mapId],driver=drivers[0]
  const title=info.title||map.name
  el('.filmLegend span').textContent=''
  if(name==='aerial'){
   caption('RACE PREVIEW',title,map.en,'CIRCUIT  /  '+String(mapId+1).padStart(2,'0'))
   el('.filmLegend span').textContent=info.subtitle||map.name
  }else if(name==='grid'){
   caption(info.duel?'RIVAL DUEL':'STARTING GRID',info.duel?'VS  '+info.duel:driver.name==='你'?'车手就位':driver.name,'RIDER  /  '+driver.num,
     map.name+'　 /　 '+String(info.boats.length).padStart(2,'0')+' 艇')
  }else if(name==='replay'){
   const seconds=Math.round((info.elapsed||0)*1000)/1000
   const result=info.eliminated?'本轮淘汰':info.solo?'挑战完成':info.place===1?'冠军':'第 '+info.place+' 名'
   caption('REPLAY',result,map.en,'SLOW MOTION')
   el('.filmLegend span').textContent=title+'　 /　 '+String(Math.floor(seconds/60)).padStart(2,'0')+':'+(seconds%60).toFixed(3).padStart(6,'0')
  }else caption('PODIUM','','',title)
  el('.filmLegend').getAnimations().forEach(anim=>anim.cancel())
  if(name!=='podium')el('.filmLegend').animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:380,easing:'ease-out'})
 }
 function progress(whole,time,left){
  el('.filmProgress').style.transform='scaleX('+whole+')'
  el('.filmFade').style.opacity=String(1-Math.min(ease(time/.2),ease(left/.19)))
 }
 let last=-1
 function lights(count){
  const n=count>0?clamp(4-Math.ceil(count),0,3):0
  if(n===last)return
  last=n;light.hidden=!n
  for(let i=0;i<3;i++)light.children[i].classList.toggle('on',i<n)
 }
 return {show,shot,progress,lights,button:el('button')}
}

// Frame one landmark per circuit. White Bay dives along the open grandstand
// corridor so both canopies and the arch remain in view.
const openings=[
 [-94,56,268,79,10,74],
 [-93,58,250,124,6,-36],
 [-31,63,322,68,29,-18],
 [-31,49,286,47,31,1],
 [-36,68,294,78,23,-55],
 [-54,64,254,83,14,-32],
 [5,23,145,4,16,-99],
 [0,61,165,0,38,-75]
]
function setLens(cam,x,y,z,tx,ty,tz,fov){
 cam.position.set(x,y,z);cam.up.set(0,1,0);cam.lookAt(tx,ty,tz)
 cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld()
}

function airCamera(cam,u){
 const [x,y,z,tx,ty,tz]=openings[mapId]||openings[0]
 if(mapId===7)return setLens(cam,x-u*7,y-29*u,z-73*u,tx,ty-11*u,tz-21*u,60-3*u)
 if(mapId===6)return setLens(cam,x-u*4,y-16*u,z-55*u,tx,ty+5*u,tz,65-5*u)
 setLens(cam,mix(x,tx,u*.19),y*(1-.23*u),mix(z,tz,u*.19),tx-u*16,ty,tz-u*4,48-u*3)
}
function gridCamera(cam,b,u,t){
 const dir=b.heading,side=dir+1.11-.62*u
 const r=(5.43-.79*u)*Math.max(1,1.72/cam.aspect)
 const x=b.x+Math.sin(side)*r,z=b.z-Math.cos(side)*r
 // Track only part of the bob; the rider remains the high point in frame.
 const y=Math.max(1.42+u*.2+b.y*.55,sea(x,z,t)+.49)
 const off=.44*r/4
 setLens(cam,x,y,z,b.x+Math.cos(side)*off,.78+b.y*.85,b.z+Math.sin(side)*off,39-4*u)
}
// Prefer the unobstructed side on narrow waterways. Keep the virtual camera
// clear of shore geometry and hulls even when a photo finish is very close.
function sightline(cast,u,sign){
 const b=cast[0],side=b.heading+sign*(1.06+.81*u)
 const sx=Math.sin(side),sz=-Math.cos(side)
 let range=7.25
 for(const i of islands){
  const along=clamp((i.x-b.x)*sx+(i.z-b.z)*sz,0,range)
  if(Math.hypot(i.x-b.x-sx*along,i.z-b.z-sz*along)<i.r+1.5)range=Math.min(range,Math.max(2.8,along-2.4))
 }
 for(const p of docks){
  const dx=p.x-b.x,dz=p.z-b.z,limit=range+(p.length+p.width)*.5+2
  if(Math.abs(dx)>limit||Math.abs(dz)>limit)continue
  const s=Math.sin(p.angle),c=Math.cos(p.angle)
  const along=sx*s+sz*c||1e-8,across=sx*c-sz*s||1e-8
  const l=dx*s+dz*c,w=dx*c-dz*s,h=p.length*.5+.55,r=p.width*.5+.55
  const a=(l-h)/along,bound=(l+h)/along,v=(w-r)/across,k=(w+r)/across
  const near=Math.max(0,Math.min(a,bound),Math.min(v,k)),far=Math.min(Math.max(a,bound),Math.max(v,k))
  if(near<far)range=Math.min(range,Math.max(2.7,near))
 }
 for(const o of cast)if(o!==b){
  const dx=o.x-b.x,dz=o.z-b.z
  const along=dx*sx+dz*sz
  if(along>0&&Math.abs(dx*sz-dz*sx)<1.67)range=Math.min(range,Math.max(2.7,along-1.8))
 }
 return range
}
function replayCamera(cam,cast,u,t,shot,dt){
 const b=cast[0]
 if(!shot.side)shot.side=sightline(cast,u,-1)>sightline(cast,u,1)?-1:1
 const side=b.heading+shot.side*(1.06+.81*u)
 const r=sightline(cast,u,shot.side)
 shot.range=mix(shot.range||r,r,1-Math.exp(-12*dt))
 const x=b.x+Math.sin(side)*shot.range,z=b.z-Math.cos(side)*shot.range
 const y=Math.max(sea(x,z,t)+.84,1.74+.71*b.y+1.32*u+(7.25-shot.range)*.35)
 setLens(cam,x,y,z,b.x+Math.sin(b.heading)*.56,b.y*.77+.52,b.z-Math.cos(b.heading)*.56,34.5+(7.25-shot.range)*3.1)
}

export function createCeremony({renderer,scene,camera,models,ocean,bloom,sun,fx,drivers,onCue,animateWorld}){
 const overlayUI=overlay(),tape=recorder()
 let clip=null
 function end(done){
  if(!clip)return
  const c=clip
  clip=null
  models.forEach((m,i)=>m.visible=c.visible[i])
  if(c.info.ghost)c.info.ghost.visible=c.ghost
  if(c.stage)c.stage.dispose()
  overlayUI.show(false)
  fx.update(0,c.info.time||0,c.info.boats,false)
  if(done)c.onDone?.()
 }
 function skip(){end(true)}
 overlayUI.button.onclick=skip
 function begin(info,onDone,post){
  end(false)
  const play=post?tape.play(info.boats,info.time??0):null
  const cast=play?play.cast:info.boats.map(o=>({...o}))
  const order=info.solo?[0]:info.duel&&post?[info.order[0]]:[...new Set(info.order||[])].filter(id=>models[id]).slice(0,3)
  const stage=post&&!info.eliminated&&(info.solo||info.duel||order.length===3)
  clip={info,onDone,post,play,cast,order,stage:null,t:0,name:'',visible:models.map(m=>m.visible),ghost:info.ghost?.visible,
   duration:post?REPLAY+(stage?PODIUM:0):START_SHOT+GRID_SHOT}
  if(info.ghost)info.ghost.visible=false
  overlayUI.show(true)
  models.forEach((m,i)=>m.visible=cast.some(a=>a.id===i))
 }
 function render(dt){
  const c=clip
  if(!c)return
  const {post,duration,info,cast}=c
  if(c.t>=duration){skip();return}
  const first=post?REPLAY:START_SHOT
  const atStart=c.t<first
  const name=post?(atStart?'replay':'podium'):(atStart?'aerial':'grid')
  const time=atStart?c.t:c.t-first
  const length=atStart?first:duration-first
  const u=clamp(time/length)
  if(c.name!==name){
   c.name=name;c.frame=0
   overlayUI.shot(name,info,drivers)
   onCue?.(name)
  }
  overlayUI.progress(c.t/duration,time,length-time)
  c.t+=dt
  renderer.info.reset()
  renderer.shadowMap.needsUpdate=true
  if(name==='podium'){
   if(!c.stage){
    fx.update(0,info.time||0,info.boats,false)
    c.stage=makePodium(models,c.order,drivers)
   }
   c.stage.render(renderer,camera.aspect,time,u)
   return
  }
  const t=post?c.play.sample(u):c.t
  if(!post)for(const b of cast){
   b.y=sea(b.x,b.z,t)
   b.pitch=.024*Math.cos(2.2*t+b.id);b.roll=.042*Math.sin(2*t+b.id)
  }
  const b=cast[0]
  for(const a of cast){
   const model=models[a.id]
   model.position.set(a.x,a.y,a.z)
   model.rotation.set(a.pitch,-a.heading,a.roll,'YXZ')
   model.userData.pose(a.steer,a.throttle,a.speed,a.air,t)
  }
  if(name==='aerial')airCamera(camera,u)
  else if(name==='grid')gridCamera(camera,b,u,t)
  else replayCamera(camera,cast,u,t,c,dt)
  sun.target.position.set(b.x,0,b.z)
  sun.position.copy(sun.target.position).addScaledVector(ocean.sunDir,100)
  ocean.setStorm(info.weather||0,false)
  animateWorld?.(t,cast)
  fx.update(dt*(post?c.play.span/REPLAY:1),t,cast,post)
  ocean.update(camera,cast,t,fx.group,info.quality!==0||c.frame++%2===0)
  if(ocean.night)bloom.render(scene,camera,info.quality??2)
  else renderer.render(scene,camera)
 }
 return {
  get active(){return !!clip},
  intro:(info,cb)=>begin(info,cb,false),
  outro:(info,cb)=>begin(info,cb,true),
  skip,render,record:tape.write,lights:overlayUI.lights,
  reset(){end(false);overlayUI.lights(0);tape.reset()}
 }
}

// The podium uses the same indexed rider triangles, badge sheet and kit as the
// actual race. Copy only the rider submesh so the stage owns its GPU buffers.
function standingRider(model){
 let source
 model.traverse(o=>{if(o.isSkinnedMesh&&!source)source=o})
 const src=source.geometry,skin=src.attributes.skinIndex,indices=src.index.array
 const names=source.skeleton.bones.map(b=>b.name)
 const rider=names.map(name=>/^(Hips|Vest|Helmet|Thigh |Shin |Bicep |Forearm |Glove )/.test(name))
 const index=[],remap=new Map()
 for(let j=0;j<Math.min(indices.length,src.drawRange.count);j+=3){
  if(!rider[skin.getX(indices[j])])continue
  for(let k=j;k<j+3;k++){
   const s=indices[k]
   if(!remap.has(s))remap.set(s,remap.size)
   index.push(remap.get(s))
  }
 }
 const geo=new T.BufferGeometry()
 for(const [name,input] of Object.entries(src.attributes)){
  const n=input.itemSize,data=new input.array.constructor(n*remap.size)
  for(const [s,i] of remap)for(let k=0;k<n;k++)data[n*i+k]=input.array[n*s+k]
  geo.setAttribute(name,new T.BufferAttribute(data,n,input.normalized))
 }
 geo.setIndex(index)
 const body=new T.SkinnedMesh(geo,source.material),bones=names.map(()=>new T.Bone())
 const joints={}
 names.forEach((name,i)=>{joints[name]=bones[i];if(i)bones[0].add(bones[i])})
 body.add(bones[0]);body.bind(new T.Skeleton(bones))
 body.frustumCulled=false
 body.castShadow=true;body.receiveShadow=true
 return {body,joints}
}
const up=new T.Vector3(0,1,0)
const segment=new T.Vector3(),pivot=new T.Vector3(),pole=new T.Vector3(),line=new T.Vector3()
function span(bone,a,b,d){
 segment.subVectors(b,a)
 bone.position.copy(a)
 bone.scale.y=segment.length()/d
 bone.quaternion.setFromUnitVectors(up,segment.normalize())
}
// Two bone IK with a stable pole vector. Boots stay planted; the object
// gripped by the winner is attached at the same moving wrist target.
function reach(a,b,start,tip,l,h,x,y,z,sleeve=false){
 line.subVectors(tip,start)
 const d=line.length()
 line.normalize();pole.set(x,y,z).addScaledVector(line,-line.dot(pole)).normalize()
 const along=(d*d+l*l-h*h)/(2*d)
 pivot.copy(start).addScaledVector(line,along).addScaledVector(pole,Math.sqrt(Math.max(.0002,l*l-along*along)))
 span(a,start,pivot,sleeve?.294:l)
 span(b,pivot,tip,sleeve?.283:h)
}
function celebrate(model,ix){
 const rig=new T.Group()
 const {body,joints}=standingRider(model)
 rig.add(body)
 const boot=new T.MeshStandardMaterial({color:0x121924,roughness:.47})
 const rubber=new T.MeshStandardMaterial({color:0x262e35})
 const feet=[]
 for(const s of [-1,1]){
  const ankle=new T.Vector3(s*.192,.105,s*.069)
  feet.push({s,ankle})
  const shoe=new T.Group()
  shoe.position.copy(ankle);shoe.rotation.y=-s*.21
  rig.add(shoe)
  for(const [w,h,d,y,z,m] of [[.082,.021,.17,-.082,-.054,rubber],[.076,.056,.152,-.046,-.058,boot],[.065,.074,.076,.012,0,boot]]){
   const part=new T.Mesh(new T.SphereGeometry(1,14,8),m)
   part.scale.set(w,h,d);part.position.set(0,y,z);part.castShadow=true;shoe.add(part)
  }
 }
 const cup=ix?null:trophy()
 if(cup)rig.add(cup)
 const start=new T.Vector3(),tip=new T.Vector3()
 const hip=joints.Hips,chest=joints.Vest,head=joints.Helmet
 const glance=ix===1?1:-1
 function update(t){
  const lift=ease((t-.32)/.88),breath=Math.sin(t*3+ix)*.009
  const pump=.5+.5*Math.cos(5*(t-1.2))
  const sway=Math.sin(t*2.2+ix),pulse=ix?0:Math.sin(t*4.1)*.02
  hip.position.set(.026*sway,.938+breath*.48-pulse*.33,0)
  hip.rotation.set(0,.018*sway,-.026*sway)
  chest.position.copy(hip.position)
  chest.rotation.set(-.056+breath*2+(ix?0:.09*lift),ix?glance*.12:.087*sway,-pulse)
  head.position.set(0,.65,-.048).applyQuaternion(chest.quaternion).add(chest.position)
  head.rotation.set((ix?-.06:.06+.14*lift)+.053*Math.sin(t*7),ix?glance*(.23+.15*sway):.18*sway,.04*sway,'YXZ')
  for(const {s,ankle} of feet){
   start.set(s*.107,-.014,-.012).applyQuaternion(hip.quaternion).add(hip.position)
   reach(joints['Thigh '+s],joints['Shin '+s],start,ankle,.44,.43,.36*s,0,-1)
   start.set(.213*s,.372,-.012).applyQuaternion(chest.quaternion).add(chest.position)
   if(ix){
    // Different clapping phases prevent synchronised duplicate poses.
    const beat=.5+.5*Math.cos(t*(ix===1?12:10)+ix*2)
    tip.set(s*(.052+.157*beat*beat),1.28+.095*(ix-1)+.026*beat+breath,-.387+.06*beat)
   }else if(s===1){
    tip.set(mix(.265,.477,lift)+sway*.028,mix(1.27,1.83,lift)+.038*pump,-.38+.19*lift)
    cup.position.copy(tip);cup.rotation.z=-(.055+.08*pump)*lift
   }else{
    const raise=ease((t-.54)/.82)
    tip.set(-.45-.08*raise,.96+.79*raise-.13*pump,-.23)
   }
   reach(joints['Bicep '+s],joints['Forearm '+s],start,tip,.315,.298,s*.65,-.75,.3,true)
   const hand=joints['Glove '+s]
   hand.position.copy(tip)
   hand.rotation.set(ix?-.84:-.28,ix?s*1.31:.17,s===1&&!ix?.3:0)
  }
 }
 return {rig,update,paint:body.material}
}
function trophy(){
 const trophy=new T.Group()
 const brass=new T.MeshStandardMaterial({color:0xf7b95c,metalness:.87,roughness:.24})
 const gold=new T.MeshStandardMaterial({color:0xffde86,metalness:.77,roughness:.16})
 const stone=new T.MeshStandardMaterial({color:0x0d1926,metalness:.37,roughness:.36})
 function turn(points,m){
  const geo=new T.LatheGeometry(points.map(([y,r])=>new T.Vector2(r,y)),48)
  m.side=T.DoubleSide
  const bowl=new T.Mesh(geo,m);bowl.castShadow=true;trophy.add(bowl)
 }
 turn([[-.142,0],[-.142,.083],[-.133,.091],[-.084,.091],[-.08,.079],[-.08,0]],stone)
 turn([[-.086,.086],[-.077,.086],[-.07,.067],[-.061,.06],[-.042,.03],[.02,.021],[.073,.027],[.091,.058],[.113,.058]],gold)
 turn([[.10,.04],[.123,.082],[.15,.103],[.19,.116],[.256,.118],[.333,.151],[.343,.149],[.343,.138],[.305,.125],[.223,.106],[.14,.071],[.136,0]],brass)
 turn([[.324,.147],[.33,.158],[.349,.158],[.353,.143],[.347,.135]],gold)
 for(const s of [-1,1]){
  const curve=new T.CatmullRomCurve3([[.132,.29],[.203,.302],[.188,.227],[.145,.199],[.094,.154]].map(([x,y])=>new T.Vector3(s*x,y,0)))
  trophy.add(new T.Mesh(new T.TubeGeometry(curve,20,.009,8,false),gold))
 }
 return trophy
}
function canvasMap(w,h,paint){
 const cv=document.createElement('canvas')
 cv.width=w;cv.height=h;paint(cv.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(cv)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
function backWall(ctx,w,h){
 const bg=ctx.createRadialGradient(w*.47,h*.5,15,w*.5,h*.56,w*.52)
 bg.addColorStop(0,'#2d7983');bg.addColorStop(.55,'#0e3444');bg.addColorStop(1,'#03121e')
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
 // Fine concentric port rings and two diffused lines are printed on the wall.
 ctx.save();ctx.translate(w*.5,h*.66)
 for(let i=0;i<48;i++){
  ctx.beginPath()
  ctx.arc(0,0,h*(.235+.0072*i),0,2*Math.PI)
  ctx.strokeStyle=i%7?'#dbfff311':'#c9fff244';ctx.lineWidth=1.8;ctx.stroke()
 }
 ctx.restore()
 for(const s of [-1,1]){
  const a=w*(.5+.252*s)
  stampLogo(ctx,a-w*.045,h*.545,w*.09,w*.018,'#ffffffc9','#00dcc6')
  ctx.fillStyle='#b4ecf0';ctx.font='600 19px Bahnschrift,Arial';ctx.textAlign='center'
  ctx.fillText('G R A N D   P R I X',a,h*.632)
 }
}
function badgePlate(ctx,w,h,p,driver){
 ctx.fillStyle=p===1?'#e8fcf8':'#13313e';ctx.fillRect(0,0,w,h)
 ctx.fillStyle=p===1?'#007f78':'#64f1da'
 ctx.textAlign='left';ctx.textBaseline='middle';ctx.font='italic 950 128px Arial'
 ctx.fillText(String(p),44,h*.5)
 ctx.fillStyle=p===1?'#072630':'#e5f5f3'
 ctx.font='700 63px "Microsoft YaHei UI",Arial'
 ctx.fillText(driver.name,172,h*.5,w*.38)
 ctx.fillStyle=p===1?'#22565e':'#a9c5ce';ctx.font='600 43px Bahnschrift,Arial'
 ctx.textAlign='right';ctx.fillText('#'+driver.num,w-32,h*.512)
}
function rainConfetti(room){
 const count=350,whisk=new T.Object3D(),colour=new T.Color()
 let seed=23
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.37,metalness:.35}),count)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false
 room.add(mesh)
 const items=Array.from({length:count},(_,i)=>{
  const s=i%2?1:-1
  mesh.setColorAt(i,colour.set([0xf5bd61,0xf1f9fb,0x02c4b0,0x83ffea][i%4]))
  return {s,x:s*(2.44+rnd()),y:.15+.34*rnd(),z:-1.36+rnd()*2.43,
   start:.37+rnd()*.93,v:6.6+rnd()*3.8,drift:.4+rnd()*3,seed:rnd()*20,size:.017+rnd()*.031}
 })
 return t=>{
  for(let i=0;i<count;i++){
   const a=items[i],age=t-a.start,q=a.seed+t*5
   const y=a.y+a.v*age/(1+.96*age)-2.17*age
   whisk.scale.set(.53*a.size,a.size*1.54,1)
   if(age<=0||y<0)whisk.position.set(0,-5,0)
   else whisk.position.set(a.x-age*a.s*a.drift/(1+.43*age)+.27*Math.sin(q),y,a.z+.11*Math.cos(q))
   whisk.rotation.set(q*.98,q*2,a.seed+age*2.5)
   whisk.updateMatrix();mesh.setMatrixAt(i,whisk.matrix)
  }
  mesh.instanceMatrix.needsUpdate=true
 }
}
function makePodium(models,order,drivers){
 const room=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.03,32)
 room.background=new T.Color(0x061827)
 const basic=color=>new T.MeshBasicMaterial({color})
 const slate=new T.MeshStandardMaterial({color:0x091d2b,metalness:.4,roughness:.35})
 const pearl=new T.MeshStandardMaterial({color:0xd0e3e4,roughness:.33,metalness:.31})
 const light=basic(0x63ffe3)
 const add=(geo,mat,x,y,z)=>{
  const mesh=new T.Mesh(geo,mat)
  mesh.position.set(x,y,z);room.add(mesh)
  return mesh
 }
 const box=(x,y,z,w,h,d,m)=>add(new T.BoxGeometry(w,h,d),m,x,y,z)
 const graphic=(x,y,z,w,h,map)=>add(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z)
 const softbox=room.environment=canvasMap(1024,512,(c,w,h)=>{
  c.fillStyle='#243542';c.fillRect(0,0,w,h)
  c.fillStyle='#ffffff';c.fillRect(40,122,320,103)
  c.fillRect(540,115,78,192);c.fillRect(644,155,32,188)
  c.fillStyle='#87e5e3';c.fillRect(718,112,175,92)
  c.fillStyle='#9bacad';c.fillRect(0,379,w,120)
 })
 softbox.mapping=T.EquirectangularReflectionMapping;room.environmentIntensity=1.27
 function key(color,p,x,y,z){
  const lamp=new T.DirectionalLight(color,p)
  lamp.position.set(x,y,z);room.add(lamp);return lamp
 }
 const sun=key(0xfff7ed,2.58,3.5,6,3)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{near:1,far:15,top:3.6,bottom:-3.6,left:-3.6,right:3.6})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.003;sun.shadow.bias=-.00014
 key(0x9afffa,3.14,-2,4,-3)
 key(0xffd595,2.22,3,3,-2)
 room.add(new T.HemisphereLight(0xf0f9ff,0x95b4c2,1.25))
 graphic(0,2.22,-1.94,13,6.5,canvasMap(3072,1536,backWall))
 const floor=box(0,-.062,0,15,.12,6.4,slate);floor.receiveShadow=true
 for(const s of [-1,1])for(let i=0;i<3;i++){
  const bar=box(s*(4.33+i*.14),2.16,-1.85,.026,6,.036,i===1?light:pearl)
  bar.rotation.z=-s*.235
 }
 for(const w of [3.32,3.5,3.53]){
  const r=add(new T.RingGeometry(w,w+.014,120),light,0,.002,0)
  r.rotation.x=-Math.PI*.5
 }
 const contact=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvasMap(96,96,(c,w,h)=>{
  const g=c.createRadialGradient(48,48,3,48,48,48)
  g.addColorStop(0,'#021921c8');g.addColorStop(.55,'#02192159');g.addColorStop(1,'#02192100')
  c.fillStyle=g;c.fillRect(0,0,w,h)
 })})
 const shadow=new T.PlaneGeometry(.37,.54)
 const players=[]
 for(let i=0;i<order.length;i++){
  const id=order[i],x=[0,-1.48,1.48][i],h=[.72,.47,.35][i],z=i?-.08:0
  const stand=box(x,(h-.037)*.5,z,1.456,h-.037,1.42,slate)
  stand.receiveShadow=true;stand.castShadow=true
  box(x,.042,z,1.46,.013,1.435,i?pearl:light)
  box(x,h-.058,z,1.46,.019,1.435,i?pearl:light)
  const top=box(x,h-.019,z,1.46,.038,1.432,i?slate:pearl);top.receiveShadow=true
  const spec=players[i]=celebrate(models[id],i)
  room.add(spec.rig)
  spec.rig.position.set(x,h,z)
  spec.rig.rotation.y=Math.PI+(i===1?.29:i===2?-.29:0)
  for(const s of [-1,1]){
   const spot=new T.Mesh(shadow,contact)
   spot.rotation.x=-Math.PI/2
   spot.position.set(s*.192,.002,s*.069-.05)
   spec.rig.add(spot)
  }
  const tex=canvasMap(592,144,(c,w,height)=>badgePlate(c,w,height,i+1,drivers[id]))
  graphic(x,h*.45,z+.712,1.36,.272,tex)
 }
 const fall=rainConfetti(room)
 return {
  render(renderer,aspect,t,u){
   camera.aspect=aspect
   const radius=(6.94-.56*ease(u))*Math.max(1,1.68/aspect)
   const a=.22-.38*u
   setLens(camera,radius*Math.sin(a),1.12+.6*ease(u),radius*Math.cos(a),0,1.47,0,35.7)
   players.forEach(p=>p.update(t))
   fall(t)
   renderer.render(room,camera)
  },
  dispose(){
   const shared=new Set(players.map(p=>p.paint)),assets=new Set()
   room.traverse(m=>{
    if(m.geometry)assets.add(m.geometry)
    if(m.skeleton)assets.add(m.skeleton)
    if(m.material&&!shared.has(m.material)){
     assets.add(m.material)
     if(m.material.map)assets.add(m.material.map)
    }
    if(m.isInstancedMesh)assets.add(m)
   })
   sun.shadow.dispose();softbox.dispose()
   for(const item of assets)item.dispose()
  }
 }
}
