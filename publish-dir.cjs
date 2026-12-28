const fs = require('node:fs')
fs.mkdirSync('public/dist', {recursive:true})
const staticFiles=['index.html','dist/app.css','dist/app.js','dist/reader.js','dist/audio-reader.js']
for (const file of staticFiles) {
  fs.copyFileSync(file, 'public/'+file)
}

const route = 'public/tools/photo-editor'
fs.mkdirSync(route,{recursive:true})
fs.writeFileSync(route+'/index.html',fs.readFileSync('index.html','utf8')
 .replaceAll('"dist/', '"../../dist/')
 .replace('<body>', '<body data-editor>'))

const {zipSync}=require('fflate')
const assets=[...staticFiles,'tools/photo-editor/index.html']
const entries=Object.fromEntries(assets.map(name=>[name,fs.readFileSync('public/'+name)]))
fs.writeFileSync('toandn-kit-pages.zip',zipSync(entries,{level:9}))
