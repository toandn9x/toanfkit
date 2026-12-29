const assert = require('node:assert/strict')

module.exports = async function reviewEditor(p) {
  const errors = []
  const recordError = error => errors.push(error.message)
  p.on('pageerror', recordError)
  const go = id => p.click('#' + id)
  const dimensions = () => p.evaluate(() => ['ew','eh'].map(id => +document.getElementById(id).value))
  const photo = await p.evaluate(() => {
    const c = document.createElement('canvas')
    c.width=360; c.height=180
    const ctx = c.getContext('2d')
    ctx.fillStyle = 'blue'
    ctx.fillRect(0,0,c.width,c.height)
    return c.toDataURL().split(',')[1]
  })
  try {
    await p.locator('[data-id="17"] .tool').click()
    await p.setInputFiles('#photo', {name:'photo.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')})
    await p.waitForSelector('.frame canvas')
    await p.click('[data-z="200"]')
    const wheel = deltaY => p.locator('.frame canvas').evaluate((c,deltaY)=>{
      const r=c.getBoundingClientRect()
      const event=new WheelEvent('wheel',{ctrlKey:true,deltaY,bubbles:true,cancelable:true,clientX:Math.round(r.left+r.width/2),clientY:Math.round(r.top+r.height/2)})
      c.dispatchEvent(event)
      return [event.defaultPrevented,c.getBoundingClientRect().width]
    },deltaY)
    const [handled,larger]=await wheel(-100)
    assert.ok(handled && larger>720)
    assert.ok(Math.abs((await wheel(100))[1]-720)<1)
    const viewport=await p.locator('#viewport').boundingBox()
    await p.mouse.move(viewport.x+viewport.width/2,viewport.y+viewport.height/2)
    await p.keyboard.down('Control')
    try {
      await p.mouse.wheel(0,-120)
      await p.waitForFunction(()=>document.querySelector('.frame canvas').getBoundingClientRect().width>720)
    } finally {await p.keyboard.up('Control')}
    await go('fit')
    const overlays=await p.evaluate(()=>['red','lime'].map(color=>{
      const c=document.createElement('canvas')
      c.width=360;c.height=180
      const ctx=c.getContext('2d')
      ctx.fillStyle=color;ctx.fillRect(0,0,360,180)
      return c.toDataURL().split(',')[1]
    }))
    const chooser=p.waitForEvent('filechooser')
    await go('replace')
    await (await chooser).setFiles(overlays.map((data,i)=>({name:i+'.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')})))
    await p.waitForSelector('#stack .edrow:nth-of-type(2)')
    await go('export')
    const download=p.waitForEvent('download')
    await go('save')
    const png=require('node:fs').readFileSync(await (await download).path(),'base64')
    assert.deepEqual(await p.evaluate(async png=>{
      const img=new Image()
      img.src='data:image/png;base64,'+png
      await img.decode()
      const c=document.createElement('canvas')
      c.width=360;c.height=180
      const ctx=c.getContext('2d')
      ctx.drawImage(img,0,0)
      return [10,95,180].map(x=>Array.from(ctx.getImageData(x,90,1,1).data))
    },png),[[0,0,255,255],[255,0,0,255],[0,255,0,255]])
    await go('undo')
    assert.equal(await p.locator('#stack .edrow').count(),1)
    await p.setInputFiles('#overlay',{name:'again.png',mimeType:'image/png',buffer:Buffer.from(overlays[1],'base64')})
    await p.waitForSelector('#stack .edrow:nth-of-type(2)')
    assert.deepEqual(await p.locator('#stack .edrow button:first-child').allTextContents(),['again.png','0.png'])
    const handles=()=>p.locator('.resize-corner').evaluateAll(nodes=>nodes.map(node=>{
      const r=node.getBoundingClientRect()
      return [r.x+r.width/2,r.y+r.height/2]
    }))
    await p.locator('#stack .edrow button:first-child').last().click()
    const [cx,cy]=(await handles())[3]
    await p.mouse.move(cx,cy)
    await p.mouse.down()
    await p.mouse.move(cx-30,cy-15)
    await p.mouse.up()
    assert.equal(await p.textContent('#stack .edrow button.active'),'0.png')
    await go('undo')
    await go('tool-resize')
    await p.locator('#stack .edrow').last().getByText('↑',{exact:true}).click()
    for(const step of ['undo','redo','undo']){
      await go(step)
      assert.equal(await p.textContent('#stack .edrow button.active'),'0.png','Keep selected layer when undoing layer reorder')
    }
    for(const layer of ['0','1']){
      for(let i=0;i<4;i++){
        await p.selectOption('#resizeLayer',layer)
        const before=await handles(),[x,y]=before[i],[ax,ay]=before[3-i]
        const other=String(1-Number(layer))
        await p.selectOption('#resizeLayer',other)
        const untouched=await handles()
        await p.selectOption('#resizeLayer',layer)
        await p.mouse.move(x,y)
        await p.mouse.down()
        await p.mouse.move(x+(ax-x)*.2,y+(ay-y)*.2,{steps:4})
        await p.mouse.up()
        assert.equal(await p.inputValue('#resizeLayer'),layer)
        const after=await handles()
        assert.ok(Math.abs(after[i][0]-x) > 10)
        assert.ok(Math.hypot(after[3-i][0]-ax,after[3-i][1]-ay)<1)
        await p.selectOption('#resizeLayer',other)
        assert.deepEqual(await handles(),untouched)
        await go('undo')
      }
    }
    console.log('Both overlapping layers resized independently from all four corners')
    await go('tool-crop')
    const area=await p.locator('.frame canvas').boundingBox()
    await p.mouse.move(area.x+area.width*.35,area.y+area.height*.35)
    await p.mouse.down()
    await p.mouse.move(area.x+area.width*.65,area.y+area.height*.65)
    await p.mouse.up()
    await go('crop')
    await go('tool-resize')
    await p.selectOption('#resizeLayer','0')
    const cropped=await p.locator('.frame canvas').boundingBox()
    const inside=([x,y])=>x>cropped.x&&x<cropped.x+cropped.width&&y>cropped.y&&y<cropped.y+cropped.height
    assert.ok(!(await handles()).some(inside))
    await go('fitLayer')
    assert.ok((await handles()).every(inside))
    await go('undo')
    await go('undo')
    await go('undo')
    await go('undo')
    await go('tool-crop')
    await go('right')
    await go('export')
    assert.deepEqual(await dimensions(), [180,360])
    await go('undo')
    assert.deepEqual(await dimensions(), [360,180], 'Undo rotation must restore the original export aspect ratio')
    await go('redo')
    assert.deepEqual(await dimensions(), [180,360])
    await go('undo')

    await go('tool-text')
    await go('addText')
    const label = 'Tự do 32°'
    await p.fill('#caption',label)
    const knob = await p.locator('#rotateText').boundingBox()
    await p.mouse.move(knob.x+knob.width/2,knob.y+knob.height/2)
    await p.mouse.down()
    await p.mouse.move(knob.x+54,knob.y+30,{steps:5})
    await p.mouse.up()
    assert(Math.abs(Number(await p.getAttribute('#rotateText','data-angle')))>5)
    await go('undo')
    await p.click('#stack .edrow button:first-child')
    assert.equal(await p.inputValue('#caption'),label,'Undo rotation must retain the last typed caption')
    const size = p.locator('#panel input[type=number]').first()
    await size.fill('26')
    const grip = await p.locator('#rotateText').boundingBox()
    await p.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2)
    await p.mouse.down()
    await p.mouse.move(grip.x+60,grip.y+24,{steps:4})
    await p.mouse.up()
    assert(Math.abs(Number(await p.getAttribute('#rotateText','data-angle')))>5)
    await go('undo')
    await p.click('#stack .edrow button:first-child')
    assert.equal(await size.inputValue(),'26','Undo rotation must retain font size')
    assert.equal(Number(await p.getAttribute('#rotateText','data-angle')),0)
    await go('tool-crop')
    const frame = await p.locator('.frame canvas').boundingBox()
    await p.mouse.move(frame.x+15,frame.y+10)
    await p.mouse.down()
    await p.mouse.move(frame.x+170,frame.y+85)
    await p.mouse.up()
    assert(await p.isVisible('#box'))
    await p.click('#stack .edrow button:nth-child(2)')
    assert(await p.isVisible('#geometry'),'Hiding a layer must not leave crop mode')
    assert(await p.isVisible('#box'))
    await p.click('#stack .edrow button:nth-child(2)')
    assert(await p.isHidden('#rotateText'),'Crop mode should not display a text rotation handle')
    await go('cancel')
    await go('tool-brush')
    await p.mouse.move(frame.x+20,frame.y+35)
    await p.mouse.down()
    await p.mouse.move(frame.x+50,frame.y+65)
    await p.keyboard.press('Delete')
    await p.mouse.move(frame.x+80,frame.y+80)
    await p.mouse.up()
    assert.deepEqual(errors,[])
    assert.equal(await p.locator('#stack .edrow').count(),2)
    console.log('Photo Editor undo, text rotation, layer visibility and pointer capture passed')
  } finally {
    p.off('pageerror',recordError)
    if (await p.isVisible('dialog')) {
      await go('close')
      await p.waitForSelector('#work:empty',{state:'attached'})
    }
  }
}

// Run this suite in isolation without touching the shared build output.
if (require.main === module) {
  const {chromium} = require('playwright')
  const fs = require('node:fs')
  ;(async()=>{
    const browser = await chromium.launch({channel:'msedge'})
    try {
      const p = await browser.newPage()
      p.setDefaultTimeout(5000)
      const {outputFiles} = require('esbuild').buildSync({
        entryPoints:['app.js'], bundle:true, write:false, outfile:'dist/app.js',
        loader:{'.svg':'dataurl','.woff2':'dataurl'}
      })
      const assets = new Map(outputFiles.map(f=>['/dist/'+require('node:path').basename(f.path), f.contents]))
      assets.set('/',fs.readFileSync('index.html'))
      await p.route('**/*',route=>{
        const path = new URL(route.request().url()).pathname
        if(!assets.has(path))return route.abort()
        return route.fulfill({body:Buffer.from(assets.get(path)),contentType:path==='/'?'text/html; charset=utf-8':path.endsWith('.css')?'text/css':'text/javascript'})
      })
      await p.goto('http://localhost/')
      await module.exports(p)
    } finally {
      await browser.close()
    }
  })()
}
