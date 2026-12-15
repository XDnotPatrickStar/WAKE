import assert from 'node:assert/strict'
import {rivals,crown,rivalGear,availableRival} from '../src/rivals.js'
import {career,events,profileKey,goods} from '../src/career.js'
import {styleOptions} from '../src/styleKit.js'
const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}
const initial=career(storage)
const old=initial.data
old.rev=12;old.cleared={bay:true,daily19999:true};old.owned.push('hull.19');old.garage={active:1,slots:[{},{number:62,hull:19,helmet:2},{}]}
values.set(profileKey,JSON.stringify(old))
let p=career(storage)
let serial=0
const result=(e,changes={})=>({ticket:'#'+serial++,event:e,name:e.name,map:e.map,mode:'race',ai:2,laps:3,meters:10904,hits:0,draftTime:28,peak:215,passed:73,elapsed:210,place:1,...changes})
assert.equal(events().length,8)
assert.equal(rivals.length,7)
assert.equal(new Set(rivals.map(e=>e.rivalId)).size,7)
assert.equal(new Set(rivalGear.map(e=>e.id)).size,18)
for(const item of rivalGear){
 assert.equal(styleOptions[item.key][item.index],item)
 assert.equal(goods.get(item.id),item)
 assert(!p.market.buy(item.id))
}
const last=rivals.at(-1)
assert(!availableRival(last,p.data))
assert.equal(p.settle(result(last)),null)
assert.equal(p.settle(result(rivals[0],{ai:1})),null)
assert(!p.settle(result(rivals[0],{place:2})).success)
assert.equal(p.data.stats.podiums,0)
for(const i of [4,2,3,0,1,5,6]){
 const e=rivals[i]
 assert.equal(e.ai,2)
 assert.equal(e.riders,2)
 assert.equal(e.laps,3)
 assert(availableRival(e,p.data))
 assert(crown.every(id=>!p.market.owns(id)))
 const r=result(e),replica={...r}
 const rec=p.settle(r)
 assert(rec.first&&rec.success)
 assert.deepEqual(rec.earned,e.final?[...e.rewards,...crown]:e.rewards)
 p=career(storage)
 assert.equal(p.settle(replica),null)
 assert.deepEqual(p.settle(result(e)).earned,[])
 assert(e.rewards.every(id=>p.market.owns(id)))
 assert.deepEqual(p.data.garage,old.garage)
 assert(p.data.cleared.bay&&p.data.cleared.daily19999)
}
assert.equal(p.data.owned.length,21)
assert.equal(new Set(p.data.owned).size,21)
assert.equal(p.data.cr,3000+p.data.stats.earned)
console.log('RIVALS PASSED',p.data.owned.length-3,'exclusive rewards, old slots and medals retained')
