import assert from 'node:assert/strict'
import {career,events,levelOf,goods,profileKey} from '../src/career.js'

const items=new Map([['wake.garage','legacy']])
let full=false
const store={getItem:k=>items.get(k)??null,setItem:(k,v)=>{
 if(full&&k===profileKey)throw Error('out of space')
 items.set(k,v)
}}
const c=career(store),d=career(store),m=c.market
assert.equal(c.data.cr,3000)
assert(!m.buy('trail.7'))
assert(!m.buy('suit.15'))
assert(!m.buy('__proto__'))
assert(!m.equip('trail.1'))
assert(m.buy('trail.1'))
assert(!m.buy('trail.1'))
assert(!d.market.buy('title.2'))
assert(d.market.buy('title.1'))
assert(m.save({n:2}))
assert.equal(m.balance(),0)
assert.equal(c.data.title,'title.1')
assert.equal(items.get('wake.garage'),'legacy')
let serial=0
function run(e,extra={}){
 return {ticket:'test'+serial++,event:e,name:e.name,map:e.map,mode:e.mode,laps:e.laps,ai:e.ai,
 elapsed:53,place:1,hits:1,passed:e.laps*24+1,trap:171,cupPlace:e.order?1:null,
 meters:2510,draftTime:10,peak:212,timeLabel:'53s',...extra}
}
const list=events(new Date(2026,11,15))
assert.equal(list.length,8)
assert.notEqual(events(new Date(2026,11,16))[2].id,list[2].id)
const intro=run(list[0])
assert.equal(c.settle({...intro,mode:'free'}),null)
full=true
assert.equal(c.settle(intro),null)
assert.equal(m.balance(),0)
assert.equal(c.data.stats.races,0)
full=false
const raceCopy={...intro}
const won=c.settle(intro)
assert.equal(won.rep,215)
assert.equal(levelOf(c.data.rep),2)
assert.equal(won.total,7000)
assert(won.first&&won.success)
assert.equal(c.settle(intro),won)
assert.equal(d.settle(raceCopy),null)
assert(!c.settle(run(list[0])).first)
assert(!c.settle(run(list[1],{elapsed:56})).success)
assert(!c.settle(run(list[3],{hits:0})).success)
assert(!c.settle(run(list[4],{trap:169.9})).success)
const idle=c.settle(run(list[5],{elapsed:30,place:8,passed:0}))
assert(!idle.completed&&!idle.rep&&!idle.total)
assert(!c.settle(run(list[6],{more:true})).success)
for(const e of list.slice(1)){
 const reward=c.settle(run(e))
 assert(reward.success&&reward.first)
 if(e.prize){
  assert(m.owns(e.prize)&&goods.get(e.prize).exclusive)
  assert.equal(m.source(e.prize),e.name)
 }
}
assert.equal(c.data.owned.length,10)
assert.equal(c.data.stats.earned,m.balance())
assert.equal(c.data.stats.spent,3000)
assert.deepEqual(career(store).data,c.data)
items.set(profileKey,'broken')
const broken=career(store)
assert(broken.fault)
assert(!broken.market.save({}))
assert.equal(items.get(profileKey),'broken')
console.log('CAREER PASSED',goods.size,'items',c.data.stats.races,'starts',c.data.rep,'REP')
