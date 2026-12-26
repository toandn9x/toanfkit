const {unzipSync}=require('fflate')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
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
  await p.fill('input[type=search]','pdf to text')
  await p.tap('.tool')
  const doc=await require('pdf-lib').PDFDocument.create()
  doc.addPage().drawText('Check HTTP')
  await p.setInputFiles('form input',{name:'test.pdf',mimeType:'application/pdf',buffer:Buffer.from(await doc.save())})
  await p.tap('form .primary')
  assert.equal(await p.innerText('output pre'),'Check HTTP')
  await p.tap('#close')
  await p.reload()
  assert.equal(await p.locator('.tool').count(),49)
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
   assert.equal(await tab.locator('.tool').count(),49,scenario+' storage')
   await tab.click('#theme')
   assert(await tab.locator('body').evaluate(el=>el.classList.contains('dark')))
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
  console.log('ZIP over HTTP: 49 tools, mobile deep link, search and PDF text passed')
 }finally{await browser?.close();server.close()}
})()
