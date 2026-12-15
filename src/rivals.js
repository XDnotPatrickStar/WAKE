// The order in this table also fixes the new equipment slots in saved garages.
const roster=[
 [2,'RIO','86','极速边界',0,'#c5f51e','#498016','#13eff3',6000,{}],
 [5,'LEE','19','双环博弈',1,'#ffc502','#e3670c','#00e8c9',6500,{sunset:true}],
 [3,'NOVA','24','熔岩之怒',2,'#ea305e','#9e0d53','#ffcd62',7000,{sunset:true}],
 [7,'SKYE','63','霓虹追逐',3,'#e9f7ff','#2e3d7b','#ff4874',7500,{rain:true}],
 [4,'INDY','55','峡谷刀锋',4,'#9754ff','#401799','#29f3cc',8000,{}],
 [6,'AZUL','12','风暴之眼',5,'#17eeae','#08425c','#ffbb44',8500,{rain:true}],
 [1,'KAI','31','云端之巅',7,'#00c8e6','#115bc7','#dfef39',12000,{sunset:true,final:true}]
]
export const rivalGear=[]
function gear(key,index,name,color,shadow,accent,trim='#f5fbff',end){
 const id=key+'.'+index
 rivalGear.push({id,key,index,name,color,shadow,accent,trim,end,price:0,exclusive:true,roughness:.19,metalness:.34})
 return id
}
export const rivals=roster.map(([rivalId,driver,num,name,map,color,shadow,accent,bonus,extra],i)=>({
 id:'duel'+rivalId,rivalId,driver,num,name,map,color,accent,bonus,...extra,
 en:'RIVAL  /  '+driver,mode:'race',laps:3,riders:2,level:1,ai:2,
 goal:'击败 '+driver,test:r=>r.place===1,
 rewards:[gear('hull',20+i,driver+' · '+name,color,shadow,accent),gear('helmet',16+i,driver+' · 签名盔',color,shadow,accent)]
}))
const regalia=['#151d2b','#080e1e','#efba58','#fff2bd']
export const crown=[
 gear('hull',27,'无冕之王 · 黑曜',...regalia,'#c09342'),
 gear('helmet',23,'无冕之王 · 王冠',...regalia),
 gear('suit',16,'无冕之王 · 战袍',...regalia),
 gear('visor',14,'无冕之王 · 琥珀','#ffc24b','#26242d','#ffd098','#fffce0','#8e5217')
]
export const clearedRivals=data=>rivals.filter(e=>data.cleared[e.id]).length
export const availableRival=(e,data)=>!e.final||rivals.every(other=>other.final||data.cleared[other.id])
