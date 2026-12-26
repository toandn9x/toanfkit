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
