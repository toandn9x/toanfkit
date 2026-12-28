import '@fontsource-variable/manrope'
import './style.css'
import {createElement,Layers,ShieldCheck,Menu,PanelsTopLeft,Search,X,Sun,Moon,House,LayoutGrid,Star,History,Image,FileText,CodeXml,Type,Palette,Wrench,Flame,Minimize2,Braces,QrCode,Files,CaseSensitive,Scan,FileImage,FileMinus,Link,Hash,ListFilter,Shuffle,PaintBucket,Binary,ArrowDownAZ,FileCode,Copy} from 'lucide'
import {PDFDocument} from 'pdf-lib'
import QR from 'qrcode'
const $=s=>document.querySelector(s), icon=x=>createElement(x)
import {Coffee} from 'lucide'
const icons={Layers,ShieldCheck,Menu,PanelsTopLeft,Search,X,Coffee}
document.querySelectorAll('[data-icon]').forEach(e=>e.append(icon(icons[e.dataset.icon])))
import {install} from './popular'
import {countCharacters} from './library'
import {FolderOpen,BriefcaseBusiness,Table2,Shield} from 'lucide'
const groups=['Trang chủ','Tất cả công cụ','Yêu thích','Gần đây','Hình ảnh','PDF','Lập trình','Văn bản','Thiết kế','Tiện ích','Tệp','Công việc','Dữ liệu','Bảo mật']
const symbols=[House,LayoutGrid,Star,History,Image,FileText,CodeXml,Type,Palette,Wrench]
const colors=['#8656e9','#ed5151','#3382ed','#0ba67d','#eb579e','#ee801f']
import {photoEditor} from './editor.js'
import {Clapperboard,Share2} from 'lucide'
symbols.push(FolderOpen,BriefcaseBusiness,Table2,Shield)
colors.push('#d89016','#5982de','#009f91','#9065da')
groups.push('Âm thanh & video','Mạng xã hội')
symbols.push(Clapperboard,Share2)
colors.push('#cb4678','#087995')
const tools=[]
function add(group,symbol,name,desc,run,fields='',action='Thực hiện'){
 tools.push({group,symbol,name,desc,run,fields,action,id:tools.length})
}
const imageInput='<input type=file accept="image/png,image/jpeg,image/webp" required>'
function picture(format){
 return async f=>{
 const width=Number(f.form.querySelector('#width')?.value)
 const quality=Number(f.form.querySelector('#quality')?.value||85)
 const bitmap=await createImageBitmap(f.files[0])
 try{
 const c=document.createElement('canvas')
 c.width=format==='resize'?width:bitmap.width
 c.height=Math.max(1,Math.round(bitmap.height*c.width/bitmap.width))
 if(c.width*c.height>32000000||Math.max(c.width,c.height)>16384)throw Error('Ảnh quá lớn')
 const ctx=c.getContext('2d')
 if(format==='jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height)}
 ctx.drawImage(bitmap,0,0,c.width,c.height)
 const type=format==='resize'?'image/png':'image/'+format
 return new Promise((resolve,reject)=>c.toBlob(blob=>blob?.type===type?resolve(blob):reject(Error('Không thể xuất ảnh')),type,quality/100))
 }finally{bitmap.close()}
 }
}
const pdfInput='<input type=file accept=".pdf" required>'
async function pdf(f,mode){
 const result=await PDFDocument.create()
 const files=f.form.mergeFiles||Array.from(f.files)
 const selection=f.form.querySelector('#pages')?.value
 if(mode==='merge'&&files.length<2)throw Error('Hãy chọn ít nhất hai tệp PDF.')
 for(const file of files){
 const src=await PDFDocument.load(await file.arrayBuffer())
 let pages=src.getPageIndices()
 if(mode==='extract'){
 pages=selection.split(',').flatMap(part=>{
  const match=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
  if(!match)throw Error('Dùng số trang hoặc khoảng, ví dụ 1, 3-5.')
  const start=+match[1],end=+(match[2]||start)
  if(start<1||end<start||end>src.getPageCount())throw Error('Số trang không hợp lệ.')
  return Array.from({length:end-start+1},(_,i)=>start+i-1)
 })
 }
 for(const page of await result.copyPages(src,pages))result.addPage(page)
 }
 return new Blob([await result.save()],{type:'application/pdf'})
}
add(4,Minimize2,'Nén ảnh','Giảm dung lượng ảnh bằng JPEG',picture('jpeg'),imageInput+'Chất lượng (%)<input id=quality type=number min=1 max=100 value=75 required>','Nén ảnh')
add(5,Files,'Gộp PDF','Ghép nhiều tệp PDF thành một',f=>pdf(f,'merge'),pdfInput.replace('required','multiple required')+'<p id=order>Chọn nhiều tệp cùng lúc.</p>','Gộp PDF')
function layoutJSON(source,pretty){
 // Validate the document, but keep the original numeric literals and property order.
 JSON.parse(source)
 const tokens=source.match(/"(?:[^"\\]|\\.)*"|[{}\[\],:]|[^\s{}\[\],:"]+/g)
 if(!pretty)return tokens.join('')
 let depth=0,output=''
 const newline=()=>'\n'+'  '.repeat(Math.min(depth,80))
 for(let i=0;i<tokens.length;i++){
  const t=tokens[i]
  if(t==='{'||t==='['){
   output+=t
   if(tokens[i+1]==='}'||tokens[i+1]===']')output+=tokens[++i]
   else{depth++;output+=newline()}
  }else if(t==='}'||t===']'){
   depth--;output+=newline()+t
  }else if(t===',')output+=t+newline()
  else output+=t===':'?': ':t
 }
 return output
}
add(6,Braces,'Định dạng JSON','Kiểm tra và làm đẹp mã JSON',f=>layoutJSON(f.value,true),'','Định dạng')
add(9,QrCode,'Tạo mã QR','Tạo QR từ văn bản hoặc liên kết, tải PNG hoặc SVG',async(f,form)=>{
 const format=form.elements.format.value
 const options={width:+form.elements.sizePx.value,errorCorrectionLevel:form.elements.ecc.value}
 if(format==='SVG')return new File([await QR.toString(f.value,{...options,type:'svg'})],'ToanfKit-QR.svg',{type:'image/svg+xml'})
 return (await fetch(await QR.toDataURL(f.value,options))).blob()
},'<textarea required placeholder="Liên kết hoặc văn bản"></textarea><label>Định dạng<select name="format"><option>PNG</option><option>SVG</option></select></label><label>Cạnh (px)<input name="sizePx" type="number" min="256" max="4096" value="640" required></label><label>Mức sửa lỗi<select name="ecc"><option>M</option><option>L</option><option>Q</option><option>H</option></select></label>','Tạo mã QR')
function countText(value){
 const count=countCharacters(value)
 return [(value.match(/\S+/gu)||[]).length+' từ',count+' ký tự',value.split('\n').length+' dòng'].join(' · ')
}
add(7,Type,'Đếm từ','Đếm từ, ký tự và dòng văn bản',f=>countText(f.value),'','Đếm từ')
add(8,Palette,'Chọn màu','Lấy mã màu HEX, RGB và HSL',f=>{
 const [r,g,b]=f.value.slice(1).match(/../g).map(x=>parseInt(x,16))
 const [a,c,d]=[r,g,b].map(x=>x/255),max=Math.max(a,c,d),min=Math.min(a,c,d),delta=max-min,l=(max+min)/2
 const h=!delta?0:60*(max===a?(c-d)/delta:max===c?2+(d-a)/delta:4+(a-c)/delta)
 return f.value+'\nrgb('+[r,g,b].join(', ')+')\nhsl('+Math.round(h+360)%360+', '+Math.round(delta?100*delta/(1-Math.abs(2*l-1)):0)+'%, '+Math.round(l*100)+'%)'
},'<input type=color style="height:80px" value="#fa6926">','Lấy mã màu')
add(4,Scan,'Đổi kích thước ảnh','Giữ tỷ lệ và xuất ảnh PNG',picture('resize'),imageInput+'Chiều rộng (px)<input id=width type=number min=1 max=8192 value=1080 required>')
add(4,FileImage,'Ảnh sang WebP','Chuyển ảnh PNG, JPEG sang WebP',picture('webp'),imageInput)
add(5,FileMinus,'Trích trang PDF','Lưu các trang đã chọn vào PDF mới',f=>pdf(f,'extract'),pdfInput+'Số trang hoặc khoảng trang<input id=pages placeholder="1, 3-5" required>')
add(6,Link,'Mã hóa URL','Encode hoặc decode thành phần URL',f=>$('#mode').selectedIndex?decodeURIComponent(f.value):encodeURIComponent(f.value),modes('Mã hóa','Giải mã'))
add(6,Binary,'Base64','Mã hóa và giải mã văn bản UTF-8',f=>{
 if(!$('#mode').selectedIndex)return btoa(Array.from(new TextEncoder().encode(f.value),n=>String.fromCharCode(n)).join(''))
 try{
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Uint8Array.from(atob(f.value),c=>c.charCodeAt(0)))
 }catch{throw Error('Cần chuỗi Base64 chứa văn bản UTF-8 hợp lệ.')}
},modes('Mã hóa','Giải mã'))
add(6,FileCode,'Thu gọn JSON','Xóa khoảng trắng thừa trong JSON',f=>layoutJSON(f.value,false))
add(7,CaseSensitive,'Đổi kiểu chữ','Chuyển chữ hoa hoặc chữ thường',f=>$('#mode').selectedIndex?f.value.toLowerCase():f.value.toUpperCase(),modes('CHỮ HOA','chữ thường'))
add(7,ListFilter,'Lọc dòng trùng','Giữ lại một bản của mỗi dòng',f=>[...new Set(f.value.split('\n'))].join('\n'))
add(7,ArrowDownAZ,'Sắp xếp dòng','Sắp xếp văn bản theo bảng chữ cái',f=>f.value.split('\n').sort((a,b)=>a.localeCompare(b,'vi')).join('\n'))
add(9,Hash,'Tạo UUID','Sinh danh sách UUID v4 ngẫu nhiên',f=>Array.from({length:+f.value},()=>crypto.randomUUID()).join('\n'),'Số lượng<input type=number min=1 max=1000 value=1 required>','Tạo UUID')
add(8,PaintBucket,'Tạo bảng màu','Sinh 5 màu HSL cùng độ sáng',()=>{let h=Math.floor(Math.random()*360);return Array.from({length:5},(_,i)=>'hsl('+(h+i*72)%360+', 72%, 58%)').join('\n')},' ','Tạo bảng màu')
add(4,Image,'Photo Editor','Chèn chữ, vẽ, chỉnh màu và ghép lớp ảnh',photoEditor)
const editor=tools.at(-1)
;['Image Compressor','Merge PDF','JSON Formatter','QR Code Generator','Word Counter','Color Picker','Image Resizer','Image to WebP','Extract PDF Pages','URL Encoder Decoder','Base64 Encoder Decoder','JSON Minifier','Case Converter','Remove Duplicate Lines','Sort Lines','UUID Generator','Color Palette Generator','Photo Editor'].forEach((alias,i)=>tools[i].alias=alias)
const featured=install(add,tools)
function modes(a,b){return '<textarea required placeholder="Nhập văn bản..."></textarea><select id=mode><option>'+a+'</option><option>'+b+'</option></select>'}

const search=$('.search input'), modal=$('dialog')
function preference(key){
 try{return localStorage.getItem(key)}catch{return null}
}
function remember(key,value){
 // Keep the current session usable when storage is blocked or full.
 try{localStorage.setItem(key,value)}catch{}
}
function savedTools(key){
 try{
  const ids=JSON.parse(preference(key))
  return Array.isArray(ids)?[...new Set(ids.filter(id=>Number.isInteger(id)&&tools[id]))]:[]
 }catch{return []}
}
let view=0, fav=savedTools('fav'),recent=savedTools('recent').slice(0,12)
function theme(dark){
 document.body.classList.toggle('dark',dark)
 $('#theme').replaceChildren(icon(dark?Sun:Moon))
 remember('theme',dark?'dark':'light')
}
theme(preference('theme')==='dark')
$('#theme').onclick=()=>theme(!document.body.classList.contains('dark'))
$('#menu').onclick=()=>document.body.classList.add('open')
$('#shade').onclick=()=>document.body.classList.remove('open')
function list(i){
 return i<2?tools:i<4?(i===2?fav:recent).map(id=>tools[id]).filter(Boolean):tools.filter(t=>t.group===i)
}
function normalize(s){return s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d')}
function render(){
 $('nav').replaceChildren()
 groups.forEach((g,i)=>{
 if(i===4)$('nav').insertAdjacentHTML('beforeend','<h4>Danh mục</h4>')
 const btn=document.createElement('button')
 btn.append(icon(symbols[i]),g)
 if(i===view)btn.className='active'
 if(i>=4)btn.insertAdjacentHTML('beforeend','<small>'+list(i).length+'</small>')
 btn.onclick=()=>{view=i;search.value='';document.body.classList.remove('open');render();scrollTo(0,0)}
 $('nav').append(btn)
 })
 $('#crumb').textContent=groups[view]
 const results=$('#results')
 results.replaceChildren()
 const q=normalize(search.value.trim())
 if(q)block('Kết quả tìm kiếm',Search,tools.filter(t=>normalize([t.name,t.desc,t.alias,groups[t.group]].join(' ')).includes(q)))
 else if(view===0){block('Công cụ phổ biến',Flame,featured);block('Công cụ khác',LayoutGrid,tools.filter(t=>!featured.includes(t)))}
 else block(groups[view],symbols[view],list(view))
}
function block(title,symbol,items){
 const heading=document.createElement('h2'),grid=document.createElement('div')
 heading.append(icon(symbol),title)
 if(view||search.value)heading.insertAdjacentHTML('beforeend','<small>'+items.length+'</small>')
 grid.className='grid'
 $('#results').append(heading,grid)
 if(!items.length)grid.innerHTML='<p>'+(search.value?'Không tìm thấy công cụ.':view===2?'Bấm ngôi sao để lưu công cụ.':'Bạn chưa mở công cụ nào.')+'</p>'
 for(const t of items){
 const card=document.createElement('div'),saved=fav.includes(t.id)
 card.className='card'
 card.innerHTML='<button class="tool"><i class="icon" style="color:'+colors[t.group-4]+'"></i><strong>'+t.name+'</strong><small>'+t.desc+'</small></button><button class="star" aria-pressed="'+saved+'" aria-label="Yêu thích '+t.name+'"></button>'
 card.querySelector('i').append(icon(t.symbol))
 card.dataset.id=t.id
 card.firstChild.onclick=()=>openTool(t)
 const star=card.lastChild
 star.append(icon(Star));star.classList.toggle('on',saved)
 star.onclick=()=>{fav=saved?fav.filter(x=>x!==t.id):[t.id,...fav];remember('fav',JSON.stringify(fav));render()}
 grid.append(card)
 }
}
search.oninput=render
document.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!modal.open){e.preventDefault();search.focus();search.select()}}
const homeTitle=document.title
let disposeEditor,disposeTool
let url
function cleanup(){if(url)URL.revokeObjectURL(url);url=null}
$('#close').onclick=closeTool
const account='94183868386'
const coffeeURL='https://img.vietqr.io/image/970407-'+account+'-compact.png?accountName=DINH%20NGOC%20TOAN'
$('#coffee').onclick=()=>{
 const work=$('#work')
 work.innerHTML=`<h2 id="coffeeTitle">Buy me a coffee</h2>
 <p>Quét VietQR bằng ứng dụng ngân hàng và nhập số tiền bạn muốn ủng hộ.</p>
 <div id="qrState" role="status">Đang tải VietQR…</div>
 <img id="coffeeQR" hidden referrerpolicy="no-referrer" alt="VietQR chuyển khoản Techcombank">
 <strong>DINH NGOC TOAN</strong>
 <div>Techcombank (TCB)</div>
 <button id="copyAccount" title="Sao chép số tài khoản"><span>${account}</span></button>
 <div id="copyStatus" role="status">Bấm vào số tài khoản để sao chép</div>
 <a id="saveQR" target="_blank" rel="noopener noreferrer" hidden>Mở ảnh QR để lưu</a>`
 modal.classList.add('support')
 modal.setAttribute('aria-labelledby','coffeeTitle')
 const code=$('#coffeeQR'),status=$('#copyStatus'),save=$('#saveQR')
 const state=$('#qrState')
 const loadQR=()=>{
  state.textContent='Đang tải VietQR…'
  code.src=coffeeURL
 }
 code.onload=()=>{state.hidden=true;code.hidden=save.hidden=false;save.href=coffeeURL}
 code.onerror=()=>{
  state.textContent='Không tải được VietQR. '
  const retry=document.createElement('button')
  retry.textContent='Thử lại';retry.onclick=loadQR;state.append(retry)
 }
 loadQR()
 $('#copyAccount').append(icon(Copy))
 $('#copyAccount').onclick=async()=>{
  try{await navigator.clipboard.writeText(account);status.textContent='Đã sao chép số tài khoản'}
  catch{status.textContent='Hãy chọn và sao chép số tài khoản thủ công.'}
 }
 modal.showModal()
}
modal.addEventListener('click',e=>{
 if(e.target!==modal||!modal.classList.contains('support'))return
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeTool()
})
modal.oncancel=e=>{e.preventDefault();closeTool()}
function closeTool(){
 if(!modal.open)return
 modal.close()
 modal.classList.remove('support')
 modal.removeAttribute('aria-labelledby')
 if(disposeEditor){
  document.title=homeTitle
  if(location.protocol!=='file:'&&location.pathname.endsWith('/tools/photo-editor/')){
   if(history.state?.fromKit)history.back()
   else history.replaceState(null,'','/')
  }
 }
 disposeEditor?.();disposeEditor=null;disposeTool?.();disposeTool=null;modal.classList.remove('wide');cleanup();$('#work').replaceChildren()}
function openTool(t){
 recent=[t.id,...recent.filter(id=>id!==t.id)].slice(0,12)
 remember('recent',JSON.stringify(recent))
 if(view===3)render()
 if(t===editor){
  if(location.protocol!=='file:'&&!location.pathname.endsWith('/tools/photo-editor/'))history.pushState({fromKit:true},'','/tools/photo-editor/')
  document.title='Photo Editor | '+homeTitle.split(' | ')[0]
  disposeEditor=photoEditor(modal);modal.showModal();return
 }
 $('#work').innerHTML='<h2>'+t.name+'</h2><p>'+t.desc+'</p><form>'+(t.fields||'<textarea placeholder="Nhập nội dung..." required></textarea>')+'<button class="primary">'+t.action+'</button></form><output></output>'
 const form=$('form'),out=$('output'),field=form.elements[0]
 if(t.wide)modal.classList.add('wide')
 disposeTool=t.setup?.(form)
 if($('#order')){
  const order=$('#order')
  function showOrder(){
   order.replaceChildren()
   form.mergeFiles.forEach((file,i)=>{
    const row=document.createElement('div'),label=document.createElement('span')
    label.textContent=file.name;row.append(label);order.append(row)
    for(const delta of [-1,1]){
     const btn=document.createElement('button')
     btn.type='button';btn.textContent=delta===1?'↓':'↑';btn.disabled=!form.mergeFiles[i+delta]
     btn.onclick=()=>{
      form.mergeFiles.splice(i,1);form.mergeFiles.splice(i+delta,0,file)
      form.dispatchEvent(new Event('input'));showOrder()
     }
     row.append(btn)
    }
   })
  }
  order.className='photo-list'
  field.onchange=()=>{form.mergeFiles=Array.from(field.files);showOrder()}
 }
 let generation=0
 form.addEventListener('input',()=>{generation++;out.replaceChildren();cleanup()})
 form.onsubmit=async e=>{
 e.preventDefault()
 const current=++generation
 const btn=form.querySelector('button.primary')
 btn.disabled=true;cleanup();out.textContent='Đang xử lý…'
 try{
 const result=await t.run(field,form)
 if(!form.isConnected||current!==generation)return
 out.replaceChildren()
 if(result instanceof Blob){
 url=URL.createObjectURL(result)
 if(result.type.startsWith('image/')){const img=new window.Image();img.src=url;out.append(img)}
 if(result.type.startsWith('audio/')){
  const audio=document.createElement('audio');audio.controls=true;audio.className='player';audio.src=url;out.append(audio)
 }
 const a=document.createElement('a')
 a.href=url;a.download=result.name||'ToanKit.'+result.type.split('/')[1];a.textContent='Tải xuống · '+(result.size/1024).toFixed(1)+' KB'
 out.append(a)
 }else if(result instanceof HTMLElement){
 out.append(result)
 }else{
 if(t.symbol===PaintBucket)for(const color of result.split('\n'))out.insertAdjacentHTML('beforeend','<span style="display:inline-block;width:20%;height:50px;background:'+color+'"></span>')
 const pre=document.createElement('pre'),copy=document.createElement('button')
 pre.textContent=result;copy.append(icon(Copy),'Sao chép')
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(result);copy.textContent='Đã sao chép'}catch{copy.textContent='Hãy chọn và sao chép thủ công'}}
 out.append(pre,copy)
 if(t.alias==='PDF to Text'&&result&&!result.startsWith('Không tìm thấy')){
  const a=document.createElement('a')
  a.href=url=URL.createObjectURL(new Blob([result],{type:'text/plain;charset=utf-8'}))
  a.download='document.txt';a.textContent='Tải văn bản TXT';out.append(a)
 }
 }
 }catch(err){if(current===generation)out.textContent='Không thể xử lý. '+err.message}
 finally{btn.disabled=false}
 }
 modal.showModal()
}
render()



if(document.body.hasAttribute('data-editor'))openTool(editor)
window.onpopstate=()=>{
 if(location.pathname.endsWith('/tools/photo-editor/')){if(!modal.open)openTool(editor)}
 else if(disposeEditor)closeTool()
}
