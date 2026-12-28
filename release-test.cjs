// Independent release check. Requires FFmpeg and Edge on the test machine.
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const {unzipSync}=require('fflate')
const {chromium}=require('playwright')
const files=unzipSync(fs.readFileSync('toandn-kit-pages.zip'))
for(const [path,bytes] of Object.entries(files)){
 assert.deepEqual(Buffer.from(bytes),fs.readFileSync('public/'+path))
}
const rate=48000
// Different noise levels on each channel reveal swapped or silent audio.
const samples=Buffer.alloc(rate*4*4)
let seed=301
for(let i=0;i<rate*4;i++){
 seed=seed*16807%2147483647
 const amp=(seed/2147483647-.5)*16000
 samples.writeInt16LE(i<rate*2?amp:0,i*4)
 samples.writeInt16LE(i>=rate*2?amp:0,i*4+2)
}
function fixture(format,codec){
 return execFileSync('ffmpeg',['-v','error','-f','s16le','-ar','48000','-ac','2','-i','pipe:0','-c:a',codec,'-f',format,'pipe:1'],{input:samples})
}
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 const failures=[]
 try{
  const page=await browser.newPage({viewport:{width:360,height:760}})
  page.on('pageerror',err=>failures.push(err.message))
  page.setDefaultTimeout(8000)
  await page.route('https://release.test/**',route=>{
   const key=new URL(route.request().url()).pathname.slice(1)||'index.html'
   if(!files[key])return route.abort()
   return route.fulfill({body:Buffer.from(files[key]),contentType:key.endsWith('.js')?'application/javascript':key.endsWith('.css')?'text/css':'text/html; charset=utf-8'})
  })
  await page.goto('https://release.test/')
  await page.click('[data-id="65"] .tool')
  for(const [format,codec,mime] of [['mp3','libmp3lame','audio/mpeg'],['flac','flac','audio/flac'],['ogg','libopus','audio/ogg'],['adts','aac','audio/aac']]){
   try{
    const buffer=fixture(format,codec)
    await page.setInputFiles('form input[type=file]',{name:'sample.'+(format==='adts'?'aac':format),mimeType:mime,buffer})
    await page.fill('[name=start]','1.5')
    await page.fill('[name=end]','2.5')
    await page.click('form .primary')
    await page.waitForFunction(()=>!document.querySelector('form .primary').disabled)
    assert.equal(await page.locator('output a').count(),1,await page.innerText('output'))
    const result=await page.locator('output a').evaluate(async a=>{
     const view=new DataView(await (await fetch(a.href)).arrayBuffer())
     const sums=[0,0,0,0]
     for(let i=0;i<48000;i++){
      if(i>19000&&i<29000)continue
      const k=i<24000?0:2
      sums[k]+=Math.abs(view.getInt16(44+4*i,true))
      sums[k+1]+=Math.abs(view.getInt16(46+4*i,true))
     }
     return [view.getUint32(24,true),view.getUint16(22,true),view.byteLength,...sums]
    })
    assert.deepEqual(result.slice(0,3),[rate,2,192044])
    const [a,b,c,d]=result.slice(3)
    assert(a>1e6&&d>1e6&&a>b*10&&d>c*10,JSON.stringify(result))
    console.log(format,'stereo, duration and channel transition passed')
   }catch(err){failures.push(format+' '+err.message)}
  }
  assert.deepEqual(failures,[])
 }finally{await browser.close()}
})()
