import assert from 'node:assert/strict'
import {parts,cleanTune,tuning,stock} from '../src/tuning.js'
import {boat,resetBoat,tickBoat,aiInput,hitGate,N,gates,setMap,setSwell,setRaceSeed} from '../src/sim.js'

const defaults={pump:0,nozzle:0,fins:0}
assert.deepEqual(cleanTune(null),defaults)
assert.deepEqual(cleanTune({pump:'1',nozzle:-1,fins:9,unknown:true}),defaults)
assert.deepEqual(cleanTune({pump:1,nozzle:2,fins:1.5}),{pump:1,nozzle:2,fins:0})
assert.deepEqual(tuning(defaults),stock)
assert.equal(stock.modified,false)

// Hold the water flat on Night City's opening straight to isolate the hull.
// All probes call the actual fixed-step physics, including the boost governor.
setMap(3)
setSwell(0)
const dt=.01
function probe(tune,steps,{speed=0,lateral=0,classic=false,...controls}={}){
 const b=boat(0,true,classic),boats=[b]
 if(tune)b.tune=tune
 Object.assign(b,{vx:lateral,vz:-speed,speed:Math.hypot(lateral,speed),throttle:speed?1:0})
 const input={throttle:1,turn:0,brake:0,slide:false,boost:false,...controls}
 let peak=0,emptyAt=0
 for(let i=1;i<=steps;i++){
  tickBoat(b,boats,input,dt,i*dt)
  assert.ok(Number.isFinite(b.x+b.y+b.z+b.speed+b.heading+b.roll))
  assert.ok(!b.crash,'collision on clear water at '+b.x+', '+b.z)
  if(!emptyAt&&b.lock>0)emptyAt=i*dt
  peak=Math.max(peak,b.speed)
 }
 return {speed:b.speed,peak,emptyAt,charge:b.charge,yaw:b.heading,slip:Math.abs(b.vx),x:b.x,z:b.z}
}
// A boat precisely centred under the start arch must not collide with the
// origin of a gate. This also guards the speed probes against false results.
const arch=probe(stock,100,{speed:42})
assert.equal(arch.x,gates[0].x)
assert.ok(arch.z<gates[0].z-3)

function measure(tune,classic){
 const speed=classic?28:42
 const launch=probe(tune,100,{classic})
 const high=probe(tune,600,{speed,classic})
 const boost=probe(tune,600,{speed,classic,boost:true})
 const corner=probe(tune,65,{speed,classic,turn:.72,slide:true})
 const mirror=probe(tune,65,{speed,classic,turn:-.72,slide:true})
 const grip=probe(tune,35,{speed,classic,lateral:7,slide:true})
 const normal=probe(tune,65,{speed,classic,turn:.72})
 assert.ok(corner.yaw>normal.yaw&&Math.abs(corner.yaw+mirror.yaw)<1e-8)
 if(classic){
  assert.equal(boost.emptyAt,0)
  assert.equal(boost.charge,1)
  assert.deepEqual(boost,probe(tune,600,{speed,classic}))
 }else{
  assert.ok(boost.peak>high.speed)
  assert.ok(boost.emptyAt>2&&boost.emptyAt<6)
  assert.equal(probe(tune,50,{speed,brake:1,boost:true}).charge,1)
 }
 return {launch:launch.speed*3.6,high:high.speed*3.6,peak:boost.peak*3.6,
  seconds:boost.emptyAt,angle:corner.yaw*180/Math.PI,slip:grip.slip}
}
const testCases=[]
for(const pump of parts.pump.keys())for(const nozzle of parts.nozzle.keys())for(const fins of parts.fins.keys()){
 const spec={pump,nozzle,fins},tune=tuning(spec)
 assert.equal(tune.modified,Boolean(pump||nozzle||fins))
 for(const free of [false,true]){
  const b=Object.assign(boat(0),{tune,passed:8,speed:30,vz:-30,charge:.25})
  resetBoat(b,free,3)
  assert.deepEqual(b.tune,tuning(spec))
  assert.equal(b.passed,8)
  assert.equal(b.speed,0)
  assert.equal(b.charge,free?1:.25)
 }
 testCases.push({spec,tune,jet:measure(tune,false),classic:measure(tune,true)})
}
assert.equal(testCases.length,216)
assert.equal(new Set(testCases.map(c=>JSON.stringify(c.tune))).size,216)
assert.deepEqual(measure(undefined,false),testCases[0].jet,'legacy hull without tune must equal stock')
assert.deepEqual(measure(undefined,true),testCases[0].classic)

// Change only one part at a time for every pairing of the other two.
for(const {spec} of testCases)for(const key of Object.keys(parts)){
 if(spec[key])continue
 const group=parts[key].map((_,index)=>testCases.find(c=>
  Object.keys(parts).every(k=>c.spec[k]===(k===key?index:spec[k]))))
 for(const engine of ['jet','classic']){
  const [base,a,b]=group.map(c=>c[engine])
  const name=JSON.stringify(spec)+' '+key+' '+engine
  if(key==='pump'){
   assert.ok(a.launch>base.launch&&base.launch>b.launch,name+' launch')
   assert.ok(a.high<base.high&&base.high<b.high,name+' high speed')
  }else if(key==='nozzle'){
   if(engine==='classic'){
    assert.deepEqual(a,base);assert.deepEqual(b,base)
   }else{
    assert.ok(a.peak>base.peak&&base.peak>b.peak,name+' boost peak')
    assert.ok(a.seconds<base.seconds&&base.seconds<b.seconds,name+' endurance')
    assert.equal(a.high,base.high);assert.equal(b.high,base.high)
   }
  }else{
   assert.ok(a.angle>base.angle&&base.angle>b.angle,name+' corner')
   assert.ok(a.slip<base.slip&&base.slip<b.slip,name+' grip')
   assert.ok(a.high<base.high&&base.high<b.high,name+' drag')
  }
 }
}
console.log('Jet mode, one part varied. Speeds in km/h at launch +1s, high +6s, boost peak. Empty time in s, turn in degrees, remaining lateral slip in m/s.')
console.table(testCases.filter(({spec})=>Object.values(spec).filter(Boolean).length<=1).map(({spec,jet})=>{
 const key=Object.keys(parts).find(k=>spec[k])
 const part=key?parts[key][spec[key]][0]:'原厂'
 return {part,...Object.fromEntries(Object.entries(jet).map(([k,x])=>[k,+x.toFixed(2)]))}
}))

// Repeat with swell and a fixed driver on the canyon. The player hull has
// no automatic reset, so progress must be earned through every gate.
setSwell(1)
setMap(4)
setRaceSeed(140)
const times=[]
for(const {tune,spec} of testCases){
 const b=Object.assign(boat(0),{tune}),boats=[b]
 let i=0
 for(;i<15000&&b.passed<=N;i++){
  tickBoat(b,boats,aiInput(b,boats,2),dt,3.13+i*dt)
  if(hitGate(b)){
   const g=gates[b.passed%N]
   if(Math.abs((b.x-g.x)*g.rx+(b.z-g.z)*g.rz)<g.w*.32&&b.speed>28)b.charge=Math.min(1,b.charge+.08)
   b.passed++
  }
 }
 assert.equal(b.passed,N+1,JSON.stringify(spec)+' stalled at gate '+b.passed)
 times.push(i*dt)
}
console.log('TUNING PASSED',times.length,'canyon laps in',Math.min(...times).toFixed(2),'–',Math.max(...times).toFixed(2),'s')
