import {Camera,FilePenLine,FileDown,KeyRound,Receipt,Images,Share2,Table2,FileSearch,BookOpen,Blend,Regex,Ruler,Archive,Split} from 'lucide'
import {zip} from 'fflate'
import Papa from 'papaparse'
import {marked} from 'marked'
import DOMPurify from 'dompurify'
import {PDFDocument,degrees} from 'pdf-lib'
import './popular.css'
import {extra} from './extra'
import {registerLibrary,bindTextFile} from './library'
import {registerMedia} from './media'

const image='<label>Ảnh nguồn<input type=file accept="image/jpeg,image/png,image/webp,image/avif" required></label>'
const pdf='<label>Tệp PDF<input type=file accept=".pdf" required></label>'
const input=(name,label,value='',type='text',extra='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+value+'" '+extra+'></label>'
const select=(name,label,items)=>'<label>'+label+'<select name="'+name+'">'+items.map(x=>'<option>'+x+'</option>').join('')+'</select></label>'
const range=(name,label,value,max,min=0)=>input(name,label,value,'number','required min='+min+' max='+max)
const vals=form=>Object.fromEntries(new FormData(form))
const file=(data,name,type)=>new File([data],name,{type})
function node(tag,str){
 const el=document.createElement(tag)
 if(str!=null)el.textContent=str
 return el
}
function archive(entries){
 return new Promise((resolve,reject)=>zip(entries,{level:6},(err,data)=>err?reject(err):resolve(file(data,'ToanKit.zip','application/zip'))))
}
function canvas(w,h){
 if(w*h>32000000||Math.max(w,h)>16384)throw Error('Ảnh vượt giới hạn 32 MP hoặc 16.384 px mỗi cạnh.')
 const c=node('canvas');c.width=w;c.height=h
 return c
}
function encode(c,type='png',q=.92){
 return new Promise((resolve,reject)=>c.toBlob(b=>b?.type==='image/'+type?resolve(b):reject(Error('Không thể xuất ảnh ở định dạng này.')),'image/'+type,q))
}
async function picture(f,form){
 const v=vals(form),img=await createImageBitmap(f.files[0])
 try{
 const pad=+v.pad||0
 const c=canvas(img.width+pad*2,img.height+pad*2),ctx=c.getContext('2d')
 if(v.bg){
  const gradient=ctx.createLinearGradient(0,0,c.width,c.height)
  gradient.addColorStop(0,v.bg);gradient.addColorStop(1,v.end)
  ctx.fillStyle=gradient;ctx.fillRect(0,0,c.width,c.height)
  ctx.beginPath();ctx.roundRect(pad,pad,img.width,img.height,+v.radius)
  ctx.shadowColor='#0006';ctx.shadowBlur=pad*.5;ctx.shadowOffsetY=pad*.16
  ctx.fillStyle='#fff';ctx.fill();ctx.shadowColor='transparent';ctx.clip()
 }else if(v.format==='JPEG'){ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)}
 ctx.drawImage(img,pad,pad)
 return encode(c,v.format?.toLowerCase(),+v.quality/100||.92)
 }finally{img.close()}
}
async function social(f,form){
 const v=vals(form),[w,h]=v.size.split(' × ').map(Number)
 const c=canvas(w,h),ctx=c.getContext('2d')
 ctx.fillStyle=v.bg;ctx.fillRect(0,0,w,h)
 const photo=form.querySelector('[type=file]').files[0]
 if(photo){
  const img=await createImageBitmap(photo),k=Math.max(w/img.width,h/img.height)
  ctx.drawImage(img,(w-img.width*k)/2,(h-img.height*k)/2,img.width*k,img.height*k)
  img.close();ctx.fillStyle='#0005';ctx.fillRect(0,0,w,h)
 }
 ctx.fillStyle=v.color;ctx.textAlign='center';ctx.textBaseline='middle'
 await document.fonts.load('800 48px "Manrope Variable"')
 let size=+v.font,lines=[]
 do{
  ctx.font='800 '+size+'px "Manrope Variable", Arial'
  lines=[]
  for(const para of f.value.split('\n')){
   let line=''
   for(const word of para.split(/\s+/)){
    if(line&&ctx.measureText(line+' '+word).width>w*.86){lines.push(line);line=''}
    line=(line+' '+word).trim()
   }
   lines.push(line)
  }
  if(lines.length*size*1.25<h*.9)break
  size-=2
 }while(size>=10)
 if(size<10)throw Error('Hãy rút gọn nội dung.')
 lines.forEach((line,i)=>ctx.fillText(line,w/2,h/2+(i-(lines.length-1)/2)*size*1.25,w*.87))
 return encode(c)
}
function password(f,form){
 const sets=['abcdefghijkmnopqrstuvwxyz','ABCDEFGHJKLMNPQRSTUVWXYZ','23456789','!@#$%&*+-_=?'].filter((_,i)=>form.elements['set'+i].checked)
 if(!sets.length)throw Error('Chọn ít nhất một nhóm ký tự.')
 const random=n=>{
  const a=new Uint32Array(1),limit=2**32-(2**32%n)
  do{crypto.getRandomValues(a)}while(a[0]>=limit)
  return a[0]%n
 }
 const chars=sets.join('')
 let result
 do{result=Array.from({length:+f.value},()=>chars[random(chars.length)])}
 while(!sets.every(set=>result.some(c=>set.includes(c))))
 return result.join('')
}
const units={
 'Độ dài':{m:1,km:1000,cm:.01,mm:.001,in:0.0254,ft:.3048,mi:1609.344},
 'Khối lượng':{kg:1,g:.001,mg:.000001,lb:.45359237,oz:.028349523125,'tấn':1000},
 'Nhiệt độ':{'°C':1,'°F':1,K:1},
 'Diện tích':{'m²':1,'km²':1e6,ha:1e4,'ft²':.09290304},
 'Thể tích':{L:1,mL:.001,'m³':1000,'gal (US)':3.785411784},
 'Tốc độ':{'km/h':1,'m/s':3.6,mph:1.609344},
 'Dung lượng':{B:1,kB:1000,MB:1e6,GB:1e9,KiB:1024,MiB:2**20,GiB:2**30},
 'Thời gian':{'giây':1,'phút':60,'giờ':3600,'ngày':86400,'tuần':604800}
}
function convert(f,form){
 const {unit,from,to}=vals(form),n=Number(f.value),u=units[unit]
 if(from===to)return n+' '+from+' = '+n+' '+to
 let answer=n*(u[from]/u[to])
 if(unit==='Nhiệt độ'){
  const c=from==='K'?n-273.15:from==='°F'?(n-32)/1.8:n
  answer=to==='K'?c+273.15:to==='°F'?c*1.8+32:c
 }
 if(!Number.isFinite(answer))throw Error('Kết quả vượt giới hạn biểu diễn số.')
 return n+' '+from+' = '+Number(answer.toPrecision(12))+' '+to
}
function unitSetup(form){
 const {unit,from,to}=form.elements
 unit.onchange=()=>{
  for(const el of [from,to])el.replaceChildren(...Object.keys(units[unit.value]).map(x=>new Option(x,x)))
  to.selectedIndex=1
 }
 unit.onchange()
}
function regex(f,form){
 const {flags,subject}=vals(form)
 const src=`onmessage=({data:[pattern,flags,str]})=>{
  try{
   const re=new RegExp(pattern,flags)
   let m,rows=[]
   while((m=re.exec(str))){
    rows.push(m.index+' → '+(m.index+m[0].length)+'   '+JSON.stringify([...m]))
    if(rows.length>500||!re.global)break
    if(!m[0].length)re.lastIndex+=(re.unicode||re.unicodeSets)&&str.codePointAt(re.lastIndex)>65535?2:1
   }
   postMessage(rows)
  }catch(e){postMessage(e.message)}
 }`
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
  const worker=new Worker(url)
  function stop(){clearTimeout(timer);worker.terminate();URL.revokeObjectURL(url)}
  const timer=setTimeout(()=>{stop();reject(Error('Biểu thức chạy quá lâu.'))},1500)
  worker.onerror=()=>{stop();reject(Error('Không chạy được biểu thức.'))}
  worker.onmessage=({data})=>{
   stop()
   if(typeof data==='string')reject(Error(data))
   else resolve((data.length>500?'500+':data.length)+' kết quả\n'+data.slice(0,500).join('\n'))
  }
  worker.postMessage([f.value,flags,subject])
 })
}
function markdown(form){
 const area=form.querySelector('textarea'),preview=form.querySelector('.md')
 function render(){
  preview.innerHTML=DOMPurify.sanitize(marked.parse(area.value),{ALLOWED_TAGS:'p br h1 h2 h3 h4 h5 h6 blockquote pre code ul ol li strong em del hr table thead tbody tr td th'.split(' '),ALLOWED_ATTR:[]})
 }
 area.oninput=render;render()
}
function gradient(form){
 const {a,b,angle,gradientType}=vals(form)
 if(gradientType==='Tỏa tròn')return 'radial-gradient(circle, '+a+', '+b+')'
 if(gradientType==='Hình nón')return 'conic-gradient(from '+angle+'deg, '+a+', '+b+', '+a+')'
 return 'linear-gradient('+angle+'deg, '+a+', '+b+')'
}
function gradientSetup(form){
 form.oninput=()=>{
  const radial=form.elements.gradientType.selectedIndex===1
  form.elements.angle.disabled=radial
  form.elements.angle.parentElement.hidden=radial
  form.querySelector('.swatch').style.background=gradient(form)
 }
 form.oninput()
}
async function inspect(f){
 const data=f.files[0],bytes=new Uint8Array(await data.arrayBuffer())
 const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')
 const hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))
 return [data.name,data.type||'Không rõ định dạng',data.size+' byte','Sửa lần cuối: '+new Date(data.lastModified).toLocaleString('vi-VN'),'16 byte đầu: '+hex(bytes.slice(0,16)),'SHA-256: '+hash].join('\n')
}
const assetBase=new URL('.',document.currentScript.src)
let reader
function loadReader(){
 if(!reader)reader=new Promise((resolve,reject)=>{
  const script=node('script')
  script.src=new URL('reader.js',assetBase)
  script.onload=()=>resolve(window.ToanPDF)
  script.onerror=()=>{reader=null;reject(Error('Không tải được bộ đọc PDF.'))}
  document.head.append(script)
 })
 return reader
}
async function renderPage(doc,n,scale){
 const page=await doc.getPage(n),size=page.getViewport({scale:1})
 const viewport=page.getViewport({scale:Math.min(scale,Math.sqrt(15000000/(size.width*size.height)))})
 const c=canvas(Math.max(1,Math.floor(viewport.width)),Math.max(1,Math.floor(viewport.height)))
 await page.render({canvasContext:c.getContext('2d'),viewport}).promise
 page.cleanup()
 return {c,size}
}
async function compress(f,form){
 const data=f.files[0],{quality,dpi}=vals(form)
 const api=await loadReader(),doc=await api.read(await data.arrayBuffer())
 try{
  const output=await PDFDocument.create()
  for(let i=1;i<=doc.numPages;i++){
   if(!form.isConnected)return
   form.querySelector('button.primary').textContent='Trang '+i+' / '+doc.numPages
   const {c,size}=await renderPage(doc,i,+dpi/72)
   const jpg=await encode(c,'jpeg',+quality/100)
   c.width=0
   const img=await output.embedJpg(await jpg.arrayBuffer())
   output.addPage([size.width,size.height]).drawImage(img,{width:size.width,height:size.height})
  }
  const bytes=await output.save()
  if(bytes.length>=data.size)return 'Tệp gốc đã nhỏ hơn bản nén. Giữ nguyên tệp gốc ('+data.size+' byte).'
  return file(bytes,'compressed.pdf','application/pdf')
 }finally{await doc.destroy();form.querySelector('button.primary').textContent='Nén PDF'}
}
function studioSetup(form){
 const field=form.elements[0],grid=form.querySelector('.pages'),submit=form.querySelector('.primary')
 submit.disabled=true
 let version=0
 field.onchange=async()=>{
  const id=++version
  grid.textContent='Đang đọc…';submit.disabled=true
  let doc
  try{
   const api=await loadReader()
   doc=await api.read(await field.files[0].arrayBuffer())
   if(version!==id)return
   grid.replaceChildren()
   for(let i=1;i<=doc.numPages;i++){
    if(id!==version)return
    const card=node('div')
    card.dataset.page=i;card.dataset.angle=0
    const page=await doc.getPage(i)
    const {width,height}=page.getViewport({scale:1})
    const {c}=await renderPage(doc,i,140/Math.max(width,height))
    if(id!==version)return
    card.append(c,node('strong','Trang '+i))
    const row=node('div')
    const controls=[
     ['←','Đưa lên',()=>{if(card.previousElementSibling)grid.insertBefore(card,card.previousElementSibling)}],
     ['→','Đưa xuống',()=>{if(card.nextElementSibling)grid.insertBefore(card.nextElementSibling,card)}],
     ['↻','Xoay',()=>{card.dataset.angle=(+card.dataset.angle+90)%360;c.style.transform='rotate('+card.dataset.angle+'deg)'}],
     ['×','Bỏ trang',()=>{card.remove();submit.disabled=!grid.children.length}]
    ]
    for(const [text,title,fn] of controls){
     const btn=node('button',text);btn.type='button';btn.title=title
     btn.onclick=()=>{fn();form.dispatchEvent(new Event('input'))}
     row.append(btn)
    }
    card.append(row);grid.append(card)
   }
   submit.disabled=!grid.children.length
  }catch{if(id===version)grid.textContent='Không đọc được PDF. Hãy chọn tệp hợp lệ, không khóa.'}
  finally{await doc?.destroy()}
 }
 return ()=>version++
}
async function studio(f,form){
 const src=await PDFDocument.load(await f.files[0].arrayBuffer()),out=await PDFDocument.create()
 const cards=[...form.querySelectorAll('[data-page]')]
 const pages=await out.copyPages(src,cards.map(el=>+el.dataset.page-1))
 const {note,place}=vals(form)
 let stamp
 if(note.trim()){
  const c=canvas(1600,100),ctx=c.getContext('2d')
  ctx.fillStyle='#222';ctx.font='bold 56px Arial';ctx.textAlign='center';ctx.fillText(note,800,72,1560)
  stamp=await out.embedPng(await (await encode(c)).arrayBuffer())
 }
 pages.forEach((p,i)=>{
  out.addPage(p)
  const rot=((p.getRotation().angle+ +cards[i].dataset.angle)%360+360)%360
  p.setRotation(degrees(rot))
  if(stamp){
   const crop=p.getCropBox(),{width:w,height:h}=crop
   const W=rot%180?h:w,H=rot%180?w:h
   const width=Math.min(W*.8,H*8),height=width/16,pad=Math.min(10,H*.1)
   const x=(W-width)/2,y=place==='Đầu trang'?H-height-pad:pad
   const [a,b]=({0:[x,y],90:[w-y,x],180:[w-x,h-y],270:[y,h-x]})[rot]
   p.drawImage(stamp,{x:crop.x+a,y:crop.y+b,width,height,rotate:degrees(rot)})
  }
 })
 return file(await out.save(),'edited.pdf','application/pdf')
}
async function split(f,form){
 const src=await PDFDocument.load(await f.files[0].arrayBuffer()),parts={}
 const step=+form.elements.stepSize.value
 for(let i=0;i<src.getPageCount();i+=step){
  const out=await PDFDocument.create()
  for(const p of await out.copyPages(src,src.getPageIndices().slice(i,i+step)))out.addPage(p)
  parts['page-'+(i+1)+'.pdf']=await out.save()
 }
 return archive(parts)
}
function csvSetup(form){
 const area=form.querySelector('textarea'),preview=form.querySelector('.sheet')
 const filter=form.elements.filterText
 function read(){
  const result=Papa.parse(area.value,{skipEmptyLines:true})
  const issue=result.errors.find(e=>e.type==='Quotes')
  if(issue)throw Error('Lỗi dấu ngoặc kép tại dòng '+(issue.row+1))
  const [headers,...rows]=result.data
  if(!headers)return []
  return [headers,...rows.filter(r=>r.join(' ').toLowerCase().includes(filter.value.toLowerCase()))]
 }
 form.readCSV=read
 function update(){
  try{
   const data=read(),table=node('table')
   preview.replaceChildren(node('small',Math.max(0,data.length-1)+' dòng · Xem trước tối đa 50 dòng'),table)
   data.slice(0,51).forEach((row,i)=>{
    const tr=node('tr')
    row.slice(0,40).forEach(x=>tr.append(node(i?'td':'th',x)))
    table.append(tr)
   })
  }catch(e){preview.textContent=e.message}
 }
 bindTextFile(form)
 area.oninput=filter.oninput=update
}
function csv(f,form){
 const [headers,...rows]=form.readCSV()
 if(!headers)throw Error('Thiếu tiêu đề cột.')
 if(form.elements.format.value==='JSON'){
  if(new Set(headers).size!==headers.length||rows.some(r=>r.length!==headers.length))throw Error('Cần tên cột duy nhất và số cột đồng nhất.')
  return file(JSON.stringify(rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]]))),null,2),'data.json','application/json')
 }
 return file('\ufeff'+Papa.unparse([headers,...rows],{escapeFormulae:true}),'data.csv','text/csv')
}
// Print in normal document flow so Chromium can paginate table rows.
window.addEventListener('beforeprint',()=>{
 const paper=document.querySelector('dialog[open] .paper')
 if(!paper || document.getElementById('invoice-print'))return
 const copy=paper.cloneNode(true)
 copy.id='invoice-print'
 copy.classList.add('wide')
 document.body.append(copy)
})
window.addEventListener('afterprint',()=>document.getElementById('invoice-print')?.remove())

function invoice(f,form){
 const {seller,client,ref,date,tax,paid}=vals(form)
 const paper=node('section');paper.className='paper'
 const money=n=>n.toLocaleString('vi-VN',{style:'currency',currency:'VND'})
 paper.append(node('h2','BẢNG KÊ THANH TOÁN'),node('p',[seller,date,ref].filter(Boolean).join(' · ')),node('p','Khách hàng: '+client))
 const table=node('table'),head=node('tr')
 for(const x of ['Nội dung','SL','Đơn giá','Thành tiền'])head.append(node('th',x))
 table.createTHead().append(head)
 const tbody=table.createTBody()
 let total=0
 for(const line of form.elements.lines.value.trim().split('\n')){
  const parts=line.split('|').map(x=>x.trim()),[desc,count,unit]=parts
  if(parts.length!==3||!desc||!(+count>0)||!unit||!(+unit>=0)||!Number.isFinite(count*unit))throw Error('Mỗi dòng cần Tên | Số lượng | Đơn giá.')
  const tr=node('tr')
  for(const x of [desc,count,money(+unit),money(count*unit)])tr.append(node('td',x))
  tbody.append(tr);total+=count*unit
 }
 const summary=node('div')
 summary.className='invoice-summary'
 summary.append(node('p','Thuế ('+tax+'%): '+money(total*tax/100)),node('h3','Tổng cộng: '+money(total*(1+tax/100))),node('p',paid),node('small','Bản kê nội bộ · Không thay thế hóa đơn điện tử.'))
 paper.append(table,summary)
 const button=node('button','In / Lưu PDF');button.className='primary';button.onclick=()=>window.print();paper.append(button)
 return paper
}
function photoPages(form){
 const picker=form.querySelector('input[type=file]'),list=form.querySelector('.photo-list'),submit=form.querySelector('.primary')
 const items=[]
 function update(){
  list.replaceChildren()
  form.querySelector('.page-count').textContent=items.length+' trang · Mỗi ảnh một trang'
  submit.disabled=!items.length
  form.dispatchEvent(new Event('input'))
  items.forEach(({photo,url},i)=>{
   const row=node('div'),img=node('img')
   img.src=url;img.alt=''
   row.append(img,node('span',(i+1)+'. '+photo.name))
   for(const [text,title,delta] of [['↑','Đưa lên',-1],['↓','Đưa xuống',1],['×','Bỏ ảnh',0]]){
    const b=node('button',text)
    b.type='button';b.title=title;b.disabled=!items[i+delta]
    b.onclick=()=>{
     const [item]=items.splice(i,1)
     if(delta)items.splice(i+delta,0,item)
     else URL.revokeObjectURL(item.url)
     update()
    }
    row.append(b)
   }
   list.append(row)
  })
 }
 picker.onchange=()=>{
  for(const photo of picker.files)items.push({photo,url:URL.createObjectURL(photo)})
  picker.value=''
  update()
 }
 form.photos=()=>items.map(item=>item.photo)
 update()
 return ()=>items.forEach(item=>URL.revokeObjectURL(item.url))
}
async function photosToPDF(_,form){
 const doc=await PDFDocument.create(),photos=form.photos()
 const {paper,orientation,margin}=vals(form)
 const pad=Number(margin)*72/25.4
 const submit=form.querySelector('.primary')
 const controls=form.querySelector('fieldset')
 controls.disabled=true
 try{
  for(const [i,photo] of photos.entries()){
   if(!form.isConnected)return
   submit.textContent='Đang tạo trang '+(i+1)+' / '+photos.length
   const img=await createImageBitmap(photo).catch(()=>{throw Error('Không đọc được ảnh '+photo.name)})
   try{
    const c=canvas(img.width,img.height),ctx=c.getContext('2d')
    ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0)
    const png=photo.type==='image/png'
    const bytes=await (await encode(c,png?'png':'jpeg',.95)).arrayBuffer()
    c.width=0
    const embedded=png?await doc.embedPng(bytes):await doc.embedJpg(bytes)
    let [w,h]=paper==='A4'?[595.28,841.89]:[612,792]
    if(paper==='Theo ảnh'){
     const scale=Math.min(.75,(14400-2*pad)/Math.max(img.width,img.height))
     w=img.width*scale+2*pad;h=img.height*scale+2*pad
    }else if(orientation==='Ngang'||(orientation==='Tự động'&&img.width>img.height)){
     [w,h]=[h,w]
    }
    const ratio=Math.min((w-2*pad)/img.width,(h-2*pad)/img.height)
    const width=img.width*ratio,height=img.height*ratio
    doc.addPage([w,h]).drawImage(embedded,{width,height,x:(w-width)/2,y:(h-height)/2})
   }finally{img.close()}
  }
  return file(await doc.save(),'ToanKit-images.pdf','application/pdf')
 }finally{controls.disabled=false;submit.textContent='Tạo PDF'}
}
export function install(add,tools){
 const popular=[tools[17]]
 function tool(alias,group,icon,name,desc,run,fields,action,setup,wide=false){
  add(group,icon,name,desc,run,fields,action)
  popular.push(Object.assign(tools.at(-1),{alias,setup,wide}))
 }
 tool('PDF Studio PDF Editor',5,FilePenLine,'Chỉnh sửa PDF','Xem, xoay, đổi thứ tự, bỏ trang và chèn chữ',studio,pdf+'<div class="pages"></div>'+input('note','Chữ trên mọi trang (tùy chọn)')+select('place','Vị trí',['Chân trang','Đầu trang']),'Xuất PDF',studioSetup,true)
 tool('Screenshot Studio',4,Camera,'Trang trí ảnh chụp màn hình','Thêm nền chuyển màu, bo góc và đổ bóng',picture,image+input('bg','Màu đầu','#95baff','color')+input('end','Màu cuối','#f9b8dd','color')+range('pad','Khoảng đệm (px)',80,500)+range('radius','Bo góc (px)',24,300),'Tạo ảnh PNG')
 popular.push(tools[0],tools[1])
 tool('Compress PDF',5,FileDown,'Nén PDF','Giảm dung lượng tài liệu quét bằng JPEG',compress,pdf+'<p>Mỗi trang sẽ chuyển thành ảnh, mất lớp chữ, liên kết và biểu mẫu. Nếu bản nén lớn hơn, hãy giữ tệp gốc.</p>'+range('quality','Chất lượng (%)',72,100,10)+range('dpi','Độ phân giải (DPI)',120,300,36),'Nén PDF')
 tool('Password Generator',13,KeyRound,'Tạo mật khẩu','Tạo chuỗi ngẫu nhiên theo độ dài và nhóm ký tự',password,range('length','Độ dài',20,256,8)+['Chữ thường','Chữ hoa','Số','Ký hiệu'].map((x,i)=>input('set'+i,x,'1','checkbox','checked')).join(''),'Tạo mật khẩu')
 tool('Invoice Generator',11,Receipt,'Bảng kê thanh toán','Tính tiền theo mặt hàng, in hoặc lưu PDF',invoice,input('seller','Người bán','','text','required')+input('client','Khách hàng','','text','required')+input('ref','Mã tham chiếu')+input('date','Ngày',new Date().toLocaleDateString('sv-SE'),'date','required')+'<label>Mỗi dòng nhập Tên | Số lượng | Đơn giá (VND)<textarea name="lines" required placeholder="Thiết kế | 2 | 100000"></textarea></label>'+range('tax','Thuế (%)',0,100)+select('paid','Trạng thái',['Chưa thanh toán','Đã thanh toán']),'Xem bản in',null,true)
 tool('Image Converter JPG JPEG PNG WebP',4,Images,'Đổi định dạng ảnh','Chuyển đổi giữa PNG, JPEG và WebP',picture,image+select('format','Xuất sang',['PNG','JPEG','WebP'])+range('quality','Chất lượng JPEG và WebP (%)',90,100,1),'Đổi định dạng')
 tool('Social Image Maker Facebook Instagram',8,Share2,'Tạo ảnh mạng xã hội','Dàn chữ lên ảnh vuông, ảnh bìa và story',social,'<textarea required maxlength="600" placeholder="Nội dung bài đăng"></textarea>'+select('size','Kích thước',['1080 × 1080','1080 × 1920','1200 × 630','1080 × 1350'])+input('bg','Màu nền','#263251','color')+input('color','Màu chữ','#ffffff','color')+range('font','Cỡ chữ',76,240,12)+'Ảnh nền (tùy chọn)<input type=file accept="image/png,image/jpeg,image/webp">','Tạo ảnh')
 tool('CSV Studio CSV to JSON',12,Table2,'CSV Studio','Xem bảng, lọc dòng, xuất CSV hoặc JSON',csv,'<input type=file name=upload accept=".csv,.tsv,.txt"><textarea required placeholder="Dán CSV có dòng tiêu đề hoặc chọn tệp"></textarea>'+input('filterText','Từ khóa lọc')+'<div class="sheet"></div>'+select('format','Xuất sang',['CSV','JSON']),'Xuất dữ liệu',csvSetup,true)
 popular.push(tools[5],tools[3])
 tool('File Inspector SHA-256',10,FileSearch,'Kiểm tra tệp','Xem kích thước, loại tệp, byte đầu và SHA-256',inspect,'<input type=file required>','Phân tích')
 tool('Markdown Editor',7,BookOpen,'Soạn Markdown','Xem trước khi gõ và tải tệp .md',f=>file(f.value,'document.md','text/markdown'),'<div class="md-layout"><textarea placeholder="# Tiêu đề" required></textarea><div class="md"></div></div>','Lưu Markdown',markdown,true)
 tool('Gradient Generator CSS',8,Blend,'Tạo gradient','Xem trước và sao chép mã màu chuyển sắc CSS',(f,form)=>gradient(form),'<div class="swatch"></div>'+select('gradientType','Kiểu chuyển màu',['Tuyến tính','Tỏa tròn','Hình nón'])+input('a','Màu đầu','#ed5934','color')+input('b','Màu cuối','#ffcb70','color')+range('angle','Góc (độ)',135,360),'Lấy mã CSS',gradientSetup)
 tool('Regex Tester',6,Regex,'Thử Regex','Tìm vị trí và nhóm khớp trong văn bản',regex,input('pattern','Biểu thức JavaScript','[0-9]+','text','required')+input('flags','Cờ','gu')+'<textarea name="subject" placeholder="Văn bản kiểm tra" maxlength="100000" required></textarea>','Kiểm tra')
 tool('Split PDF',5,Split,'Tách PDF thành ZIP','Chia tài liệu theo số trang mỗi tệp',split,pdf+range('stepSize','Số trang mỗi phần',1,99999,1),'Tách PDF')
 tool('Unit Converter',9,Ruler,'Đổi đơn vị','Độ dài, nhiệt độ, khối lượng và 5 nhóm khác',convert,input('amount','Giá trị','1','number','step=any required')+select('unit','Nhóm',Object.keys(units))+select('from','Từ',[])+select('to','Sang',[]),'Chuyển đổi',unitSetup)
 tool('ZIP Creator',10,Archive,'Tạo tệp ZIP','Gom nhiều tệp thành một gói nén',async f=>{
  const entries=Object.create(null)
  for(const item of f.files){
   const base=item.name.replace(/[\\/]/g,'_')
   let name=base,i=1
   while(Object.hasOwn(entries,name)||name==='__proto__')name=(i++)+'-'+base
   entries[name]=new Uint8Array(await item.arrayBuffer())
  }
  return archive(entries)
 },'<input type=file multiple required>','Nén ZIP')
 tool('JPG JPEG PNG WebP AVIF to PDF Image to PDF chuyển ảnh thành PDF',5,Images,'Ảnh sang PDF','Ghép nhiều ảnh JPG, PNG, WebP hoặc AVIF thành một PDF',photosToPDF,
  '<fieldset class="photo-pages"><label>Chọn hoặc thêm ảnh<input type=file multiple accept="image/jpeg,image/png,image/webp,image/avif"></label><small class="page-count"></small><div class="photo-list"></div>'+
  select('paper','Khổ giấy',['A4','Letter','Theo ảnh'])+select('orientation','Hướng trang',['Tự động','Dọc','Ngang'])+range('margin','Lề mỗi cạnh (mm)',5,50)+'</fieldset>',
  'Tạo PDF',form=>{
   const {paper,orientation}=form.elements
   paper.onchange=()=>orientation.parentElement.hidden=paper.value==='Theo ảnh'
   return photoPages(form)
  })
 popular.splice(4,0,popular.pop())
 extra(tool,{pdf,image,input,select,range,canvas,encode,node,file,archive,vals,loadReader,renderPage})
 registerLibrary(tool,{pdf,input,select,range,loadReader,renderPage,node,vals,archive})
 registerMedia(tool,{input,select,range,vals,node,canvas,encode,image})
 return popular.slice(0,12)
}

