import {build} from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
const result=await build({entryPoints:['src/main.js'],bundle:true,loader:{'.png':'dataurl','.jpg':'dataurl','.webp':'dataurl'},format:'iife',minify:true,target:'chrome112',write:false,legalComments:'inline'})
const html=fs.readFileSync('src/index.html','utf8').replace('/*STYLE*/',()=>['game','grandprix','ceremony','shop','rivals','gallery'].map(file=>fs.readFileSync('src/'+file+'.css','utf8')).join('\n')).replace('/*GAME*/',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/WAKE.html',html.replace(/\r\n/g,'\n'));fs.copyFileSync('node_modules/three/LICENSE','dist/THREE-LICENSE.txt')
console.log('Built',path.resolve('dist/WAKE.html'),html.length)
