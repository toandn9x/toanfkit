import {FileImage,FileText,PenLine,Stamp,Eraser,Shapes,Images,Receipt,Table2,Sheet,Clock,Link,Replace,CodeXml,Columns2} from 'lucide'
import {PDFDocument,degrees} from 'pdf-lib'
import Papa from 'papaparse'

export function extra(tool,{pdf,image,input,select,range,canvas,encode,node,file,archive,vals,loadReader,renderPage}){
 const text='<textarea required placeholder="Nhập văn bản"></textarea>'
 const colors=(name,label,value)=>input(name,label,value,'color')
 const csvFile=rows=>file('\ufeff'+Papa.unparse(rows,{escapeFormulae:true}),'ToanKit.csv','text/csv')
 async function readPdf(f,form){
  const {format,dpi}=vals(form)
  const api=await loadReader(),doc=await api.read(await f.files[0].arrayBuffer())
  const pages={},lines=[],btn=form.querySelector('.primary'),original=btn.textContent
  try{
   for(let i=1;i<=doc.numPages;i++){
    if(!form.isConnected)return
    btn.textContent='Trang '+i+' / '+doc.numPages
    if(format){
     const {c}=await renderPage(doc,i,+dpi/72)
     const blob=await encode(c,format==='PNG'?'png':'jpeg')
     c.width=0
     if(doc.numPages===1)return blob
     pages['page-'+String(i).padStart(3,'0')+'.'+format.toLowerCase()]=new Uint8Array(await blob.arrayBuffer())
    }else{
     const page=await doc.getPage(i)
     const items=(await page.getTextContent()).items
     lines.push(items.map(t=>(t.str||'')+(t.hasEOL?'\n':'')).join('').trim())
     page.cleanup()
    }
   }
   return format?archive(pages):lines.join('\n\n').trim()||'Không tìm thấy lớp văn bản. Bản quét dạng ảnh cần OCR.'
  }finally{btn.textContent=original;await doc.destroy()}
 }
 tool('PDF to JPG PNG',5,FileImage,'PDF sang ảnh','Xuất từng trang dạng JPG hoặc PNG, nhiều trang tải về ZIP',readPdf,pdf+select('format','Định dạng',['JPG','PNG'])+range('dpi','Độ phân giải (DPI)',144,300,36),'Xuất ảnh')
 tool('PDF to Text',5,FileText,'PDF sang văn bản','Trích lớp chữ có sẵn, không nhận dạng bản quét',readPdf,pdf,'Trích văn bản')

 function signatureSetup(form){
  const pad=form.querySelector('canvas'),ctx=pad.getContext('2d')
  ctx.strokeStyle='#153580';ctx.lineWidth=4;ctx.lineCap='round'
  function point(e){
   const r=pad.getBoundingClientRect()
   return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]
  }
  pad.onpointerdown=e=>{
   if(!e.isPrimary)return
   pad.setPointerCapture(e.pointerId);ctx.beginPath();ctx.moveTo(...point(e))
   form.nextElementSibling.replaceChildren()
  }
  pad.onpointermove=e=>{
   if(!pad.hasPointerCapture(e.pointerId))return
   ctx.lineTo(...point(e));ctx.stroke();form.signed=true
  }
  form.querySelector('.clear-pad').onclick=()=>{
   ctx.clearRect(0,0,pad.width,pad.height);form.signed=false;form.nextElementSibling.replaceChildren()
  }
 }
 async function sign(f,form){
  if(!form.signed)throw Error('Hãy vẽ chữ ký trước.')
  const {pageNo,location,percent}=vals(form)
  const data=await (await encode(form.querySelector('canvas'))).arrayBuffer()
  const doc=await PDFDocument.load(await f.files[0].arrayBuffer())
  const n=+pageNo||doc.getPageCount()
  if(n>doc.getPageCount())throw Error('Tệp chỉ có '+doc.getPageCount()+' trang.')
  const page=doc.getPage(n-1),{x,y,width:w,height:h}=page.getCropBox()
  const rot=(page.getRotation().angle%360+360)%360
  const W=rot%180?h:w,H=rot%180?w:h
  const width=Math.min(W*percent/100,H*2),height=width/3
  const a=location.includes('phải')?W*.96-width:W*.04
  const b=location.includes('Trên')?H*.96-height:H*.04
  const [dx,dy]=({0:[a,b],90:[w-b,a],180:[w-a,h-b],270:[b,h-a]})[rot]
  page.drawImage(await doc.embedPng(data),{x:x+dx,y:y+dy,width,height,rotate:degrees(rot)})
  return file(await doc.save(),'signature.pdf','application/pdf')
 }
 tool('Sign PDF',5,PenLine,'Chèn chữ ký PDF','Vẽ chữ ký lên một trang PDF. Đây là hình ảnh chữ ký.',sign,pdf+'<canvas class="signature" width="900" height="300"></canvas><button type="button" class="clear-pad">Xóa nét vẽ</button>'+range('pageNo','Trang (0 là trang cuối)',0,99999)+select('location','Vị trí',['Dưới phải','Dưới trái','Trên phải','Trên trái'])+range('percent','Chiều rộng (% trang)',32,80,10),'Xuất PDF',signatureSetup)

 async function raster(photo,fn,width){
  const bitmap=await createImageBitmap(photo)
  try{
   const w=width||bitmap.width,h=Math.max(1,Math.round(bitmap.height*w/bitmap.width))
   const c=canvas(w,h),ctx=c.getContext('2d')
   ctx.drawImage(bitmap,0,0,w,h)
   fn?.(ctx,w,h)
   return await encode(c)
  }finally{bitmap.close()}
 }
 tool('Add Watermark',4,Stamp,'Đóng dấu ảnh','Thêm chữ bản quyền, tùy chỉnh vị trí và độ mờ',(f,form)=>{
  const {caption,color,opacity,position,size}=vals(form)
  return raster(f.files[0],(ctx,w,h)=>{
   ctx.fillStyle=color;ctx.globalAlpha=+opacity/100
   ctx.font='bold '+Math.min(w,h)*size/100+'px Arial'
   ctx.textBaseline='middle';ctx.textAlign=position==='Giữa'?'center':position==='Trái'?'left':'right'
   ctx.shadowColor='#0009';ctx.shadowBlur=3
   ctx.fillText(caption,position==='Giữa'?w*.5:position==='Trái'?w*.04:w*.96,position==='Giữa'?h*.5:h*.87,w*.9)
  })
 },image+input('caption','Nội dung','','text','required')+colors('color','Màu chữ','#ffffff')+range('opacity','Độ đục (%)',75,100,1)+range('size','Cỡ chữ (% cạnh ngắn)',6,20,1)+select('position','Vị trí',['Phải','Trái','Giữa']),'Xuất PNG')
 tool('Remove Solid Background',4,Eraser,'Xóa nền đơn sắc','Làm trong suốt mọi điểm ảnh gần với màu đã chọn',(f,form)=>{
  const {key,tolerance}=vals(form),[r,g,b]=key.slice(1).match(/../g).map(n=>parseInt(n,16))
  return raster(f.files[0],(ctx,w,h)=>{
   const pixels=ctx.getImageData(0,0,w,h),d=pixels.data
   for(let i=0;i<d.length;i+=4)if(Math.max(Math.abs(d[i]-r),Math.abs(d[i+1]-g),Math.abs(d[i+2]-b))<=+tolerance)d[i+3]=0
   ctx.putImageData(pixels,0,0)
  })
 },image+colors('key','Màu cần xóa','#ffffff')+range('tolerance','Sai số mỗi kênh màu',20,255),'Xuất PNG')
 tool('SVG to PNG',4,Shapes,'SVG sang PNG','Chuyển đồ họa vector sang ảnh theo chiều rộng',async(f,form)=>{
  const width=+form.elements.widthPx.value
  const xml=new DOMParser().parseFromString(await f.files[0].text(),'image/svg+xml')
  const svg=xml.documentElement
  if(svg.localName!=='svg'||svg.namespaceURI!=='http://www.w3.org/2000/svg')throw Error('SVG không hợp lệ.')
  const view=svg.viewBox.baseVal
  const w=view.width||svg.width.baseVal.value,h=view.height||svg.height.baseVal.value
  if(!w||!h)throw Error('SVG cần viewBox hoặc kích thước cụ thể.')
  const c=canvas(width,Math.max(1,Math.round(width*h/w)))
  if(!view.width)svg.setAttribute('viewBox','0 0 '+w+' '+h)
  svg.setAttribute('width',c.width);svg.setAttribute('height',c.height)
  const img=new Image(),url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}))
  try{
   img.src=url;await img.decode()
   c.getContext('2d').drawImage(img,0,0)
   return await encode(c)
  }finally{URL.revokeObjectURL(url)}
 },'<input type=file accept=".svg" required>'+range('widthPx','Chiều rộng (px)',1024,8192,1),'Xuất PNG')
 tool('Batch Resize',4,Images,'Đổi cỡ ảnh hàng loạt','Đặt cùng chiều rộng, giữ tỷ lệ và tải ZIP',async(f,form)=>{
  const width=+form.elements.widthPx.value,entries={}
  for(const [i,photo] of [...f.files].entries()){
   if(!form.isConnected)return
   entries[(i+1)+'-'+photo.name.replace(/\.[^.]+$/,'')+'.png']=new Uint8Array(await (await raster(photo,null,width)).arrayBuffer())
  }
  return archive(entries)
 },image.replace('type=file','type=file multiple')+range('widthPx','Chiều rộng (px)',1080,8192,1),'Tải ZIP')
 tool('Receipt Generator',11,Receipt,'Tạo phiếu thu','Ghi nhận số tiền, người nộp và lý do thu',(f,form)=>{
  const v=vals(form),paper=node('section');paper.className='paper'
  const signatures=node('div')
  signatures.className='receipt-signatures'
  signatures.append(node('span','Người nộp'),node('span','Người nhận'))
  paper.append(node('h2','PHIẾU THU'),node('p',[v.ref,v.date].filter(Boolean).join(' · ')),node('p','Người nộp: '+v.payer),node('p','Người nhận: '+v.receiver),node('h3',Number(v.amount).toLocaleString('vi-VN')+' VND'),node('p','Lý do: '+v.reason),signatures)
  const b=node('button','In / Lưu PDF');b.className='primary';b.onclick=()=>window.print()
  paper.append(b);return paper
 },input('ref','Số phiếu')+input('date','Ngày',new Date().toLocaleDateString('sv-SE'),'date','required')+input('payer','Người nộp','','text','required')+input('receiver','Người nhận','','text','required')+input('amount','Số tiền (VND)','','number','min=1 max=9007199254740991 required')+input('reason','Lý do','','text','required'),'Xem phiếu',null,true)
 tool('JSON to CSV',12,Table2,'JSON sang CSV','Chuyển mảng đối tượng thành bảng CSV',f=>{
  const data=JSON.parse(f.value)
  if(!Array.isArray(data)||!data.length||data.some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('Cần một mảng đối tượng JSON.')
  const keys=[...new Set(data.flatMap(x=>Object.keys(x)))]
  if(!keys.length)throw Error('Không có cột dữ liệu.')
  return csvFile([keys,...data.map(row=>keys.map(k=>!Object.hasOwn(row,k)?'':typeof row[k]==='object'?JSON.stringify(row[k]):row[k]))])
 },text,'Xuất CSV')
 tool('CSV Cleaner',12,Sheet,'Làm sạch CSV','Xóa dòng trống, khoảng trắng và dòng trùng',f=>{
  const result=Papa.parse(f.value,{skipEmptyLines:'greedy'})
  if(result.errors.some(e=>e.type==='Quotes'))throw Error('Dấu ngoặc kép không hợp lệ.')
  const [header,...rows]=result.data.map(row=>row.map(v=>v.trim()))
  if(!header)throw Error('Không có dữ liệu.')
  return csvFile([header,...Array.from(new Set(rows.map(r=>JSON.stringify(r))),r=>JSON.parse(r))])
 },text,'Xuất CSV')
 tool('Unix Timestamp Converter',6,Clock,'Đổi Unix timestamp','Đổi giữa giây, mili giây và thời gian ISO 8601',(f,form)=>{
  const v=f.value.trim(),mode=form.elements.mode.value
  if(mode!=='ISO 8601'&&!/^-?\d+$/.test(v))throw Error('Nhập một số nguyên.')
  if(mode==='ISO 8601'){
   if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/i.test(v))throw Error('Ví dụ 2026-01-01T00:00:00Z')
   const day=v.slice(0,10),midnight=new Date(day+'T00:00:00Z')
   if(isNaN(midnight.getTime())||midnight.toISOString().slice(0,10)!==day)throw Error('Ngày không hợp lệ.')
  }
  const date=new Date(mode==='ISO 8601'?v:Number(v)*(mode==='Giây'?1000:1))
  if(isNaN(date.getTime()))throw Error('Thời gian không hợp lệ.')
  return date.toISOString()+'\n'+date.toLocaleString('vi-VN')+' (giờ máy)\n'+Math.floor(date/1000)+' giây\n'+date.getTime()+' ms'
 },input('time','Thời gian',Math.floor(Date.now()/1000),'text','required')+select('mode','Đầu vào',['Giây','Mili giây','ISO 8601']),'Chuyển đổi')
 tool('Slug Generator',7,Link,'Tạo slug tiếng Việt','Chuyển tiêu đề thành đường dẫn không dấu',f=>f.value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),text,'Tạo slug')
 tool('Find Replace',7,Replace,'Tìm và thay thế','Thay thế tất cả cụm từ khớp chính xác',(f,form)=>f.value.split(form.elements.needle.value).join(form.elements.sub.value),text+input('needle','Tìm','','text','required')+input('sub','Thay bằng'),'Thay thế')
 tool('HTML Encoder Decoder',6,CodeXml,'Mã hóa HTML','Chuyển ký tự đặc biệt sang thực thể HTML và ngược lại',(f,form)=>{
  if(form.elements.mode.selectedIndex){
   const el=node('textarea');el.innerHTML=f.value.replaceAll('<','&lt;');return el.value
  }
  return f.value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
 },text+select('mode','Chế độ',['Mã hóa','Giải mã']),'Chuyển đổi')
 tool('Diff Checker',7,Columns2,'So sánh văn bản','Đánh dấu các dòng thêm và xóa',(f,form)=>{
  const a=f.value.split('\n'),b=form.elements.other.value.split('\n')
  if((a.length+1)*(b.length+1)>4000000)throw Error('Hãy chia nhỏ văn bản để so sánh.')
  const stride=b.length+1,d=new Uint32Array((a.length+1)*stride)
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--){
   const k=i*stride+j
   d[k]=a[i]===b[j]?1+d[k+stride+1]:Math.max(d[k+1],d[k+stride])
  }
  const out=node('div');out.className='diff'
  let i=0,j=0
  while(i<a.length||j<b.length){
   const k=i*stride+j
   let line
   if(i<a.length&&j<b.length&&a[i]===b[j]){line=node('div','  '+a[i++]);j++}
   else if(i<a.length&&(j===b.length||d[k+stride]>=d[k+1])){line=node('div','− '+a[i++]);line.className='removed'}
   else{line=node('div','+ '+b[j++]);line.className='added'}
   out.append(line)
  }
  return out
 },'<div class="md-layout"><textarea placeholder="Bản cũ" required></textarea><textarea placeholder="Bản mới" name="other" required></textarea></div>','So sánh',null,true)
}
