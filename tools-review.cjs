const assert=require('node:assert/strict')
const {PDFDocument,degrees}=require('pdf-lib')

module.exports=async function review(p){
 const failures=[]
 async function test(id,name,fn){
  await p.locator('[data-id="'+id+'"] .tool').click()
  try{await fn()}
  catch(error){failures.push(name+' '+error.message)}
  finally{await p.click('#close')}
 }
 async function submit(){
  await p.click('form .primary')
  await p.waitForFunction(()=>!document.querySelector('form .primary').disabled)
  return p.innerText('output')
 }
 const upload=files=>p.setInputFiles('form input[type=file]',files)
 const data=()=>p.locator('output a').evaluate(async el=>(await fetch(el.href)).text())
 const fill=(name,value)=>p.fill('form [name="'+name+'"]',value)
 await test(18,'PDF rotation and crop',async()=>{
  const d=await PDFDocument.create(),page=d.addPage([600,500])
  page.setCropBox(250,120,250,200)
  page.setRotation(degrees(-90))
  await upload({name:'cropped.pdf',mimeType:'application/pdf',buffer:Buffer.from(await d.save())})
  await fill('note','Visible')
  const result=await submit()
  assert.equal(await p.locator('output a').count(),1,result)
  const ink=await p.locator('output a').evaluate(async el=>{
   const doc=await window.ToanPDF.read(await (await fetch(el.href)).arrayBuffer())
   try{
    const page=await doc.getPage(1),viewport=page.getViewport({scale:2})
    const c=document.createElement('canvas');c.width=viewport.width;c.height=viewport.height
    const ctx=c.getContext('2d')
    await page.render({canvasContext:ctx,viewport}).promise
    const pixels=ctx.getImageData(0,c.height-80,c.width,80).data
    for(let i=0;i<pixels.length;i+=4){
     if(pixels[i+3]>220&&Math.max(pixels[i],pixels[i+1],pixels[i+2])<120)return true
    }
    return false
   }finally{await doc.destroy()}
  })
  assert(ink,'footer outside crop box')
 })
 await test(25,'CSV empty record',async()=>{
  await p.fill('form textarea','name,city\nA,Hue\n,\nB,Ha Noi')
  await p.selectOption('[name=format]','JSON')
  await submit()
  assert.deepEqual(JSON.parse(await data()),[{name:'A',city:'Hue'},{name:'',city:''},{name:'B',city:'Ha Noi'}])
 })
 await test(25,'CSV duplicate header',async()=>{
  await p.fill('form textarea','a,a\n1,2')
  await p.selectOption('[name=format]','JSON')
  assert.match(await submit(),/duy nhất/)
 })
 await test(29,'Unicode regex',async()=>{
  await fill('pattern','(?:)')
  await fill('flags','gv')
  await fill('subject','😀')
  assert.equal((await submit()).split('\n')[0],'2 kết quả')
  await fill('pattern','a')
  for(const count of [500,501]){
   await fill('subject','a'.repeat(count))
   await submit()
   const rows=(await p.innerText('output pre')).split('\n')
   assert.equal(rows.shift(),(count===500?'500':'500+')+' kết quả')
   assert.equal(rows.length,500)
  }
 })
 await test(44,'Invalid calendar date',async()=>{
  await p.selectOption('[name=mode]','ISO 8601')
  await fill('time','2025-02-29T12:45:00Z')
  assert.match(await submit(),/không hợp lệ/)
  await fill('time','2024-02-29T12:45:00+07:00')
  assert.match(await submit(),/2024-02-29T05:45:00.000Z/)
 })
 await test(31,'Temperature identity',async()=>{
  await p.selectOption('[name=unit]','Nhiệt độ')
  await p.selectOption('[name=from]','K')
  await p.selectOption('[name=to]','K')
  await fill('amount','0.000000000000001')
  assert.match(await submit(),/= 1e-15 K/)
 })
 await test(39,'SVG viewport',async()=>{
  await upload({name:'tiny.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="20"><rect width="10" height="20" fill="blue"/></svg>')})
  await fill('widthPx','130')
  await submit()
  assert.deepEqual(await p.locator('output img').evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}),[130,260])
 })
 if(failures.length)throw Error(failures.join('\n'))
 console.log('Tools regression checks passed')
}

if(require.main===module){
 const fs=require('node:fs')
 const {buildSync}=require('esbuild')
 const {chromium}=require('playwright')
 ;(async()=>{
  const files=new Map([['/index.html',fs.readFileSync('index.html')]])
  const bundle=(entry,opts={})=>{
   const result=buildSync({entryPoints:[entry+'.js'],bundle:true,write:false,outfile:'dist/'+entry+'.js',loader:{'.svg':'dataurl','.woff2':'dataurl'},...opts})
   for(const output of result.outputFiles)files.set('/dist/'+require('node:path').basename(output.path),output.contents)
  }
  bundle('app');bundle('reader',{globalName:'ToanPDF',define:{'import.meta.url':'location.href'}})
  const browser=await chromium.launch({channel:'msedge'})
  try{
   const p=await browser.newPage();p.setDefaultTimeout(4000)
   p.on('pageerror',console.error)
   await p.route('https://toankit.test/**',route=>{
    const path=new URL(route.request().url()).pathname
    return route.fulfill({status:files.has(path)?200:404,body:files.has(path)?Buffer.from(files.get(path)):'',contentType:path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':'text/html; charset=utf-8'})
   })
   await p.goto('https://toankit.test/index.html')
   await module.exports(p)
  }finally{await browser.close()}
 })()
}
