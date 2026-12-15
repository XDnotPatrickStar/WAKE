import {rivalGear} from './rivals.js'
import {catalog} from './catalog.js'
// These indices are part of saved games. Keep the original RX-3 first in
// each list, and append new parts to preserve earlier selections.
const swatches = rows => rows.map(([name,color,shadow,accent,trim]) =>
  ({ name, color, shadow, accent, trim }))

const fire = ['#ff4912','#c61b09','#ffdc52','#f9fcff']
export const styleOptions = {
  helmet: swatches([
    ['赤焰',...fire],
    ['逆光','#f5faff','#444e5a','#ff2c51','#161c2e'],
    ['冰川','#00d4ed','#0c448f','#daff44','#132243'],
    ['日蚀','#25283b','#090c17','#fba63a','#ffce52'],
    ['荧光','#c7f928','#528919','#ff4076','#162536'],
    ['暮樱','#ff498a','#891457','#51f3ff','#f8e4ff']
  ]),
  visor: swatches([
    ['海蓝','#1886a3'], ['琥珀','#ffa72c'], ['紫晶','#a069ff'],
    ['翡翠','#00e3a7'], ['烟灰','#333949'], ['玫红','#ff3368']
  ]),
  suit: swatches([
    ['红线',...fire],
    ['深潜','#125cdc','#061e4f','#4ffff4','#b8e9ff'],
    ['极地','#eaf6ff','#314562','#ff5228','#273651'],
    ['黑金','#272b37','#050818','#fc940e','#ffda61'],
    ['青柠','#beea1f','#436723','#05ffc8','#121f2b'],
    ['极光','#923eff','#322174','#ff55a0','#8afdef']
  ]),
  hull: swatches([
    ['熔橙',...fire],
    ['冰蓝','#05cdf4','#0050ac','#c3ff30','#eeffff'],
    ['薄荷','#06ebaf','#046577','#ffe546','#d1fff2'],
    ['明黄','#ffbd16','#d85e09','#0cfff4','#fffde6'],
    ['莓红','#ff215e','#930b3d','#ffb83c','#fff6ee'],
    ['幻紫','#8938f9','#46129f','#36f8ff','#f7f4ff'],
    ['珍珠白','#f7fbff','#a1b7cf','#ff3a30','#27354b'],
    ['石墨黑','#282e3e','#0e1321','#eeff3a','#b9c9d7']
  ]),
  decal: swatches([
    ['厂队','#f5f9ff'], ['闪切','#ffdb39'], ['方格旗','#b0c2ce'], ['素色','#383f50']
  ]),
  kit: swatches([
    ['原厂','#d7e2eb'], ['双鳍','#46ffe3'], ['远征','#ffb63e'], ['竞速尾翼','#ff3262']
  ])
}

for(const item of [...catalog,...rivalGear])styleOptions[item.key]?.push(item)
export function cleanStyle(raw) {
  const next = {}
  for (const [key, choices] of Object.entries(styleOptions)) {
    const value = raw?.[key]
    next[key] = Number.isInteger(value) && value >= 0 && value < choices.length ? value : 0
  }
  const n = raw?.number
  next.number = Number.isInteger(n) && n >= 0 && n < 100 ? n : 7
  return next
}
