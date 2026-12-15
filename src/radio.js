import {additions} from './airplay.js'

// Retain the original station and track order for existing saves.
export const stations = [
  {name:'APEX FM', genre:'Liquid DnB', fm:'98.7', tracks:['Aerial Shift','Prism Chase']},
  {name:'NIGHTRUN', genre:'Synthwave', fm:'104.2', tracks:['Chrome Tides','Violet Interchange']},
  {name:'PALM CLUB', genre:'Tropical House', fm:'92.5', tracks:['Guava Drift','Cabana Bounce']},
  {name:'REDLINE', genre:'Big Beat', fm:'106.8', tracks:[]},
  {name:'BLUE HOUR', genre:'UK Garage', fm:'96.1', tracks:[]},
  {name:'ORBIT FM', genre:'Trance', fm:'101.4', tracks:[]}
];
// Positions and lengths are sixteenth notes, pitches are diatonic degrees.
const originals=[
  {
    bpm:174, key:53, chords:[6,4,1,5, 2,4,6,5],
    melody:[
      '0.13.3 3.12 6.10.3 10.8 12.9 14.10',
      '0.11.5 6.10 8.8.3 11.6 14.8',
      '0.12.4 6.10 8.8.3 11.9 14.10',
      '0.9.4 5.7.2 8.5.3 12.9 14.12',
      '0.9 3.11.3 7.13 10.11.3 14.9',
      '0.8.4 4.6 7.8.4 12.11.2 14.12',
      '0.13.4 5.15 7.13.3 11.12.2 13.10.3',
      '0.12.5 6.9.4 11.7.2 14.12'
    ]
  },{
    bpm:168, key:56, chords:[1,3,6,4, 4,5,3,6],
    melody:[
      '0.8 2.10 4.12.3 8.10 10.12 12.15.3',
      '0.14.3 3.12.4 8.10.3 12.7 14.8',
      '0.10.3 3.13.2 6.12 8.10.4 13.8.3',
      '0.6.4 6.8.3 10.11 12.10 14.9',
      '0.11.3 4.13.3 8.15.6 14.13',
      '0.12.4 4.9.3 8.7 10.9 12.12.4',
      '0.10.4 6.12 8.14.3 11.12 14.10',
      '0.13.5 6.12 8.10.5 14.6'
    ]
  },{
    bpm:114, key:62, chords:[6,4,5,3, 4,1,5,6],
    melody:[
      '0.6.3 3.8 6.10.5 12.8.2 14.6',
      '0.4.4 6.6 8.8.5 14.10',
      '0.9.3 3.7.3 6.5.4 12.7 14.9',
      '0.10.6 8.7.3 12.5 14.3',
      '0.8.5 6.11 8.13.5 14.11',
      '0.12.3 4.10 6.8.6 14.5',
      '0.9.3 3.7 6.9.3 10.12.4 14.9',
      '0.10.6 8.8.3 12.6.4'
    ]
  },{
    bpm:122, key:55, chords:[2,6,4,5, 6,5,1,4],
    melody:[
      '0.9.3 4.13 6.11 8.9.4 12.6.3',
      '0.8 2.10.3 6.13.4 11.12 14.10',
      '0.11.4 4.13.3 8.8.4 12.6 14.8',
      '0.7.5 6.9 8.12.6 14.7',
      '0.6 2.8 4.10.4 8.13.5 14.15',
      '0.14.4 4.12.4 10.9.3 14.7',
      '0.8.5 6.10 8.12 10.15.4 14.12',
      '0.13.6 8.11.4 12.8.3'
    ]
  },{
    bpm:126, key:60, chords:[1,5,6,4, 2,4,1,5],
    melody:[
      '0.10 3.10 5.12.3 8.10 11.8.3 14.6',
      '0.7.3 3.9 6.7 8.5.3 11.7 14.9',
      '0.10 3.10 5.13.3 8.10 11.8.3 14.6',
      '0.4.3 3.6 6.8.3 11.6.3 14.8',
      '0.9.3 3.11 6.13.3 10.11 12.9 14.6',
      '0.8.3 3.6 6.4.4 11.8 14.11',
      '0.12.3 3.10 6.8.3 10.10 12.8 14.6',
      '0.5.3 4.7.3 8.9.4 13.7 15.8.1'
    ]
  },{
    bpm:118, key:57, chords:[4,3,2,5, 1,6,2,5],
    melody:[
      '0.11.3 4.8 6.6.3 10.8 12.11.3',
      '0.10 3.7 6.5.4 11.7 14.10',
      '0.9.3 4.6 6.4.3 10.6 12.9.3',
      '0.7 3.9.3 6.12 8.9.4 14.7',
      '0.8.3 4.10.3 8.12 11.10 14.8',
      '0.6.4 6.8 8.10.3 11.13 14.10',
      '0.9 3.11 6.13.3 10.11 12.9.3',
      '0.5.3 3.7 6.9.3 11.12.4'
    ]
  }
];
for(const score of originals) score.notes=score.melody.map(line=>{
  const row=[];
  for(const event of line.split(' ')){
    const [step,d,len=2]=event.split('.').map(Number);
    row[step]={d,len};
  }
  return row;
});

const scores=stations.map((station,i)=>{
  const first=originals.slice(i*2,i*2+station.tracks.length)
  station.tracks.push(...additions[i].map(song=>song.title))
  return [...first,...additions[i]]
})

const scale=[0,2,4,5,7,9,11];
const note=(key,degree)=>key+12*Math.floor((degree-1)/7)+scale[((degree-1)%7+7)%7];
const clamp=x=>Math.max(0,Math.min(1,x));
const tau=Math.PI*2;

// Render a small bank of pitched, phase-continuous loops and one-shot drums
// once per session. Voices share PCM data and use hardware-timed note starts.
function* renderBank() {
  const rate=32000, bank={};
  let state=346374;
  function random() {
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/2147483648-1;
  }
  function* sample(name,duration,render) {
    const buffer=new AudioBuffer({length:Math.round(rate*duration),sampleRate:rate,numberOfChannels:1});
    const d=buffer.getChannelData(0);
    for(let base=0;base<d.length;base+=4096){
      const end=Math.min(base+4096,d.length);
      for(let i=base;i<end;i++)d[i]=render(i/rate,i);
      yield;
    }
    bank[name]=buffer;
  }
  const sine=new Float32Array(8192),saw=new Float32Array(8192),pulse=new Float32Array(8192);
  for(let i=0;i<sine.length;i++){
    if((i&511)===0)yield;
    const a=tau*i/8192;
    sine[i]=Math.sin(a);
    for(let n=1;n<=18;n++){
      const v=Math.sin(a*n)*Math.exp(-n*.136)/n;
      saw[i]+=v*.76;
      if(n%2) pulse[i]+=v*.93;
    }
  }
  const s=x=>sine[(8192*x)&8191], w=x=>saw[(8192*x)&8191], p=x=>pulse[(8192*x)&8191];
  // Detuned oscillators close on whole cycles at two seconds.
  yield* sample('pad',2,t=>.32*w(218.5*t)+.34*w(221*t)+.23*s(220*t)+.16*w(439.5*t)+.1*p(110*t));
  yield* sample('reed',2,t=>.39*p(220*t+.021*s(5*t))+.32*s(219*t)+.21*w(221.5*t)+.14*s(440*t));
  yield* sample('brass',2,t=>.41*w(220*t)+.36*w(218*t)+.29*w(222*t)+.12*w(440*t)+.1*s(110*t));
  yield* sample('keys',2,t=>.75*s(220*t+.095*s(440*t))+.18*s(440.5*t)+.11*s(659*t));
  yield* sample('glass',2,t=>.65*s(220*t+.15*s(220*t))+.14*s(441*t)+.13*s(659.5*t)+.081*s(881*t));
  yield* sample('reedBass',2,t=>.65*s(55*t)+.29*w(54.5*t)+.27*w(55.5*t)+.13*s(110*t));
  yield* sample('analog',2,t=>.48*s(55*t)+.36*w(55*t)+.25*p(55.5*t)+.13*w(110*t));
  yield* sample('round',2,t=>.77*s(55*t)+.22*s(110*t)+.089*s(165*t)+.12*w(54.5*t));
  yield* sample('mallet',2,t=>
    .72*s(220*t+.25*Math.exp(-t*14)*s(440*t))+.22*s(440*t)+.16*s(891*t)*Math.exp(-t*11)
    +random()*.15*Math.exp(-t*138));
  for(let j=0;j<3;j++){
    const base=[54,48,51][j], pitch=[116,99,131][j], decay=[14,9.6,11][j];
    yield* sample('kick'+j,.57,t=>Math.tanh(
      1.58*s(base*t+pitch*(1-Math.exp(-t*37))/37)*Math.exp(-t*decay)
      +.45*random()*Math.exp(-t*359)+.24*s(380*t)*Math.exp(-t*89)));
  }
  let lp=0, hp=0;
  function band(a,b) {
    lp+=a*(random()-lp); hp+=b*(lp-hp); return lp-hp;
  }
  yield* sample('snare',.38,t=>.57*s(191*t+.71*(1-Math.exp(-t*59)))*Math.exp(-t*25)
    +.24*s(327*t)*Math.exp(-t*36)+1.24*band(.69,.094)*Math.exp(-t*17));
  yield* sample('clap',.35,t=>{
    const i=Math.min(3,Math.floor(t/.011));
    return 1.6*band(.56,.16)*Math.exp(-(i<3?160:19)*(t-i*.011));
  });
  yield* sample('gateSnare',.39,t=>.55*s(163*t+.51*(1-Math.exp(-t*65)))*Math.exp(-t*17)
    +1.35*band(.57,.05)*Math.exp(-t*9)*clamp((.238-t)*33));
  yield* sample('tom',.42,t=>.83*s(153*t+.9*(1-Math.exp(-t*33)))*Math.exp(-t*15)+.29*band(.47,.05)*Math.exp(-t*32));
  yield* sample('bongo',.24,t=>.68*s(296*t+.44*(1-Math.exp(-t*72)))*Math.exp(-t*26)+.23*s(462*t)*Math.exp(-t*34)+.47*random()*Math.exp(-t*171));
  yield* sample('rim',.1,t=>(.58*s(876*t)+.42*s(1343*t)+.31*band(.84,.26))*Math.exp(-t*63));
  yield* sample('hat',.127,t=>(1.03*band(.98,.66)+.092*(s(8145*t)+s(9272*t)))*Math.exp(-t*59));
  yield* sample('open',.48,t=>(.97*band(.91,.5)+.056*(s(7680*t)+s(10673*t)))*Math.exp(-t*13));
  yield* sample('shaker',.123,t=>band(.96,.63)*clamp(t*98)*Math.exp(-t*42));
  yield* sample('crash',1.98,t=>(.71*band(.84,.43)+.055*(s(6755*t)+s(8318*t)+s(4551*t)))*Math.exp(-t*3.54));
  yield* sample('rise',2,t=>.8*band(.21+t*.31,.14+t*.13)*Math.pow(t*.5,2.4)*clamp((2-t)*31));
  yield* sample('dial',.16,t=>(band(.67,.22)*.68+.17*s(1150*t-2140*t*t))*Math.sin(Math.PI*t/.16)*Math.exp(-t*9));
  // High registers and bass tones for the additional arrangements.
  yield* sample('air',1,t=>.28*w(220*t)+.24*w(218*t)+.23*w(222*t)+.18*w(219*t)+.18*w(221*t)+.12*s(440*t));
  yield* sample('organ',1,t=>.62*s(220*t)+.31*s(440*t)+.19*s(660*t)+.14*s(881*t)+.08*s(1321*t));
  yield* sample('chime',1,t=>.63*s(220*t+.08*s(660*t))+.18*s(442*t)+.13*s(877*t)+.08*s(1544*t));
  yield* sample('pluck',1,t=>.52*w(220*t)+.27*p(221*t)+.28*s(220*t)+.12*w(439*t));
  yield* sample('steel',1,t=>.68*s(220*t+.084*s(440*t))+.21*s(442*t)+.12*s(664*t)+.12*s(893*t)+.054*s(1114*t));
  yield* sample('grit',1,t=>.6*Math.tanh(2.5*(w(220*t)+.4*w(219*t)+.34*s(330*t)+.2*p(221*t)))+.18*s(220*t));
  yield* sample('sub',1,t=>.82*s(55*t)+.18*s(110*t)+.14*s(165*t)+.041*s(275*t));
  yield* sample('drive',1,t=>.54*s(55*t)+.52*Math.tanh(1.8*(w(55*t)+.49*w(110*t)))+.15*s(164*t));

  return {bank,random};
}

// The reverb impulse must match the device sample rate, which is known
// only after the player unlocks audio. All other PCM is device-independent.
function makeBank(ctx,{bank,random}) {
  const room=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.14),ctx.sampleRate);
  for(let c=0;c<2;c++){
    const a=room.getChannelData(c);
    for(let i=0;i<a.length;i++) {
      const t=i/ctx.sampleRate;
      a[i]=random()*clamp((t-.011)*210)*Math.exp(-t*5.6);
    }
  }
  bank.room=room;
  return bank;
}

function gain(ctx,destination,value=1){
  const g=ctx.createGain();
  g.gain.value=value; g.connect(destination);
  return g;
}

function makeDeck(ctx,bank,destination,station,track,start) {
  const score=scores[station][track], tick=15/score.bpm;
  const sum=gain(ctx,destination,0);
  sum.gain.setValueAtTime(0,start);
  sum.gain.linearRampToValueAtTime(1,start+.105);
  const music=gain(ctx,sum);
  const resonator=ctx.createConvolver();
  resonator.buffer=bank.room;
  resonator.connect(gain(ctx,sum,.29));
  const wet=gain(ctx,resonator,.73);
  const drumSpace=gain(ctx,resonator,station===1?.56:.25);
  const delayFilter=ctx.createBiquadFilter();
  delayFilter.type='lowpass'; delayFilter.frequency.value=3850; delayFilter.Q.value=.5;
  const taps=[3,6].map((n,i)=>{
    const line=ctx.createDelay(2), stereo=ctx.createStereoPanner();
    line.delayTime.value=tick*n; stereo.pan.value=i?.58:-.54;
    delayFilter.connect(line).connect(stereo).connect(gain(ctx,music,i?.114:.216));
    stereo.connect(wet);
    return line;
  });
  const stereo=[-.64,-.29,0,.29,.64].map(value=>{
    const p=ctx.createStereoPanner(); p.pan.value=value;
    p.connect(music); p.connect(wet);
    return p;
  });
  const lead=gain(ctx,music);
  lead.connect(delayFilter); lead.connect(wet);
  const drums=[-.48,0,.48].map(value=>{
    const p=ctx.createStereoPanner(); p.pan.value=value;
    p.connect(sum); p.connect(drumSpace);
    return p;
  });
  const dnb=station===0, synth=station===1, house=station===2;
  const big=station===3, garage=station===4, trance=station===5;
  const key=score.key;
  const melody=score.lead||(house?'mallet':synth?(track?'reed':'brass'):(track?'glass':'reed'));
  const bass=['reedBass','analog','round','drive','sub','analog'][station];
  const press=[.57,.46,.37,.6,.54,.28][station];
  const kickName='kick'+[0,1,2,0,2,1][station];
  const swing=garage?[.18,.21,.24,.17][track]:house?.104:dnb?.052:synth?.016:big?.09:0;

  function drum(name,at,amp,rate=1,output=drums[1]){
    const source=ctx.createBufferSource();
    source.buffer=bank[name]; source.playbackRate.value=rate;
    source.connect(gain(ctx,output,amp)); source.start(at);
  }
  function play(name,at,midi,length,amp,output,attack=.006,sustain=.58,tail=.075){
    const src=ctx.createBufferSource(), env=gain(ctx,output,0);
    src.buffer=bank[name]; src.loop=name!=='mallet';
    src.playbackRate.value=2**((midi-(name===bass?33:57))/12);
    const off=at+Math.max(attack+.014,length*tick);
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(amp,at+attack);
    env.gain.exponentialRampToValueAtTime(amp*sustain,off);
    env.gain.exponentialRampToValueAtTime(.0001,off+tail);
    src.connect(env); src.start(at); src.stop(off+tail+.01);
  }
  function kick(at,gainValue){
    drum(kickName,at,gainValue,big?.92:garage?1.05:1,sum);
    music.gain.setValueAtTime(1,at);
    music.gain.linearRampToValueAtTime(press,at+.009);
    music.gain.exponentialRampToValueAtTime(1,at+tick*(dnb?1.52:1.86));
  }
  // Breaks and two-step: each tune has a two-bar kick and bass figure.
  // Bass hits marked > and + jump to the fifth and octave respectively.
  const breaks=big?[
    ['0.3.7.10','0.3.6.10.14','0.3.6.10.13+','0.3.6.9>.14'],
    ['0.6.9.11','0.6.10','0.6+.9.11','0.3>.6.10.14+'],
    ['0.3.8.10','0.3.7.10.13','0.2>.5.8.11>','0.2>.5.7.10.13+'],
    ['0.7.10','0.3.7.10','0.5.8>.12','0.5.8+.11.14>']
  ][track]:garage?[
    ['0.7.10','0.5.10','0.3.7.11+.14','0.3.6>.9.13+'],
    ['0.6.11','0.7.10','0.6.9>.12+','0.3.6.10.13>'],
    ['0.7.10.14','0.6.9','0.3.7+.10.14>','0.3.6>.10.15+'],
    ['0.6.10','0.7.11','0.5>.8.12+','0.6.9.13>']
  ][track]:null;
  const rhythms=breaks?.map(pattern=>pattern.split('.').map(s=>({
    pos:parseInt(s,10),up:s.endsWith('>')?7:s.endsWith('+')?12:0
  })));
  function step(i) {
    const bar=i>>4, pos=i&15, half=bar%8, section=bar>>3;
    const bridge=(bar>=32&&bar<40), lift=bar>=36&&bar<40, tail=bar>=60;
    const sparse=bar>=16&&bar<20;
    const second=section===2||section===3||section===6||tail;
    const third=score.lead&&(section===3||section===4||section===7);
    const row=bar%4+(third?8:second?4:0);
    const root=score.chords[row], high=section===1||section===3||section===5||section===6;
    const fill=half===7, at=start+i*tick;
    const t=at+((pos&1)?tick*swing:0);
    const h=note(key,root);
    const octave=h>=(score.lead?60:59)?-24:-12;
    const low=h+octave;
    const cut=(fill&&pos>=14) || (lift&&bar===39&&pos>=12);

    // Phrases, breathing spaces, built-up rolls and small, genre-specific fills.
    if(half===0 && pos===0 && !bridge) drum('crash',at,.235,1,drums[2]);
    if(fill && pos===0) drum('rise',at,.29,2/(16*tick),drums[0]);
    if(!bridge && !cut){
      if(rhythms){
        if(rhythms[bar&1].some(hit=>hit.pos===pos))kick(t,pos===0?.88:.78);
        if(pos===4||pos===12) {
          drum('snare',t,big?.61:.39,big?.84:1.13);
          drum(big?'gateSnare':'clap',t+.008,big?.27:.44,big?1.02:1.14,drums[1]);
        }else if(big&&(pos===3||pos===6||pos===9||pos===15)){
          drum('snare',t,.092+(pos%2)*.046,1.05,drums[0]);
        }
        if(pos%2===0){
          const loose=big?(pos===6||pos===14):pos%4===2;
          drum(loose?'open':'hat',t,loose?.29:.21,big?.88:1.32,drums[2]);
        }else if(!sparse){
          drum('shaker',t,pos%4===3?.28:.15,garage?1.12:.82,drums[0]);
          if(garage&&(pos===3||pos===9||pos===15))drum('rim',t,.115,pos===9?.8:1.08,drums[2]);
        }
      }else if(dnb) {
        if(pos===0||pos===10||((half===2||half===6)&&pos===7)||(track&&half===5&&pos===14))
          kick(t,pos===0?.85:.75);
        if(pos===4||pos===12) {
          drum('snare',t,.55,track?1.063:1.);
          drum('clap',t+.008,.23,.92);
        }else if(pos===3||pos===9||pos===15) drum('snare',t,.082,1.13,drums[0]);
        if(pos%2===0) drum(pos%8===6?'open':'hat',t,pos%4===2?.24:.18,1+(half%2)*.046,drums[2]);
        else if(!sparse) drum('shaker',t,.189+(pos%4===3?.081:0),1.,drums[0]);
      }else{
        if(pos%4===0 && !(sparse&&pos===12)) kick(t,house?.79:.81);
        if(pos===4||pos===12){
          if(synth) drum('gateSnare',t,.48,.95);
          drum('clap',t+.009,synth?.27:.59,house?1.09:.947);
          if(trance&&high)drum('snare',t,.27,1.09);
        }
        if(!(pos&1)) drum(pos%4===2?'open':'hat',t,house?.24:.203,house?1.12:.94,drums[2]);
        else if(!sparse) drum('shaker',t,.215,1.+.065*(pos%3),drums[0]);
        if(house) {
          if(pos===3||pos===10||pos===13) drum('bongo',t,.146,pos===13?1.063:.724,drums[0]);
          if((pos===6&&half%2===0)||(pos===15&&half%2===1)) drum('rim',t,.15,.91,drums[2]);
        }
      }
    }
    if(half%4===3 && !bridge && pos>=12 && (pos%2===1||fill))
      drum(synth||big?'tom':house||garage?'bongo':'snare',t,fill?.25:.14,(synth?1.26:1.5)-(pos-12)*.156,drums[pos%3]);
    if(lift&&!cut&&(bar>=38||pos%2===0))
      drum('snare',t,.082+.32*(bar-36+pos/16)/4,.9+.11*(bar-36),drums[1]);
    if(cut) return;

    if(!bridge) {
      if(rhythms){
        const phrase=rhythms[2+(bar&1)];
        const k=phrase.findIndex(hit=>hit.pos===pos);
        if(k!==-1){
          const n=phrase[k],len=(phrase[k+1]?.pos??16)-pos;
          play(bass,t,low+n.up,len-.39,big?.406:.46,music,.006,.78,.062);
          // Short saturated fifths double the break on the two sides.
          if(big&&!sparse&&(pos===0||high||n.up)){
            for(const side of [0,4])
              play('grit',t+(side?.014:0),low+n.up+12+(side?.06:0),Math.min(1.8,len-.35),.098,stereo[side],.004,.41,.053);
          }
        }
      }else if(trance&&pos%4!==0){
        const fifth=track===1&&pos===15;
        play(bass,t,low+(fifth?7:pos%4===1&&track!==2?12:0),.82,pos%4===2?.47:.345,music,.004,.55,.04);
      }else if(dnb){
        const phrase=track?[0,3,7,10,14,16]:[0,6,10,13,16];
        const k=phrase.indexOf(pos);
        if(k>=0) play(bass,t,low+(pos===14||pos===13?7:pos===7?12:0),phrase[k+1]-pos-.24,.402,music,.009,.77,.064);
      }else if(synth && pos%2===0){
        const up=(pos===6||pos===14||(!track&&pos===2))?12:0;
        play(bass,t,low+up,1.58,.395,music,.007,.58,.052);
      }else if(house&&(pos%4===2 || (pos===9&&bar%2))){
        play(bass,t,low+(pos===9?12:0),pos===9?.61:2.59,.426,music,.007,.66,.081);
      }
    }
    const chord=[0,2,4,6];
    if(pos===0){
      for(let j=0;j<4;j++){
        let m=note(key,root+chord[j]);
        if(m>73) m-=12;
        if(m<54) m+=12;
        play('pad',at+j*.012,m,14.5,bridge?.157:house||garage||big?.073:.117,stereo[[1,4,0,3][j]],.13,.77,.42);
      }
    }
    if(!bridge&&!tail){
      const stab=garage?(pos===3||pos===6||pos===11||(pos===13&&bar%2)):
        house?(pos===2||pos===6||pos===11||pos===14):dnb?(pos===0||pos===7||pos===10):synth&&pos===6;
      if(stab)for(let j=0;j<3;j++) {
        let m=note(key,root+2*j);
        if(m>71)m-=12;
        play(garage?'organ':house?'keys':synth?'brass':'glass',t+j*.008,m,garage?1.45:house?1.01:2.05,garage?.112:house?.137:.088,stereo[j*2],.006,.33,.12);
      }
    }
    if(trance&&!bridge&&!tail){
      // Sweeping, alternating sixteenths. Leave a downbeat hole for each kick.
      const line=['02476424','02470426','42074246','07240427'][track];
      if(pos%4!==0&&(high||pos%2===0)){
        const m=note(key,root+Number(line[pos%8]));
        play('pluck',t,m,.93,.122,stereo[(pos&1)?0:4],.007,.23,.143);
      }
    }else if((synth||bridge||high&&!rhythms)&&pos%2===0){
      const pattern=track%2?[0,4,2,6,4,2,4,6]:[0,2,4,6,2,4,0,4];
      let m=note(key,root+pattern[pos>>1]);
      if(m<64)m+=12;
      play(synth?'brass':'keys',t,m,1.28,synth?.089:.083,stereo[(pos>>1)%2?0:4],.004,.22,.18);
    }

    const n=score.notes[row][pos];
    if(n && !tail && (!bridge||pos===0) && (!sparse||pos<10)){
      const m=note(key,n.d), len=n.len-.16;
      const volume=house?.359:synth?.322:big?.283:trance?.374:.314;
      const plucked=house||melody==='chime'||melody==='pluck';
      play(bridge?'keys':melody,t,m,len,volume,lead,plucked?.003:big?.007:.016,plucked?.32:.67,plucked?.32:.22);
      if((high&&half>=4)||bar>=56)
        play('keys',t+.012,m-12,len,.136,stereo[3],.008,.56,.17);
      if(high && (n.len>=4||pos===0))
        play('glass',t+.008,m+12,1.35,.059,stereo[1],.008,.25,.23);
    }
  }
  let cursor=0;
  return {
    end:start+1024*tick,
    pump(until,now){
      if(start+cursor*tick<now-.08) cursor=Math.max(cursor,Math.ceil((now-start+.01)/tick));
      while(cursor<1024&&start+cursor*tick<until) step(cursor++);
    },
    fade(at,length){
      sum.gain.cancelScheduledValues(at);
      sum.gain.setTargetAtTime(0,at,length/5);
      setTimeout(()=>{sum.disconnect();resonator.disconnect();for(const tap of taps)tap.disconnect();},(length+Math.max(0,at-ctx.currentTime)+.17)*1000);
    }
  };
}

export function createRadio() {
  let index=0, track=0, level=.4, phase='menu', boost=0;
  let ctx,bank,deck,filter,output,radioBus,trim,job;
  // Prepare PCM in short slices without opening an audio device. If the
  // player starts immediately, effects can play while the radio finishes.
  let samples;
  const work=renderBank();
  function prepare(sync=false){
    if(samples)return;
    const limit=performance.now()+3;
    do {
      const result=work.next();
      if(result.done){
        samples=result.value;
        if(ctx){
          bank=makeBank(ctx,samples);
          select(false);
        }
        return;
      }
    }while(sync||performance.now()<limit);
    schedule();
  }
  function schedule(){
    if(globalThis.requestIdleCallback)requestIdleCallback(()=>prepare(),{timeout:24});
    else setTimeout(prepare,8);
  }
  if(globalThis.AudioBuffer)schedule();
  let hidden=typeof document!=='undefined'&&document.hidden;
  function adjust() {
    if(!ctx)return;
    const pos=ctx.currentTime;
    const balance={menu:.78,count:.51,run:.79,pause:.31,done:.61}[phase]??.79;
    output.gain.setTargetAtTime(hidden?0:level*balance,pos,.04);
    const cutoff=phase==='pause'?1150:phase==='menu'?11200:14900;
    filter.frequency.setTargetAtTime(Math.min(cutoff,ctx.sampleRate*.46),pos,.086);
    trim.gain.setTargetAtTime(boost*3,pos,.09);
  }
  function pump(){
    if(!ctx||hidden||index<0||!deck)return;
    const now=ctx.currentTime;
    deck.pump(now+.49,now);
    if(deck.end<=now+.155){
      const start=Math.max(now+.015,deck.end);
      deck.fade(start,.46);
      track=(track+1)%stations[index].tracks.length;
      deck=makeDeck(ctx,bank,radioBus,index,track,start);
      deck.pump(now+.49,now);
    }
  }
  function select(dial) {
    if(!bank)return;
    const now=ctx.currentTime;
    if(deck) deck.fade(now,.16);
    deck=null;
    clearInterval(job); job=undefined;
    if(index<0)return;
    if(dial){
      const source=ctx.createBufferSource();
      source.buffer=bank.dial;
      source.connect(gain(ctx,radioBus,.38)); source.start(now);
    }
    deck=makeDeck(ctx,bank,radioBus,index,track,now+(dial?.102:.042));
    job=setInterval(pump,92);
    pump();
  }
  function unlock(mixer){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return;
    if(!ctx){
      // Offline rendering has no real-time interval for background work.
      if(mixer?.context.startRendering)prepare(true);
      ctx=mixer?.context||new Audio({latencyHint:'interactive'});
      if(samples)bank=makeBank(ctx,samples);
      output=gain(ctx,mixer||ctx.destination,0);
      const compressor=ctx.createDynamicsCompressor();
      compressor.threshold.value=-12; compressor.knee.value=8; compressor.ratio.value=4;
      compressor.attack.value=.004; compressor.release.value=.145;
      const guard=ctx.createWaveShaper();
      guard.curve=Float32Array.from({length:1025},(_,i)=>.91*Math.tanh((i/512-1)*1.39));
      filter=ctx.createBiquadFilter(); filter.type='lowpass'; filter.Q.value=.2;
      trim=ctx.createBiquadFilter(); trim.type='highshelf'; trim.frequency.value=4400;
      radioBus=gain(ctx,filter,1.22);
      filter.connect(trim).connect(compressor).connect(guard).connect(output);
      if(typeof document!=='undefined') document.addEventListener('visibilitychange',()=>{
        hidden=document.hidden;
        adjust();
        if(!hidden)pump();
      });
      adjust(); select(false);
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function tune(n){
    if(n===index || !Number.isInteger(n) || n< -1 || n>=stations.length)return;
    index=n; track=0; select(true);
  }
  function next(){
    if(index===-1)return;
    track=(track+1)%stations[index].tracks.length;
    select(true);
  }
  function volume(v){
    level=clamp(v); adjust();
  }
  function update(nextPhase,amount=0){
    const v=clamp(amount);
    if(phase!==nextPhase||Math.abs(v-boost)>.04){
      phase=nextPhase; boost=v;
      adjust();
    }
    pump();
  }
  return {unlock,tune,next,volume,update,info:()=>({index,track})};
}
