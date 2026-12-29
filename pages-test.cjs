const {unzipSync}=require('fflate')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const jsQR=require('jsqr')
async function checkPaymentQR(page){
 const bytes=await page.locator('#coffeeQR').screenshot()
 const {width,height,rgba}=await page.evaluate(async data=>{
  const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]))
  const canvas=document.createElement('canvas')
  const {width,height}=bitmap
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')
  ctx.drawImage(bitmap,0,0);bitmap.close()
  return {width,height,rgba:Array.from(ctx.getImageData(0,0,width,height).data)}
 },bytes.toString('base64'))
 const result=jsQR(Uint8ClampedArray.from(rgba),width,height)
 assert(result,'Không đọc được mã VietQR')
 function fields(data){
  const map=new Map()
  for(let i=0;i<data.length;){
   const key=data.slice(i,i+2),length=Number(data.slice(i+2,i+4))
   assert(Number.isInteger(length)&&length>0&&i+4+length<=data.length&&!map.has(key))
   map.set(key,data.slice(i+4,i+4+length))
   i+=4+length
  }
  return map
 }
 const payload=fields(result.data),provider=fields(payload.get('38')),receiver=fields(provider.get('01'))
 assert.equal(provider.get('00'),'A000000727')
 assert.equal(provider.get('02'),'QRIBFTTA')
 assert.equal(receiver.get('00'),'970407')
 assert.equal(receiver.get('01'),'94183868386')
 assert.equal(payload.has('54'),false,'Không được ấn định số tiền')
 console.log('VietQR image decoded: expected bank and recipient, no preset amount')
}
const files=unzipSync(require('fs').readFileSync('toandn-kit-pages.zip'))
const server=require('http').createServer((req,res)=>{
 const route=req.url.slice(1).replace(/\/$/,'/index.html')||'index.html'
 const data=files[route]
 if(!data){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({'js':'application/javascript','css':'text/css','html':'text/html'})[route.split('.').pop()]+'; charset=utf-8')
 res.end(data)
})
;(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const origin='http://127.0.0.1:'+server.address().port
 let browser
 try{
  browser=await chromium.launch({channel:'msedge'})
  const editor=await browser.newPage()
  editor.setDefaultTimeout(8000)
  await editor.goto(origin+'/')
  await require('./editor-review.cjs')(editor)
  await editor.close()
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
  p.setDefaultTimeout(6000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.url())})
  await p.goto(origin+'/tools/photo-editor/')
  assert.match(await p.title(),/^Photo Editor/)
  await p.tap('#close')
  await p.waitForURL(origin+'/')
  assert.doesNotMatch(await p.title(),/^Photo Editor/)
  await p.tap('#menu')
  const coffee=p.locator('#coffee')
  const before=await coffee.boundingBox()
  assert(before.height<=44)
  assert.equal(await coffee.evaluate(el=>getComputedStyle(el).fontSize),'13px')
  await p.screenshot({path:'coffee-mobile.png',clip:{x:0,y:660,width:242,height:184}})
  await p.locator('nav').evaluate(nav=>nav.scrollTop=nav.scrollHeight)
  assert.deepEqual(await coffee.boundingBox(),before)
  await coffee.tap()
  assert.match(await p.innerText('dialog'),/DINH NGOC TOAN/)
  assert.equal(await p.innerText('#copyAccount'),'94183868386')
  const qrURL='https://img.vietqr.io/image/970407-94183868386-compact.png?accountName=DINH%20NGOC%20TOAN'
  assert.equal(await p.getAttribute('#coffeeQR','src'),qrURL)
  await p.waitForSelector('#coffeeQR',{timeout:15000})
  await checkPaymentQR(p)
  assert.equal(await p.getAttribute('#saveQR','href'),qrURL)

  await p.evaluate(()=>document.body.classList.add('dark'))
  for(const [width,height] of [[692,868],[320,568],[1366,768],[390,844]]){
   await p.setViewportSize({width,height})
   const fit=await p.evaluate(()=>{
    const modal=document.querySelector('dialog'),img=document.querySelector('#coffeeQR')
    const r=img.getBoundingClientRect(),d=modal.getBoundingClientRect()
    return img.naturalWidth>0&&r.width>170&&r.left>=d.left&&r.right<=d.right&&r.top>=0&&r.bottom<=innerHeight&&modal.scrollWidth<=modal.clientWidth
   })
   assert(fit,'QR overflow at '+width+'x'+height)
   if(width===692)await p.screenshot({path:'coffee-check.png'})
  }
  await p.tap('#close')
  await p.tap('#shade',{position:{x:350,y:250}})
  await p.fill('input[type=search]','pdf to text')
  await p.tap('.tool')
  const doc=await require('pdf-lib').PDFDocument.create()
  doc.addPage().drawText('Check HTTP')
  await p.setInputFiles('form input',{name:'test.pdf',mimeType:'application/pdf',buffer:Buffer.from(await doc.save())})
  await p.tap('form .primary')
  assert.equal(await p.innerText('output pre'),'Check HTTP')
  await p.tap('#close')
  const mobileTool=async id=>{
   await p.fill('input[type=search]','')
   await p.tap('[data-id="'+id+'"] .tool')
  }
  const checkWidth=async()=>{
   const widths=await p.locator('dialog').evaluate(el=>[el.scrollWidth,el.clientWidth])
   assert(widths[0]<=widths[1]+1,'Mobile overflow: '+widths.join(' / '))
   await p.tap('#close')
  }
  await p.setViewportSize({width:360,height:740})
  await mobileTool(69)
  await p.fill('textarea','Bài viết #Việt #việt')
  await p.tap('form .primary')
  assert.equal(await p.innerText('output pre'),'Bài viết\n\n#Việt')
  await checkWidth()
  await mobileTool(71)
  await p.tap('form .primary')
  assert.match(await p.innerText('output pre'),/34 sản phẩm/)
  await checkWidth()
  await mobileTool(49)
  await p.setInputFiles('form input',{name:'small.pdf',mimeType:'application/pdf',buffer:Buffer.from(await doc.save())})
  await p.tap('form .primary')
  await p.waitForSelector('.pdf-view[aria-busy="false"] canvas')
  await p.tap('.pdf-nav button:last-child')
  await p.waitForSelector('.pdf-view[aria-busy="false"] canvas')
  await checkWidth()
  await mobileTool(50)
  const archive=require('fflate').zipSync({['ảnh'.repeat(65)+'.txt']:Buffer.from('check')})
  await p.setInputFiles('form input',{name:'small.zip',mimeType:'application/zip',buffer:Buffer.from(archive)})
  await p.tap('form .primary')
  await p.waitForSelector('output a')
  await checkWidth()
  await mobileTool(56)
  await p.fill('form textarea','value,description\n1,example')
  await p.tap('form .primary')
  await p.waitForSelector('output table')
  await checkWidth()
  await mobileTool(3)
  await p.fill('form textarea','Kiểm tra QR')
  await p.selectOption('form select[name=format]','SVG')
  await p.tap('form .primary')
  await p.waitForSelector('output img')
  await checkWidth()
  await p.reload()
  assert.equal(await p.locator('.tool').count(),72)
  for(const scenario of ['invalid','denied']){
   const tab=await browser.newPage()
   tab.setDefaultTimeout(5000)
   await tab.addInitScript(mode=>{
    if(mode==='invalid'){
     localStorage.fav='[invalid'
     localStorage.recent='{"bogus":1}'
    }else Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage denied','SecurityError')}})
   },scenario)
   tab.on('pageerror',e=>errors.push(e.message))
   await tab.goto(origin)
   const historyBefore=await tab.evaluate(()=>history.length)
   assert.equal(await tab.locator('.tool').count(),72,scenario+' storage')
   await tab.click('#theme')
   assert(await tab.locator('body').evaluate(el=>el.classList.contains('dark')))
   if(scenario==='invalid')await tab.screenshot({path:'coffee-desktop.png',clip:{x:0,y:536,width:242,height:184}})
   await tab.route('https://img.vietqr.io/**',route=>route.abort())
   await tab.click('#coffee')
   await tab.waitForSelector('#qrState button')
   assert.equal(await tab.innerText('#copyAccount'),'94183868386')
   if(scenario==='invalid'){
    await tab.unroute('https://img.vietqr.io/**')
    await tab.click('#qrState button')
    await tab.waitForSelector('#coffeeQR',{timeout:15000})
    assert.equal(await tab.getAttribute('#saveQR','href'),qrURL)
   }
   await tab.keyboard.press('Escape')
   await tab.waitForSelector('dialog',{state:'hidden'})
   await tab.locator('.star').first().click()
   await tab.locator('nav button').nth(2).click()
   assert.equal(await tab.locator('.tool').count(),1)
   await tab.click('.tool')
   await tab.waitForSelector('#choose')
   await tab.goBack()
   await tab.waitForSelector('dialog',{state:'hidden'})
   await tab.goForward()
   await tab.waitForSelector('#choose')
   await tab.click('#close')
   await tab.waitForURL(origin+'/')
   assert.equal(await tab.evaluate(()=>history.length),historyBefore+1)
   await tab.goForward()
   await tab.waitForSelector('#choose')
   await tab.close()
  }
  assert.deepEqual(errors,[])
  console.log('ZIP over HTTP: 72 tools, VietQR, mobile deep link, search and PDF text passed')
 }finally{await browser?.close();server.close()}
})()
