import * as T from 'three'

// Small linear HDR pyramid for the night circuit. Extract highlights before
// downsampling so distant window rows and thin guide lights stay luminous.
export function createBloom(renderer){
 const extent=new T.Vector2()
 const fp=renderer.extensions.has('EXT_color_buffer_float')
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const vertexShader=`varying vec2 pos;
 void main(){pos=uv;gl_Position=vec4(position.xy,0.,1.);}`
 const uniform={frame:{value:null},image:{value:null},stepUV:{value:new T.Vector2()},knee:{value:fp?.69:.51},tier:{value:0}}
 function program(source){
  return new T.ShaderMaterial({uniforms:uniform,vertexShader,fragmentShader:`
   varying vec2 pos;
   uniform sampler2D frame,image;
   uniform vec2 stepUV;
   uniform float knee,tier;
   float peak(vec3 c){return max(c.g,max(c.r,c.b));}
   `+source,depthTest:false,depthWrite:false,toneMapped:false})
 }
 const extract=program(`
  vec3 glow(vec2 uv){
   vec3 c=min(texture2D(image,uv).rgb,vec3(6.));
   float m=peak(c);
   return c*smoothstep(knee*.54,knee*1.66,m)*(.44+.56*smoothstep(.1,.63,m-min(c.g,min(c.r,c.b))));
  }
  void main(){
   vec2 d=stepUV*.5;
   vec3 c=glow(pos-d)+glow(pos+d)+glow(pos+vec2(d.x,-d.y))+glow(pos+vec2(-d.x,d.y));
   gl_FragColor=vec4(c*.25,1.);
  }`)
 const down=program(`
  void main(){
   vec2 d=stepUV;
   vec3 c=texture2D(image,pos).rgb*4.+texture2D(image,pos-d).rgb+texture2D(image,pos+d).rgb+
          texture2D(image,pos+vec2(d.x,-d.y)).rgb+texture2D(image,pos+vec2(-d.x,d.y)).rgb;
   gl_FragColor=vec4(c*.125,1.);
  }`)
 // Reuse the previous render targets as additive upsample destinations.
 const up=program(`
  void main(){
   vec2 d=stepUV*.68;
   vec3 c=texture2D(image,pos+vec2(-d.x,-d.y)).rgb+texture2D(image,pos+d).rgb+
          texture2D(image,pos+vec2(d.x,-d.y)).rgb+texture2D(image,pos+vec2(-d.x,d.y)).rgb;
   gl_FragColor=vec4(c*.21,1.);
  }`)
 up.transparent=true
 up.blending=T.AdditiveBlending
 const composite=program(`
  void main(){
   vec2 dx=vec2(stepUV.x,0.),dy=vec2(0.,stepUV.y);
   vec3 a=texture2D(frame,pos).rgb;
   vec3 l=texture2D(frame,pos-dx).rgb,r=texture2D(frame,pos+dx).rgb;
   vec3 t=texture2D(frame,pos-dy).rgb,b=texture2D(frame,pos+dy).rgb;
   float gx=abs(peak(r)-peak(l)),gy=abs(peak(b)-peak(t));
   vec3 smoothEdge=mix(l+r,t+b,gx/(gx+gy+.0001))*.5;
   vec3 scene=mix(a,smoothEdge,smoothstep(.065,.59,gx+gy)*.35);
   vec3 bloom=texture2D(image,pos).rgb;
   vec3 color=scene+bloom*tier;
   vec3 hot=max(vec3(0.),color-.77);
   color=min(color,vec3(.77))+.23*hot/(hot+.23);
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
  }`)
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),down)
 plane.frustumCulled=false
 const buffers=[]
 function allocate(w,h,depthBuffer){
  return new T.WebGLRenderTarget(w,h,{type:fp?T.HalfFloatType:T.UnsignedByteType,depthBuffer})
 }
 function pass(material,source,target){
  plane.material=material
  uniform.image.value=source.texture
  uniform.stepUV.value.set(1/source.width,1/source.height)
  renderer.setRenderTarget(target)
  renderer.render(plane,camera)
 }
 function render(scene,view,quality){
  renderer.getDrawingBufferSize(extent)
  const levels=quality===0?4:5
  for(let i=0;i<=levels;i++){
   const w=Math.max(1,extent.x>>i),h=Math.max(1,extent.y>>i)
   if(!buffers[i])buffers[i]=allocate(w,h,i===0)
   else buffers[i].setSize(w,h)
  }
  renderer.setRenderTarget(buffers[0])
  renderer.render(scene,view)
  for(let i=1;i<=levels;i++)pass(i===1?extract:down,buffers[i-1],buffers[i])
  renderer.autoClear=false
  for(let i=levels;i>=3;i--)pass(up,buffers[i],buffers[i-1])
  renderer.autoClear=true
  uniform.frame.value=buffers[0].texture
  uniform.tier.value=fp?.39:.55
  pass(composite,buffers[2],null)
 }
 function release(){
  uniform.frame.value=uniform.image.value=null
  for(const b of buffers)b.dispose()
  buffers.length=0
 }
 return {render,release}
}
