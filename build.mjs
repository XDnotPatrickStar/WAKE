import {build} from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
const result=await build({entryPoints:['src/main.js'],bundle:true,loader:{'.jpg':'dataurl'},format:'iife',minify:true,target:'chrome112',write:false,legalComments:'inline'})
const html=fs.readFileSync('src/index.html','utf8').replace('/*STYLE*/',()=>fs.readFileSync('src/game.css','utf8')).replace('/*GAME*/',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/WAKE.html',html);fs.copyFileSync('node_modules/three/LICENSE','dist/THREE-LICENSE.txt')
console.log('Built',path.resolve('dist/WAKE.html'),html.length)
