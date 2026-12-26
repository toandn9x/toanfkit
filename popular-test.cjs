const assert=require('node:assert/strict')
const {unzipSync}=require('fflate')
const {PDFDocument}=require('pdf-lib')
module.exports=async(p,file,png)=>{
 const source=await PDFDocument.create()
 const image=await source.embedPng(png.buffer)
 for(let i=0;i<2;i++)source.addPage([640,360]).drawImage(image,{width:640,height:360})
 file={...file,buffer:Buffer.from(await source.save())}
 for(let id=18;id<=33;id++){
  await p.click('[data-id="'+id+'"] .tool')
  const title=await p.innerText('dialog h2')
  console.log(id,title)
  if([18,20,30].includes(id))await p.setInputFiles('form input[type=file]',file)
  if([19,23,26].includes(id))await p.setInputFiles('form input[type=file]',png)
  if(id===18){
   await p.waitForSelector('.pages button')
   await p.click('.pages button[title="Xoay"]')
   await p.fill('[name=note]','Ghi chú')
  }
  if(id===20)await p.fill('[name=dpi]','36')
  if(id===22){
   await p.fill('[name=seller]','A');await p.fill('[name=client]','B')
   await p.fill('[name=lines]','abc | 2 | 500')
  }
  if(id===24)await p.fill('textarea','Xin chào')
  if(id===25){
   await p.fill('textarea','a,b\n"one,two",3\nx,4')
   await p.fill('[name=filterText]','one')
   await p.selectOption('[name=format]','JSON')
  }
  if(id===27){
   await p.fill('textarea','# Heading\n<script>window.fail=1</script>')
   assert.equal(await p.innerText('.md h1'),'Heading')
   assert.equal(await p.locator('.md script').count(),0)
  }
  if(id===29)await p.fill('textarea','abc123')
  if(id===32)await p.setInputFiles('form input',[file,png])
  if(id===33){
   const portrait=await p.evaluate(()=>{
    const c=document.createElement('canvas')
    c.width=80;c.height=160
    return c.toDataURL('image/jpeg').split(',')[1]
   })
   await p.setInputFiles('form input[type=file]',[png,{name:'portrait.jpg',mimeType:'image/jpeg',buffer:Buffer.from(portrait,'base64')}])
   await p.setInputFiles('form input[type=file]',png)
   await p.locator('.photo-list [title="Bỏ ảnh"]').last().click()
   await p.locator('.photo-list [title="Đưa xuống"]').first().click()
  }
  await p.click('form .primary')
  await p.waitForFunction(()=>!document.querySelector('form .primary').disabled)
  const result=await p.innerText('output')
  assert(!result.includes('Không thể xử lý'),result)
  if(id===21)assert.equal((await p.innerText('output pre')).length,20)
  else if(id===22)assert.match(result,/1.000/)
  else if(id===26)assert.match(result,/SHA-256: [a-f0-9]{64}/)
  else if(id===28)assert.match(result,/linear-gradient/)
  else if(id===29)assert.match(result,/123/)
  else if(id===31)assert.match(result,/0.001 km/)
  else{
   assert.equal(await p.locator('output a').count(),1,result)
   const data=Buffer.from(await p.locator('output a').evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer()))))
   if(id===18)assert.equal((await PDFDocument.load(data)).getPage(0).getRotation().angle,90)
   if(id===20)assert(data.length<file.buffer.length)
   if(id===33){
    const doc=await PDFDocument.load(data)
    assert.equal(doc.getPageCount(),2)
    assert.equal(doc.getPage(0).getWidth(),595.28)
    assert.equal(doc.getPage(1).getWidth(),841.89)
   }
   if(id===25)assert.deepEqual(JSON.parse(data.toString()),[{a:'one,two',b:'3'}])
   if(id===30||id===32)assert.equal(Object.keys(unzipSync(data)).length,2)
   if([19,23,24].includes(id))assert.equal(data.toString('ascii',1,4),'PNG')
  }
  await p.click('#close')
 }
}
