import * as THREE from 'three';
import {styleOptions, cleanStyle} from './styleKit.js';
import {parts,cleanTune} from './tuning.js';

// All liveries share a single small decal sheet. Plain surfaces sample its
// unprinted margin, so the vehicle, rider and type can be drawn in one call.
const numbers = ['07', '31', '86', '24', '55', '19', '12', '63'];
const liveries = [
  [0xff4912, 0xc61b09, 0xffdc52],
  [0x00c8e6, 0x115bc7, 0xdfef39],
  [0xc5f51e, 0x498016, 0x13eff3],
  [0xea305e, 0x9e0d53, 0xffcd62],
  [0x9754ff, 0x401799, 0x29f3cc],
  [0xffc502, 0xe3670c, 0x00e8c9],
  [0x17eeae, 0x08425c, 0xffbb44],
  [0xe9f7ff, 0x2e3d7b, 0xff4874],
];
let paint, changeBadge;
const runningLights={value:0};
export function setRunningLights(on){runningLights.value=on?1:0}
const word = [380, 18, 610, 122], plate = [380, 166, 610, 154];
const emblem = [380, 340, 302, 142], dash = [714, 344, 276, 138];
const weave = [380, 504, 610, 218];
const slash = [380, 742, 610, 112], checks = [380, 878, 610, 112];
// Secondary half of the shared atlas is devoted to ten original vinyl wraps.
const wraps = Array.from({length:10},(_,i)=>[1040,9+101*i,990,84]);
function printVinyl(c) {
  for(const [i,[x,y,w,h]] of wraps.entries()){
    c.save();c.translate(x,y);c.scale(w/1000,h/100);
    c.beginPath();c.rect(-6,-6,1012,112);c.clip();
    const fill=(color,path)=>{c.fillStyle=color;c.fill(new Path2D(path))};
    const box=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const line=(color,width,path)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path))};
    box('#101928',-6,-6,1012,112);
    if(i===0){
      for(let k=-40;k<1150;k+=82)fill('#f2fbfa','M'+k+' -8h40l-78 116h-40Z');
      box('#f2fbfa',0,88,1000,6);
    }
    if(i===1){
      box('#233b60',-6,-6,1012,112);
      ['#fff6ce','#ffb689','#ff7a75','#d74357'].forEach((color,k)=>box(color,-6,22+k*16,1012,12));
    }
    if(i===2){
      for(let k=0;k<3;k++){
        for(let j=-200;j<1100;j+=164) {
          const a=j-30*k;
          fill(['#cbffff','#14b9b1','#0e5975'][k],'M'+a+' '+(30+k*28)+'q72 27 122 -13l-18 24 62 -26v100h-166Z');
        }
      }
    }
    if(i===3){
      c.transform(1,0,-.2,1,0,0);
      for(let a=0;a<44;a++)for(let b=0;b<4;b++)if((a+b)%2===0){
        const size=25*(1-.8*a/44);
        box(b===3?'#ffc54e':'#ffffff',a*25,b*25,size,size);
      }
    }
    if(i===4){
      for(let k=0;k<10;k++){
        c.save();c.translate(120*k,0);
        line('#adbefe',10,'M0 50a48 41 0 1 1 0 .1M72 50a48 41 0 1 1 0 .1');
        c.restore();
      }
      box('#f4f9ff',-6,45,1012,10);
    }
    if(i===5){
      for(let k=-1;k<10;k++){
        line('#e0ff54',8,'M'+(123*k)+' 51h51l9 -38 17 74 12 -36h38');
        box('#91a2ae',123*k,5,4,15);box('#91a2ae',123*k+78,80,4,15);
      }
    }
    if(i===6){
      box('#ffd1a2',-6,-6,1012,112);
      for(let k=0;k<3;k++)for(let j=-400;j<1200;j+=251)
        fill(['#ff924f','#c2441d','#723629'][k],'M'+(j+40*k)+' '+(63+21*k)+'l106 -52 33 5 0 13 112 33v108h-251Z');
    }
    if(i===7){
      box('#331455',-6,-6,1012,112);
      for(let k=0;k<55;k++){
        const height=26+52*Math.pow(Math.sin(k*17),4);
        box('#080f2b',19*k,86-height,19,height);
        box(k%2?'#8798ff':'#f898ff',19*k,86-height,11,5);
        box('#f999fd',19*k,86-height,4,height*.72);
      }
      box('#aa8bff',0,84,1000,6);box('#71fff8',0,94,1000,4);
    }
    if(i===8){
      box('#0a403e',-6,-6,1012,112);
      for(let k=0;k<34;k++){
        c.save();c.translate(33*k,50);
        c.rotate(k%2?-.4:.4);
        fill(k%2?'#82d884':'#08a786','M0 -55Q44 0 0 59Q-28 12 0 -55');
        line('#c1f4b0',2,'M0 -54V52');
        c.restore();
      }
    }
    if(i===9){
      for(let k=0;k<28;k++){
        c.save();c.translate(39*k,50);
        fill(k%2?'#ffc045':'#ffde91','M0 0Q3 -39 45 -43Q34 -5 0 0M0 0Q3 39 45 43Q34 5 0 0');
        c.restore();
      }
      box('#e7aa33',-6,48,1012,4);
      for(let k=0;k<90;k+=2)box('#fff',k*12,92,12,8);
    }
    c.restore();
  }
}
const badge = i => [20, 14 + 126 * i, 332, 110];
// Match the front-end vector logotype on the machine, race kit and gantry.
export function stampLogo(c,x,y,w,h,color='#fff',accent='#dbff28') {
  c.save();
  c.translate(x,y);
  c.scale(w/550,h/108);
  c.fillStyle=color;
  c.fill(new Path2D('M0 4h34l1 64 33-64h30l1 64 33-64h36l-59 100H73l-1-53-27 53H8z M183 4h49l7 100h-34l-.3-18h-45l-11 18h-36zm20 21-28 37h29z M272 4h34l-11 40 54-40h46l-72 50 43 50h-45l-32-41-11 41h-34z M403 4h112l-7 24h-78l-4 14h71l-7 23h-71l-4 15h79l-7 24H374z'),'evenodd');
  c.fillStyle=accent;
  c.fill(new Path2D('M530 4h19l-29 100h-19z'));
  c.restore();
}
function makePaint() {
  const atlas = document.createElement('canvas');
  atlas.width=2048;atlas.height=1024;
  const c = atlas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 2048, 1024);
  printVinyl(c);
  const ink = '#111823';
  function text(label, x, y, h, width, color) {
    c.save();
    c.font = '1000 ' + h + 'px "Arial Black",Arial,sans-serif';
    c.translate(x, y);
    c.transform(width / c.measureText(label).width, 0, -.22, 1, 0, 0);
    c.fillStyle = c.strokeStyle = color;
    c.lineWidth = h * .026;
    c.strokeText(label, 0, 0);
    c.fillText(label, 0, 0);
    c.restore();
  }
  function box(tile, color) {
    c.fillStyle = color;
    c.fillRect(tile[0]-4, tile[1]-4, tile[2]+8, tile[3]+8);
  }
  function drawBadge(i,label) {
    const [, y] = badge(i);
    box(badge(i),'#fff');
    c.save(); c.translate(0,y); c.scale(1,110/144); c.translate(0,-y);
    text(label, 80, y + 130, 166, 174, ink);
    for (const x of [48, 63, 290, 305]) {
      c.save();
      c.translate(x, y+12);
      c.transform(1, 0, -.22, 1, 0, 0);
      c.fillStyle = ink;
      c.fillRect(0, 0, 8, 118);
      c.restore();
    }
    c.restore();
  }
  numbers.forEach((n,i)=>drawBadge(i,n));
  box(word, ink);
  stampLogo(c,404,26,562,104);
  stampLogo(c,388,184,374,106,ink,'#ff4912');
  text('RACING', 780, 270, 51, 186, ink);
  c.fillStyle = ink;
  c.fillRect(782, 216, 198, 8);
  c.fillRect(772, 279, 198, 8);
  box(emblem, ink);
  text('W', 421, 464, 153, 190, '#fff');
  box(dash, '#071d27');
  text('R', 729, 448, 96, 60, '#8affea');
  for (let i = 0; i < 17; i++) {
    c.fillStyle = i < 8 ? '#95ffe9' : '#36516e';
    c.fillRect(820 + 9*i, 380, 6, 16);
  }
  c.fillStyle = '#f8ffff';
  c.fillRect(820, 410, 126, 4);
  c.fillStyle = '#ff6931';
  c.fillRect(820, 426, 76, 9);
  for (let x = 378; x < 993; x += 8) {
    for (let y = 502; y < 727; y += 8) {
      c.fillStyle = (((x + y) / 8) & 1) ? '#f8f8f8' : '#c1c1c1';
      c.fillRect(x, y, 8, 8);
    }
  }
  // Long vinyl strips use white as a tint mask for the hull accent.
  box(slash,ink);
  c.save();
  c.translate(slash[0],slash[1]);
  c.beginPath(); c.rect(-4,-4,618,120); c.clip();
  c.fillStyle='#fff';
  c.fill(new Path2D('M-4 -4H280L137 74H-4ZM238 49L430 -4H615V34L386 69L432 33Z'));
  c.fillRect(0,101,610,10);
  for(let i=0;i<9;i++) {
    c.translate(18,0);
    c.fill(new Path2D('M122 93L188 60H198L144 93Z'));
  }
  c.restore();
  box(checks,ink);
  c.save();
  c.translate(checks[0],checks[1]);
  c.beginPath(); c.rect(-4,-4,618,120); c.clip();
  c.transform(1,0,-.16,1,0,0);
  c.fillStyle='#fff';
  for(let y=0;y<2;y++)for(let x=0;x<45;x++)
    if((x+y)%2===0)c.fillRect(x*14,y*56,14,56);
  c.restore();
  const tex = new THREE.CanvasTexture(atlas);
  // Only the player owns the first badge. All other shells, including
  // replays, point at fixed cells and never trigger a texture upload.
  let label=numbers[0];
  changeBadge = next => {
    if(next===label)return;
    label=next;
    drawBadge(0,label);
    tex.needsUpdate=true;
  };
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map:tex, side:THREE.DoubleSide, roughness:1, metalness:1 });
  mat.vertexColors = true;
  // Vertex finish stores roughness and metallic response, including the
  // contrast between the wetsuit, lacquer, brushed metal and mirrored visor.
  mat.onBeforeCompile = s => {
    s.uniforms.cityLights=runningLights;
    s.vertexShader = 'attribute vec3 finish; varying vec3 vFinish;\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vFinish = finish;');
    s.fragmentShader = 'uniform float cityLights; varying vec3 vFinish;\n' + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor *= vFinish.x;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(cityLights>.5){
          float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.),2.75);
          vec3 sideLight=mix(vec3(.026,.48,.98),vec3(.9,.047,.38),smoothstep(-.6,.6,normal.x));
          totalEmissiveRadiance+=diffuseColor.rgb*(vFinish.z+.094)+sideLight*(.021+.31*rim);
        }`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor *= vFinish.y;');
  };
  return mat;
}

const PI = Math.PI, tau = 2 * PI;
const V = THREE.Vector3, Q = THREE.Quaternion, E = THREE.Euler;
const up = new V(0, 1, 0);
const lacquer = [.25,.15], rubber = [.74,0], metal = [.27,.65], suit = [.65,.03], glass = [.13,.48];
const white = 0xf9fcff, black = 0x10131c, carbon = 0x212736, graphite = 0x394355;
const steel = 0x9cadbd, jet = 0x080a10;
const inkCache = new Map();
const power = (x,p) => Math.sign(x) * Math.pow(Math.abs(x), p);
const range = (n, fn) => Array.from({length:n}, (_,i) => fn(i));
const mix = (a,b,t) => a + (b-a)*t;

export function createCraft(index = 0) {
  index = index % liveries.length;
  const editable = index===0;
  const [primary, secondary, accent] = liveries[index];
  const slots = [];
  function swatch(part, key, fallback) {
    if (!editable) return fallback;
    const slot = {part,key,offsets:[]};
    slots.push(slot);
    return slot;
  }
  // IDs rather than RGB values distinguish e.g. the orange of the helmet
  // from the orange of the race suit, even when both have the same color.
  const red = swatch('hull','color',primary);
  const shade = swatch('hull','shadow',secondary);
  const flash = swatch('hull','accent',accent);
  const railTint = swatch('vinyl','rail',white);
  const cowlTint = swatch('vinyl','cowl',white);
  const logoTint = swatch('vinyl','logo',white);
  const decals = [];
  const kits = styleOptions.kit.map(()=>[]);
  const helmets=styleOptions.helmet.map(()=>[]),suits=styleOptions.suit.map(()=>[]);
  const fins=parts.fins.map(()=>[]),pumps=parts.pump.map(()=>[]),nozzles=parts.nozzle.map(()=>[]);
  const variants={kit:kits,helmet:helmets,suit:suits,fins,pump:pumps,nozzle:nozzles};
  const number = badge(index);
  const group = new THREE.Group();
  group.name = 'WAKE ' + numbers[index];
  const vertices = [], faces = [], uvs = [], colors = [], surfaces = [], skin = [], weights = [];
  let drawing = faces;
  const bones = [];
  let owner = 0;
  const bone = name => {
    const b = new THREE.Bone();
    b.name = name;
    owner = bones.length;
    bones.push(b);
    return b;
  };
  const base = bone('Hull');
  function point(p, color, finish, tile, u,v) {
    vertices.push(p[0],p[1],p[2]);
    skin.push(owner,0,0,0);
    weights.push(1,0,0,0);
    if (typeof color === 'object') {
      color.offsets.push(colors.length);
      colors.push(1,1,1);
    } else {
      if (!inkCache.has(color)) inkCache.set(color, new THREE.Color(color));
      const c = inkCache.get(color);
      colors.push(c.r,c.g,c.b);
    }
    surfaces.push(finish[0],finish[1],finish[2]||0);
    if (tile) uvs.push((tile[0]+tile[2]*u)/2048, 1-(tile[1]+tile[3]*(1-v))/1024);
    else uvs.push(.004,.992);
  }
  function grid(rows, color, finish=lacquer, tile=null, wrap=false, flip=false) {
    const begin = vertices.length / 3, n = rows[0].length;
    for (let i=0; i<rows.length; i++) {
      for (let j=0; j<n; j++) {
        point(rows[i][j], color,finish,tile, flip?1-j/(n-1):j/(n-1), i/(rows.length-1));
        if (i && (j<n-1 || wrap)) {
          const a = begin+(i-1)*n+j, b = j<n-1 ? a+1 : a+1-n;
          drawing.push(a,b,a+n,b,b+n,a+n);
        }
      }
    }
  }
  function decal(rows,tint,tiles,flip=false,finish=lacquer) {
    if (editable) {
      // Keep checkers square across unevenly spaced hull stations.
      const z0=rows[0][0][2];
      const stations=rows[0].map(p=>Math.abs(p[2]-z0)/2.38);
      decals.push({start:uvs.length,tiles,flip,stations,width:rows[0].length,height:rows.length});
    }
    grid(rows,tint,finish,tiles[0],false,flip);
  }
  // Round or squared elliptical sections about a local Y axis, with support
  // for wrapping graphics over an angular subsection of the same surface.
  function rings(rows,color,finish=lacquer,n=14,square=1,tile=null,start=0,end=tau) {
    const wrap = !tile && end-start === tau;
    grid(rows.map(([y,w,d,z=0,x=0]) =>
      range(n+(wrap?0:1), i => {
        const a = mix(start,end,i/n);
        return [x+w*power(Math.sin(a),square),y,z+d*power(Math.cos(a),square)];
      })
    ), color,finish,tile,wrap);
  }
  function oval(x,y,z,w,h,d,color,finish=lacquer,n=12,m=7) {
    rings(range(m+1,i => {
      const a = PI*i/m;
      return [y-h*Math.cos(a),w*Math.sin(a),d*Math.sin(a),z,x];
    }),color,finish,n);
  }
  function rod(a,b,r,color,finish=rubber,n=8,r2=r) {
    const dir = new V(...b).sub(new V(...a)).normalize();
    const rot = new Q().setFromUnitVectors(up,dir);
    const arc = range(n,i=>new V(Math.sin(tau*i/n),0,Math.cos(tau*i/n)).applyQuaternion(rot));
    const section = (p,width) => arc.map(v=>[p[0]+width*v.x,p[1]+width*v.y,p[2]+width*v.z]);
    grid([section(a,r),section(b,r2)],color,finish,null,true);
    for (const [p,width] of [[a,r],[b,r2]]) {
      if (width >= .012) grid([section(p,width),section(p,0)],color,finish,null,true);
    }
  }
  function pipe(path,r,color,finish=rubber,n=8) {
    for (let i=1;i<path.length;i++) rod(path[i-1],path[i],r,color,finish,n);
  }
  // The six nested strakes and the deck share their section stations. Bow
  // rocker and chine are controlled separately to keep the nose knife-edged.
  const hull = [
    // z, half beam, rub rail height, keel
    [-1.802,.003,.469,.455],[-1.77,.118,.462,.393],[-1.67,.249,.439,.274],
    [-1.51,.385,.394,.113],[-1.31,.49,.347,-.073],[-1.01,.572,.291,-.218],
    [-.65,.61,.255,-.288],[-.22,.628,.234,-.314],[.28,.627,.215,-.308],
    [.72,.61,.199,-.28],[1.09,.586,.184,-.234],[1.39,.557,.177,-.184],
    [1.55,.529,.174,-.156],[1.62,.478,.17,-.135],[1.645,.398,.17,-.116],
  ];
  const levels = [[0,0],[.43,.17],[.52,.18],[.63,.31],[.73,.34],[.89,.51],[.93,.58],[.978,.82],
    [.965,.855],[1,.86],[1,.98],[.977,1.01],[.946,1.09],[.918,1.115],[0,1.115]];
  const palette = [carbon,black,carbon,black,graphite,carbon,shade,red,jet,black,carbon,red,red,carbon];
  for (const s of [-1,1]) {
    const side = (line,level) => [s*line[1]*levels[level][0],mix(line[3],line[2],levels[level][1]),line[0]];
    for (let l=0;l<palette.length;l++) {
      grid(hull.map(r => [side(r,l),side(r,l+1)]),palette[l], l===9?rubber:lacquer);
    }
    const stern = hull[hull.length-1];
    grid(levels.slice(0,-1).map((_,i)=>[[0,side(stern,i)[1],stern[0]],side(stern,i)]),carbon,rubber);
    // Slim longitudinal spray rails
    pipe(hull.slice(6,13).map(r=>side(r,5)),.018,black);
    // Rear transom traction mat, heel pads and toe stop at the bucket.
    grid([[ [.014*s,.245,1.19],[.474*s,.244,1.19] ],
          [ [.014*s,.215,1.57],[.394*s,.215,1.57] ]],graphite,rubber,weave);
    for (let i=0;i<6;i++) {
      const z=1.23+i*.059,y=.245-(z-1.19)*.079;
      rod([s*.144,y,z],[s*(.445-i*.011),y,z],.0095,carbon,rubber,6);
    }
    grid([[[s*.231,.333,-.44],[s*.51,.335,-.44]],[[s*.24,.294,-.15],[s*.51,.299,-.15]],
          [[s*.219,.264,.45],[s*.498,.268,.45]],[[s*.178,.248,1.16],[s*.48,.248,1.16]]],graphite,rubber,weave);
    for (let i=0;i<11;i++) {
      const z=-.08+i*.108,y=.293-.043*z;
      rod([s*.28,y,z],[s*.486,y,z-.055],.008,carbon,rubber,5);
    }
    // Gunnel / rear fender. Swept, color-keyed split with a contrast insert.
    const rail = [
      [-.83,.54,.332,.49],[-.55,.563,.308,.445],[-.26,.573,.287,.393],
      [.11,.576,.276,.341],[.61,.56,.26,.339],[.98,.544,.241,.403],
      [1.18,.529,.236,.42],[1.37,.508,.22,.323],[1.55,.47,.214,.225]
    ];
    const ridge=(r,t,k=0) => [s*(r[1]-.035*t+k), mix(r[2],r[3],t),r[0]];
    decal([0,.72].map(t=>rail.map(r=>ridge(r,t))),railTint,[null,slash,checks,null]);
    grid(rail.map(r=>[ridge(r,.72),ridge(r,1)]),red,[.25,.15,2.1]);
    grid(rail.map(r=>[ridge(r,1),ridge(r,1,-.047)]),red);
    grid(rail.map(r=>[ridge(r,1,-.047),ridge(r,0,-.068)]),carbon,rubber);
    const id = rail.slice(5,7);
    grid([id.map(r=>ridge(r,.06,.002)),id.map(r=>ridge(r,.7,.002))],white,lacquer,number,false,s>0);
  }
  // Fairings are lofted around individual station lines with a center ridge.
  // Each band is shaded independently so panel creases survive at a distance.
  function fairing(profile, sections, scheme, finish=lacquer, sponsor=false) {
    for (const s of [-1,1]) {
      for (let k=0;k<scheme.length;k++) {
        const strip=profile.map(([z,w,lo,hi])=>[k,k+1].map(i=>[s*w*sections[i][0],mix(lo,hi,sections[i][1]),z]));
        if (sponsor && k===2) {
          const band = (from,to)=>[0,1].map(j=>strip.slice(from,to).map(r=>r[j]));
          decal(band(0,6),railTint,[null,slash,checks,null]);
          decal(band(5,8),logoTint,[plate,word,word,null],s>0);
          decal(band(7),railTint,[null,slash,checks,null]);
        } else grid(strip,scheme[k],finish);
      }
    }
  }
  const nose = [
    [-1.802,.002,.464,.475],[-1.75,.136,.46,.513],[-1.63,.274,.448,.545],
    [-1.44,.399,.424,.598],[-1.22,.48,.373,.668],[-1.01,.526,.345,.731],[-.83,.555,.317,.784],
    [-.64,.57,.303,.779],[-.45,.57,.295,.704],[-.336,.507,.293,.632],[-.27,.363,.29,.557],
    [-.208,.261,.281,.492],[-.145,.22,.28,.43]
  ];
  const noseBands=[[0,0],[1,0],[.984,.188],[.883,.401],[.78,.488],[.743,.522],[.59,.798],[.526,.84],[.453,.937],[.332,.971],[0,1]];
  fairing(nose,noseBands,[carbon,shade,white,cowlTint,jet,red,shade,red,carbon,black],lacquer,true);
  decal(nose.slice(3,5).map(([z,w,lo,hi])=>[[w*.206,hi-.002,z],[0,hi+.004,z],[-w*.206,hi-.002,z]]),logoTint,[emblem,emblem,emblem,null]);
  for (const s of [-1,1]) {
    // LED running lights behind a dark, tapered intake, and cut-in hood.
    const wing=(r,t,dy=0)=>[s*mix(.743,.59,t)*r[1],mix(r[2],r[3],mix(.522,.798,t))+.006+dy,r[0]];
    const light = nose.slice(1,6).map((r,i)=>[wing(r,[.6,.2,0,.05,.75][i]),wing(r,[.65,.9,1,.93,.79][i])]);
    grid(light,jet,glass);
    grid(nose.slice(2,5).map(r=>[wing(r,.43,.005),wing(r,.74,.005)]),0xc6faff,[.13,.48,4]);
    grid([[ [s*.085,.577,-1.54],[s*.116,.564,-1.54] ],
          [ [s*.122,.67,-1.22],[s*.167,.658,-1.22] ],
          [ [s*.163,.739,-.985],[s*.18,.731,-.985] ]],flash);
    // Vent cutout along the rider's knee.
    grid(nose.slice(7,11).map((r,i)=>[wing(r,[.83,.04,.05,.6][i]),wing(r,[.9,.85,.93,.71][i])]),black,rubber);
    for (let i=0;i<3;i++) {
      const z=-.458+i*.042;
      rod([s*(.431-i*.019),.523-i*.021,z],[s*(.37-i*.01),.586-i*.025,z-.047],.009,graphite,metal,6);
    }
    grid([[[s*.513,.31,-.364],[s*.331,.297,-.213]],[[s*.418,.523,-.405],[s*.265,.500,-.232]],
          [[s*.237,.682,-.456],[s*.146,.581,-.337]]],carbon,rubber);
  }
  fairing([[-1.245,.042,.652,.668],[-1.068,.169,.683,.76],[-.85,.224,.71,.857],[-.695,.246,.72,.898],[-.585,.227,.717,.887]],
    [[0,0],[1,0],[.946,.42],[.8,.82],[.44,.966],[0,1]],[black,carbon,0x153341,0x214659,0x295466],glass);
  grid([[[-.182,.749,-.578],[.182,.749,-.578]],[[-.165,.865,-.578],[.165,.865,-.578]]],white,glass,dash);
  // Seat pedestal and contoured split saddle
  fairing([[-.443,.244,.296,.644],[-.224,.215,.266,.66],[.08,.193,.259,.59],[.38,.216,.246,.584],
    [.65,.255,.232,.631],[.9,.281,.223,.652],[1.085,.257,.22,.567],[1.264,.189,.22,.402],[1.338,.1,.22,.235]],
    [[0,0],[.84,0],[.92,.22],[1,.49],[.974,.61],[.96,.669],[.902,.917],[.826,1],[0,1]],
    [carbon,carbon,black,shade,red,cowlTint,carbon,carbon]);
  fairing([[-.364,.106,.598,.717],[-.2,.164,.575,.688],[.05,.184,.548,.634],[.252,.193,.541,.619],
    [.412,.209,.539,.624],[.58,.23,.569,.675],[.735,.252,.589,.735],[.872,.266,.578,.766],
    [1.023,.233,.544,.692],[1.138,.17,.492,.568],[1.221,.104,.422,.462],[1.24,.005,.42,.426]],
    [[0,0],[.94,0],[1,.39],[.99,.54],[.951,.715],[.813,.923],[.614,.987],[0,1]],
    [black,black,red,carbon,carbon,black,carbon],rubber);
  grid([[[-.113,.57,1.145],[.113,.57,1.145]],[[-.132,.638,1.086],[.132,.638,1.086]]],white,rubber,word);
  for (const s of [-1,1]) {
    pipe([[s*.224,.468,.794],[s*.301,.516,.936],[s*.292,.513,1.088],[s*.207,.421,1.252],[0,.417,1.27]],.03,black);
    rod([s*.296,.514,.96],[s*.288,.51,1.084],.0315,red);
    // Tail lamp housing, grab strap support, flush caps and mooring eyes.
    grid([[[s*.094,.225,1.431],[s*.43,.217,1.543]],[[s*.173,.392,1.28],[s*.426,.301,1.398]],
          [[s*.237,.432,1.156],[s*.416,.31,1.251]]],carbon);
    grid([[[s*.14,.269,1.416],[s*.408,.248,1.514]],[[s*.187,.351,1.35],[s*.426,.292,1.443]]],0xd20f17,glass);
    rod([s*.179,.321,1.383],[s*.401,.277,1.477],.011,0xff4530,glass);
    rod([s*.313,.023,1.639],[s*.313,.023,1.688],.073,black,metal,10);
    rod([s*.313,.023,1.69],[s*.313,.023,1.701],.048,jet,rubber,10);
    for (const y of [.141,-.023]) rod([s*.206,y,1.64],[s*.206,y,1.663],.015,steel,metal,6);
    pipe([[s*.203,.105,1.646],[s*.203,.091,1.743],[s*.112,.091,1.743]],.014,steel,metal);
  }
  rod([-.13,.091,1.745],[.13,.091,1.745],.023,black);
  rod([0,.013,1.534],[0,.013,1.665],.163,graphite,metal,14,.117);
  if (editable) {
    // Alternate bodywork is built once in hull space. Only triangles for
    // the mounted parts enter the draw range, including in the shadow pass.
    const running = [.24,.14,1.8];
    const lamp = [.15,.4,2.5];
    function panel(s,profile,x,thickness) {
      const inner=profile.map(([z,y])=>[x*s,y,z]);
      const outer=profile.map(([z,y])=>[(x+thickness)*s,y,z]);
      for(const side of [inner,outer]) grid([side.slice(0,3),side.slice(3).reverse()],red);
      for(let i=0;i<6;i++) {
        const j=(i+1)%6;
        grid([[inner[i],outer[i]],[inner[j],outer[j]]],i===1?flash:carbon,i===1?running:lacquer);
      }
    }
    drawing=kits[1];
    for(const s of [-1,1]) {
      // Twin reverse-raked blades sweep outboard of the rear grab handle.
      panel(s,[[.95,.366],[1.4,.573],[1.59,.628],[1.51,.344],[1.28,.312],[.97,.285]],.437,.047);
      grid([[[s*.486,.311,1.066],[s*.486,.326,1.361],[s*.486,.35,1.5]],
            [[s*.486,.379,1.066],[s*.486,.493,1.36],[s*.486,.495,1.536]]],shade);
      grid([[[s*.488,.372,1.08],[s*.488,.432,1.385],[s*.488,.51,1.518]],
            [[s*.488,.38,1.08],[s*.488,.505,1.364],[s*.488,.531,1.538]]],flash,running);
      for(const z of [1.04,1.24]) rod([s*.483,.36,z],[s*.491,.36,z],.013,steel,metal);
      rod([s*.463,.385,1.531],[s*.463,.537,1.573],.012,flash,lamp);
      // A stepped pair of carbon winglets and color-keyed leading edges.
      for(let i=0;i<2;i++){
        const z=-1.27+.21*i,y=.401-.044*i;
        const front=[s*(.455+i*.067),y,z], edge=[s*(.592+i*.053),y+.089,z+.223];
        grid([[front,edge],[[s*(.528+i*.043),y-.016,z+.24],[s*(.603+i*.053),y+.072,z+.306]]],carbon,lacquer,weave);
        rod(front,edge,.009,flash,running);
      }
    }
    drawing=kits[2];
    // Sealed deck box, ribbed lid, clamps, and perimeter rails.
    rings([[.208,.37,.146,1.441],[.267,.412,.171,1.441],[.447,.412,.169,1.441],
      [.461,.401,.165,1.441],[.463,0,0,1.441]],graphite,rubber,24,.3);
    rings([[.401,.414,.174,1.441],[.422,.425,.179,1.441],[.468,.425,.179,1.441],
      [.494,.389,.162,1.441],[.495,0,0,1.441]],red,lacquer,24,.3);
    rings([[.385,.419,.178,1.441],[.404,.42,.178,1.441]],carbon,rubber,24,.3);
    for(const s of [-1,1]){
      for(let i=0;i<4;i++) {
        const x=s*(.043+.071*i);
        rod([x,.497,1.322],[x,.497,1.558],.012,shade,rubber);
      }
      const x=s*.306;
      pipe([[x,.28,1.604],[x,.46,1.621],[x,.498,1.557],[x,.498,1.307],[x,.413,1.261],[x,.294,1.266]],.023,black);
      rod([x,.323,1.626],[x,.413,1.629],.028,steel,metal,6);
      rod([x,.398,1.633],[x,.451,1.633],.031,flash);
      const rail=[[s*.419,.47,-1.3],[s*.524,.501,-1.127],[s*.621,.455,-.787],[s*.569,.309,-.459]];
      pipe(rail,.024,carbon,metal);
      rod(rail[1],rail[2],.027,flash);
      rod([s*.581,.473,-.933],[s*.514,.383,-.926],.018,steel,metal);
      rod([s*.453,.515,-1.26],[s*.504,.515,-1.186],.061,black,metal,12);
      rod([s*.444,.515,-1.276],[s*.456,.515,-1.257],.049,0xfff2c3,lamp,12);
    }
    grid([[[-.155,.291,1.617],[.155,.291,1.617]],[[-.155,.365,1.617],[.155,.365,1.617]]],white,rubber,word);
    drawing=kits[3];
    // Adjustable wing with two under-slung struts, endplates and light bar.
    for(const s of [-1,1]){
      for(const z of [1.18,1.36]){
        const a=[s*.39,.256,z],b=[s*.42,.539,1.48+(z-1.18)*.61];
        rod(a,b,.026,black,metal);
        rod([s*.41,.437,mix(a[2],b[2],.64)],b,.029,steel,metal);
      }
      panel(s,[[1.295,.557],[1.482,.679],[1.712,.697],[1.685,.491],[1.492,.483],[1.325,.482]],.555,.025);
      rod([s*.568,.51,1.69],[s*.568,.672,1.708],.01,flash,lamp);
      const stripe=z=>[[s*.335,.545+(z-1.36)*.274,z],[s*.472,.545+(z-1.36)*.274,z]];
      grid([stripe(1.39),stripe(1.632)],flash);
      for(let i=0;i<3;i++) {
        const x=s*(.352+i*.046);
        rod([x,.515,1.417],[x,.548,1.602],.009,carbon,metal);
      }
    }
    const blade=[[1.357,.531],[1.426,.56],[1.632,.614],[1.664,.608],[1.65,.573],[1.397,.506],[1.357,.531]];
    for(let i=0;i<blade.length-1;i++)grid(blade.slice(i,i+2).map(([z,y])=>[[-.555,y,z],[.555,y,z]]),i===1?red:carbon);
    grid([[[-.216,.609,1.598],[.216,.609,1.598]],[[-.216,.567,1.447],[.216,.567,1.447]]],white,lacquer,word);
    rod([-.464,.594,1.666],[.464,.594,1.666],.012,0xff2037,lamp);
    // Accessory meshes share the main skeleton and material. Only mounted
    // index groups are copied into the draw range on a change of equipment.
    drawing=kits[4];
    for(const s of [-1,1])for(const layer of [0,1]){
      const arc=range(7,i=>{
        const t=i/6,z=-1.42+.62*t,y=.384-.066*t+.091*Math.sin(PI*t)+layer*.095;
        const x=.388+.185*t;
        return [[x*s,y,z],[(x+.15*Math.sin(PI*t)+.035)*s,y+.066,z+.109]];
      });
      grid(arc,layer?carbon:shade,lacquer,weave);
      pipe(arc.map(row=>row[1]),.012,layer?flash:red,running);
    }
    drawing=kits[5];
    for(const s of [-1,1]){
      pipe([[.44*s,.25,1.09],[.48*s,.42,1.31],[.39*s,.39,1.627],[0,.39,1.65]],.021,carbon,rubber);
      rod([.34*s,.237,1.256],[.36*s,.41,1.483],.024,steel,metal);
    }
    for(let j=0;j<32;j++){
      const buoy=k=>[Math.sin(tau*k/32)*.269,.45-.104*Math.cos(tau*k/32),1.368+.21*Math.cos(tau*k/32)];
      rod(buoy(j),buoy(j+1),.067,j%8<2?white:0xff5827,rubber,12);
    }
    drawing=kits[6];
    for(const s of [-1,1]){
      const pontoon=z=>[s*.627,.23,z];
      rod(pontoon(-.72),pontoon(1.116),.099,shade,rubber,16);
      rod(pontoon(-.854),pontoon(-.719),.018,black,rubber,16,.099);
      rod(pontoon(1.115),pontoon(1.34),.099,black,rubber,16,.012);
      for(const z of [-.59,.03,.75,1.03]){
        rod(pontoon(z),pontoon(z+.08),.105,red,lacquer,16);
        rod([s*.49,.26,z],[s*.646,.27,z],.039,black,rubber);
      }
      rod([s*.695,.268,-.697],[s*.695,.268,1.126],.012,flash,running);
      grid([[[s*.463,.315,.76],[s*.622,.322,.76]],[[s*.435,.269,1.277],[s*.627,.32,1.216]]],graphite,rubber,weave);
    }
    drawing=kits[7];
    for(const s of [-1,1]){
      for(const z of [1.25,1.49]){
        pipe([[s*.39,.22,z],[s*.41,.57,z+.05],[s*.33,.68,z+.079],[0,.68,z+.079]],.021,graphite,metal);
        rod([s*.408,.368,z+.023],[s*.41,.53,z+.05],.026,red);
      }
      rod([s*.396,.45,1.278],[s*.396,.31,1.51],.015,steel,metal);
      for(let j=0;j<2;j++){
        const x=s*(.089+j*.155);
        rod([x,.667,1.442],[x,.743,1.442],.026,steel,metal);
        rod([x,.759,1.515],[x,.759,1.354],.074,black,rubber,12);
        rod([x,.759,1.353],[x,.759,1.342],.06,0xfff2cf,lamp,12);
        rod([x,.759,1.516],[x,.759,1.524],.044,flash,lacquer,12);
      }
      grid([[[s*.41,.30,1.23],[s*.34,.30,1.23]],[[s*.484,.28,1.47],[s*.26,.28,1.47]]],carbon,rubber,weave);
    }
    drawing=kits[8];
    for(const s of [-1,1]){
      const foil=[[[s*.18,.34,1.13],[s*.22,.23,1.428]],[[s*.376,.514,1.258],[s*.45,.498,1.643]],
        [[s*.635,.59,1.485],[s*.717,.633,1.714]],[[s*.689,.723,1.643],[s*.74,.751,1.738]]];
      grid(foil,carbon,lacquer,weave);
      for(let i=0;i<2;i++)pipe(foil.map(row=>row[i]),.015,i?flash:red,running);
      rod([s*.439,.288,1.36],[s*.527,.55,1.523],.023,steel,metal);
      rod(foil[3][0],foil[3][1],.016,steel,metal);
    }
    drawing=kits[9];
    rings([[.202,.439,.168,1.425],[.385,.502,.192,1.425],[.487,.467,.173,1.425],[.488,0,0,1.425]],red,lacquer,28,.41);
    rings([[.317,.49,.197,1.425],[.345,.51,.207,1.425]],black,rubber,28,.41);
    for(const s of [-1,1]){
      panel(s,[[1.157,.393],[1.38,.526],[1.64,.563],[1.539,.292],[1.348,.25],[1.159,.283]],.452,.039);
      for(let i=0;i<5;i++){
        const a=.094*s+i*.066*s;
        rod([a,.494,1.284],[a,.494,1.546],.021,carbon,lacquer);
      }
      rod([s*.421,.37,1.622],[0,.37,1.629],.016,0xff2f4c,lamp);
    }
    drawing=kits[10];
    for(const s of [-1,1]){
      for(const dx of [-.107,.107]){
        const brace=[[s*.323,.274,1.358+dx],[s*.43,.479,1.38+dx],[s*.54,.568,1.421+dx],[s*.643,.764,1.453+dx]];
        pipe(brace,.021,graphite,metal);
        rod(brace[2],brace[3],.023,red);
      }
      for(const h of [0,.185]){
        grid([[1.275,1.566],[1.308,1.571]].map(([z,q],i)=>[[i*s*.599,.578+h,z],[i*s*.636,.623+h,q]]),h?red:carbon);
        rod([s*.636,.623+h,1.571],[0,.623+h,1.566],.016,h?flash:0xccfdfa,lamp);
      }
      for(const h of [0,.096,.182]){
        rod([s*.599,.578+h,1.308],[s*.636,.623+h,1.571],.013,steel,metal);
      }
    }
    drawing=kits[11];
    const arch=range(29,i=>{
      const t=PI*(i/28-.5),x=.664*Math.sin(t),y=.428+.388*Math.cos(t);
      const z=1.22+.223*Math.cos(t);
      return [[x,y,z],[x,y+.032,z+.205]];
    });
    grid(arch,0xe6b356,[.18,.69]);pipe(arch.map(pair=>pair[1]),.013,0xffec9a,lamp);
    pipe(arch.map(pair=>pair[0]),.021,black,metal);
    for(const s of [-1,1]){
      rod([s*.39,.29,1.279],[s*.657,.441,1.324],.03,graphite,metal);
      rod([s*.274,.327,1.394],[s*.58,.63,1.444],.019,0xe8c17e,metal);
      rod([s*.574,.615,1.46],[0,.64,1.608],.022,0xffd282,metal);
    }
    for(let i=3;i<6;i++){
      const accent=[0,0,0,0x76cbfe,0xe8ecf3,0xe7a659][i];
      drawing=fins[i];
      for(const s of [-1,1]){
        // Sponson depth and rake follow the handling profile. Bevelled
        // carbon inserts attach to the rail through a pair of flush bolts.
        const depth=[0,0,0,-.128,-.059,-.182][i];
        const tail=[0,0,0,1.47,1.55,1.42][i];
        const blade=[[[s*.59,.059,.778],[s*.598,.128,.778]],
                     [[s*.608,depth,1.235],[s*.618,.112,1.142]],
                     [[s*.605,depth,tail],[s*.622,.102,1.537]]];
        grid(blade,accent,metal);
        const inside=blade.map(row=>row.map(([x,y,z])=>[x-s*.037,y,z]));
        grid(inside,graphite,lacquer);
        for(let n=0;n<2;n++)grid(blade.map((pair,k)=>[pair[n],inside[k][n]]),carbon,lacquer);
        grid([blade[2],inside[2]],graphite,metal);
        grid([[[s*.611,.086,.882],[s*.61,.103,.884]],
              [[s*.627,depth*.68,1.26],[s*.628,.093,1.155]],
              [[s*.627,depth*.68,tail-.064],[s*.628,.083,1.467]]],graphite,lacquer,weave);
        for(let n=0;n<i-2;n++){
          const z=1.213+n*.053;
          rod([s*.63,.049,z],[s*.63,depth*.405,z+.034],.008,accent,metal,6);
        }
        rod([s*.586,.123,.769],[s*.623,.104,1.535],.015,carbon,metal);
        for(const z of [1.133,1.443])rod([s*.612,.065,z],[s*.637,.065,z],.013,steel,metal,6);
      }
      drawing=pumps[i];
      const cover=[0,0,0,0x6ed4e7,0xc7d2ec,0xffc583][i];
      for(const s of [-1,1]){
        const x=s*.317;
        rod([x,.023,1.659],[x,.023,1.716],.08,cover,metal,16);
        rod([x,.023,1.712],[x,.023,1.722],.061,black,rubber,16);
        for(let k=0;k<i+1;k++){
          const a=tau*k/(i+1);
          grid([[.007,a],[.038,a+.25],[.058,a+.54]].map(([r,t])=>
            [t,t+.62].map((ang,n)=>[x+r*Math.sin(ang),.023+r*Math.cos(ang),1.724+.011*n])
          ),steel,metal);
        }
        rod([x,.023,1.715],[x,.023,1.745],.019,graphite,metal,10,.011);
        rod([x,.023,1.744],[x,.023,1.749],.012,cover,metal,6);
      }
    }
    drawing=faces;
  }
  const nozzle = bone('Nozzle');
  rod([0,0,-.04],[0,0,.121],.111,carbon,metal,14,.093);
  rod([0,0,.119],[0,0,.132],.099,steel,metal,14);
  rod([0,0,.132],[0,0,.134],.081,jet,rubber,14);
  rod([0,0,.135],[0,0,.144],.024,graphite,metal,10,.012);
  if(editable){
    for(let i=3;i<6;i++){
      drawing=nozzles[i];
      const cover=[0,0,0,0x67e4c7,0xff745a,0x82b9fa][i];
      const z=.164+(i-3)*.027;
      rod([0,0,.057],[0,0,z],.109,cover,metal,18,.102);
      rod([0,0,z],[0,0,z+.014],.103,steel,metal,18);
      rod([0,0,z+.014],[0,0,z+.016],.085,jet,rubber,18);
      for(let k=0;k<i-1;k++)rod([0,0,.08+k*.026],[0,0,.092+k*.026],.114,carbon,rubber,18);
    }
    drawing=faces;
  }
  const controls = bone('Helm');
  rod([0,-.183,-.14],[0,0,0],.099,carbon,rubber,10,.064);
  rod([-.09,.004,0],[.09,.004,0],.07,black,rubber,10);
  for (const s of [-1,1]) {
    pipe([[s*.076,0,0],[s*.176,.023,.018],[s*.255,.022,.061],[s*.39,.022,.087]],.02,steel,metal);
    rod([s*.241,.021,.054],[s*.398,.021,.088],.025,black,rubber);
    rod([s*.386,.021,.084],[s*.407,.021,.091],.026,red,metal);
    rod([s*.235,.01,.047],[s*.347,-.01,.021],.008,carbon,metal);
    rod([s*.205,.018,.034],[s*.24,.021,.051],.038,graphite,rubber);
  }
  oval(0,.012,0,.13,.062,.061,red);
  grid([[[-.088,-.003,.069],[.088,-.003,.069]],[[-.088,.042,.063],[.088,.042,.063]]],white,rubber,word);

  // RIDER
  const fabric=swatch('suit','color',primary), piping=swatch('suit','shadow',secondary);
  const seam=swatch('suit','accent',accent), cuff=swatch('suit','trim',white);
  const hip = bone('Hips');
  oval(0,.006,.01,.185,.131,.153,black,suit,16);
  rings([[-.022,.174,.142],[.028,.179,.146],[.095,.155,.125]],carbon,suit,18,.84);
  const chest = bone('Vest');
  const torso = [[-.014,.153,.12],[.087,.166,.126],[.22,.187,.136],[.349,.219,.137],
    [.423,.199,.119],[.467,.151,.09],[.478,.081,.073]];
  rings(torso,black,suit,22,.85);
  rings([[.037,.175,.147],[.066,.181,.15],[.163,.192,.151],[.292,.222,.161],[.393,.239,.152],
    [.445,.211,.135],[.47,.172,.115],[.485,.113,.093]],fabric,suit,24,.78);
  rings([[.467,.145,.102],[.485,.12,.102],[.497,.091,.092],[.498,.07,.066]],carbon,suit,24,.81);
  rings([[.036,.174,.145],[.046,.186,.154],[.087,.188,.157],[.096,.187,.151]],black,suit,24,.78);
  rings([[.118,.191,.154],[.148,.196,.157]],carbon,suit,24,.78);
  for (const s of [-1,1]) {
    const a=s>0 ? .785 : PI+.785;
    rings([[.143,.2,.159],[.235,.215,.165],[.345,.24,.161],[.393,.245,.159],[.433,.224,.146],[.468,.184,.124]],
      carbon,suit,10,.78,null,a,a+1.57);
    rings([[.196,.215,.166],[.238,.219,.168]],seam,[.65,.03,.8],10,.78,null,a,a+1.57);
    rod([s*.149,.46,.077],[s*.185,.369,.116],.014,black);
  }
  // Rear race bib and small chest insignia. Geometry follows the vest,
  // preserving legibility through lean, hip extension and head movement.
  rings([[.174,.205,.163],[.266,.223,.168],[.352,.246,.165]],white,[.65,.03,.22],14,.78,number,-.80,.80);
  rings([[.354,.244,.164],[.416,.234,.159]],white,[.65,.03,.22],12,.78,word,-.637,.637);
  rings([[.158,.206,.16],[.185,.214,.166]],piping,suit,10,.78,null,PI-.94,PI+.94);
  rings([[.251,.228,.167],[.36,.243,.161]],white,suit,14,.78,plate,PI-.856,PI+.856);
  rod([0,.42,0],[0,.563,-.014],.078,black,suit,14);

  const shell=swatch('helmet','color',primary), crest=swatch('helmet','shadow',secondary);
  const rim=swatch('helmet','trim',white), glint=swatch('helmet','accent',accent);
  const tint=swatch('visor','color',0x1886a3);
  const head = bone('Helmet');
  rings([[-.153,.081,.129,-.047],[-.136,.124,.166,-.025],[-.104,.14,.171,-.019],
    [-.026,.149,.171,-.004],[.026,.15,.164],[.092,.133,.146],[.138,.096,.117],
    [.162,.053,.064],[.168,0,0]],shell,lacquer,28);
  rings([[-.154,.087,.13,-.048],[-.147,.115,.156,-.037],[-.131,.13,.17,-.026]],black,rubber,24);
  rings([[-.124,.138,.174,-.022],[-.101,.144,.174,-.02],[-.088,.145,.173,-.017]],rim,lacquer,28);
  rings([[-.084,.147,.176,-.016],[-.043,.154,.177,-.008],[.031,.155,.176,-.003],
    [.075,.142,.162]],black,rubber,22,.94,null,1.08,tau-1.08);
  rings([[-.071,.151,.178,-.016],[-.026,.159,.181,-.01],[.037,.156,.18,-.006],[.059,.148,.17,-.003]],
    tint,[.11,.38,.18],24,.93,null,1.24,tau-1.24);
  rings([[-.044,.156,.178,-.006],[.014,.158,.17]],white,lacquer,10,1,emblem,-.40,.40);
  rings([[.034,.15,.167],[.041,.151,.168],[.05,.144,.162]],crest,lacquer,18,1,null,-1.02,1.02);
  for (const s of [-1,1]) {
    // Moulded shell panels and brow peak.
    const stripe = [[.064,.144,.161],[.093,.136,.15],[.139,.099,.12],[.163,.055,.068],[.169,.001,.001]];
    for (const a of [s*.495, Math.PI+s*.495]) rings(stripe,rim,lacquer,6,1,null,a-.194,a+.194);
    const brim=[[[0,.078,-.156],[s*.131,.068,-.087]],[[0,.088,-.211],[s*.14,.072,-.168]],
      [[0,.081,-.212],[s*.14,.065,-.168]],[[0,.069,-.156],[s*.13,.057,-.087]]];
    grid(brim,carbon);
    grid([[brim[0][1],brim[1][1]],[brim[3][1],brim[2][1]]],carbon);
    rod([s*.149,.001,.006],[s*.161,.001,.006],.036,carbon,metal,12);
    rod([s*.16,.001,.006],[s*.164,.001,.006],.022,steel,metal,6);
    rod([s*.164,.001,.006],[s*.165,.001,.006],.01,black,metal,6);
    pipe([[s*.092,-.081,-.144],[s*.067,-.109,-.19],[s*.021,-.11,-.202]],.009,black);
    rod([s*.026,.053,.164],[s*.092,.054,.134],.009,black);
    if (editable) {
      oval(s*.067,-.109,-.19,.01,.01,.01,black,rubber,6,3);
      rod([0,-.111,-.202],[s*.022,-.11,-.202],.009,black);
      oval(s*.026,.053,.164,.01,.01,.01,black,rubber,6,3);
      oval(s*.092,.054,.134,.01,.01,.01,black,rubber,6,3);
    }
    for(let i=0;i<3;i++){
      const theta=.52+i*.167;
      const edge=(a,y)=>[s*.156*Math.sin(a),y,.177*Math.cos(a)-.003];
      grid([[edge(theta-.092,-.036),edge(theta,-.036)],[edge(theta+.03,.009),edge(theta+.122,.009)]],i===2?glint:rim);
    }
  }
  if (editable) {
    // Reflective upper edge and a tinted rear strip make the visor readable
    // from a side view or the chase camera.
    rings([[.043,.156,.18,-.006],[.052,.153,.177,-.005]],tint,[.12,.12,.83],24,.93,null,1.24,tau-1.24);
    rings([[-.086,.151,.178,-.019],[-.068,.153,.178,-.014]],tint,[.12,.17,.86],18,1,null,-1,1);
    for (const s of [-1,1]) {
      drawing=helmets[1];
      // Split cheek guard.
      rings([[-.096,.153,.185,-.02],[-.082,.155,.185,-.02]],glint,lacquer,24,.97,null,1.31,tau-1.31);
      rod([s*.154,.001,.006],[s*.167,.001,.006],.029,glint,lacquer,10);
      drawing=helmets[2];
      // Enduro peak, vented at its base.
      grid([[[0,.095,-.14],[s*.132,.078,-.101]],[[0,.114,-.238],[s*.147,.089,-.204]],
        [[0,.111,-.258],[s*.143,.084,-.224]]],shell);
      rod([0,.112,-.257],[s*.142,.084,-.223],.005,glint);
      rod([s*.126,.078,-.104],[s*.154,.01,-.002],.01,crest);
      drawing=helmets[3];
      // Gloss carbon rear spoiler.
      grid([[[0,.115,.124],[s*.109,.088,.096]],[[0,.11,.199],[s*.121,.087,.147]]],crest,lacquer,weave);
      grid([[[0,.06,.16],[s*.109,.063,.119]],[[0,.11,.199],[s*.121,.087,.147]]],shell);
      rod([0,.108,.199],[s*.122,.087,.147],.006,glint,[.2,.19,.56]);
      drawing=helmets[4];
      // Narrow raised scoop on each side of the crown.
      grid([[[s*.052,.118,-.109],[s*.103,.091,-.1]],[[s*.039,.177,-.026],[s*.089,.154,-.022]],
        [[s*.046,.155,.084],[s*.102,.123,.074]],[[s*.069,.094,.134],[s*.107,.089,.107]]],rim);
      rod([s*.048,.121,-.108],[s*.038,.174,-.029],.007,glint);
      rod([s*.039,.174,-.029],[s*.047,.155,.081],.007,glint);
      drawing=helmets[5];
      // Wraparound cyan pinstripe and larger circular visor lock.
      rod([s*.161,.001,.006],[s*.17,.001,.006],.036,glint,[.24,.36,.5],16);
      rod([s*.17,.001,.006],[s*.172,.001,.006],.023,crest,metal,12);
      pipe([[s*.168,.016,.006],[s*.146,.022,.086],[s*.105,.024,.143],[0,.024,.177]],.005,glint);
    }
    for(let id=6;id<helmets.length;id++){
      drawing=helmets[id];
      for(const s of [-1,1]){
        if(id>=16||[6,9,13,15].includes(id)){
          const disc=id===6?.046:.038;
          rod([s*.156,.001,.006],[s*.168,.001,.006],disc,glint,[.22,.44,.71],18);
          rod([s*.168,.001,.006],[s*.171,.001,.006],disc*.7,crest,metal,16);
          rod([s*.171,.001,.006],[s*.174,.001,.006],disc*.35,rim,metal,16);
        }
        if(id===23){
          for(let k=0;k<3;k++){
            const z=.014+k*.033
            pipe([[s*.16,.009,z],[s*.14,.065,z+.04],[s*.12,.077,z+.059]],.006,crest);
          }
        }
        if([7,10,14,17,20,21].includes(id)){
          const reach=id===7?.226:id===10?.271:.248;
          const peak=[[[0,.098,-.143],[s*.135,.076,-.093]],[[0,.111,-.202],[s*.151,.089,-.173]],
                      [[0,.106,-reach],[s*.148,.078,-reach+.041]]];
          grid(peak,shell);rod(peak[2][0],peak[2][1],.005,glint);
          for(let i=0;i<id%3+1;i++){
            const x=s*(.024+i*.024);
            rod([x,.116-i*.004,-.147],[x,.112-i*.004,-reach+.037],.006,crest);
          }
        }
        if([8,12,16,18,19,22,23].includes(id)){
          pipe([[s*.153,.008,.004],[s*.127,-.067,-.121],[s*.071,-.113,-.176],[0,-.126,-.221]],.013,crest);
          rod([s*.127,-.066,-.121],[s*.075,-.109,-.18],.014,glint);
        }
        if(id===9||id===13){
          grid([[[0,.102,.14],[s*.115,.086,.098]],[[0,.121,.203],[s*.132,.091,.151]],
                [[0,.067,.172],[s*.104,.053,.126]]],shell);
          pipe([[s*.133,.09,.152],[0,.122,.205]],.005,glint,[.23,.19,1.28]);
        }
        if(id===11||id===14){
          const x=s*(id===11?.015:.047);
          const ridge=[[[x,.118,-.103],[x+.031*s,.115,-.102]],[[x,.194,-.018],[x+.026*s,.178,-.018]],
                 [[x,.181,.084],[x+.032*s,.168,.084]],[[x,.085,.151],[x+.028*s,.078,.151]]];
          grid(ridge,glint);
          pipe(ridge.map(row=>row[0]),.008,crest);
        }
        if(id===12||id===15){
          const wing=[[[s*.145,.029,.01],[s*.151,-.025,.004]],[[s*.162,.061,.091],[s*.137,.013,.131]],
            [[s*.15,.138,.177],[s*.154,.091,.157]]];
          grid(wing,rim,metal);
          pipe(wing.map(row=>row[0]),.006,glint,[.14,.33,.88]);
          pipe(wing.map(row=>row[1]),.006,crest,metal);
        }
      }
    }
    drawing=faces;
  }
  const limbs = [];
  for (const s of [-1,1]) {
    const thigh = bone('Thigh ' + s);
    rings([[-.04,.083,.079],[.02,.104,.107],[.119,.108,.114],[.242,.096,.1],[.38,.077,.076],[.44,.069,.068]],
      black,suit,14);
    const out=s*PI/2;
    rings([[.039,.107,.112],[.13,.113,.117],[.241,.099,.107],[.322,.092,.094]],carbon,suit,8,1,null,out-.99,out+.99);
    rings([[.217,.11,.112],[.245,.11,.109]],fabric,suit,8,1,null,out-.99,out+.99);
    const shin = bone('Shin ' + s);
    oval(0,.009,0,.081,.085,.09,carbon,suit);
    rings([[0,.077,.074],[.103,.076,.081],[.171,.078,.08],[.32,.052,.054],[.431,.051,.051]],black,suit,12);
    rings([[.206,.076,.082],[.236,.073,.076]],cuff,suit,12);
    rings([[.26,.07,.07],[.287,.071,.071],[.409,.066,.066],[.44,.059,.059]],carbon,rubber);
    rings([[.303,.072,.072],[.329,.07,.071]],fabric,rubber);
    owner=0;
    const fx=s*.356;
    rings([[.268,.051,.139,.272,fx],[.274,.076,.157,.272,fx],[.306,.076,.157,.272,fx],
      [.339,.071,.137,.289,fx],[.39,.069,.092,.341,fx],[.432,.057,.068,.361,fx]],black,rubber,14,.7);
    rings([[.279,.077,.158,.272,fx],[.291,.078,.158,.272,fx]],graphite,rubber,14,.7);
    rings([[.354,.08,.119,.307,fx],[.369,.078,.112,.317,fx]],fabric,rubber,14,.7);
    const arm = bone('Bicep ' + s);
    oval(0,.01,0,.086,.092,.086,black,suit);
    rings([[-.06,.062,.073],[-.018,.09,.094],[.054,.091,.091],[.136,.077,.077],
      [.203,.069,.072],[.293,.059,.061]],carbon,suit,14);
    rings([[-.093,.016,.016],[-.079,.058,.057],[-.046,.09,.09],[-.01,.104,.104],[.011,.104,.107],
      [.078,.096,.097],[.105,.089,.09]],fabric,suit,18);
    rings([[.097,.094,.095],[.155,.082,.08]],cuff,suit,18);
    rings([[.155,.082,.08],[.177,.078,.078]],fabric,suit,18);
    for(let i=0;i<3;i++){
      const a=out-.45+i*.32;
      rings([[.018,.106,.11],[.078,.101,.099]],i===2?seam:cuff,suit,3,1,null,a,a+.144);
    }
    if(editable){
      for(let id=6;id<suits.length;id++){
        drawing=suits[id];
        const style=id-6,n=(style%3)+1;
        const accent=id===15||id===13?seam:cuff;
        if(id>=10){
          rings([[-.097,.016,.016],[-.079,.062,.065],[-.041,.098,.102],[.008,.117,.116],[.038,.111,.117]],
            id%2?fabric:piping,suit,16);
        }
        if(id===11||id===14){
          for(let k=0;k<3;k++){
            const a=out-.72+k*.55;
            rings([[-.041,.101,.106],[.008,.122,.124],[.038,.115,.124],[.099,.102,.102]],k===1?seam:cuff,suit,4,1,null,a,a+.265);
          }
        }else{
          for(let k=0;k<n;k++){
            const y=.04+.031*k;
            rings([[y,.117-y*.14,.118-y*.14],[y+.019,.114-y*.14,.115-y*.14]],
                   k%2?piping:accent,id===13?[.37,.27,1.3]:suit,16);
          }
        }
        if(id===15)rings([[.09,.11,.11],[.146,.095,.095]],seam,metal,16);
      }
      drawing=faces;
    }
    const fore = bone('Forearm ' + s);
    oval(0,.002,0,.061,.06,.061,black,suit);
    rings([[0,.057,.058],[.086,.067,.065],[.165,.056,.057],[.279,.038,.042]],black,suit,14);
    rings([[.094,.067,.066],[.13,.066,.066],[.229,.05,.048]],graphite,suit,14);
    rings([[.188,.058,.057],[.21,.056,.055]],fabric,suit,14);
    rings([[.223,.057,.055],[.27,.053,.052]],black,rubber,14);
    if(editable){
      for(let id=6;id<suits.length;id++){
        drawing=suits[id];
        const cuffStyle=id===13?[.34,.28,1.2]:suit;
        rings([[.136,.068,.068],[.166,.063,.062],[.191,.061,.062]],
              id%2?fabric:piping,cuffStyle,12);
        for(let a=0;a<(id===15?3:id%2+1);a++){
          const y=.184+a*.022;
          rings([[y,.062,.061],[y+.011,.06,.061]],a%2?cuff:seam,cuffStyle,12);
        }
      }
      drawing=faces;
    }
    const hand = bone('Glove ' + s);
    oval(0,0,0,.058,.049,.065,black,rubber);
    oval(0,.025,.007,.053,.03,.058,fabric,rubber);
    for (let i=0;i<4;i++) {
      const x=s*(i-1.5)*.023;
      rod([x,.026,-.027],[x,-.012,-.042],.012,carbon,rubber,6);
    }
    limbs.push({s, thigh,shin,arm,fore,hand});
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setAttribute('finish',new THREE.Float32BufferAttribute(surfaces,3));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skin,4));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const standardCount=faces.length;
  for(const group of Object.values(variants))for(const variant of group)faces.push(...variant);
  geo.setIndex(faces);
  geo.computeVertexNormals();
  // BufferGeometry now owns typed copies. Release the construction arrays.
  for(const data of [vertices,faces,uvs,colors,surfaces,skin,weights])data.length=0;

  const mesh = new THREE.SkinnedMesh(geo, paint ||= makePaint());
  mesh.name = group.name + ' | RX-3';
  group.add(mesh);
  for (const b of bones.slice(1)) base.add(b);
  mesh.add(base);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(new V(0,.5,0),2.35);
  mesh.castShadow = mesh.receiveShadow = true;
  if (editable) {
    const indexBuffer=geo.index, colorBuffer=geo.attributes.color, uvBuffer=geo.attributes.uv;
    const pos=geo.attributes.position,finish=geo.attributes.finish,original=finish.array.slice();
    for(const buffer of [indexBuffer,colorBuffer,uvBuffer,finish])buffer.setUsage(THREE.DynamicDrawUsage);
    let last;
    const rgb = new THREE.Color();
    group.userData.customize = raw => {
      const style={...cleanStyle(raw),...cleanTune(raw)};
      const {helmet,visor,suit,number,hull,decal,kit}=style;
      const label=String(number).padStart(2,'0');
      if (number!==last?.number) {
        changeBadge(label);
        group.name='WAKE '+label;
        mesh.name=group.name+' | RX-3';
      }
      if (Object.keys(variants).some(key=>style[key]!==last?.[key])) {
        let end=standardCount;
        for(const [key,choices] of Object.entries(variants)) {
          const part=choices[style[key]];
          indexBuffer.array.set(part,end);
          end+=part.length;
        }
        geo.setDrawRange(0,end);
        indexBuffer.needsUpdate=true;
      }
      const basePaint=styleOptions.hull[hull];
      const scheme={
        helmet:styleOptions.helmet[helmet], visor:styleOptions.visor[visor],
        suit:styleOptions.suit[suit], hull:basePaint,
        vinyl:{
          rail:[basePaint.trim,basePaint.accent,white,basePaint.color][decal]??white,
          cowl:[basePaint.trim,black,basePaint.accent,basePaint.color][decal]??styleOptions.decal[decal].color,
          logo:decal===3?basePaint.color:white
        }
      };
      for (const slot of slots) {
        const color=scheme[slot.part][slot.key];
        if (color===slot.last)continue;
        slot.last=color;
        rgb.set(color);
        const entry=scheme[slot.part];
        const hullPaint=slot.part==='hull'&&slot.key==='color';
        const tint=slot.part==='visor';
        const end=(hullPaint||tint)&&entry.end?new THREE.Color(entry.end):null;
        const tmp=new THREE.Color();
        for (const offset of slot.offsets){
          const i=offset/3;
          if(end){
            const ratio=THREE.MathUtils.clamp(hullPaint?(pos.getZ(i)+1.5)/2.87:(.06-pos.getY(i))/.13,0,1);
            tmp.copy(rgb).lerp(end,ratio).toArray(colorBuffer.array,offset);
          }else rgb.toArray(colorBuffer.array,offset);
          if(hullPaint||tint){
            const use=entry.id&&original[offset+1]<.6;
            finish.array[offset]=use?(tint?.07:entry.roughness):original[offset];
            finish.array[offset+1]=use?(tint?.58:entry.metalness):original[offset+1];
          }
        }
        if(hullPaint||tint)finish.needsUpdate=true;
        colorBuffer.needsUpdate=true;
      }
      if (decal!==last?.decal) {
        for(const {start,tiles,width,height,flip,stations} of decals) {
          const tile=decal<4?tiles[decal]:tiles[0]===emblem?emblem:tiles[0]===plate?word:wraps[decal-4];
          let offset=start;
          for(let i=0;i<height;i++)for(let j=0;j<width;j++){
            const u=tile===checks?stations[j]:flip?1-j/(width-1):j/(width-1), v=i/(height-1);
            uvBuffer.array[offset++]=tile?(tile[0]+tile[2]*u)/2048:.004;
            uvBuffer.array[offset++]=tile?1-(tile[1]+tile[3]*(1-v))/1024:.992;
          }
        }
        uvBuffer.needsUpdate=true;
      }
      last=style;
    };
    // Extract a display replica without allocating another complete RX-3 or
    // changing the shared number atlas. Never yield while the override is live.
    group.userData.copyHelmet = (helmet,copy) => {
      const saved=last;
      try {
        group.userData.customize({...saved,helmet,visor:0});
        return copy(group,true);
      } finally { group.userData.customize(saved); }
    };
    group.userData.customize();
  }
  const v1 = new V(), v2 = new V(), pivot = new V(), axis = new V(), pole = new V(), seg = new V();
  const angles = new E();
  function joint(b,start,end,len) {
    seg.subVectors(end,start);
    b.position.copy(start);
    b.scale.y=seg.length()/len;
    b.quaternion.setFromUnitVectors(up,seg.normalize());
  }
  // Two-bone IK keeps feet planted and both hands in contact with the bars
  // as the driver moves laterally and rises off the seat.
  function ik(root,tip,a,b,dx,dy,dz) {
    axis.subVectors(v2,v1);
    const d=axis.length();
    axis.normalize();
    pole.set(dx,dy,dz);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const h=(a*a-b*b+d*d)/(2*d);
    pivot.copy(v1).addScaledVector(axis,h).addScaledVector(pole,Math.sqrt(Math.max(.002,a*a-h*h)));
    joint(root,v1,pivot,a);
    joint(tip,pivot,v2,b);
  }
  group.userData.pose = (steer=0,throttle=0,speed=0,air=0,t=0) => {
    const rush = Math.min(1,Math.max(0,speed/31));
    const lean = steer*(.24+.76*rush);
    const breathe = Math.sin(3.2*t+index)*.006;
    const brace = Math.abs(lean);
    const crouch = .27+.205*rush+.058*throttle+.055*brace-.08*air;
    nozzle.position.set(0,.013,1.645);
    nozzle.rotation.y=-.38*steer;
    controls.position.set(0,.858,-.398);
    controls.rotation.y=-steer*.32;
    hip.position.set(.082*lean,.755+.045*rush+.084*air+.024*brace+breathe,.309+.052*rush-.064*air-.055*brace);
    hip.rotation.set(-.1,-.09*steer,-.1*lean,'YXZ');
    chest.position.copy(hip.position);
    chest.quaternion.setFromEuler(angles.set(-crouch,-.21*steer,-.3*lean,'YXZ'));
    head.position.set(0,.65,-.048).applyQuaternion(chest.quaternion).add(chest.position);
    head.quaternion.setFromEuler(angles.set(-.052-.055*rush+.055*air+.018*Math.sin(2*t),-.43*steer,-.22*lean,'YXZ'));
    for (const {s,thigh,shin,arm,fore,hand} of limbs) {
      v1.set(.107*s,-.014,-.012).applyQuaternion(hip.quaternion).add(hip.position);
      v2.set(s*.356,.365,.357);
      ik(thigh,shin,.44,.43,s*.37,.14,-1);
      v1.set(s*.213,.372,-.012).applyQuaternion(chest.quaternion).add(chest.position);
      v2.set(s*.324,.025,.075).applyQuaternion(controls.quaternion).add(controls.position);
      ik(arm,fore,.319,.305,s*(.62+.28*rush),-.78,1);
      arm.scale.y*=.319/.294;
      fore.scale.y*=.305/.283;
      hand.position.copy(v2);
      hand.quaternion.copy(controls.quaternion);
    }
  };
  group.userData.pose();
  return group;
}
