const fs = require('node:fs')
fs.mkdirSync('public/dist', {recursive:true})
for (const file of ['index.html','dist/app.css','dist/app.js','dist/reader.js']) {
  fs.copyFileSync(file, 'public/'+file)
}

const route = 'public/tools/photo-editor'
fs.mkdirSync(route,{recursive:true})
fs.writeFileSync(route+'/index.html',fs.readFileSync('index.html','utf8')
 .replaceAll('"dist/', '"../../dist/')
 .replace('<body>', '<body data-editor>')
 .replace(/<title>.*?<\/title>/,'<title>Photo Editor | ToanKit</title>'))

const {zipSync}=require('fflate')
const assets=['index.html','tools/photo-editor/index.html','dist/app.js','dist/app.css','dist/reader.js']
const entries=Object.fromEntries(assets.map(name=>[name,fs.readFileSync('public/'+name)]))
fs.writeFileSync('toandn-kit-pages.zip',zipSync(entries,{level:9}))
