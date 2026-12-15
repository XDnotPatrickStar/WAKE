// Volcanic islands replace the corresponding discs in the generic island generator.
// Keep the coastline on the contact circle and leave both race arches unobstructed.
import * as T from 'three'

const {PI,sin,cos,floor,abs,min,max,sqrt}=Math, tau=2*PI
const sat=x=>max(0,min(1,x))
function ramp(a,b,v){
  const u=sat((v-a)/(b-a))
  return u*u*(3-2*u)
}
// Index, height, channels, rotation, strength of eruption. Smaller satellite
// vents have asymmetric shelves and mostly effusive, rather than explosive, flow.
const vents=[
  [0,94,9,.035,1],
  [2,78,5,.21,.56],
  [5,54,4,-.17,.22],
  [7,66,4,-.21,.31],
  [9,36,3,.36,.06],
  [14,86,4,-.54,.48],
  [15,54,4,-.08,.19],
  [20,34,3,.38,.09]
]
export const lavaLots=new Set(vents.map(v=>v[0]))

// Pack warped rock grain, a cellular edge mask and broader turbulence into
// one seamless lookup. The pixels are shared between map visits.
let cooled
function crust(noise){
  const data=new Uint8Array(256*256*4)
  for(let j=0;j<256;j++)for(let i=0;i<256;i++){
    const fbm=f=>noise(i*f/256,j*f/256,f-1)
    const x=i/16+fbm(32)*.33,y=j/16+fbm(64)*.18
    let a=10,b=10
    for(let v=floor(y)-1;v<=floor(y)+1;v++)for(let u=floor(x)-1;u<=floor(x)+1;u++){
      const dx=x-u-noise(u,v,15),dy=y-v-noise(3*v,5*u,15)
      const f=dx*dx+dy*dy
      if(f<a){b=a;a=f}else if(f<b)b=f
    }
    const k=4*(i+j*256)
    data[k]=255*(.4*fbm(16)+.29*fbm(32)+.16*fbm(64)+.15*fbm(128))
    data[k+1]=255*min(1,(sqrt(b)-sqrt(a))*1.83)
    data[k+2]=255*(.65*fbm(4)+.35*fbm(8))
    data[k+3]=255
  }
  return data
}

function magma(clock,noise){
  const tile=new T.DataTexture(cooled??=crust(noise),256,256)
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.minFilter=T.LinearMipmapLinearFilter
  tile.magFilter=T.LinearFilter
  tile.generateMipmaps=true
  tile.needsUpdate=true
  const land=new T.MeshLambertMaterial({vertexColors:true})
  land.addEventListener('dispose',()=>tile.dispose())
  land.onBeforeCompile=s=>{
    s.uniforms.crust={value:tile}
    s.uniforms.clock=clock
    const decl='varying vec3 rock; varying vec2 flow;\n'
    s.vertexShader=decl+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrock=position;flow=uv;')
    s.fragmentShader=decl+'uniform highp sampler2D crust; uniform float clock;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      // Fixed vertical column joints and fractured shelves. The river coordinate
      // is an unwrapped polar field, so it crosses the cone seam without a jump.
      vec2 st=vec2(rock.x*.79+rock.z*.66,rock.y+.25*rock.z);
      vec3 slab=texture2D(crust,st*vec2(.021,.009)).rgb;
      vec3 grit=texture2D(crust,rock.xz*.113+rock.y*vec2(.045,.12)).rgb;
      vec3 strata=texture2D(crust,st*.061+.026*slab.rb).rgb;
      vec3 chips=texture2D(crust,st*.32+.17*strata.rb).rgb;
      float joint=1.-smoothstep(.014,.133,slab.g);
      float stripe=sin(rock.y*1.72+slab.b*4.2+strata.r*2.4);
      float relief=slab.r+grit.r*.47+strata.b*.52-.97-.27*joint+.062*stripe;
      float detail=.27*(chips.r-.5)-.088*(1.-smoothstep(.02,.21,chips.g));
      float crack=1.-smoothstep(.0,.11,strata.g);
      relief+=detail-.16*crack;
      diffuseColor.rgb*=max(.1,.94+relief*1.71);
      diffuseColor.rgb*=mix(vec3(.64,.72,.91),vec3(1.1,.98,.77),slab.b);
      float d=abs(fract(flow.x+.5)-.5);
      float rim=1.-smoothstep(-.3,.9,flow.y);
      float edge=d-.058-.068*slab.b-.064*(strata.r-.5)-.021*(grit.r-.5)-rim;
      float aa=clamp(fwidth(flow.x)*.52,.004,.024);
      float lava=1.-smoothstep(-aa,aa,edge);
      float glow=exp(-12.*max(0.,edge));
      totalEmissiveRadiance+=vec3(.71,.043,.003)*glow*max(.09,.4+relief);
      totalEmissiveRadiance+=vec3(1.2,.044,.003)*smoothstep(.27,.6,glow)*joint;
      float vein=crack*smoothstep(.35,.57,slab.r)*smoothstep(.08,.55,glow);
      totalEmissiveRadiance+=vec3(1.21,.06,.001)*vein;

      // Cooled plates move with the flow. Finer orange filaments shear past
      // them, and solidify at the channel margins.
      vec2 river=vec2(flow.x*4.,flow.y*.031);
      vec3 swirl=texture2D(crust,river*vec2(.25,.41)-vec2(0.,clock*.041)).rgb;
      vec3 raft=texture2D(crust,river+.083*swirl.rb-vec2(0.,clock*.069)).rgb;
      vec3 rill=texture2D(crust,river*vec2(2.,.83)+.038*raft.rb-vec2(0.,clock*.111)).rgb;
      float cracks=1.-smoothstep(.015,.26,raft.g);
      float heat=clamp((swirl.b-.29)*1.42+raft.r*.61+.84*(rill.r-.5)+cracks*.51
        -.55*smoothstep(-.069,.028,edge)+rim*.18,0.,1.);
      vec3 coal=vec3(.082,.012,.009)*(.36+grit.b);
      vec3 melt=mix(coal,vec3(1.38,.026,.002),smoothstep(.16,.42,heat));
      melt=mix(melt,vec3(2.6,.31,.006),smoothstep(.4,.72,heat));
      melt=mix(melt,vec3(4.,1.43,.19),smoothstep(.69,1.,heat));
      diffuseColor.rgb*=1.-.98*lava;
      totalEmissiveRadiance=mix(totalEmissiveRadiance,melt,lava);
      float bump=mix(relief*.38+detail*.11,.12*(1.-heat),lava);
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 u=cross(dy,normal),v=cross(normal,dx);
      float jacob=dot(dx,u);
      vec3 grad=dFdx(bump)*u+dFdy(bump)*v;
      normal=normalize(normal-sign(jacob)*grad/max(.0001,abs(jacob)));
    `).replace('#include <fog_fragment>',`
      #ifdef USE_FOG
      float fogAmount=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogAmount*(1.-.69*glow*(1.-smoothstep(.59,.98,fogAmount))));
      #endif
    `)
  }
  return land
}

export function buildCaldera(scene,islands,docks,{Batch,rng,noise,tint,mix,rock,mats,canvasMap}){
  const rnd=rng(511228)
  const clock={value:0}
  const land=magma(clock,noise)
  const basalt=new Batch(),plumes=[],spray=[]
  // Hexagonal basalt breaks into uneven steps. A narrow bevel catches the sun.
  function prism(x,z,r,h,tilt,hot){
    const col=mix(0x292532,0x5a5060,rnd()*.74)
    const a=rnd()*.34
    for(let i=0;i<6;i++){
      const point=(j,y,w)=>[x+w*cos(a+tau*j/6)+tilt*y,y,z+w*sin(a+tau*j/6)]
      const side=tint(col,.63+rnd()*.54)
      if(hot){side[0]+=.12*hot;side[1]+=.017*hot}
      const la=point(i,h,r*.85),lb=point(i+1,h,r*.85),k=h-r*.24
      const p=point(i,k,r),q=point(i+1,k,r)
      basalt.face(point(i+1,-3,r),point(i,-3,r),p,q,side)
      basalt.face(q,p,la,lb,tint(side,1.53))
      basalt.face([x+h*tilt,h,z],lb,la,null,tint(side,1.26))
    }
  }
  function cliffs(o,angle,sz,hot=false){
    const count=5+floor(6*rnd()),dx=cos(angle),dz=sin(angle)
    const width=sz*(.78+.43*rnd()),skew=(rnd()-.5)*.27
    for(let j=0;j<3;j++)for(let i=0;i<count;i++){
      const u=(i-count*.5+j*.45)*width*1.49
      const ratio=Math.abs(u/o.r)
      if(ratio>.7)continue
      const high=(.32+.68*sin(PI*(i+.5)/count))*(.64+rnd()*.55)
      const h=(2.2+j*(1.35+sz*.57))*sz*high
      const r=sz*(.93+.17*rnd()),v=sqrt(o.r*o.r-u*u)-sz*(1.24+j*1.35)-abs(skew*h)
      prism(o.x+dx*v-dz*u,o.z+dz*v+dx*u,r,h,skew,hot?high*.6:0)
    }
  }
  for(const [id,H,N,phase,power] of vents){
    const o=islands[id],{x,z,r}=o
    const b=new Batch(true)
    const n=N*(id===0?40:32),m=id===0?96:54
    const crown=id===0?.11:.17
    const bend=N===3?.46:N===4?.78:1
    const twist=(a,d)=>N*(a-phase)/tau+bend*(.13*sin(9*d+sin(a*3+phase*6))
      +.042*sin(31*d+sin(7*a))+.12*cos(3*a+phase))
    const crater=H*(1-.18*power)
    for(let j=0;j<=m;j++){
      const d=j/m
      const lip=ramp(.03,crown,d),shore=ramp(.985,.9,d)
      const y0=H*(1-.13*(1-lip))
      const progress=sat((d-crown)/(1-crown))
      const steps=(.75-.12*power)*progress+.14*ramp(.06,.34,progress)
        +(.11+.12*power)*ramp(.74,.94,progress)
      for(let i=0;i<=n;i++){
        const a=tau*i/n,u=d*cos(a),v=d*sin(a)
        const px=x+r*u,pz=z+r*v
        const field=(f)=>noise(px*f,pz*f)-.5
        const path=twist(a,d),side=abs(path-Math.round(path))
        const rockiness=ramp(.043,.167,side)
        const folds=sin(19*a+d*7)+.46*sin(52*a+d*2.3)+.34*sin(11*d+7*a)
        let shape=folds*.039+.131*field(.112)+.053*field(.67)
        shape+=.21*field(.026)+.035*cos(4*a-phase*19)
        shape*=.21+.79*rockiness
        const height=y0*(1-steps)+(shape+(rockiness-.72)*.068)*H*lip
        const py=height*shore-3.7*ramp(.961,1,d)
        let col=mix(0x29232e,0x695453,sat(.41+shape*1.8+.55*field(.4)))
        col=tint(col,(.61+.39*rockiness)*(.69+.47*rnd())*(.7+.3*lip))
        const k=b.push([px,py,pz],col,path,(d-crown)*r*.54+steps*H*.56-.42*(1-lip)*H)
        if(i&&j){
          if(j>1)b.i.push(k-n-2,k-n-1,k)
          b.i.push(k-n-2,k,k-1)
        }
      }
    }
    b.finish(scene,land,'Caldera · fissure '+id)
    // Break up the lower slopes with irregular rafts of angular scoria. Use the
    // sampled cone itself as the placement surface, and keep channels clear.
    const debris=rng(7701+id)
    const first=basalt.c.length
    for(let j=0;j<r*1.38;j++){
      const a=floor(debris()*n),d=floor(m*(.39+.53*debris()))
      const key=d*(n+1)+a,u=b.t[key*2]
      if(abs(u-Math.round(u))<.154)continue
      const size=.63+min(3.32,r*.038)*debris()**2
      const p=b.v.slice(3*key,3*key+3)
      const angle=tau*a/n
      p[0]-=.36*size*cos(angle);p[2]-=.36*size*sin(angle);p[1]-=.43*size
      rock(basalt,p,size,size*(.77+debris()),size*.83,-angle,debris)
      if(size>1.84)rock(basalt,[p[0]+.43*size*cos(angle),p[1]-.7*size,p[2]+.43*size*sin(angle)],
        size*.65,size*.81,size*.72,-angle,debris)
    }
    for(let j=first;j<basalt.c.length;j+=3){
      basalt.c[j]*=.36;basalt.c[j+1]*=.27;basalt.c[j+2]*=.34
    }
    // Find intersections with the coast on the same winding field as the mesh.
    for(let k=0;k<N;k++){
      let low=phase+tau*(k-.5)/N,high=low+tau/N
      for(let i=0;i<11;i++){
        const mid=(low+high)*.5
        if(twist(mid,.948)<k)low=mid
        else high=mid
      }
      const a=(low+high)*.5
      const dx=cos(a),dz=sin(a)
      const u=x+dx*r*1.006,v=z+dz*r*1.006
      plumes.push([u,.78,v,1+r*.004])
      spray.push([u,.38,v,.83])
      cliffs(o,a+(k%2?1:-1)*tau/N*.39,min(2.8,r*.042),true)
    }
    plumes.push([x,crater,z,-power])
    spray.push([x,H*.954,z,-power])
  }
  for(let i=1;i<27;i++){
    if(lavaLots.has(i))continue
    const o=islands[i]
    const n=o.r<25?1:3
    for(let j=0;j<n;j++){
      const a=Math.atan2(42-o.z,193-o.x)+(j===0?0:j===1?-1.9:1.9)
      cliffs(o,a,min(2.8,o.r*.077))
    }
  }
  basalt.finish(scene,mats.land,'Caldera · basalt causeways')
  eruption(scene,clock,plumes,spray,rnd,noise,canvasMap)
  return t=>{clock.value=t}
}

// Two instanced draws for all eight eruptions and their steam vents. The GPU
// derives billboards from the active view (including the sea reflection). No
// per-frame buffers, allocations or light rebuilds when an eruption surges.
function eruption(scene,clock,plumes,spray,rnd,noise,canvasMap){
  const ash=canvasMap('caldera-ash',256,256,c=>{
    const data=c.createImageData(256,256)
    for(let j=0;j<256;j++)for(let i=0;i<256;i++){
      const x=i/128-1,y=j/128-1
      const k=4*(i+256*j)
      const f=(u,v)=>.51*noise(3*u,3*v)+.26*noise(7*u,7*v)+.14*noise(17*u,17*v)+.09*noise(39*u,39*v)
      const n=f(x+10,y+30),d=Math.hypot(x,y)
      const a=ramp(.85,.42,d+.8*(n-.47))*ramp(1,.73,d)
      const light=sat(.67+n-.55-.3*y-.29*x)
      data.data[k]=data.data[k+1]=data.data[k+2]=255*light
      data.data[k+3]=255*a
    }
    c.putImageData(data,0,0)
  })
  for(const smoke of [true,false]){
    const pos=[],seed=[]
    for(const source of smoke?plumes:spray){
      const power=-source[3],summit=power>0
      const count=summit?floor(smoke?14+18*power:64+300*power):smoke?4:10
      for(let i=0;i<count;i++){
        pos.push(...source)
        seed.push(i/count,rnd(),rnd(),rnd())
      }
    }
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
    g.setIndex([0,1,2,0,2,3])
    g.setAttribute('source',new T.InstancedBufferAttribute(new Float32Array(pos),4))
    g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seed),4))
    g.instanceCount=pos.length/4
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      defines:smoke?{PLUME:1}:{},
      uniforms:T.UniformsUtils.merge([T.UniformsLib.fog]),fog:true,
      vertexShader:`
        attribute vec4 source,seed;
        varying vec2 coord;
        varying vec4 tint;
        uniform float clock;
        #include <fog_pars_vertex>
        void main(){
          vec3 p=source.xyz;
          bool isAsh=source.w<0.;
          float power=abs(source.w);
          float a=6.283185*seed.z;
          vec2 dir=vec2(cos(a),sin(a));
          vec2 xy=position.xy;
          float burst=smoothstep(.56,.99,sin(clock*.84+source.z*.04));
          #ifdef PLUME
            float age=fract(seed.x+clock*(isAsh?.079:.42)*(.72+.48*seed.w));
            float size;
            if(isAsh){
              float w=.23+.77*power;
              p.y+=age*126.*w;
              p.xz+=dir*w*(6.+age*16.)+vec2(81.,17.)*age*age*w;
              size=(31.+age*64.)*w*(.78+.5*seed.y);
              vec3 grey=mix(vec3(.12,.087,.102),vec3(.26,.207,.205),age);
              float heat=(1.-smoothstep(.12,.4,age))*(.81+.19*burst);
              tint=vec4(mix(grey,vec3(2.,.167,.008),heat),
                 .86*smoothstep(0.,.14,age)*(1.-smoothstep(.36,1.,age)));
            }else{
              p.y+=age*13.*power;
              p.xz+=dir*(1.+age*3.4)+vec2(2.8,1.6)*age*age;
              size=(4.5+age*12.)*power;
              tint=vec4(mix(vec3(1.,.43,.16),vec3(.92,.98,1.),smoothstep(0.,.39,age)),
                        .46*sin(age*3.14159));
            }
            float rot=a*.48+age;
            coord=xy;
            xy=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*xy*size;
          #else
            // Ballistic arcs for incandescent ejecta and shorter ocean-entry
            // sparks. Velocity in camera space orients the streak to its path.
            float rate=(.46+seed.w*.25)*(isAsh?.51:2.4);
            float age=fract(seed.x+clock*rate);
            burst=smoothstep(.56,.99,sin((clock-age/rate)*.84+source.z*.04));
            float k=.24+.76*power;
            float height=isAsh?(26.+33.*seed.w+burst*21.)*k:2.+4.*seed.w;
            float span=isAsh?k*(18.+(40.+burst*17.)*seed.y):7.;
            p.xz+=dir*(isAsh?7.*k:1.)+dir*span*age;
            p.y+=height*4.*age*(1.-age)-(isAsh?4.+span*.96:2.)*age;
            vec3 vel=vec3(span*dir.x,height*(4.-8.*age)-(isAsh?4.+span*.96:2.),span*dir.y);
            vec2 along=normalize((modelViewMatrix*vec4(vel,0.)).xy+vec2(.0001));
            float scale=isAsh?(1.4+5.*pow(seed.y,3.))*k:1.05;
            coord=xy;
            xy=mat2(along.x,along.y,-along.y,along.x)*(xy*vec2(2.6,1.))*scale;
            tint=vec4(mix(vec3(2.6,.57,.023),vec3(1.68,.035,.002),age),
              (.83+.17*burst)*(1.-smoothstep(.48,.89,age)));
          #endif
          vec4 mvPosition=modelViewMatrix*vec4(p,1.);
          mvPosition.xy+=xy;
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader:`
        varying vec2 coord;
        varying vec4 tint;
        uniform sampler2D ashes;
        #include <fog_pars_fragment>
        void main(){
          #ifdef PLUME
            vec4 tex=texture2D(ashes,coord+.5);
            gl_FragColor=vec4(tint.rgb*(.58+.69*tex.r),tint.a*tex.a);
          #else
            float r=length(coord);
            float alpha=.49*exp(-8.*r)+.94*(1.-smoothstep(.06,.123,r));
            gl_FragColor=vec4(tint.rgb,tint.a*alpha);
          #endif
          #include <colorspace_fragment>
          #ifdef USE_FOG
            float d=fogDensity*vFogDepth;
            #ifdef PLUME
              gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-d*d));
            #else
              gl_FragColor.a*=exp(-d*d*.63);
            #endif
          #endif
        }
      `
    })
    mat.uniforms.clock=clock
    if(smoke){
      mat.uniforms.ashes={value:ash}
      mat.addEventListener('dispose',()=>ash.dispose())
    }
    const cloud=new T.Mesh(g,mat)
    cloud.frustumCulled=false
    cloud.renderOrder=smoke?1:2
    cloud.name=smoke?'Caldera · plumes':'Caldera · ejecta'
    scene.add(cloud)
  }
}
