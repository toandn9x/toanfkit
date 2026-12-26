const {PDFDocument}=require('pdf-lib')
const {unzipSync}=require('fflate')
const assert=require('node:assert/strict')
const binary=async p=>Buffer.from(await p.locator('output a').evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer()))))
const content=p=>p.innerText('output pre')
const attr=(p,name,value)=>p.fill('[name="'+name+'"]',value)
async function run(p){
 await p.click('form .primary')
 await p.waitForFunction(()=>!document.querySelector('form .primary').disabled)
 const error=await p.innerText('output')
 assert(!error.includes('Không thể xử lý'),error)
}
exports.original=async(p,i)=>{
 if([0,3,6,7].includes(i)){
  const result=await p.locator('output img').evaluate(async img=>{
   await img.decode()
   return [img.naturalWidth,img.naturalHeight,(await (await fetch(img.src)).blob()).type]
  })
  assert.deepEqual(result,({0:[1280,720,'image/jpeg'],3:[640,640,'image/png'],6:[1080,608,'image/png'],7:[1280,720,'image/webp']})[i])
 }else if([1,8].includes(i)){
  const doc=await PDFDocument.load(await binary(p));assert.equal(doc.getPageCount(),i===1?2:1)
 }else{
  const output=await content(p),v='{"test":"Việt"}'
  switch(i){
   case 2:assert.equal(output,JSON.stringify(JSON.parse(v),null,2));break
   case 4:assert.equal(output,'1 từ · 15 ký tự · 1 dòng');break
   case 5:assert.match(output,/rgb\(250, 105, 38\)/);break
   case 9:case 10:
    assert.equal(output,i===9?encodeURIComponent(v):Buffer.from(v).toString('base64'))
    await p.fill('textarea',output);await p.selectOption('#mode',{index:1});await run(p)
    assert.equal(await content(p),v);break
   case 11:assert.equal(output,v);break
   case 12:assert.equal(output,v.toUpperCase());break
   case 13:case 14:
    await p.fill('textarea','b\na\nb');await run(p)
    assert.equal(await content(p),i===13?'b\na':'a\nb\nb');break
   case 15:assert.match(output,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);break
   case 16:assert.equal(new Set(output.split('\n')).size,5);break
  }
 }
}
exports.extra=async(p,file)=>{
 const sample=await p.evaluate(()=>{
  const c=document.createElement('canvas');c.width=200;c.height=100
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,200,100)
  ctx.fillStyle='red';ctx.fillRect(0,0,100,100)
  return c.toDataURL().split(',')[1]
 })
 const photo={name:'test.png',mimeType:'image/png',buffer:Buffer.from(sample,'base64')}
 const open=id=>p.click('[data-id="'+id+'"] .tool')
 const files=data=>p.setInputFiles('form input[type=file]',data)
 const doc=await PDFDocument.create()
 doc.addPage([100,200]);doc.addPage([150,200])
 const two={...file,name:'b.pdf',buffer:Buffer.from(await doc.save())}
 await open(1);await files([file,two]);await p.locator('#order button').nth(1).click();await run(p)
 assert.equal((await PDFDocument.load(await binary(p))).getPage(0).getWidth(),100)
 await p.click('#close')
 await open(8);await files(two);await p.fill('#pages','1-2');await run(p)
 assert.equal((await PDFDocument.load(await binary(p))).getPageCount(),2)
 await p.fill('#pages','0');assert.equal(await p.locator('output a').count(),0)
 await p.click('form .primary');await p.waitForSelector('output:has-text("Số trang không hợp lệ")')
 await p.click('#close')
 await open(2);await p.fill('textarea','{');await p.click('form .primary')
 assert.match(await p.innerText('output'),/Không thể xử lý/)
 await p.click('#close')
 const exact=String.raw`{"id":9007199254740993,"a":[1e400,0.00,-0],"s":" , ] } \" : ","empty":{},"empty":[]}`
 for(const id of [2,11]){
  await open(id)
  await p.fill('textarea',exact)
  await run(p)
  const output=await content(p)
  if(id===2){
   assert.match(output,/9007199254740993/)
   assert.match(output,/1e400/)
   assert.deepEqual(JSON.parse(output),JSON.parse(exact))
  }else assert.equal(output,exact)
  await p.click('#close')
 }
 await open(10)
 await p.fill('textarea','/w==')
 await p.selectOption('#mode',{index:1})
 await p.click('form .primary')
 assert.match(await p.innerText('output'),/Không thể xử lý/)
 await p.click('#close')
 for(let i=34;i<49;i++){
  await open(i)
  console.log(i,await p.innerText('dialog h2'))
  if(i<=36)await files(file)
  if(i===36){
   const pad=await p.locator('.signature').boundingBox()
   await p.mouse.move(pad.x+10,pad.y+15);await p.mouse.down()
   await p.mouse.move(pad.x+180,pad.y+50,{steps:8});await p.mouse.up()
  }
  if(i===37||i===38)await files(photo)
  if(i===37){await attr(p,'caption','ToanKit');await attr(p,'color','#000000')}
  if(i===39){
   await files({name:'a.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 1"><rect width="2" height="1" fill="red"/></svg>')})
  }
  if(i===40){await files([photo,{...photo,name:'b.png'}]);await attr(p,'widthPx','128')}
  if(i===41)for(const [k,v] of Object.entries({payer:'A',receiver:'B',amount:'35000',reason:'Sách'}))await attr(p,k,v)
  if(i===42)await p.fill('textarea','[{"a":1},{"b":"Việt"}]')
  if(i===43)await p.fill('textarea','a,b\n1, 2\n1,2\n')
  if(i===44)await attr(p,'time','0')
  if(i===45)await p.fill('textarea','Điện thoại Việt')
  if(i===46){await p.fill('textarea','ab ab');await attr(p,'needle','ab');await attr(p,'sub','$&')}
  if(i===47)await p.fill('textarea','<p>&')
  if(i===48){await p.locator('textarea').first().fill('a\nb');await attr(p,'other','a\nc')}
  await run(p)
  if(i===34)assert.deepEqual(await p.locator('output img').evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}),[640,480])
  if(i===35)assert.equal(await content(p),'ToanKit sample')
  if(i===36){
   const page=(await PDFDocument.load(await binary(p))).getPage(0)
   assert.equal(page.node.normalizedEntries().XObject.keys().length,1)
  }
  if(i>=37&&i<=39){
   const stats=await p.locator('output img').evaluate(async img=>{
    await img.decode()
    const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0)
    const data=ctx.getImageData(0,0,c.width,c.height).data
    return [c.width,c.height,data[3],data[data.length-1],data.some((v,j)=>j%4===0&&v<240)]
   })
   if(i===37)assert(stats[4])
   if(i===38)assert.deepEqual(stats.slice(2,4),[255,0])
   if(i===39)assert.deepEqual(stats.slice(0,4),[1024,512,255,255])
  }
  if(i===40){
   const entries=Object.values(unzipSync(await binary(p)));assert.equal(entries.length,2)
   assert.equal(Buffer.from(entries[0]).readUInt32BE(16),128)
  }
  if(i===41)assert.match(await p.innerText('.paper'),/35.000/)
  if(i===42)assert.match((await binary(p)).toString(),/a,b\r\n1,\r\n,Việt/)
  if(i===43)assert.equal((await binary(p)).toString().trim(),'a,b\r\n1,2')
  if(i===44)assert.match(await content(p),/^1970-01-01T00:00:00.000Z/)
  if(i===45)assert.equal(await content(p),'dien-thoai-viet')
  if(i===46)assert.equal(await content(p),'$& $&')
  if(i===47)assert.equal(await content(p),'&lt;p&gt;&amp;')
  if(i===48){assert.match(await p.innerText('.removed'),/b/);assert.match(await p.innerText('.added'),/c/)}
  await p.click('#close')
 }
 await p.setViewportSize({width:375,height:812})
 const issues=await p.evaluate(async()=>{
  const bad=[]
  for(const card of document.querySelectorAll('.card')){
   if(card.dataset.id==='17')continue
   card.querySelector('.tool').click()
   const dialog=document.querySelector('dialog')
   if(dialog.scrollWidth>dialog.clientWidth+1)bad.push(card.dataset.id)
   document.querySelector('#close').click()
  }
  return bad
 })
 assert.deepEqual(issues,[])
 await p.setViewportSize({width:1280,height:720})
}
