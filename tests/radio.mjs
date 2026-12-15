// Headless Web Audio playback. Every track runs from its downbeat through the
// handover to the next song inside OfflineAudioContext, with no speaker output.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {stations} from '../src/radio.js'
import {additions} from '../src/airplay.js'

const titles=stations.flatMap(s=>s.tracks)
assert.equal(titles.length,new Set(titles).size)
for(const {title,chords,notes} of additions.flat()){
  assert.equal(chords.length,12,title)
  for(const [i,bar] of notes.entries()){
    assert.ok(chords[i]>=1&&chords[i]<=7,title)
    assert.ok(bar.length>0&&bar.length<=16,title)
    bar.forEach(({d,len},step)=>assert.ok(d>0&&d<16&&len>=1&&step+len<=16,title))
  }
}
const bundle=await build({
  stdin:{contents:readFileSync('src/radio.js','utf8')+'\nexport {scores}',resolveDir:resolve('src')},
  write:false,bundle:true,format:'iife',globalName:'fm'
})
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--mute-audio']})
let seconds=0
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  for(const [index,station] of stations.entries()){
    for(const [track,title] of station.tracks.entries()){
      const result=await page.evaluate(async({index,track})=>{
        const duration=64*240/fm.scores[index][track].bpm
        const rate=32000
        const ctx=new OfflineAudioContext(2,Math.ceil(rate*(duration+1)),rate)
        const mixer=ctx.createGain()
        mixer.connect(ctx.destination)
        const radio=fm.createRadio()
        radio.tune(index)
        for(let i=0;i<track;i++)radio.next()
        radio.volume(1)
        radio.unlock(mixer)
        radio.update('run')
        let render
        for(let at=.375;at<duration+.9;at+=.375){
          const stop=ctx.suspend(at)
          if(!render)render=ctx.startRendering()
          else await ctx.resume()
          await stop
          radio.update('run')
        }
        await ctx.resume()
        const output=await render
        const next=radio.info()
        radio.tune(-1)
        const a=output.getChannelData(0), b=output.getChannelData(1)
        let sum=0,peak=0,longest=0,silence=0,side=0
        for(let i=0;i<a.length;i++){
          const left=a[i],right=b[i],level=Math.max(Math.abs(left),Math.abs(right))
          peak=Math.max(peak,level)
          sum+=left*left+right*right
          side+=(left-right)**2
          silence=level<.001?silence+1:0
          longest=Math.max(silence,longest)
        }
        return {duration,peak,rms:Math.sqrt(sum/(2*a.length)),gap:longest/rate,stereo:Math.sqrt(side/sum),next}
      },{index,track})
      const {duration,peak,rms,gap,stereo,next}=result
      console.log(title,duration.toFixed(2)+' s','peak',peak.toFixed(3),'rms',rms.toFixed(3),'max silence',gap.toFixed(3),'stereo',stereo.toFixed(3))
      assert.deepEqual(next,{index,track:(track+1)%station.tracks.length},title)
      assert.ok(peak<1&&rms>.035&&gap<.5&&stereo>.01,title)
      seconds+=duration
    }
  }
  console.log('RADIO PASSED',stations.length,'stations',titles.length,'songs',seconds.toFixed(2),'seconds')
}finally{await browser.close()}
