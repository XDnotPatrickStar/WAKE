// Night City. The promenade segments and island footprints are shared with
// collision geometry. All lights are baked into vertex colours or window atlases.
import * as T from 'three'
import {stampLogo} from './craft.js'

const {PI,sin,cos,floor,max,min,ceil,abs,hypot}=Math, tau=2*PI
const navy=0x18233d, stone=0x4c607f, ink=0x0e162b, silver=0x859aba
const sky=0x37e8ff, coral=0xff476d, pink=0xff36bc, gold=0xffb740, ice=0x9febff, white=0xffeed4, blue=0x4676ff
const districts=[
 [pink,sky], [sky,blue], [gold,coral], [blue,pink], [gold,ice], [coral,gold]
]
function palette(x,z){
 return districts[x<50?0:x<310?z<0?1:2:x<500?3:z<0?4:5]
}

// Unlit offices still mirror the blue sky. The brighter ones have a lit
// ceiling, partitions, blinds and a dark strip of floor behind the glass.
function offices(c,r){
  c.fillStyle='#080f24'
  c.fillRect(0,0,1024,2048)
  const tones=['#fff5d0','#ffcc83','#a6d7ff','#ffefdc','#97ceff','#ffc17a','#adc0e1']
  for(let j=0;j<64;j++){
    const y=32*j
    let warmth=tones[floor(r()*tones.length)],on=r()
    const service=j%11===1, evening=.12+r()*.69
    for(let i=0;i<32;i++){
      const x=32*i
      if(r()<.47){warmth=tones[floor(r()*tones.length)];on=r()}
      c.fillStyle=i%3===0?'#334569':'#27365c'
      c.fillRect(x,y,32,30)
      c.fillStyle=service?'#101a33':on<.57?'#142243':'#203257'
      c.fillRect(x+1,y+1,30,27)
      if(service||on>evening)continue
      c.globalAlpha=.31+r()*.63
      c.fillStyle=warmth
      c.fillRect(x+1,y+3,29,23)
      c.fillStyle='#fff5d5'
      c.fillRect(x+2,y+3,28,4)
      c.globalAlpha=.53
      c.fillStyle='#172043'
      if(r()<.41)for(let k=8;k<19;k+=3)c.fillRect(x+2,y+k,28,1)
      if(r()<.62)c.fillRect(x+12,y+5,2,21)
      if(r()<.72)c.fillRect(x+3+r()*13,y+14,7+r()*6,12)
      c.globalAlpha=1
    }
  }
}

// A single printed atlas, shared by waterfront kiosks and rooftop marquees.
function adverts(c,r){
  const labels=['WAKE','夜 幕 都 市','夜 航  /  07','NIGHTRUN','霓 虹 海 岸','APEX  FM','BREAK  TIDE','港 湾  /  03']
  for(let i=0;i<labels.length;i++){
    c.save()
    c.translate(0,128*i)
    c.beginPath();c.rect(0,0,1024,128);c.clip()
    const [a,b]=[['#ff0966','#6810dc'],['#171d58','#027bd0'],['#ff5a16','#d31046'],['#471099','#ee259f']][i%4]
    const gradient=c.createLinearGradient(0,0,1024,128)
    gradient.addColorStop(0,a);gradient.addColorStop(1,b)
    c.fillStyle=gradient;c.fillRect(0,0,1024,128)
    c.transform(1,0,-.32,1,23,0)
    c.fillStyle='#ffffff42'
    for(let j=0;j<26;j++)c.fillRect(18+40*j,0,9,128)
    c.fillStyle='#081230'
    c.fillRect(118,9,784,110)
    c.fillStyle='#ffffee'
    if(i===0)stampLogo(c,309,22,394,83)
    else{
      c.textAlign='center';c.textBaseline='middle'
      c.font='italic 900 84px "Bahnschrift", "Microsoft YaHei", sans-serif'
      c.fillText(labels[i],509,69,705)
    }
    for(const x of [24,54,84,924,954,984])c.fillRect(x,28,13,72)
    c.restore()
  }
}

export function buildCity(scene,lots,walls,tools){
  const {Batch,frame,rng,tint,mix,canvasMap}=tools,r=rng(91819)
  const basic=map=>new T.MeshBasicMaterial({map:map??null,vertexColors:true,side:T.DoubleSide,toneMapped:false})
  const lamps=basic(),decor=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const tex=canvasMap('city windows',1024,2048,offices)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  const glass=basic(tex)
  const billboard=basic(canvasMap('marquees',1024,1024,adverts))
  const clock={value:0}
  const running=basic()
  // Travelling bands are evaluated in world space to stay continuous around
  // joints between tessellated rails. The water mirror sees the same animation.
  running.onBeforeCompile=shader=>{
    shader.uniforms.cityTime=clock
    shader.vertexShader='varying float stripPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nstripPos=dot(position,vec3(.14,.35,.19));')
    shader.fragmentShader='varying float stripPos; uniform float cityTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\nfloat u=.5+.5*cos(stripPos-cityTime*3.5); diffuseColor.rgb*=.32+1.35*u*u*u*u;')
  }
  const emit=(hex,k=2.32)=>tint(hex,k)
  function draw(b,mat,name,group=scene){return b.finish(group,mat,name,false)}
  function quad(b,a,d,e,f,color,u0,v0,u1,v1){
    const i=b.push(a,color,u0,v0)
    b.push(d,color,u1,v0);b.push(e,color,u1,v1);b.push(f,color,u0,v1)
    b.i.push(i,i+1,i+2,i,i+2,i+3)
  }
  function sign(b,f,index,x,y,z,w,h){
    const v=1-index/8
    quad(b,f(x-w/2,y-h/2,z),f(x+w/2,y-h/2,z),f(x+w/2,y+h/2,z),f(x-w/2,y+h/2,z),emit(0xffffff,1.65),.003,v-.123,.997,v-.002)
  }

  // Tower massing. Four distinct footprints: chamfered office blocks,
  // rounded hotels, tapered sail towers and twisting floor plates.
  function highRise(batch,x,z,w,d,h,angle,type,tone,far=false){
    const {b,g,l}=batch,anchor=frame([x,0,z],angle)
    const polygon=type===1||type===3
    const footprint=polygon?Array.from({length:type===1?18:10},(_,j)=>{
      const q=j*tau/(type===1?18:10)
      return [cos(q),sin(q)]
    }):far?[[-1,-1],[1,-1],[1,1],[-1,1]]:
      [[-.76,-1],[.76,-1],[1,-.76],[1,.76],[.76,1],[-.76,1],[-1,.76],[-1,-.76]]
    const n=footprint.length,span=far?1:type===3?10:type===2?6:2
    const skin=tint([0xffeca8,0xbddfff,0xffefe2,0x8dcfff,0xffffff][floor(5*r())],.69+r()*.98)
    const offset=r()*8,phase=r(),accent=emit(tone,1.5+r()*.9)
    const at=(j,t)=>{
      let [u,v]=footprint[j%n]
      const y=3+t*(h-3)
      if(type===2){u=u*(1-.43*t*t)-.32*t*t;v*=1-.18*t}
      if(type===3){
        const q=t*.82
        ;[u,v]=[(u*cos(q)-v*sin(q))*(1-.21*t),u*sin(q)+v*cos(q)]
      }
      return anchor(w*u*.5,y,d*v*.5)
    }
    for(let j=0;j<n;j++){
      const p=at(j,0),q=at(j+1,0)
      const spread=hypot(p[0]-q[0],p[2]-q[2])/68
      const vertical=phase+(j%2)*.113
      const faceColor=tint(skin,.74+.2*sin(j*tau/n+offset))
      for(let k=0;k<span;k++){
        const t=k/span,next=(k+1)/span
        const a=at(j,t),b1=at(j+1,t),c=at(j+1,next),d1=at(j,next)
        quad(g,a,b1,c,d1,faceColor,offset,vertical+t*h/192,offset+spread,vertical+next*h/192)
        if(!far&&((j===1)||(type===2&&j===6)||(type===3&&j%3===0))&&h>42)
          l.rod(a,d1,.19,accent,4,.16,false)
      }
      const a=at(j,1),c=at(j+1,1)
      b.face(a,c,anchor(0,h,0),null,navy)
      if(!far||phase>.45)l.rod(a,c,far?.42:.24,accent,4,.24,false)
      if(!far&&type===1&&phase>.4)for(let k=1;k<7;k++){
        const u=.18+k*.11
        l.rod(at(j,u),at(j+1,u),.108,emit(white,.95),4,.108,false)
      }
    }
    if(!far){
      b.box(anchor(0,h+.7,0),w*.41,1.64,d*.43,stone,angle)
      if(type===0){
        const roof=h*(.033+.092*r())
        b.box(anchor(0,h+roof*.5,0),w*.77,roof,d*.77,stone,angle)
        l.box(anchor(0,h+roof,0),w*.78,.35,d*.78,accent,angle)
      }
      if(h>100){
        const top=anchor(0,h+18,0)
        b.rod(anchor(0,h,0),top,.51,silver,7,.15)
        l.rod(top,anchor(0,h+19,0),.54,emit(coral,3),6)
      }
      const y=7+r()*6
      b.box(anchor(0,4,0),w+2.5,6.8,d+2.5,stone,angle)
      l.box(anchor(0,7.46,0),w+2.58,.24,d+2.58,emit(tone,1.29),angle)
      if(h>y+5&&phase>.62&&type===0)b.box(anchor(0,y,0),w+.6,.62,d+.6,silver,angle)
    }
  }

  const group=()=>({b:new Batch(),g:new Batch(true),l:new Batch(),s:new Batch(true),m:new Batch()})
  function flush({b,g,l,s,m},name){
    draw(b,decor,name+' architecture')
    draw(g,glass,name+' offices')
    draw(l,lamps,name+' lights')
    draw(s,billboard,name+' marquees')
    draw(m,running,name+' pulse')
  }
  const ahead=(x,z,h)=>z<0&&abs(x+.085*(185-z))<.044*(185-z)+13?min(h,(185-z)*.164):h
  // Beyond the navigation perimeter, irregular ranks of waterfront towers
  // fill the gaps between districts. Foreground buildings are full geometry.
  const distant=group()
  for(let k=0;k<200;k++){
    const a=tau*(k+r()*.27)/200,range=801+114*r()
    const x=180+cos(a)*range,z=sin(a)*range
    const w=18+r()*22,h=ahead(x,z,26+157*r()**1.4)
    distant.b.rod([x,-3,z],[x,4,z],w*.82,navy,8)
    highRise(distant,x,z,w,w*.83,h,a,0,r()>.5?ice:gold,true)
  }
  flush(distant,'Outer harbour')

  // A bright, flared observation deck carried by an hourglass exoskeleton.
  function beacon({b,l,m},x,z){
    const pole=(h,H,r,R,c,batch=b)=>batch.rod([x,h,z],[x,H,z],r,c,36,R)
    const point=(j,t)=>{
      const a=tau*j/12+1.15*t
      const radius=5+12*(2*t-1)**2
      return [x+cos(a)*radius,3+98*t,z+sin(a)*radius]
    }
    pole(0,102,5,3,navy)
    for(let j=0;j<12;j++)for(let k=0;k<14;k++){
      const t=k/14,u=(k+1)/14
      b.rod(point(j,t),point(j+1,u),.4,silver,5)
      l.rod(point(j,t),point(j,u),.31,emit(j%2?pink:ice,2.1),5)
      if(k%3===0)m.rod(point(j,t),point(j+1,t),.22,emit(sky),5)
    }
    pole(92,100,12,24,silver)
    for(let i=0;i<3;i++){
      const y=100+i*4
      pole(y,y+3.5,24-i*3,22-i*3,0x356699)
      pole(y+3.5,y+4,24-i*3,24-i*3,emit(i===1?sky:gold,2.75),l)
      for(let j=0;j<48;j++){
        const a=tau*j/48,at=(v,r)=>[x+r*cos(a),v,z+r*sin(a)]
        l.rod(at(y,24-i*3),at(y+3.45,22-i*3),.15,emit(white,1.8),4)
      }
    }
    pole(112,123,17,5,stone)
    pole(122,144,4,2,emit(coral),l)
    pole(143,174,1.45,.32,emit(white),l)
    for(let k=0;k<7;k++)pole(121+k*4,121.58+k*4,6-k*.55,6-k*.55,emit(ice),m)
    pole(173.5,175.7,.8,.57,emit(coral,3),l)
  }

  // Districts sit on solid foundations with light bands close to the water.
  const clusters=Array.from({length:5},group)
  lots.forEach(({x,z,r:radius,h},i)=>{
    const batch=clusters[x<50?0:x<340?z<0?1:2:z<0?3:4]
    const {b,l,m}=batch
    const [a,b1]=palette(x,z)
    const ground=(y,Y,w,c,batch=b)=>batch.rod([x,y,z],[x,Y,z],w,c,40)
    ground(-4,2.7,radius,navy)
    ground(2.02,2.43,radius+.13,emit(a,1.93),l)
    ground(2.59,3.04,radius+.15,silver)
    const zones=[]
    function plot(dx,dz,w,d,height,type,tone,angle=0){
      const clearance=hypot(w+2,d+2)*.5
      if(hypot(dx,dz)+clearance>radius-1)return
      if(zones.some(([u,v,R])=>hypot(dx-u,dz-v)<clearance+R))return
      // Keep the sight lines from the starting straight and the two
      // promenades to both the observation deck and the wheel.
      if(i===5)height=min(height,21)
      if(i===6&&dx<13&&dz>-22)height=min(height,29)
      if(i===1&&dx>27&&dz<28)height=min(height,15+abs(dx)*.15)
      if(i===2)height=min(height,65)
      highRise(batch,x+dx,z+dz,w,d,ahead(x+dx,z+dz,height),angle,type,tone)
      zones.push([dx,dz,clearance])
    }
    if(i===6){
      beacon(batch,x,z)
      zones.push([0,0,24])
    }else if(i===12){
      for(const side of [-1,1])plot(side*28,0,29,29,h,2,ice,side<0?PI:0)
      b.box([x,h*.69,z],55,11,18,stone)
      for(let j=0;j<4;j++)m.box([x,h*.69-5+j*3.5,z],55,.84,18.91,emit(j%2?coral:gold))
    }else if(i===2){
      // Clear sight lines to the wheel from the canal.
      zones.push([28,47,51])
      plot(-24,-19,29,31,h,2,b1)
    }else{
      const w=min(radius*.77,26+r()*11)
      plot(0,0,w,w*.82,h,i%4,a,r()*.63)
    }
    for(let j=0;j<175;j++){
      const q=tau*r(),rho=radius*Math.sqrt(r())
      const w=13+17*r(),d=11+14*r()
      const height=h*(.25+.73*r())*(1-rho/radius*.44)
      plot(rho*cos(q),rho*sin(q),w,d,height,r()<.52?0:floor(4*r()),r()<.5?b1:a,q)
    }
  })
  clusters.forEach((c,i)=>flush(c,'District '+i))


  // Layered flowering crowns. Four clusters around the trunk make the
  // silhouette of each tree change with the viewing direction.
  const blossom=canvasMap('blossom',256,256,(ctx,r)=>{
    for(let j=0;j<1650;j++){
      const a=tau*r(),d=110*Math.sqrt(r())
      const x=128+d*cos(a),y=128+d*sin(a)
      const v=floor(66+r()*121+(205-y)*.33)
      ctx.fillStyle='rgb('+v+','+v+','+v+')'
      ctx.beginPath();ctx.ellipse(x,y,3+8*r(),3+6*r(),a,0,tau);ctx.fill()
    }
    ctx.fillStyle='#ffffff'
    for(let j=0;j<45;j++){
      const a=tau*r(),d=103*Math.sqrt(r())
      ctx.beginPath();ctx.arc(128+d*cos(a),128+d*sin(a),2+r()*3,0,tau);ctx.fill()
    }
  })
  const treeMat=basic(blossom),crowns=new Batch(true),gardener=rng(5421)
  treeMat.alphaTest=.44
  function tree(b,l,p,tone){
    const a=tau*gardener(),h=3.45+1.37*gardener()
    const f=frame(p,a)
    b.rod(p,f(0,h,0),.15,0x64536a,5,.086)
    b.rod(p,f(0,.62,0),1.2,0x405575,10,1.34)
    l.rod(f(0,.6,0),f(0,.69,0),1.33,emit(tone,1.16),10)
    for(let j=0;j<4;j++){
      const u=(j*tau/3)+a,w=1.26+.77*gardener()
      const q=f(j===3?0:1.48*cos(u),h+(j===3?1.22:gardener()*.7),j===3?0:1.48*sin(u))
      b.rod(f(0,h-1.8,0),q,.118,0x766078,5,.046)
      const tinting=mix(0x074957,tone,.17+gardener()*.53)
      for(let k=0;k<2;k++){
        const tr=frame(q,u+k*PI/2)
        quad(crowns,tr(-w,-w*.85,0),tr(w,-w*.85,0),tr(w,w,0),tr(-w,w,0),tinting,0,0,1,1)
      }
    }
  }

  // Riverside esplanades: dark wet stone, recessed running lights, brass
  // balustrades, bollards, urban lanterns, and retail kiosks behind the rail.
  const banks=Array.from({length:6},group)
  for(const [i,segment] of walls.entries()){
    const {x,z,angle:a,length:L,width:w,side}=segment
    const batch=banks[x<60?0:x<365?z<0?1:2:z<0?3:z>160?4:5]
    const {b,l,s,m,g}=batch
    const f=frame([x,0,z],a),e=w*.5
    const [accent,alt]=palette(x,z),tone=side<0?accent:alt
    const box=(batch,u,y,k,width,height,len,col)=>batch.box(f(side*u,y,k),width,height,len,col,a)
    box(b,0,-.32,0,w,5.1,L,0x2f3654)
    box(b,0,2.34,0,w+.28,.39,L,stone)
    box(b,e,1.36,0,.32,.81,L-.12,ink)
    box(m,e+.18,1.44,0,.12,.4,L-.16,emit(tone))
    box(l,e+.16,2.25,0,.05,.14,L-.18,emit(white,1.21))
    box(b,e-.3,3.4,0,.12,.11,L,0xa7adb9)
    box(l,-e+.19,2.73,0,.24,.18,L,emit(tone,1.2))
    for(let j=-L/2+1;j<L/2;j+=3.67)box(b,e-.3,2.94,j,.084,.91,.084,silver)
    const spacing=L/ceil(L/19)
    for(let k=-L/2+spacing*.5;k<L/2-1;k+=spacing){
      // Offset light arm and glowing diffuser.
      box(b,1.93,4.88,k,.14,4.86,.13,stone)
      box(b,2.49,7.23,k,1.48,.19,.37,silver)
      box(l,2.59,7.12,k,1.29,.16,.39,emit(white,3))
      box(l,1.93,4.5,k,.18,2.45,.18,emit(tone,1.57))
      box(b,e+.17,.71,k,.39,2.86,.98,ink)
      box(l,e+.18,1.97,k,.42,.18,1,emit(tone))
      if(r()<.46){
        const width=11.4
        box(b,-.82,4.48,k,3.93,4.11,width,navy)
        box(b,-.82,6.63,k,4.16,.28,width+.58,stone)
        box(l,-.82,6.79,k,4.17,.14,width+.61,emit(alt))
        const storefront=frame(f(side*1.174,0,k),a+side*PI/2)
        sign(s,storefront,floor(r()*8),0,5.61,0,width-.1,1.61)
        quad(g,storefront(-5.34,2.54,0),storefront(5.34,2.54,0),storefront(5.34,4.76,0),storefront(-5.34,4.76,0),emit(white),.12,.412,.22,.429)
      }else if(gardener()<.73){
        const color=gardener()<.5?0xff6fb9:0x3bd1ba
        for(const delta of [-3.7,3.7])tree(b,l,f(-side*.98,2.54,k+delta),color)
      }
    }
  }
  draw(crowns,treeMat,'Avenue gardens')
  banks.forEach((c,i)=>flush(c,'Waterfront '+i))

  // Tied arches span the canal. The lowest crossbeam clears the racing line
  // by over ten metres, with piers resting inside the promenade footprints.
  const spans=group()
  function bridge(x,z,angle,half,height,rise,col,other){
    const {b,l,m}=spans
    const f=frame([x,0,z],angle)
    const box=(B,u,y,v,w,h,d,c)=>B.box(f(u,y,v),w,h,d,c,angle)
    box(b,0,height,0,half*2+5,1.5,9,stone)
    for(let i=-8;i<=8;i++)box(b,i*half/9,height-.88,0,.71,.54,9.9,navy)
    for(const side of [-1,1]){
      const v=side*4.48
      box(b,side*half,height/2,0,3.56,height,10,silver)
      box(l,0,height-.54,v,2*half,.34,.26,emit(col,2.61))
      box(m,0,height+.46,v,2*half,.38,.24,emit(other))
      box(b,0,height+1,v,2*half,.48,.34,navy)
      const truss=(u,dy=0)=>f(u*half,height+rise*(1-u*u)+.3+dy,v*1.03)
      for(let i=-16;i<16;i++){
        const u=i/16,t=u+.0625
        b.rod(truss(u),truss(t),.61,stone,8)
        l.rod(truss(u,.54),truss(t,.54),.26,emit(other),6)
        if(i%2===0&&i!==-16){
          b.rod(truss(u),f(u*half,height+1,v),.091,silver,5)
          m.rod(truss(u),truss(u,-1.92),.128,emit(col),5)
        }
      }
    }
  }
  bridge(0,79,0,33,11.8,5.2,sky,pink)
  bridge(0,-134,0,33,14,19,gold,ice)
  bridge(690.5,-107.5,.356,35.8,13.2,24,pink,gold)

  // A wave of tilted illuminated ribs defines the long turn into the
  // south basin. Each foot is aligned with its own side of the canal.
  for(let j=0;j<9;j++){
    const z=152+8.82*j
    const left=397+max(0,199-z)*.27-max(0,z-199)*.415
    const right=473+max(0,226-z)*.091
    const arch=t=>[left+(right-left)*.5*(1-cos(PI*t)),3+sin(PI*t)*(19+5*cos(j*.62)),z+sin(PI*t)*4*sin(j*.61)]
    const accent=mix(blue,gold,.5+.5*cos(.73*j))
    for(let i=0;i<26;i++){
      const a=arch(i/26),b=arch((i+1)/26)
      spans.b.rod(a,b,.68,stone,6)
      for(const s of [-1,1]){
        const rim=([x,y,z])=>[x,y,z+.61*s]
        spans.m.rod(rim(a),rim(b),.25,emit(accent,2.52),6)
      }
      if(i%5===2){
        const [x,y,z1]=a
        spans.l.rod(a,[x,y-1.36,z1],.134,emit(white),4)
      }
    }
  }
  flush(spans,'Crossings')

  // Two concentric trusses, and hanging gondolas.
  // Each car is instance-translated, never tilted with the wheel.
  const hub=new T.Group(),wheel=new T.Group()
  hub.position.set(-89,52,-160)
  hub.rotation.y=.58
  scene.add(hub);hub.add(wheel)
  const steelwork=new Batch(),rotor=new Batch(),lights=new Batch(),rim=new Batch()
  const radius=43.5
  const point=(t,z,r=radius)=>[r*cos(t),r*sin(t),z]
  for(const side of [-1,1]){
    for(const h of [-1,1]){
      steelwork.rod([h*17,-50,side*8],[0,0,side*4],1.46,silver,8,.89)
      lights.rod([h*17,-50,side*8.87],[0,0,side*4.91],.33,emit(pink),6)
    }
    for(let j=0;j<120;j++){
      const u=tau*j/120,v=tau*(j+1)/120,z=side*2.2
      const col=mix(coral,sky,.5+.5*sin(3*u))
      rotor.rod(point(u,z),point(v,z),.54,emit(col,2.68),7)
      rotor.rod(point(u,z,radius-2.41),point(v,z,radius-2.41),.23,emit(ice,2.12),5)
      rotor.rod(point(u,z),point(v,z,radius-2.29),.096,tint(col,1.34),4)
      if(j%4===0){
        rim.rod(point(u,z*.3,3),point(u,z,radius-2.4),.125,emit(col,1.81),4)
        rotor.rod(point(u,z),point(u,-z),.21,emit(white),5)
      }
    }
  }
  steelwork.rod([0,0,-5],[0,0,5],3.65,navy,30)
  lights.rod([0,0,-5.32],[0,0,5.32],2.4,emit(gold),30)
  draw(steelwork,decor,'Wheel supports',hub)
  draw(lights,lamps,'Hub',hub)
  draw(rotor,lamps,'Wheel rim',wheel)
  draw(rim,running,'Wheel spokes',wheel)
  const pod=new Batch()
  pod.box([0,-1,0],3.55,2.85,3.54,0x132444)
  pod.box([0,-.72,0],3.6,1.33,3.61,emit(white,1.48))
  pod.box([0,.21,0],3.86,.32,3.83,emit(coral))
  pod.box([0,-2,0],3.79,.27,3.73,emit(sky))
  const source=pod.finish(hub,lamps,'Cab template',false)
  hub.remove(source)
  const cars=new T.InstancedMesh(source.geometry,lamps,30)
  cars.instanceMatrix.setUsage(T.DynamicDrawUsage)
  cars.frustumCulled=false
  hub.add(cars)
  const matrix=new T.Matrix4()
  function update(t){
    clock.value=t
    wheel.rotation.z=t*.058
    for(let i=0;i<30;i++){
      const a=i*tau/30+wheel.rotation.z
      cars.setMatrixAt(i,matrix.makeTranslation(radius*cos(a),radius*sin(a),0))
    }
    cars.instanceMatrix.needsUpdate=true
  }
  update(0)
  return update
}
