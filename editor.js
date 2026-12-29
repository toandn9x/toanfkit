import {createElement,MousePointer2,Crop,SlidersHorizontal,Sparkles,Type,Square,Circle,ArrowUpRight,Minus,Brush,Eraser,Frame,Layers,ImagePlus,Undo2,Redo2,Download,Save,RotateCw,RotateCcw,FlipHorizontal,FlipVertical,Maximize,Plus,Paintbrush} from 'lucide'
import {background,composite,controls,zero,matrix,local,bounds} from './paint'
import './editor.css'

const shortcuts={v:'move',s:'resize',c:'crop',t:'text',r:'rect',o:'ellipse',a:'arrow',l:'line',b:'brush',e:'erase'}
const modes={
 move:['Chọn và di chuyển',MousePointer2],resize:['Đổi kích thước lớp',Maximize],crop:['Cắt và xoay',Crop],adjust:['Điều chỉnh',SlidersHorizontal],
 filters:['Bộ lọc',Sparkles],text:['Văn bản',Type],rect:['Hình chữ nhật',Square],ellipse:['Hình elip',Circle],
 arrow:['Mũi tên',ArrowUpRight],line:['Đường thẳng',Minus],brush:['Cọ vẽ',Brush],erase:['Tẩy nét và lớp phủ',Eraser],
 frame:['Khung viền',Frame],layers:['Các lớp',Layers],image:['Chèn ảnh',ImagePlus]
}
const fonts=['Manrope Variable','Arial','Georgia','Times New Roman','Verdana','Courier New','Impact','Comic Sans MS']
const presets={'Gốc':[], 'Đen trắng':[0,0,15,0,0,-100],'Hoàng hôn':[5,3,12,-10,12,20,10,45],'Băng giá':[0,5,15,0,8,-15,0,-50],'Điện ảnh':[-6,0,32,-15,12,-24,12,-15,0,5,0,32,9],'Cổ điển':[0,5,-18,0,12,-35,0,30,8,0,0,20,25],'Rực rỡ':[0,4,16,0,0,32,25]}
const make=()=>document.createElement('canvas')
const identity=[1,0,0,1,0,0]
const shift=(x,y)=>new DOMMatrix().translate(x,y)
const move=(l,m)=>({...l,matrix:matrix(m.multiply(new DOMMatrix(l.matrix)))})
const options=items=>items.map(v=>'<option>'+v+'</option>').join('')
const accept='image/png,image/jpeg,image/webp,image/avif,image/gif'
async function draft(value){
 const db=await new Promise((resolve,reject)=>{
  const r=indexedDB.open('ToanKitEditor',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('draft')
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
 })
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('draft',value?'readwrite':'readonly'),store=tx.objectStore('draft')
  const r=value?store.put(value,1):store.get(1)
  tx.oncomplete=()=>{db.close();resolve(r.result)}
  tx.onabort=()=>{db.close();reject(tx.error)}
 })
}
export function photoEditor(modal){
 const root=modal.querySelector('#work')
 const $=s=>root.querySelector(s)
 modal.classList.add('editor')
 root.innerHTML=`
 <div class="edtop"><strong>Photo Editor</strong><button id="replace">Mở ảnh</button><div class="space"></div>
 <button id="undo"></button><button id="redo"></button><button id="draft">Lưu</button>
 <button id="export">Xuất ảnh</button><small>● Cục bộ</small></div>
 <input hidden type="file" id="photo" accept="${accept}">
 <input hidden type="file" id="overlay" multiple accept="${accept}">
 <div id="drop"><button id="choose">Chọn ảnh</button><strong>Kéo thả ảnh vào đây để chỉnh sửa</strong>
 <span>JPEG, PNG, WebP, AVIF, GIF hoặc dán ảnh bằng Ctrl V</span><button id="recover" hidden>Mở bản đã lưu trên thiết bị</button></div>
 <div id="studio" hidden><div id="rail"></div>
 <div class="stage"><div id="viewport"><div class="frame"><canvas></canvas><div id="box" hidden></div></div></div>
 <div class="zoom"><button id="out"></button>${[25,50,100,200].map(z=>'<button data-z="'+z+'">'+z+'%</button>').join('')}<button id="in"></button><button id="fit"></button><span id="percent"></span></div></div>
 <div class="inspector"><div id="panel"></div>
 <div id="geometry"><div class="edrow"><button id="left"></button><button id="right"></button><button id="mirror"></button><button id="flip"></button></div>
 <p>Kéo trên ảnh để chọn vùng cắt.</p><select id="aspect">${options(['Tự do','1:1','4:3','3:2','16:9','9:16'])}</select>
 <div class="edrow"><button id="crop" disabled>Cắt ảnh</button><button id="cancel">Bỏ chọn</button></div></div>
 <div id="output"><select id="format">${options(['PNG','JPEG','WebP'])}</select>
 <label>Chất lượng JPEG / WebP (%)<input type="number" min="1" max="100" value="93" id="quality"></label>
 <div class="dimensions"><label>Rộng (px)<input id="ew" type="number" min="1"></label><label>Cao (px)<input id="eh" type="number" min="1"></label></div>
 <div class="edrow">${[25,50,100,200].map(v=>'<button data-ratio="'+v+'">'+v+'%</button>').join('')}</div>
 <p>Ảnh xuất không chứa siêu dữ liệu EXIF.</p>
 <button id="copyImage">Sao chép ảnh PNG</button><button id="save">Tải ảnh xuống</button></div>
 <div id="stack"></div></div></div>
 <div class="status"><span id="size"></span><span id="message" role="status"></span></div>`
 const canvas=$('canvas'),base=make(),panel=$('#panel'),view=$('#viewport'),box=$('#box')
 const handle=document.createElement('button')
 handle.id='rotateText'
 handle.hidden=true
 canvas.after(handle)
 const corners=[[0,0],[1,0],[0,1],[1,1]].map(([u,v])=>{
  const dot=document.createElement('span')
  dot.className='resize-corner';dot.hidden=true;canvas.after(dot)
  return {u,v,dot}
 })
 icon('#rotateText',RotateCw,'Kéo để xoay chữ tự do')
 const msg=t=>$('#message').textContent=t
 function icon(selector,sym,title){
  const b=$(selector);b.prepend(createElement(sym));b.title=title;b.setAttribute('aria-label',title)
 }
 for(const [key,[title,sym]] of Object.entries(modes)){
  const btn=document.createElement('button');btn.id='tool-'+key
  $('#rail').append(btn);const keyHint=Object.keys(shortcuts).find(k=>shortcuts[k]===key)
  icon('#'+btn.id,sym,title+(keyHint?' ('+keyHint.toUpperCase()+')':''))
  btn.onclick=()=>choose(key)
 }
 for(const [id,sym,title] of [['undo',Undo2,'Hoàn tác'],['redo',Redo2,'Làm lại'],['draft',Save,'Lưu bản chỉnh sửa trên máy'],['export',Download,'Xuất ảnh'],['choose',ImagePlus,'Chọn ảnh'],['in',Plus,'Phóng to'],['out',Minus,'Thu nhỏ'],['fit',Maximize,'Vừa màn hình'],['left',RotateCcw,'Xoay trái'],['right',RotateCw,'Xoay phải'],['mirror',FlipHorizontal,'Lật ngang'],['flip',FlipVertical,'Lật dọc']])icon('#'+id,sym,title)
 $('.edtop strong').prepend(createElement(Paintbrush))
 let s,source,original,history=[],pos=-1,mode='adjust',index=-1,zoom=0,drag,crop,closed=false
 let color='#ff542b',stroke=6,fill=false
 const selected=()=>s?.layers[index]
 const bitmaps=new Set()
 function push(){
  if(history[pos]===s)return
  history.splice(++pos,Infinity,s)
  if(history.length>80){history.shift();pos--}
  buttons()
 }
 function buttons(){
  $('#undo').disabled=pos<1;$('#redo').disabled=pos>=history.length-1
  $('#draft').disabled=$('#export').disabled=!s
 }
 buttons()
 function draw(){
  composite(canvas,base,s,mode==='export'?null:selected())
  positionHandle()
  $('#size').textContent=source.width+' × '+source.height+' → '+s.w+' × '+s.h+' px'
 }
 function rebuild(){
  const scale=Math.min(1,1800/Math.max(s.w,s.h))
  canvas.width=base.width=Math.max(1,Math.round(s.w*scale))
  canvas.height=base.height=Math.max(1,Math.round(s.h*scale))
  background(base,s,source);draw();resize()
 }
 function resize(){
  if(!s)return
  const z=zoom||Math.min(8,(view.clientWidth-48)/s.w,(view.clientHeight-48)/s.h)
  $('.frame').style.width=Math.max(1,s.w*z)+'px'
  $('.frame').style.height=Math.max(1,s.h*z)+'px'
  $('#percent').textContent=Math.round(z*100)+'%'
  positionHandle()
 }
 function positionHandle(){
  const l=selected()
  const show=l&&!l.hidden&&mode!=='export'
  for(const {dot} of corners)dot.hidden=!show
  if(show){
   const [x,y,w,h]=bounds(l),m=new DOMMatrix(l.matrix)
   for(const {u,v,dot} of corners){
    const p=m.transformPoint({x:x+u*w,y:y+v*h})
    dot.style.left=p.x/s.w*100+'%'
    dot.style.top=p.y/s.h*100+'%'
   }
  }
  handle.hidden=!l||l.hidden||l.kind!=='text'||mode==='export'
  if(handle.hidden)return
  const r=canvas.getBoundingClientRect()
  const [x,y,w,h]=bounds(l),m=new DOMMatrix(l.matrix)
  const center=m.transformPoint({x:x+w/2,y:y+h/2})
  const cx=center.x*r.width/s.w,cy=center.y*r.height/s.h
  const ux=m.c*r.width/s.w,uy=m.d*r.height/s.h
  const offset=h/2+32/Math.hypot(ux,uy)
  const fits=(a,b)=>a>=16&&b>=16&&a<=r.width-16&&b<=r.height-16
  const side=drag?.kind==='rotate'?drag.side:fits(cx-ux*offset,cy-uy*offset)?-1:1
  handle.dataset.side=side
  handle.style.left=Math.max(16,Math.min(r.width-16,cx+side*ux*offset))+'px'
  handle.style.top=Math.max(16,Math.min(r.height-16,cy+side*uy*offset))+'px'
  handle.dataset.angle=(Math.atan2(m.b,m.a)*180/Math.PI).toFixed(1)
 }
 handle.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||drag)return
  // Commit focused text properties before pointer capture suppresses blur.
  if(panel.contains(document.activeElement))document.activeElement.blur()
  e.preventDefault()
  const l=selected(),[x,y,w,h]=bounds(l)
  const center=new DOMMatrix(l.matrix).transformPoint({x:x+w/2,y:y+h/2})
  const r=canvas.getBoundingClientRect()
  const angle=event=>Math.atan2(event.clientY-r.top-center.y*r.height/s.h,event.clientX-r.left-center.x*r.width/s.w)
  drag={kind:'rotate',before:s,l,center,angle,start:angle(e),side:+handle.dataset.side}
  handle.setPointerCapture(e.pointerId)
 }
 handle.onpointermove=e=>{
  if(drag?.kind!=='rotate'||!e.isPrimary)return
  const {l,center,angle,start}=drag
  const delta=(angle(e)-start)*180/Math.PI
  patch(move(l,shift(center.x,center.y).rotate(delta).translate(-center.x,-center.y)))
  draw()
  msg('Góc xoay '+handle.dataset.angle+'°')
 }
 handle.onpointerup=e=>{
  if(drag?.kind!=='rotate'||!e.isPrimary)return
  const changed=s!==drag.before
  drag=null
  if(changed)finish()
 }
 handle.onpointercancel=handle.onlostpointercapture=()=>{
  if(drag?.kind!=='rotate')return
  s=drag.before;drag=null;draw();msg('')
 }
 const observer=new ResizeObserver(resize);observer.observe(view)
 function setZoom(z){zoom=z?Math.max(.01,Math.min(8,z)):0;resize()}
 view.addEventListener('wheel',e=>{
  if(!s||!(e.ctrlKey||e.metaKey))return
  e.preventDefault()
  if(drag||!e.deltaY)return
  const r=canvas.getBoundingClientRect()
  const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?view.clientHeight:1)
  setZoom(r.width/s.w*Math.exp(-Math.max(-120,Math.min(120,delta))*.002))
  const next=canvas.getBoundingClientRect()
  view.scrollBy(next.left+x*next.width-e.clientX,next.top+y*next.height-e.clientY)
 },{passive:false})
 root.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>setZoom(+b.dataset.z/100))
 $('#fit').onclick=()=>setZoom(0)
 $('#in').onclick=()=>setZoom(canvas.getBoundingClientRect().width/s.w*1.25)
 $('#out').onclick=()=>setZoom(canvas.getBoundingClientRect().width/s.w/1.25)
 function clear(){
  crop=drag=null;box.hidden=$('#crop').disabled=true
 }
 function restore(n){
  if(!history[n]||drag)return
  if(mode==='export'&&(s.w!==history[n].w||s.h!==history[n].h)){
   ew.value=history[n].w;eh.value=history[n].h
  }
  const next=history[n]
  const retained=next.layers.indexOf(selected())
  if(mode!=='resize')index=-1
  else if(retained>=0)index=retained
  else if(next.layers.length!==s.layers.length||next.layers[index]?.hidden)index=-1
  s=next;pos=n;clear();buttons();rebuild();inspect()
 }
 $('#undo').onclick=()=>restore(pos-1)
 $('#redo').onclick=()=>restore(pos+1)
 function patch(values){
  s={...s,layers:s.layers.map((l,i)=>i===index?{...l,...values}:l)}
 }
 function add(layer){
  index=s.layers.length
  s={...s,layers:[...s.layers,{opacity:100,color,stroke,fill,matrix:identity,...layer}]}
 }
 function finish(){push();draw();inspect()}
 let textStyle={}
 function textAt(x,y){
  add({kind:'text',text:'Nhập chữ',size:Math.max(8,Math.round(Math.min(s.w,s.h)/10)),font:fonts[0],bold:true,italic:false,align:'left',color:'#ffffff',bgColor:'#151515',shadow:true,...textStyle,matrix:matrix(shift(x,y))})
  finish();$('#caption').focus();$('#caption').select()
 }
 function choose(key){
  if(key==='export'){ $('#ew').value=s.w;$('#eh').value=s.h }
  if(key==='image')return $('#overlay').click()
  clear();mode=key;$(".inspector").scrollTop=0
  if(key!=='resize')index=-1
  else if(!selected()||selected().hidden)index=s.layers.findLastIndex(l=>!l.hidden)
  if(key==='text')msg('Bấm vào ảnh để đặt chữ.')
  if(key!=='text')msg('');draw();inspect()
 }
 function transform(m,w=s.w,h=s.h){
  s={...s,w,h,matrix:matrix(m.multiply(new DOMMatrix(s.matrix))),layers:s.layers.map(l=>move(l,m))}
  clear();zoom=0;push();rebuild();inspect()
 }
 $('#left').onclick=()=>transform(new DOMMatrix([0,-1,1,0,0,s.w]),s.h,s.w)
 $('#right').onclick=()=>transform(new DOMMatrix([0,1,-1,0,s.h,0]),s.h,s.w)
 $('#mirror').onclick=()=>transform(new DOMMatrix([-1,0,0,1,s.w,0]))
 $('#flip').onclick=()=>transform(new DOMMatrix([1,0,0,-1,0,s.h]))
 $('#cancel').onclick=clear
 $('#crop').onclick=()=>transform(shift(-crop.x,-crop.y),crop.w,crop.h)
 $('#export').onclick=()=>choose('export')
 function action(parent,label,fn){
  const b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b);return b
 }
 function field(label,type,value,update,min=0,max=100,items){
  const row=document.createElement('label')
  row.textContent=label
  const input=document.createElement(items?'select':'input')
  if(items)input.innerHTML=options(items)
  else input.type=type
  input.setAttribute('aria-label',label)
  const num=type==='range'||type==='number'
  if(num){input.min=min;input.max=max}
  if(type==='checkbox')input.checked=value
  else input.value=value
  const readout=document.createElement('span')
  if(type==='range')readout.textContent=value
  row.append(readout,input);panel.append(row)
  input.oninput=()=>{
   const v=num?Math.max(min,Math.min(max,+input.value)):type==='checkbox'?input.checked:input.value
   if(type==='range')readout.textContent=v
   update(v)
  }
  input.onchange=()=>{if(mode==='text'&&!selected())return;if(num)input.value=Math.max(min,Math.min(max,+input.value));push();stack()}
  return input
 }
 function heading(text){const h=document.createElement('h3');h.textContent=text;panel.append(h)}
 function row(){const div=document.createElement('div');div.className='edrow';panel.append(div);return div}
 function inspect(){
  panel.replaceChildren()
  for(const b of $('#rail').children)b.classList.toggle('active',b.id==='tool-'+mode)
  $('#geometry').hidden=mode!=='crop';$('#output').hidden=mode!=='export'
  canvas.style.cursor=mode==='move'?'move':mode==='text'?'text':'crosshair'
  const pending=mode==='text'&&!selected()
  const l=pending?{kind:'text',font:fonts[0],weight:'700',size:Math.max(8,Math.round(Math.min(s.w,s.h)/10)),align:'left',color:'#ffffff',shadow:true,bgColor:'#151515',opacity:100,...textStyle}:selected()
  if(mode==='resize'){
   heading('Đổi kích thước lớp')
   const picker=document.createElement('select')
   picker.id='resizeLayer';picker.setAttribute('aria-label','Chọn lớp')
   for(let i=s.layers.length-1;i>=0;i--){
    const layer=s.layers[i]
    const option=new Option((i+1)+' · '+(layer.name||layer.text||modes[layer.kind][0]),i)
    option.disabled=!!layer.hidden;picker.add(option)
   }
   picker.value=String(index)
   picker.onchange=()=>{index=Number(picker.value);draw();stack();fitLayer.disabled=false}
   if(s.layers.length)panel.append(picker)
   const hint=document.createElement('p')
   hint.textContent=s.layers.some(l=>!l.hidden)?'Chọn lớp rồi kéo một trong bốn góc để đổi kích thước theo tỷ lệ. Kéo bên trong để di chuyển.':'Hãy chèn ảnh hoặc hiện một lớp để chỉnh kích thước.'
   panel.append(hint)
   const fitLayer=action(panel,'Đưa lớp vào giữa khung',()=>{
    const layer=selected()
    if(!layer||layer.hidden)return
    const [x,y,w,h]=bounds(layer),m=new DOMMatrix(layer.matrix)
    const center=m.transformPoint({x:x+w/2,y:y+h/2})
    const width=Math.abs(m.a*w)+Math.abs(m.c*h),height=Math.abs(m.b*w)+Math.abs(m.d*h)
    const scale=Math.min(1,.9*s.w/(width||1),.9*s.h/(height||1))
    patch(move(layer,shift(s.w/2,s.h/2).scale(scale).translate(-center.x,-center.y)))
    finish()
   })
   fitLayer.id='fitLayer'
   fitLayer.disabled=!l||l.hidden
  }else if(mode==='adjust'){
   let i=0
   for(const [group,...labels] of controls){
    heading(group)
    for(const label of labels){
     const n=i++
     const input=field(label,'range',s.fx[n],v=>{
      const fx=s.fx.slice();fx[n]=v;s={...s,fx};rebuild()
     },n>=9?0:-100)
     input.parentElement.ondblclick=()=>{input.value=0;input.oninput();push()}
    }
   }
   action(panel,'Đặt lại điều chỉnh',()=>{s={...s,fx:zero()};push();rebuild();inspect()})
  }else if(mode==='filters'){
   heading('Bộ lọc')
   for(const [name,values] of Object.entries(presets)){
    const fx=Object.assign(zero(),values)
    const b=action(panel,name,()=>{s={...s,fx};push();rebuild()})
    const thumb=make();thumb.width=84;thumb.height=Math.max(1,Math.min(80,84*s.h/s.w))
    background(thumb,{...s,fx},source);b.prepend(thumb)
   }
  }else if(mode==='frame'){
   heading('Khung viền')
   field('Độ dày','range',s.border,v=>{s={...s,border:v};draw()},0,Math.floor(Math.min(s.w,s.h)/2))
   field('Màu viền','color',s.borderColor,v=>{s={...s,borderColor:v};draw()})
  }else if(l){
   heading(pending?'Chữ mới · Bấm vào ảnh để đặt chữ':modes[l.kind][0])
   if(l.kind==='image')action(panel,'Đổi kích thước lớp (S)',()=>choose('resize'))
   const update=values=>{if(pending)Object.assign(textStyle,values);else patch(values)}
   const prop=(k,label,type,min,max,items)=>field(label,type,l[k]??({weight:l.bold?'700':'400',outlineColor:'#000000',outlineWidth:2})[k],v=>{
    update({[k]:v});if(k==='color')color=v;if(k==='stroke')stroke=v;if(k==='fill')fill=v;draw()
   },min,max,items)
   if(l.kind==='text'){
    const input=document.createElement('textarea')
    input.id='caption';input.value=l.text;input.setAttribute('aria-label','Nội dung chữ')
    input.oninput=()=>{patch({text:input.value});draw();stack()}
    input.onchange=push;if(!pending)panel.append(input)
    prop('font','Phông chữ','select',0,0,fonts)
    prop('weight','Độ đậm','select',0,0,['400','600','700','800'])
    prop('size','Cỡ chữ (px)','number',1,4096)
    const r=row()
    for(const [label,k,v] of [['Nghiêng','italic',!l.italic],['Trái','align','left'],['Giữa','align','center'],['Phải','align','right']]){
     action(r,label,()=>{update({[k]:v});if(pending)inspect();else finish()}).classList.toggle('active',k==='align'?l[k]===v:l[k])
    }
    prop('shadow','Bóng chữ','checkbox');prop('bg','Nền chữ','checkbox');prop('bgColor','Màu nền','color')
    prop('outline','Viền chữ','checkbox')
    prop('outlineColor','Màu viền chữ','color')
    prop('outlineWidth','Độ dày viền','range',1,30)
    const picker=prop('color','Màu chữ','color')
    const hex=field('HEX','text',l.color,v=>{
     if(/^#[a-f0-9]{6}$/i.test(v)){picker.value=v;update({color:v});draw()}
    })
    picker.addEventListener('input',()=>hex.value=picker.value)
    if(pending){
     action(panel,'Thêm chữ',()=>textAt(s.w*.22,s.h*.4)).id='addText'
     stack();return
    }
   }
   if(!['erase','image','text'].includes(l.kind))prop('color','Màu','color')
   if(!['text','image'].includes(l.kind))prop('stroke','Độ dày','range',1,300)
   if(['rect','ellipse'].includes(l.kind))prop('fill','Tô kín','checkbox')
   prop('opacity','Độ đục (%)','range')
   const r=row()
   for(const deg of [-15,15])action(r,deg+'°',()=>{
    const [x,y,w,h]=bounds(selected()),a=x+w/2,b=y+h/2
    patch({matrix:matrix(new DOMMatrix(selected().matrix).translate(a,b).rotate(deg).translate(-a,-b))});finish()
   })
   action(r,'Nhân đôi',()=>{add(move(selected(),shift(12,12)));finish()})
   action(r,'Xóa',remove)
  }else{
   heading(mode==='export'?'Xuất ảnh':modes[mode][0])
   if(['rect','ellipse','line','arrow','brush','erase'].includes(mode)){
    panel.insertAdjacentHTML('beforeend','<p>Kéo trên ảnh để vẽ. Chọn mũi tên trỏ để di chuyển.</p>')
    if(mode!=='erase')field('Màu','color',color,v=>color=v)
    field('Độ dày','range',stroke,v=>stroke=v,1,300)
    if(['rect','ellipse'].includes(mode))field('Tô kín','checkbox',fill,v=>fill=v)
   }
   if(mode==='text')action(panel,'Thêm chữ',()=>textAt(s.w*.2,s.h*.4))
   if(mode==='move')panel.insertAdjacentHTML('beforeend','<p>Kéo lớp để di chuyển. Kéo một trong bốn góc để đổi kích thước.</p>')
  }
  stack()
 }
 function remove(){
  if(!selected())return
  s={...s,layers:s.layers.filter((_,i)=>i!==index)};index=-1;finish()
 }
 function stack(){
  const host=$('#stack');host.innerHTML='<h3>Các lớp ('+s.layers.length+')</h3>'
  for(let i=s.layers.length-1;i>=0;i--){
   const l=s.layers[i],r=document.createElement('div');r.className='edrow';host.append(r)
   action(r,l.text||l.name||modes[l.kind][0],()=>{if(l.hidden)return;index=i;if(mode!=='resize')mode='move';clear();draw();inspect()}).classList.toggle('active',index===i)
   action(r,l.hidden?'Hiện':'Ẩn',()=>{
    s={...s,layers:s.layers.map((layer,k)=>i===k?{...layer,hidden:!layer.hidden}:layer)}
    if(index===i)index=-1
    finish()
   })
   for(const d of [1,-1])action(r,d>0?'↑':'↓',()=>{
    const layers=s.layers.slice();layers.splice(i,1);layers.splice(i+d,0,l)
    clear();s={...s,layers};if(mode!=='resize')mode='move';index=i+d;finish()
   }).disabled=!s.layers[i+d]
  }
  action(host,'Ảnh nền',()=>choose('adjust'))
  action(host,'Mở ảnh mới từ đầu',()=>$('#photo').click())
  action(host,'Đặt lại toàn bộ',()=>{s=original;index=-1;mode='adjust';clear();push();rebuild();inspect()})
 }
 function point(e){
  const r=canvas.getBoundingClientRect()
  return [Math.round((e.clientX-r.left)*s.w/r.width),Math.round((e.clientY-r.top)*s.h/r.height)]
 }
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  const [x,y]=point(e)
  canvas.setPointerCapture(e.pointerId)
  const gap=12*s.w/canvas.getBoundingClientRect().width
  if(['move','layers','text','resize'].includes(mode)){
   const active=selected()
   if(active&&!active.hidden){
    const [a,b,w,h]=bounds(active),[u,v]=local(active,x,y)
    const corner=hitCorner(e)
    if(corner){
     const p=a+(1-corner.u)*w,q=b+(1-corner.v)*h
     drag={x,y,l:active,kind:'scale',before:s,p,q,u,v,wx:(2*corner.u-1)*w,hy:(2*corner.v-1)*h}
     return
    }
    if(mode==='resize'){
     if(u>=a&&u<=a+w&&v>=b&&v<=b+h)drag={x,y,l:active,kind:'move',before:s}
     return
    }
   }
   for(let i=s.layers.length-1;i>=0;i--){
    const l=s.layers[i]
    if(l.hidden)continue
    const [a,b,w,h]=bounds(l),[u,v]=local(l,x,y)
    const tolerance=gap/Math.hypot(l.matrix[0],l.matrix[1])
    if(u>=a-tolerance/2&&u<=a+w+tolerance/2&&v>=b-tolerance/2&&v<=b+h+tolerance/2){
     index=i;drag={x,y,l,kind:'move',before:s}
     draw();inspect();return
    }
   }
   if(mode==='text')textAt(x,y)
   else{index=-1;draw();inspect()}
   return
  }
  if(!['crop','rect','ellipse','line','arrow','brush','erase'].includes(mode))return
  clear();drag={x,y,kind:mode,before:s}
  if(mode!=='crop')add({kind:mode,matrix:matrix(shift(x,y)),w:0,h:0,points:['brush','erase'].includes(mode)?[[0,0]]:null})
 }
 function hitCorner(e){
  let best,dist=e.pointerType==='touch'?22:12
  for(const corner of corners){
   if(corner.dot.hidden)continue
   const r=corner.dot.getBoundingClientRect()
   const d=Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)
   if(d<dist){best=corner;dist=d}
  }
  return best
 }
 canvas.onpointermove=e=>{
  if(!drag&&selected()&&mode!=='export'){
   const corner=hitCorner(e)
   canvas.style.cursor=corner?(corner.u===corner.v?'nwse-resize':'nesw-resize'):'move'
  }
  if(!drag||!e.isPrimary)return
  const [x,y]=point(e),{x:a,y:b,kind,l}=drag
  let dx=x-a,dy=y-b
  if(kind==='crop'){
   dx=Math.max(-a,Math.min(s.w-a,dx));dy=Math.max(-b,Math.min(s.h-b,dy))
   if($('#aspect').selectedIndex){
    const [u,v]=$('#aspect').value.split(':').map(Number)
    const t=Math.min(Math.abs(dx)/u,Math.abs(dy)/v)
    dx=Math.round(Math.sign(dx)*t*u);dy=Math.round(Math.sign(dy)*t*v)
   }
   crop={x:Math.min(a,a+dx),y:Math.min(b,b+dy),w:Math.abs(dx),h:Math.abs(dy)}
   box.hidden=$('#crop').disabled=!dx||!dy
   Object.assign(box.style,{left:crop.x/s.w*100+'%',top:crop.y/s.h*100+'%',width:crop.w/s.w*100+'%',height:crop.h/s.h*100+'%'})
   return
  }
  if(kind==='move')patch(move(l,shift(dx,dy)))
  else if(kind==='scale'){
   const [u,v]=local(l,x,y),{p,q,wx,hy}=drag
   const ratio=Math.max(.02,Math.min(50,1+((u-drag.u)*wx+(v-drag.v)*hy)/(wx*wx+hy*hy||1)))
   patch({matrix:matrix(new DOMMatrix(l.matrix).translate(p,q).scale(ratio).translate(-p,-q))})
  }else if(selected().points)selected().points.push([dx,dy])
  else patch({w:dx,h:dy})
  draw()
 }
 canvas.onpointerup=e=>{
  if(!drag||!e.isPrimary)return
  const d=drag;drag=null
  if(d.kind==='crop'||s===d.before)return
  if(!['move','scale','brush','erase'].includes(d.kind))mode='move'
  finish()
 }
 canvas.onpointercancel=()=>{if(drag){s=drag.before;index=-1;clear();draw();inspect()}}
 async function load(blob,overlay=false){
  if(closed||!blob)return
  try{
   if(!accept.split(',').includes(blob.type))throw Error()
   const img=await createImageBitmap(blob)
   if(closed){img.close();return}
   const {width:w,height:h}=img
   if(w*h>32000000||Math.max(w,h)>16384){img.close();msg('Tối đa 32 MP, mỗi cạnh tối đa 16.384 px.');return}
   bitmaps.add(img);clear()
   if(overlay&&s){
    const scale=Math.min(s.w/w,s.h/h)*.55
    const n=s.layers.filter(l=>l.kind==='image').length
    const offset=[0,.1,-.1,.2,-.2][n%5]
    const x=(s.w-w*scale)/2+s.w*offset,y=(s.h-h*scale)/2+s.h*offset
    mode='move';add({kind:'image',name:blob.name||'Ảnh '+(n+1),img,w:w*scale,h:h*scale,matrix:matrix(shift(x,y))});finish()
   }else{
    for(const previous of bitmaps)if(previous!==img){previous.close();bitmaps.delete(previous)}
    source=img
    start({matrix:identity,w,h,fx:zero(),layers:[],border:0,borderColor:'#ffffff'})
   }
   msg(blob.type==='image/gif'?'GIF chỉ lấy khung hình đầu.':'')
  }catch{msg('Không đọc được ảnh. Hãy thử PNG hoặc JPEG.')}
 }
 function start(state){
  s=state;original={...s,w:source.width,h:source.height,matrix:identity,fx:zero(),layers:[],border:0}
  history=[];pos=-1;mode='adjust';index=-1;zoom=0;clear()
  $('#replace').textContent='Thêm ảnh'
  $('#drop').hidden=true;$('#studio').hidden=false;push();inspect();rebuild()
 }
 let pending=Promise.resolve()
 function importFiles(files,replace=false){
  for(const file of files)pending=pending.then(()=>load(file,!replace))
 }
 $('#choose').onclick=$('#replace').onclick=()=>$(s?'#overlay':'#photo').click()
 for(const id of ['photo','overlay']){
  const input=$('#'+id)
  input.onchange=()=>{importFiles(input.files,id==='photo');input.value=''}
 }
 root.ondragover=e=>e.preventDefault()
 root.ondrop=e=>{e.preventDefault();importFiles(e.dataTransfer.files)}
 function paste(e){if(e.clipboardData.files.length){e.preventDefault();importFiles(e.clipboardData.files)}}
 function keys(e){
  if(!s||drag||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();restore(pos+(e.shiftKey?1:-1))}
  if(e.key==='Delete')remove()
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&shortcuts[e.key.toLowerCase()])choose(shortcuts[e.key.toLowerCase()])
 }
 document.addEventListener('paste',paste);document.addEventListener('keydown',keys)
 draft().then(saved=>{
  if(!saved||closed)return
  $('#recover').hidden=false
  $('#recover').onclick=()=>{
   source=saved.source;bitmaps.add(source)
   for(const l of saved.s.layers)if(l.img)bitmaps.add(l.img)
   start(saved.s)
  }
 }).catch(()=>{})
 $('#draft').onclick=async()=>{
  try{await draft({source,s});if(!closed)msg('Đã lưu bản nháp trên thiết bị.')}
  catch{if(!closed)msg('Không lưu được bản nháp. Hãy kiểm tra bộ nhớ trình duyệt.')}
 }
 const ew=$('#ew'),eh=$('#eh')
 ew.oninput=()=>eh.value=Math.max(1,Math.round(+ew.value*s.h/s.w))
 eh.oninput=()=>ew.value=Math.max(1,Math.round(+eh.value*s.w/s.h))
 root.querySelectorAll('[data-ratio]').forEach(b=>b.onclick=()=>{
  ew.value=Math.max(1,Math.round(s.w*b.dataset.ratio/100))
  eh.value=Math.max(1,Math.round(s.h*b.dataset.ratio/100))
 })
 $('#copyImage').onclick=()=>exportImage(true)
 $('#save').onclick=()=>exportImage(false)
 async function exportImage(copy){
  const output=make(),bg=make(),btn=$('#save'),type=copy?'png':$('#format').value.toLowerCase()
  const w=+ew.value,h=+eh.value
  if(!w||!h||!ew.checkValidity()||!eh.checkValidity()||w*h>32000000||Math.max(w,h)>16384){msg('Kích thước không hợp lệ. Tối đa 32 MP, mỗi cạnh tối đa 16.384 px.');return}
  btn.disabled=true;msg('Đang xuất ảnh…')
  try{
   output.width=bg.width=w;output.height=bg.height=h
   background(bg,s,source);composite(output,bg,s,null)
   bg.width=0
   if(type==='jpeg'){
    const ctx=output.getContext('2d')
    ctx.globalCompositeOperation='destination-over';ctx.fillStyle='white';ctx.fillRect(0,0,w,h)
   }
   const blob=await new Promise(resolve=>output.toBlob(resolve,'image/'+type,Math.min(100,Math.max(1,+$('#quality').value))/100))
   if(closed)return
   if(blob?.type!=='image/'+type)throw Error()
   if(copy){
    await navigator.clipboard.write([new ClipboardItem({'image/png':blob})])
    if(!closed)msg('Đã sao chép ảnh PNG.')
    return
   }
   const link=document.createElement('a');link.download='ToanKit.'+type
   link.href=URL.createObjectURL(blob);link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),30000);msg('Đã xuất ảnh.')
  }catch{if(!closed)msg('Không thể xuất ảnh. Hãy thử PNG hoặc ảnh nhỏ hơn.')}
  finally{btn.disabled=false;output.width=0}
 }
 return ()=>{
  closed=true;observer.disconnect();root.ondragover=root.ondrop=null
  document.removeEventListener('paste',paste);document.removeEventListener('keydown',keys)
  for(const img of bitmaps)img.close()
  modal.classList.remove('editor')
 }
}


