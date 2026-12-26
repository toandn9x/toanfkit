export const controls=[
 ['Ánh sáng','Phơi sáng','Độ sáng','Tương phản','Vùng sáng','Vùng tối'],
 ['Màu sắc','Bão hòa','Độ rực','Nhiệt độ','Sắc thái'],
 ['Chi tiết','Độ nét','Làm mờ'],['Hiệu ứng','Tối góc','Hạt phim']
]
export const zero=()=>Array(13).fill(0)
export const matrix=m=>[m.a,m.b,m.c,m.d,m.e,m.f]
export function background(canvas,s,img){
 const {width:w,height:h}=canvas
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.save()
 ctx.scale(w/s.w,h/s.h)
 ctx.transform(...s.matrix)
 ctx.drawImage(img,0,0)
 ctx.restore()
 if(!s.fx.some(Boolean))return
 const [exp,bright,contrast,light,shadow,sat,vib,temp,tint,sharp,blur,vig,grain]=s.fx
 const pixels=ctx.getImageData(0,0,w,h),d=pixels.data
 const gain=2**(exp/50),factor=1+contrast/100
 let seed=37
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  const r=d[i],g=d[i+1],b=d[i+2],gray=.2126*r+.7152*g+.0722*b,t=gray/255
  const color=1+(sat+vib*(1-(Math.max(r,g,b)-Math.min(r,g,b))/255))/100
  const noise=grain?((seed=seed*16807%2147483647)/2147483647-.5)*grain:0
  const edge=vig?((x/w-.5)**2+(y/h-.5)**2)*vig*3:0
  const offset=127.5*(1-factor)+bright*1.4+light*t*t+shadow*(1-t)**2+noise-edge
  for(let j=i;j<i+3;j++)d[j]=(gray+(d[j]-gray)*color)*gain*factor+offset+(j===i?temp*.65:j===i+1?-tint*.6:-temp*.65)
 }
 if(sharp){
  const src=d.slice(),stride=w*4
  for(let y=1;y<h-1;y++)for(let i=y*stride+4;i<(y+1)*stride-4;i++){
   if(i%4!==3)d[i]+=sharp/100*(4*src[i]-src[i-4]-src[i+4]-src[i-stride]-src[i+stride])
  }
 }
 ctx.putImageData(pixels,0,0)
 if(blur){
  const tmp=document.createElement('canvas')
  tmp.width=Math.max(1,Math.round(w/(1+blur*s.w/5000)))
  tmp.height=Math.max(1,Math.round(h*tmp.width/w))
  tmp.getContext('2d').drawImage(canvas,0,0,tmp.width,tmp.height)
  ctx.clearRect(0,0,w,h);ctx.drawImage(tmp,0,0,w,h)
 }
}
function font(l){return (l.italic?'italic ':'')+(l.weight||(l.bold?'700':'400'))+' '+l.size+'px "'+l.font+'"'}
const measure=document.createElement('canvas').getContext('2d')
export function bounds(l){
 if(l.kind==='text'){
  measure.font=font(l)
  const lines=l.text.split('\n')
  return [0,0,Math.max(l.size,...lines.map(t=>measure.measureText(t).width)),l.size*1.25*lines.length]
 }
 if(l.points){
  let x=Infinity,y=Infinity,u=-Infinity,v=-Infinity
  for(const [a,b] of l.points){x=Math.min(x,a);y=Math.min(y,b);u=Math.max(u,a);v=Math.max(v,b)}
  return [x-l.stroke/2,y-l.stroke/2,u-x+l.stroke,v-y+l.stroke]
 }
 return [Math.min(0,l.w),Math.min(0,l.h),Math.abs(l.w),Math.abs(l.h)]
}
export function local(l,x,y){
 const p=new DOMMatrix(l.matrix).inverse().transformPoint({x,y})
 return [p.x,p.y]
}
export function paint(ctx,l,selected=false){
 if(l.hidden)return
 ctx.save()
 ctx.transform(...l.matrix)
 const [x,y,w,h]=bounds(l)
 if(selected){
  const m=ctx.getTransform(),unit=1/Math.hypot(m.a,m.b)
  ctx.strokeStyle='#546cff';ctx.lineWidth=unit*2;ctx.strokeRect(x,y,w,h)
  ctx.fillStyle='#fff';ctx.fillRect(x+w-5*unit,y+h-5*unit,10*unit,10*unit)
  ctx.strokeRect(x+w-5*unit,y+h-5*unit,10*unit,10*unit)
  ctx.restore();return
 }
 ctx.globalAlpha=l.opacity/100
 ctx.lineCap=ctx.lineJoin='round'
 ctx.strokeStyle=ctx.fillStyle=l.color;ctx.lineWidth=l.stroke
 if(l.kind==='text'){
  ctx.font=font(l);ctx.textBaseline='middle';ctx.textAlign=l.align
  if(l.bg){ctx.fillStyle=l.bgColor;ctx.fillRect(0,0,w,h);ctx.fillStyle=l.color}
  if(l.shadow){ctx.shadowColor='#0009';ctx.shadowBlur=l.size*.12;ctx.shadowOffsetY=l.size*.06}
  l.text.split('\n').forEach((t,i)=>{
   const tx=l.align==='center'?w/2:l.align==='right'?w:0,ty=(i+.5)*l.size*1.25
   if(l.outline){ctx.strokeStyle=l.outlineColor||'#000000';ctx.lineWidth=(l.outlineWidth||2)*2;ctx.strokeText(t,tx,ty)}
   ctx.fillText(t,tx,ty)
  })
 }else if(l.kind==='image')ctx.drawImage(l.img,0,0,w,h)
 else{
  ctx.beginPath()
  if(l.points){
   if(l.kind==='erase')ctx.globalCompositeOperation='destination-out'
   ctx.moveTo(...l.points[0]);for(const p of l.points)ctx.lineTo(...p)
  }else if(l.kind==='rect')ctx.rect(x,y,w,h)
  else if(l.kind==='ellipse')ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2)
  else{
   ctx.moveTo(0,0);ctx.lineTo(l.w,l.h)
   if(l.kind==='arrow'){
    const a=Math.atan2(l.h,l.w)
    for(const off of [-.5,.5]){
     ctx.moveTo(l.w,l.h);ctx.lineTo(l.w-l.stroke*5*Math.cos(a+off),l.h-l.stroke*5*Math.sin(a+off))
    }
   }
  }
  if(l.fill&&['rect','ellipse'].includes(l.kind))ctx.fill()
  else ctx.stroke()
 }
 ctx.restore()
}
export function composite(target,base,s,selected){
 const ctx=target.getContext('2d')
 const {width:w,height:h}=target
 ctx.clearRect(0,0,w,h)
 ctx.save();ctx.scale(w/s.w,h/s.h)
 for(const l of s.layers)paint(ctx,l)
 ctx.restore()
 ctx.globalCompositeOperation='destination-over'
 ctx.drawImage(base,0,0)
 ctx.globalCompositeOperation='source-over'
 ctx.save();ctx.scale(w/s.w,h/s.h)
 if(s.border){
  ctx.strokeStyle=s.borderColor;ctx.lineWidth=s.border*2;ctx.strokeRect(0,0,s.w,s.h)
 }
 if(selected)paint(ctx,selected,true)
 ctx.restore()
}
