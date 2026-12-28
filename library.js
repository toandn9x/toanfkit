import {BookOpen,ArchiveRestore,FileSearch,Files,Fingerprint,Link,Hash,ChartColumn,Brush,ListFilter,Timer,Contrast,Square,Layers,Ratio} from 'lucide'
import {Unzip,UnzipInflate} from 'fflate'
import Papa from 'papaparse'
import './library.css'

const maxBytes=64*1024*1024
export const hashtag=/#[\p{L}\p{M}\p{N}_]+(?:\+{1,2}|#(?![\p{L}\p{M}\p{N}_]))?/gu
const segmenter=Intl.Segmenter?new Intl.Segmenter('vi',{granularity:'grapheme'}):null
export function countCharacters(value,skipSpaces=false){
 if(!segmenter)return [...(skipSpaces?value.replace(/\s/gu,''):value).normalize('NFC')].length
 let count=0
 for(const {segment} of segmenter.segment(value)){
  if(!skipSpaces||segment.trim())count++
 }
 return count
}
export function bindTextFile(form){
 const field=form.querySelector('input[type=file]'),area=form.querySelector('textarea')
 const button=form.querySelector('.primary')
 let version=0
 area.addEventListener('input',()=>{version++;button.disabled=false})
 field.onchange=async()=>{
  const current=++version,selected=field.files[0]
  button.disabled=!!selected
  if(!selected)return
  try{
   const content=await selected.text()
   if(version!==current||!form.isConnected)return
   area.value=content
   area.dispatchEvent(new Event('input',{bubbles:true}))
  }catch{
   if(current!==version||!form.isConnected)return
   area.value=''
   area.dispatchEvent(new Event('input',{bubbles:true}))
   form.nextElementSibling.textContent='Không đọc được tệp đã chọn.'
  }finally{if(current===version)button.disabled=false}
 }
}
function fileKind(data){
 const sig=[...data.slice(0,16)].map(b=>b.toString(16).padStart(2,'0')).join('')
 const known=[
  ['89504e470d0a1a0a','PNG'],['ffd8ff','JPEG'],['474946383761','GIF'],['474946383961','GIF'],
  ['255044462d','PDF'],['504b0304','ZIP / Office Open XML'],['504b0506','ZIP'],['377abcaf271c','7-Zip'],
  ['1f8b','GZIP'],['526172211a07','RAR'],['664c6143','FLAC'],['4f676753','Ogg'],['494433','MP3 (ID3)'],
  ['424d','BMP'],['49492a00','TIFF'],['4d4d002a','TIFF'],['00010000','TrueType'],['774f4632','WOFF2']
 ]
 if(sig.startsWith('52494646'))return ({'57454250':'WebP','57415645':'WAV','41564920':'AVI'})[sig.slice(16,24)]||'RIFF'
 if(sig.slice(8,16)==='66747970')return sig.slice(16,24)==='61766966'?'AVIF':'ISO BMFF (MP4 / HEIF)'
 return known.find(([magic])=>sig.startsWith(magic))?.[1]||'Chưa nhận diện được'
}

// Streaming decompression alone cannot detect a missing directory or damaged stored files.
const crcTable=Uint32Array.from({length:256},(_,value)=>{
 for(let i=0;i<8;i++)value=(value>>>1)^((value&1)?0xedb88320:0)
 return value
})
function zipDirectory(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 const invalid=()=>{throw Error('ZIP bị hỏng hoặc không đầy đủ.')}
 let end=bytes.length-22
 const min=Math.max(0,end-65535)
 while(end>=min&&(u32(end)!==0x06054b50||end+22+u16(end+20)!==bytes.length))end--
 if(end<min)invalid()
 const count=u16(end+10),length=u32(end+12)
 let offset=u32(end+16)
 if(u16(end+4)||u16(end+6)||count!==u16(end+8)||count===65535||offset===0xffffffff)
  throw Error('Chưa hỗ trợ ZIP nhiều phần hoặc ZIP64.')
 if(offset+length!==end)invalid()
 const files=[]
 for(let i=0;i<count;i++){
  if(offset+46>end||u32(offset)!==0x02014b50)invalid()
  const local=u32(offset+42),nameLength=u16(offset+28)
  if(local+30>offset||u32(local)!==0x04034b50||u16(local+26)!==nameLength)invalid()
  if((u16(offset+8)|u16(local+6))&1)throw Error('Chưa hỗ trợ ZIP có mật khẩu.')
  const name=bytes.subarray(offset+46,offset+46+nameLength)
  if(name.some((b,n)=>bytes[local+30+n]!==b))invalid()
  files.push({local,size:u32(offset+24),crc:u32(offset+16)})
  offset+=46+nameLength+u16(offset+30)+u16(offset+32)
 }
 if(offset!==end)invalid()
 return files.sort((a,b)=>a.local-b.local)
}
function extractZip(bytes){
 const directory=zipDirectory(bytes)
 let index=0
 // Decode in small chunks and count actual output bytes, including nested paths.
 const entries=[],decoder=new Unzip(entry=>{
  const expected=directory[index++]
  if(!expected)throw Error('Danh sách tệp ZIP không khớp.')
  if(entry.name.endsWith('/'))return
  if(entries.length>=500||expected.size>maxBytes-total)throw Error('ZIP vượt giới hạn 500 tệp hoặc 64 MiB sau giải nén.')
  let size=0,crc=0xffffffff
  const parts=[]
  const item={name:entry.name}
  entries.push(item)
  entry.ondata=(err,chunk,final)=>{
   if(err)throw Error('Không đọc được tệp nén này.')
   total+=chunk.length
   size+=chunk.length
   if(total>maxBytes)throw Error('Dữ liệu giải nén vượt 64 MiB.')
   for(const byte of chunk)crc=crcTable[(crc^byte)&255]^(crc>>>8)
   if(final&&(size!==expected.size||(~crc>>>0)!==expected.crc))throw Error('Tệp trong ZIP bị hỏng: '+entry.name)
   parts.push(chunk)
   if(final)item.blob=new Blob(parts,{type:'application/octet-stream'})
  }
  entry.start()
 })
 let total=0
 decoder.register(UnzipInflate)
 for(let i=0;i<bytes.length;i+=4096)decoder.push(bytes.subarray(i,i+4096),i+4096>=bytes.length)
 if(index!==directory.length||!entries.length||entries.some(item=>!item.blob))throw Error('ZIP trống, hỏng hoặc không được hỗ trợ.')
 return entries
}
function safeName(value){
 return value.split(/[\\/]/).pop().replace(/[<>:"|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'')||'file'
}
function luminance(hex){
 const linear=hex.slice(1).match(/../g).map(c=>{
  const x=parseInt(c,16)/255
  return x<=.04045?x/12.92:((x+.055)/1.055)**2.4
 })
 return .2126*linear[0]+.7152*linear[1]+.0722*linear[2]
}

export function registerLibrary(tool,{pdf,input,range,select,loadReader,renderPage,node,vals,archive}){
 const text='<textarea required placeholder="Dán hoặc nhập văn bản"></textarea>'
 const color=(name,label,value)=>input(name,label,value,'color')
 const check=(name,label,checked=true)=>input(name,label,'1','checkbox',checked?'checked':'')
 const demo='<div class="visual-preview"><div>ToanfKit</div></div>'
 const live=fn=>form=>{
  const update=()=>fn(form,form.querySelector('.visual-preview div'))
  form.addEventListener('input',update);update()
 }
 const action=(parent,label,click)=>{
  const b=node('button',label);b.type='button';b.onclick=click;parent.append(b);return b
 }
 const readerState=new WeakMap()
 function readerSetup(form){
  const state={version:0,doc:null}
  readerState.set(form,state)
  function reset(){state.version++;state.doc?.destroy();state.doc=null}
  form.addEventListener('input',reset)
  return reset
 }
 async function viewPDF(f,form){
  const state=readerState.get(form),token=++state.version
  state.doc?.destroy()
  const api=await loadReader(),doc=await api.read(await f.files[0].arrayBuffer())
  if(token!==state.version){await doc.destroy();return}
  state.doc=doc
  const wrap=node('div'),bar=node('div'),stage=node('div'),status=node('small')
  bar.className='pdf-nav';stage.className='pdf-view'
  wrap.append(bar,stage)
  let page=1,scale=1,seq=0
  const prev=action(bar,'←',()=>show(page-1))
  const pageInput=node('input');pageInput.type='number';pageInput.min=1;pageInput.max=doc.numPages
  pageInput.setAttribute('aria-label','Trang')
  function goToPage(){
   const requested=Math.max(1,Math.min(doc.numPages,Math.round(+pageInput.value)||1))
   pageInput.value=requested
   if(requested!==page)show(requested)
  }
  pageInput.onchange=goToPage
  pageInput.onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();goToPage()}
  }
  bar.append(pageInput,node('span','/ '+doc.numPages))
  const next=action(bar,'→',()=>show(page+1))
  action(bar,'−',()=>{scale=Math.max(.5,scale-.25);show(page)})
  bar.append(status)
  action(bar,'+',()=>{scale=Math.min(3,scale+.25);show(page)})
  async function show(n){
   const current=++seq
   page=Math.max(1,Math.min(doc.numPages,Math.round(n)||1))
   pageInput.value=page;prev.disabled=page===1;next.disabled=page===doc.numPages
   status.textContent=Math.round(scale*100)+'%'
   if(!stage.firstElementChild)stage.textContent='Đang đọc trang…'
   stage.setAttribute('aria-busy','true')
   try{
    const p=await doc.getPage(page)
    if(seq!==current||token!==state.version)return
    const {c}=await renderPage(doc,page,1350*scale/p.getViewport({scale:1}).width)
    if(seq!==current||token!==state.version)return
    c.style.width=scale*100+'%';stage.replaceChildren(c)
   }catch{if(seq===current)stage.textContent='Không đọc được trang này.'}
   finally{if(seq===current)stage.setAttribute('aria-busy','false')}
  }
  await show(1)
  return wrap
 }
 tool('PDF Viewer',5,BookOpen,'Đọc PDF','Xem từng trang, chuyển nhanh và phóng to',viewPDF,pdf,'Mở tài liệu',readerSetup,true)
 const zipState=new WeakMap()
 function zipSetup(form){
  const urls=new Set();zipState.set(form,urls)
  const clear=()=>{for(const url of urls)URL.revokeObjectURL(url);urls.clear()}
  form.addEventListener('input',clear)
  return clear
 }
 tool('ZIP Extractor',10,ArchiveRestore,'Giải nén ZIP','Xem và tải từng tệp, tối đa 500 tệp và 64 MiB',async(f,form)=>{
  const data=f.files[0],urls=zipState.get(form)
  if(data.size>maxBytes)throw Error('Tệp ZIP lớn hơn 64 MiB.')
  const bytes=new Uint8Array(await data.arrayBuffer())
  if(data!==f.files[0]||!form.isConnected)return
  if(bytes[0]!==80||bytes[1]!==75)throw Error('Đây không phải tệp ZIP.')
  const entries=extractZip(bytes)
  const result=node('div');result.className='photo-list'
  for(const url of urls)URL.revokeObjectURL(url)
  urls.clear()
  for(const item of entries){
   const row=node('div'),a=node('a','Tải xuống')
   a.href=URL.createObjectURL(item.blob);urls.add(a.href);a.download=safeName(item.name)
   row.append(node('span',item.name+' · '+item.blob.size+' byte'),a);result.append(row)
  }
  return result
 },'<input type=file accept=".zip" required>','Mở ZIP',zipSetup)
 tool('File Type Detector',10,FileSearch,'Nhận diện loại tệp','Kiểm tra dấu hiệu định dạng trong 16 byte đầu',async f=>{
  const data=f.files[0],bytes=new Uint8Array(await data.slice(0,16).arrayBuffer())
  return data.name+'\n'+fileKind(bytes)+'\n'+[...bytes].map(x=>x.toString(16).padStart(2,'0')).join(' ')
 },'<input type=file required>','Nhận diện')
 tool('Batch Rename Files',10,Files,'Đổi tên tệp hàng loạt','Đánh số thứ tự, giữ đuôi tệp và xuất ZIP',async(f,form)=>{
  const {prefix,start}=vals(form),entries=Object.create(null),files=[...f.files]
  if(files.reduce((sum,x)=>sum+x.size,0)>maxBytes)throw Error('Tổng dung lượng tối đa 64 MiB.')
  for(const [i,item] of files.entries()){
   const ext=item.name.lastIndexOf('.')>0?item.name.slice(item.name.lastIndexOf('.')):''
   entries[safeName(prefix)+'-'+String(+start+i).padStart(3,'0')+ext]=new Uint8Array(await item.arrayBuffer())
  }
  return archive(entries)
 },'<input type=file multiple required>'+input('prefix','Tiền tố','anh','text','required maxlength=60')+range('start','Số bắt đầu',1,999999),'Tạo ZIP')
 tool('Hash Generator SHA-256 SHA-384 SHA-512',6,Fingerprint,'Tính mã băm','Tính SHA-256, SHA-384 hoặc SHA-512 cho văn bản',async(f,form)=>{
  const bytes=await crypto.subtle.digest(form.elements.algorithm.value,new TextEncoder().encode(f.value))
  return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('')
 },text+select('algorithm','Thuật toán',['SHA-256','SHA-384','SHA-512']),'Tính mã băm')
 tool('URL Parser Query String',6,Link,'Phân tích URL','Tách tên miền, đường dẫn và các tham số truy vấn',f=>{
  let url
  try{url=new URL(f.value)}catch{throw Error('Nhập địa chỉ đầy đủ, gồm cả https:// hoặc http://.')}
  return JSON.stringify({protocol:url.protocol,hostname:url.hostname,port:url.port,path:url.pathname,query:[...url.searchParams],fragment:url.hash},null,2)
 },input('url','Địa chỉ','','url','required placeholder="https://example.com/?q=abc"'),'Phân tích')
 tool('Nano ID Generator',6,Hash,'Tạo ID ngắn','Sinh mã ngẫu nhiên dùng được trong URL',(f,form)=>{
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  return Array.from({length:+form.elements.quantity.value},()=>[...crypto.getRandomValues(new Uint8Array(+f.value))].map(v=>alphabet[v%64]).join('')).join('\n')
 },range('length','Số ký tự',21,128,1)+range('quantity','Số lượng',1,500,1),'Tạo mã')
 tool('CSV Analyzer Missing Value Analyzer',12,ChartColumn,'Phân tích CSV','Đếm ô trống, giá trị khác nhau và trung bình theo cột',(f,form)=>{
  const data=Papa.parse(form.querySelector('textarea').value,{skipEmptyLines:true})
  const [header,...rows]=data.data
  if(!header||!rows.length||rows.some(r=>r.length!==header.length)||data.errors.some(e=>e.type==='Quotes'))throw Error('Cần tiêu đề và các dòng có cùng số cột.')
  const result=node('div'),table=node('table'),head=node('tr')
  result.className='sheet'
  for(const name of ['Cột','Ô trống','Khác nhau','Trung bình số'])head.append(node('th',name))
  table.append(head)
  header.forEach((key,i)=>{
   const values=rows.map(r=>r[i].trim()).filter(Boolean)
   const numeric=values.length&&values.every(v=>Number.isFinite(Number(v)))
   const row=node('tr')
   for(const value of [key,rows.length-values.length,new Set(values).size,numeric?Number(values.reduce((s,v)=>s+Number(v)/values.length,0).toPrecision(12)):'—'])row.append(node('td',value))
   table.append(row)
  })
  result.append(node('strong',rows.length+' dòng dữ liệu'),table)
  return result
 },'<input type=file accept=".csv,.tsv,.txt">'+text,'Phân tích',bindTextFile,true)
 tool('Text Cleaner Remove Empty Lines Reverse Lines',7,Brush,'Dọn văn bản','Chuẩn hóa khoảng trắng, xóa dòng trống hoặc đảo thứ tự',(f,form)=>{
  const v=vals(form)
  let lines=f.value.split('\n')
  if(v.trim)lines=lines.map(line=>line.trim().replace(/[ \t]+/g,' '))
  if(v.empty)lines=lines.filter(line=>line.trim())
  if(v.unique)lines=[...new Set(lines)]
  if(v.reverse)lines.reverse()
  return lines.join('\n')
 },text+check('trim','Thu gọn khoảng trắng')+check('empty','Bỏ dòng trống')+check('unique','Lọc dòng trùng',false)+check('reverse','Đảo thứ tự dòng',false),'Dọn văn bản')
 tool('Extract URLs Emails Hashtags',7,ListFilter,'Trích liên kết, email, hashtag','Lọc danh sách duy nhất từ văn bản',(f,form)=>{
  const mode=form.elements.kind.selectedIndex
  const regex=[/https?:\/\/[^\s<>"']+/giu,/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,hashtag][mode]
  const hits=f.value.match(regex)||[]
  return [...new Set(hits.map(x=>mode?x:x.replace(/[.,;:!?]+$/,'')))].join('\n')||'Không tìm thấy kết quả.'
 },text+select('kind','Loại dữ liệu',['URL','Email','Hashtag']),'Trích xuất')
 tool('Text Analyzer Reading Time Character Counter',7,Timer,'Phân tích văn bản','Thời gian đọc, số đoạn, ký tự và dung lượng UTF-8',(f,form)=>{
  const value=f.value.trim(),count=value?value.split(/\s+/u).length:0
  return [count+' từ',(value?value.split(/\n\s*\n/).length:0)+' đoạn',countCharacters(f.value,true)+' ký tự không tính khoảng trắng',new TextEncoder().encode(f.value).length+' byte UTF-8','Ước tính đọc: '+Math.ceil(60*count/form.elements.speed.value)+' giây'].join('\n')
 },text+range('speed','Tốc độ đọc (từ/phút)',220,1000,10),'Phân tích')
 tool('Contrast Checker WCAG',8,Contrast,'Độ tương phản màu','So sánh màu chữ với màu nền theo WCAG 2',(f,form)=>{
  const {ink,bg}=vals(form),a=luminance(ink),b=luminance(bg)
  const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05)
  return ratio.toFixed(2)+':1\n'+[['Chữ thường AA',4.5],['Chữ lớn AA',3],['Chữ thường AAA',7],['Chữ lớn AAA',4.5]].map(([label,limit])=>label+' · '+(ratio>=limit?'Đạt':'Không đạt')).join('\n')
 },demo+color('ink','Chữ','#172554')+color('bg','Nền','#ffffff'),'Kiểm tra',live((form,box)=>{
  const {ink,bg}=vals(form);box.style.color=ink;box.style.background=bg
 }))
 function css(alias,icon,name,desc,fields,render){
  tool(alias,8,icon,name,desc,(_,form)=>render(vals(form)),demo+fields,'Lấy CSS',live((form,box)=>box.style.cssText=render(vals(form))))
 }
 css('Border Radius',Square,'Bo góc CSS','Chỉnh riêng bốn góc và xem trước',['Trên trái','Trên phải','Dưới phải','Dưới trái'].map((label,i)=>range('corner'+i,label,12,150)).join(''),v=>'border-radius: '+[0,1,2,3].map(i=>Number(v['corner'+i])+'px').join(' ')+';')
 css('Shadow Generator',Layers,'Đổ bóng CSS','Chỉnh độ lệch, độ nhòe, màu và độ trong suốt',range('x','Ngang (px)',0,100,-100)+range('y','Dọc (px)',8,100,-100)+range('blur','Độ nhòe (px)',20,150)+range('alpha','Độ đục (%)',25,100)+color('color','Màu bóng','#182442'),v=>'box-shadow: '+[v.x,v.y,v.blur].map(x=>Number(x)+'px').join(' ')+' '+v.color+Math.round(v.alpha*255/100).toString(16).padStart(2,'0')+';')
 tool('Aspect Ratio Calculator',9,Ratio,'Tính tỷ lệ khung hình','Rút gọn tỷ lệ và suy ra kích thước còn thiếu',(f,form)=>{
  const {w,h,side,target}=vals(form)
  let a=+w,b=+h
  while(b)[a,b]=[b,a%b]
  const horizontal=side==='Chiều rộng'
  const width=horizontal?+target:Math.max(1,Math.round(target*w/h)),height=horizontal?Math.max(1,Math.round(target*h/w)):+target
  return w/a+':'+h/a+'\n'+width+' × '+height+' px'
 },range('w','Rộng ban đầu',1920,1000000,1)+range('h','Cao ban đầu',1080,1000000,1)+select('side','Cạnh đã biết',['Chiều rộng','Chiều cao'])+range('target','Kích thước mới (px)',1280,1000000,1),'Tính kích thước')
}
