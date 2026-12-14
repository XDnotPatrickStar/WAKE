import {catalog} from './catalog.js'
// Response curves are relative to the homologated stock engine.
// Pump loading trades launch torque for flow at speed. A narrower outlet
// trades peak boost for duration, while fins increase grip and wetted drag.
export const parts={
 pump:[
  ['原厂叶轮','扭矩与尾速均衡，适合第一次试跑。'],
  ['低螺距','起步推力提高 23%，高速段推力降低 8%。适合频繁出弯。'],
  ['高螺距','高速段推力提高 14%，起步推力降低 16%。适合长直道。']
 ],
 nozzle:[
  ['标准喷口','冲刺推力和能量消耗均为原厂设定。'],
  ['脉冲喷口','冲刺更猛，能量消耗增加 28%。出弯后短按更有效。'],
  ['续航喷口','冲刺推力降低 19%，能量消耗降低 26%。适合持续加速。']
 ],
 fins:[
  ['标准侧翼','保持原厂的抓水力度和转向速度。'],
  ['深水翼','横向抓地提高 23%，转向更快，直线水阻略增。'],
  ['浅水翼','水阻降低，横向抓地降低 18%，侧滑时留足出弯空间。']
 ]
}
for(const {key,name,info} of catalog)parts[key]?.push([name,info])
export function cleanTune(tune){
 return Object.fromEntries(Object.keys(parts).map(k=>[k,Number.isInteger(tune?.[k])&&tune[k]>=0&&tune[k]<parts[k].length?tune[k]:0]))
}
export function tuning(tune){
 const {pump,nozzle,fins}=cleanTune(tune)
 return {
  modified:!!(pump||nozzle||fins),
  torque:[1,1.23,.84,1.12,.91,1.31][pump],power:[1,.92,1.14,.97,1.08,.87][pump],
  jet:[1,1.24,.81,.92,1.14,.73][nozzle],burn:[1,1.28,.74,.86,1.17,.66][nozzle],cap:[63,68,61,62,66,60][nozzle],
  grip:[1,1.23,.82,1.12,.89,1.28][fins],yaw:[1,1.11,.975,1.06,.98,1.17][fins],drag:[1,1.052,.937,1.024,.96,1.09][fins]
 }
}
export const stock=tuning()
