import {AudioLines,Scissors,Film,UserRound,GalleryHorizontal,MessageSquareText,Percent,ChartLine} from 'lucide'

import {hashtag} from './library'
const tagGroup=new RegExp('(^|\\s)(\\()?('+hashtag.source+'(?:[,;]?[ \\t]*'+hashtag.source+')*)(\\))?([.,;:!?]*)','gu')

function preview(form){
 const field=form.querySelector('input[type=file]'),player=form.querySelector('audio,video')
 const marks=[...form.querySelectorAll('[data-mark]')]
 const enableMarks=enabled=>marks.forEach(b=>b.disabled=!enabled)
 enableMarks(false)
 player.onloadedmetadata=()=>enableMarks(player.readyState>=1)
 player.onerror=()=>enableMarks(false)
 let url
 function clear(){
  cancel(form)
  enableMarks(false)
  player.pause();player.removeAttribute('src');player.load();player.hidden=true
  if(url)URL.revokeObjectURL(url)
  url=null
 }
 field.onchange=()=>{
  clear()
  for(const b of marks){
   const input=form.elements[b.dataset.mark]
   input.value=input.defaultValue
  }
  if(!field.files[0])return
  url=URL.createObjectURL(field.files[0])
  player.preload=player.tagName==='AUDIO'?'metadata':'auto';player.hidden=false;player.src=url;player.load()
 }
 for(const b of marks){
  b.onclick=()=>{
   if(player.readyState<1||player.error)return
   const input=form.elements[b.dataset.mark]
   input.value=b.dataset.mark==='end'&&player.currentTime>=player.duration?'':player.currentTime.toFixed(6)
   input.dispatchEvent(new Event('input',{bubbles:true}))
  }
 }
 return clear
}
const audioScript=new URL('audio-reader.js',document.currentScript.src)
let reader
const jobs=new WeakMap()
function cancel(form){jobs.get(form)?.abort()}
async function audioData(field,clip){
 const file=field.files[0],form=field.form
 if(file.size>64*1024*1024)throw Error('Chọn tệp âm thanh không quá 64 MiB.')
 const job=new AbortController()
 cancel(form);jobs.set(form,job)
 try{
  if(!reader)reader=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src=audioScript
   script.onload=()=>resolve(window.ToanfAudio)
   script.onerror=()=>{reader=null;reject(Error('Không tải được bộ đọc âm thanh.'))}
   document.head.append(script)
  })
  const api=await reader
  return await api.read(file,job.signal,clip)
 }finally{if(jobs.get(form)===job)jobs.delete(form)}
}

export function registerMedia(tool,{input,select,range,vals,node,canvas,encode,image}){
 const player=tag=>'<input type=file required accept="'+tag+'/*"><'+tag+' controls playsinline hidden class="player"></'+tag+'>'
 const mark=(name,label,value)=>input(name,label,value,'number','min=0 step=any')+'<button class="mark-time" type=button data-mark="'+name+'">Dùng thời điểm đang phát</button>'
 tool('Audio Inspector Waveform',14,AudioLines,'Phân tích âm thanh','Xem dạng sóng, thời lượng, số kênh và tần số giải mã',async f=>{
 const file=f.files[0],audio=await audioData(f)
  const out=node('div'),c=canvas(900,180),ctx=c.getContext('2d')
  ctx.fillStyle='#fff0e6';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#e35c24'
  for(let x=0;x<c.width;x++){
   const peak=audio.peaks[x]
   ctx.fillRect(x,90-peak*85,1,Math.max(1,peak*170))
  }
  c.className='player'
  out.append(c,node('small','Dạng sóng kênh đầu tiên'),node('pre',[file.name,file.type,audio.duration.toFixed(3)+' giây',audio.channels+' kênh',audio.rate+' Hz sau giải mã'].join('\n')))
  return out
 },player('audio'),'Phân tích',preview)
 tool('Audio Trimmer WAV',14,Scissors,'Cắt âm thanh','Chọn khoảng thời gian rồi tải WAV 16-bit',async(f,form)=>{
  const {start,end}=vals(form)
  return audioData(f,{start,end})
 },player('audio')+mark('start','Bắt đầu (giây)',0)+mark('end','Kết thúc (để trống để lấy tới cuối)',''),'Xuất WAV',preview)
 tool('Video Frame Extractor',14,Film,'Lấy ảnh từ video','Tạm dừng ở khung hình cần lấy rồi xuất PNG',(_,form)=>{
  const video=form.querySelector('video')
  video.pause()
  if(video.error)throw Error('Không đọc được video. Hãy chọn tệp khác hoặc định dạng trình duyệt hỗ trợ.')
  if(video.readyState<2||video.seeking)throw Error('Hãy đợi video tải xong hoặc chọn video có định dạng được hỗ trợ.')
  const c=canvas(video.videoWidth,video.videoHeight)
  c.getContext('2d').drawImage(video,0,0)
  return encode(c)
 },player('video'),'Lấy khung hình hiện tại',preview,true)

 async function resize(f,form){
  const v=vals(form),bitmap=await createImageBitmap(f.files[0]).catch(()=>{throw Error('Không đọc được ảnh. Hãy chọn JPG, PNG, WebP hoặc AVIF hợp lệ.')})
  try{
   const [w,h]=v.dimensions?v.dimensions.split(' × ').map(Number):[+v.edge,+v.edge]
   const c=canvas(w,h),ctx=c.getContext('2d')
   const fit=v.fit==='Giữ toàn bộ'
   if(fit){ctx.fillStyle=v.back;ctx.fillRect(0,0,w,h)}
   if(v.shape==='Tròn'){ctx.beginPath();ctx.arc(w/2,h/2,w/2,0,Math.PI*2);ctx.clip()}
   const scale=(fit?Math.min:Math.max)(w/bitmap.width,h/bitmap.height)
   const width=bitmap.width*scale,height=bitmap.height*scale
   ctx.imageSmoothingQuality='high'
   ctx.drawImage(bitmap,(w-width)*v.x/100,(h-height)*v.y/100,width,height)
   return encode(c)
  }finally{bitmap.close()}
 }
 const align=range('x','Vị trí ngang (%)',50,100)+range('y','Vị trí dọc (%)',50,100)
 tool('Profile Picture Maker Avatar',15,UserRound,'Tạo ảnh đại diện','Cắt vuông hoặc tròn với góc trong suốt',resize,image+select('shape','Kiểu ảnh',['Tròn','Vuông'])+range('edge','Kích thước (px)',512,4096,32)+align,'Tạo avatar PNG')
 tool('Social Image Resizer Instagram Story Facebook YouTube Thumbnail',15,GalleryHorizontal,'Chỉnh cỡ ảnh đăng bài','Cắt đầy khung hoặc thêm nền để giữ nguyên ảnh',resize,image+select('dimensions','Kích thước',['1080 × 1080','1080 × 1350','1080 × 1920','1200 × 630','1280 × 720','1500 × 500','1584 × 396','2560 × 1440'])+select('fit','Cách đặt ảnh',['Cắt đầy khung','Giữ toàn bộ'])+input('back','Màu nền khi giữ toàn bộ','#ffffff','color')+align,'Xuất PNG')
 tool('Caption Formatter Hashtag',15,MessageSquareText,'Định dạng caption','Dọn dòng trống và gom hashtag không trùng xuống cuối bài',f=>{
  const tags=new Map()
  const body=f.value.normalize('NFC').replace(tagGroup,(original,space,open,group,close,punctuation)=>{
   if(!!open!==!!close)return original
   for(const tag of group.match(hashtag)){
    const key=tag.toLowerCase()
    if(!tags.has(key))tags.set(key,tag)
   }
   if(!punctuation||!space||space==='\n')return space
   return punctuation
  }).split('\n').map(s=>s.trim().replace(/[ \t]+/g,' ')).join('\n').replace(/\n{3,}/g,'\n\n').trim()
  return [body,[...tags.values()].join(' ')].filter(Boolean).join('\n\n')
 },'<textarea required placeholder="Nội dung bài đăng và #hashtag"></textarea>','Định dạng')
 const amount=(key,label,value)=>input(key,label,value,'number','required min=0 step=1 max=1000000000000')
 const money=n=>n.toLocaleString('vi-VN')+' ₫'
 const percent=(n,d)=>d?(n/d*100).toLocaleString('vi-VN',{maximumFractionDigits:2})+'%':'Không xác định'
 const fields=amount('cost','Chi phí mỗi sản phẩm (₫)',70000)+amount('price','Giá bán (₫)',100000)
 tool('Profit Margin Markup Calculator',11,Percent,'Tính biên lợi nhuận','So sánh lợi nhuận trên giá bán và giá vốn',(_,form)=>{
  const {cost,price}=vals(form),profit=price-cost
  return ['Lợi nhuận mỗi sản phẩm: '+money(profit),'Biên lợi nhuận: '+percent(profit,+price),'Tỷ lệ lãi trên vốn: '+percent(profit,+cost)].join('\n')
 },fields,'Tính lợi nhuận')
 tool('Break-even Calculator',11,ChartLine,'Tính điểm hòa vốn','Số sản phẩm tối thiểu và doanh thu cần đạt',(_,form)=>{
  const {cost,price,fixed}=vals(form),margin=price-cost
  if(+fixed===0)return '0 sản phẩm · 0 ₫'
  if(margin<=0)throw Error('Giá bán phải lớn hơn chi phí mỗi sản phẩm để bù chi phí cố định.')
  const quantity=Math.ceil(fixed/margin)
  return quantity.toLocaleString('vi-VN')+' sản phẩm\nDoanh thu: '+money(BigInt(quantity)*BigInt(+price))
 },fields+amount('fixed','Chi phí cố định (₫)',1000000),'Tính điểm hòa vốn')
}
