import * as THREE from 'three';

// All liveries share a single small decal sheet. Plain surfaces sample its
// unprinted margin, so the vehicle, rider and type can be drawn in one call.
const numbers = ['07', '31', '86', '24', '55', '19'];
const liveries = [
  [0xff4912, 0xc61b09, 0xffdc52],
  [0x00c8e6, 0x115bc7, 0xdfef39],
  [0xc5f51e, 0x498016, 0x13eff3],
  [0xea305e, 0x9e0d53, 0xffcd62],
  [0x9754ff, 0x401799, 0x29f3cc],
  [0xffc502, 0xe3670c, 0x00e8c9],
];
let paint;
const runningLights={value:0};
export function setRunningLights(on){runningLights.value=on?1:0}
const word = [380, 18, 610, 122], plate = [380, 166, 610, 154];
const emblem = [380, 340, 302, 142], dash = [714, 344, 276, 138];
const weave = [380, 504, 610, 492];
const badge = i => [20, 20 + 164 * i, 332, 144];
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
  atlas.width = atlas.height = 1024;
  const c = atlas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 1024, 1024);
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
  for (let i = 0; i < numbers.length; i++) {
    const [, y] = badge(i);
    text(numbers[i], 80, y + 130, 166, 174, ink);
    for (const x of [48, 63, 290, 305]) {
      c.save();
      c.translate(x, y+12);
      c.transform(1, 0, -.22, 1, 0, 0);
      c.fillStyle = ink;
      c.fillRect(0, 0, 8, 118);
      c.restore();
    }
  }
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
    for (let y = 502; y < 999; y += 8) {
      c.fillStyle = (((x + y) / 8) & 1) ? '#f8f8f8' : '#c1c1c1';
      c.fillRect(x, y, 8, 8);
    }
  }
  const tex = new THREE.CanvasTexture(atlas);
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
  const [red, shade, flash] = liveries[index];
  const number = badge(index);
  const group = new THREE.Group();
  group.name = 'WAKE ' + numbers[index];
  const vertices = [], faces = [], uvs = [], colors = [], surfaces = [], skin = [], weights = [];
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
    if (!inkCache.has(color)) inkCache.set(color, new THREE.Color(color));
    const c = inkCache.get(color);
    colors.push(c.r,c.g,c.b);
    surfaces.push(finish[0],finish[1],finish[2]||0);
    if (tile) uvs.push((tile[0]+tile[2]*u)/1024, 1-(tile[1]+tile[3]*(1-v))/1024);
    else uvs.push(.008,.992);
  }
  function grid(rows, color, finish=lacquer, tile=null, wrap=false, flip=false) {
    const begin = vertices.length / 3, n = rows[0].length;
    for (let i=0; i<rows.length; i++) {
      for (let j=0; j<n; j++) {
        point(rows[i][j], color,finish,tile, flip?1-j/(n-1):j/(n-1), i/(rows.length-1));
        if (i && (j<n-1 || wrap)) {
          const a = begin+(i-1)*n+j, b = j<n-1 ? a+1 : a+1-n;
          faces.push(a,b,a+n,b,b+n,a+n);
        }
      }
    }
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
    grid(rail.map(r=>[ridge(r,0),ridge(r,.72)]),white);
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
          grid(strip.slice(0,6),scheme[k],finish);
          grid([0,1].map(j=>strip.slice(5,8).map(r=>r[j])),white,finish,plate,false,s>0);
          grid(strip.slice(7),scheme[k],finish);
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
  fairing(nose,noseBands,[carbon,shade,white,white,jet,red,shade,red,carbon,black],lacquer,true);
  grid(nose.slice(3,5).map(([z,w,lo,hi])=>[[w*.206,hi-.002,z],[0,hi+.004,z],[-w*.206,hi-.002,z]]),white,lacquer,emblem);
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
    [carbon,carbon,black,shade,red,white,carbon,carbon]);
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
  const nozzle = bone('Nozzle');
  rod([0,0,-.04],[0,0,.121],.111,carbon,metal,14,.093);
  rod([0,0,.119],[0,0,.132],.099,steel,metal,14);
  rod([0,0,.132],[0,0,.134],.081,jet,rubber,14);
  rod([0,0,.135],[0,0,.144],.024,graphite,metal,10,.012);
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
  const hip = bone('Hips');
  oval(0,.006,.01,.185,.131,.153,black,suit,16);
  rings([[-.022,.174,.142],[.028,.179,.146],[.095,.155,.125]],carbon,suit,18,.84);
  const chest = bone('Vest');
  const torso = [[-.014,.153,.12],[.087,.166,.126],[.22,.187,.136],[.349,.219,.137],
    [.423,.217,.123],[.47,.167,.102],[.486,.085,.083]];
  rings(torso,black,suit,22,.85);
  rings([[.037,.175,.147],[.066,.181,.15],[.163,.192,.151],[.292,.222,.161],[.393,.239,.152],
    [.445,.202,.129],[.47,.172,.115],[.478,.113,.093]],red,suit,24,.78);
  rings([[.036,.174,.145],[.046,.186,.154],[.087,.188,.157],[.096,.187,.151]],black,suit,24,.78);
  rings([[.118,.191,.154],[.148,.196,.157]],carbon,suit,24,.78);
  for (const s of [-1,1]) {
    const a=s>0 ? .785 : PI+.785;
    rings([[.143,.2,.159],[.235,.215,.165],[.345,.24,.161],[.433,.219,.143],[.468,.183,.128]],
      carbon,suit,10,.78,null,a,a+1.57);
    rings([[.196,.215,.166],[.238,.219,.168]],flash,[.65,.03,.8],10,.78,null,a,a+1.57);
    rod([s*.149,.46,.077],[s*.185,.369,.116],.014,black);
  }
  // Rear race bib and small chest insignia. Geometry follows the vest,
  // preserving legibility through lean, hip extension and head movement.
  rings([[.174,.205,.163],[.266,.223,.168],[.352,.246,.165]],white,[.65,.03,.22],14,.78,number,-.80,.80);
  rings([[.354,.244,.164],[.416,.234,.159]],white,[.65,.03,.22],12,.78,word,-.637,.637);
  rings([[.158,.206,.16],[.185,.214,.166]],shade,suit,10,.78,null,PI-.94,PI+.94);
  rings([[.251,.228,.167],[.36,.243,.161]],white,suit,14,.78,plate,PI-.856,PI+.856);
  rod([0,.42,0],[0,.563,-.014],.078,black,suit,14);

  const head = bone('Helmet');
  rings([[-.153,.081,.129,-.047],[-.136,.124,.166,-.025],[-.104,.14,.171,-.019],
    [-.026,.149,.171,-.004],[.026,.15,.164],[.092,.133,.146],[.138,.096,.117],
    [.162,.053,.064],[.168,0,0]],red,lacquer,28);
  rings([[-.154,.087,.13,-.048],[-.147,.115,.156,-.037],[-.131,.13,.17,-.026]],black,rubber,24);
  rings([[-.124,.138,.174,-.022],[-.101,.144,.174,-.02],[-.088,.145,.173,-.017]],white,lacquer,28);
  rings([[-.084,.147,.176,-.016],[-.043,.154,.177,-.008],[.031,.155,.176,-.003],
    [.075,.142,.162]],black,rubber,22,.94,null,1.08,tau-1.08);
  rings([[-.071,.151,.178,-.016],[-.026,.159,.181,-.01],[.037,.156,.18,-.006],[.059,.148,.17,-.003]],
    0x1886a3,glass,24,.93,null,1.24,tau-1.24);
  rings([[-.044,.156,.178,-.006],[.014,.158,.17]],white,lacquer,10,1,emblem,-.40,.40);
  rings([[.034,.15,.167],[.041,.151,.168],[.05,.144,.162]],shade,lacquer,18,1,null,-1.02,1.02);
  for (const s of [-1,1]) {
    // Moulded shell panels and brow peak.
    const stripe = [[.064,.144,.161],[.093,.136,.15],[.139,.099,.12],[.163,.055,.068],[.169,.001,.001]];
    for (const a of [s*.495, Math.PI+s*.495]) rings(stripe,white,lacquer,6,1,null,a-.194,a+.194);
    grid([[[0,.078,-.156],[s*.131,.068,-.087]],[[0,.088,-.211],[s*.14,.072,-.168]]],carbon);
    rod([s*.149,.001,.006],[s*.161,.001,.006],.036,carbon,metal,12);
    rod([s*.16,.001,.006],[s*.164,.001,.006],.022,steel,metal,6);
    rod([s*.164,.001,.006],[s*.165,.001,.006],.01,black,metal,6);
    pipe([[s*.094,-.081,-.151],[s*.067,-.109,-.19],[s*.023,-.11,-.206]],.009,black);
    rod([s*.03,.053,.164],[s*.093,.054,.134],.009,black);
    for(let i=0;i<3;i++){
      const theta=.52+i*.167;
      const edge=(a,y)=>[s*.156*Math.sin(a),y,.177*Math.cos(a)-.003];
      grid([[edge(theta-.092,-.036),edge(theta,-.036)],[edge(theta+.03,.009),edge(theta+.122,.009)]],i===2?flash:white);
    }
  }
  const limbs = [];
  for (const s of [-1,1]) {
    const thigh = bone('Thigh ' + s);
    rings([[-.04,.083,.079],[.02,.104,.107],[.119,.108,.114],[.242,.096,.1],[.38,.077,.076],[.44,.069,.068]],
      black,suit,14);
    const out=s*PI/2;
    rings([[.039,.107,.112],[.13,.113,.117],[.241,.099,.107],[.322,.092,.094]],carbon,suit,8,1,null,out-.99,out+.99);
    rings([[.217,.11,.112],[.245,.11,.109]],red,suit,8,1,null,out-.99,out+.99);
    const shin = bone('Shin ' + s);
    oval(0,.009,0,.081,.085,.09,carbon,suit);
    rings([[0,.077,.074],[.103,.076,.081],[.171,.078,.08],[.32,.052,.054],[.431,.051,.051]],black,suit,12);
    rings([[.206,.076,.082],[.236,.073,.076]],white,suit,12);
    rings([[.26,.07,.07],[.287,.071,.071],[.409,.066,.066],[.44,.059,.059]],carbon,rubber);
    rings([[.303,.072,.072],[.329,.07,.071]],red,rubber);
    owner=0;
    const fx=s*.356;
    rings([[.268,.051,.139,.272,fx],[.274,.076,.157,.272,fx],[.306,.076,.157,.272,fx],
      [.339,.071,.137,.289,fx],[.39,.069,.092,.341,fx],[.432,.057,.068,.361,fx]],black,rubber,14,.7);
    rings([[.279,.077,.158,.272,fx],[.291,.078,.158,.272,fx]],graphite,rubber,14,.7);
    rings([[.354,.08,.119,.307,fx],[.369,.078,.112,.317,fx]],red,rubber,14,.7);
    const arm = bone('Bicep ' + s);
    oval(0,.01,0,.092,.098,.093,black,suit);
    rings([[-.06,.062,.073],[-.018,.093,.1],[.054,.095,.096],[.136,.077,.077],
      [.203,.069,.072],[.293,.059,.061]],carbon,suit,14);
    rings([[-.068,.054,.065],[-.032,.092,.093],[.003,.1,.103],[.078,.096,.094],[.105,.089,.09]],
      red,suit,14);
    rings([[-.093,.016,.016],[-.079,.058,.057],[-.046,.088,.088],[-.01,.103,.101],[.008,.103,.106]],red,suit,14);
    rings([[.097,.093,.094],[.155,.082,.08]],white,suit,14);
    rings([[.156,.081,.08],[.177,.078,.078]],red,suit,14);
    for(let i=0;i<3;i++){
      const a=out-.45+i*.32;
      rings([[.018,.106,.11],[.078,.101,.099]],i===2?flash:white,suit,3,1,null,a,a+.144);
    }
    const fore = bone('Forearm ' + s);
    oval(0,.002,0,.061,.06,.061,black,suit);
    rings([[0,.057,.058],[.086,.067,.065],[.165,.056,.057],[.279,.038,.042]],black,suit,14);
    rings([[.094,.067,.066],[.13,.066,.066],[.229,.05,.048]],graphite,suit,14);
    rings([[.188,.058,.057],[.21,.056,.055]],red,suit,14);
    rings([[.223,.057,.055],[.27,.053,.052]],black,rubber,14);
    const hand = bone('Glove ' + s);
    oval(0,0,0,.058,.049,.065,black,rubber);
    oval(0,.025,.007,.053,.03,.058,red,rubber);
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
  geo.setIndex(faces);
  geo.computeVertexNormals();

  const mesh = new THREE.SkinnedMesh(geo, paint ||= makePaint());
  mesh.name = group.name + ' | RX-3';
  group.add(mesh);
  for (const b of bones.slice(1)) base.add(b);
  mesh.add(base);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(new V(0,.5,0),2.35);
  mesh.castShadow = mesh.receiveShadow = true;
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
