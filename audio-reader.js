import {Input,BlobSource,AudioBufferSink,MP4,QTFF,MATROSKA,WEBM,MP3,WAVE,OGG,ADTS,FLAC} from 'mediabunny'

const formats=[MP4,QTFF,WEBM,MATROSKA,MP3,WAVE,OGG,ADTS,FLAC]

function wavHeader(rate,channels,bytes){
 const header=new ArrayBuffer(44),view=new DataView(header)
 const label=(i,str)=>[...str].forEach((s,j)=>view.setUint8(i+j,s.charCodeAt(0)))
 const u32=(i,v)=>view.setUint32(i,v,true),u16=(i,v)=>view.setUint16(i,v,true)
 label(0,'RIFF');u32(4,bytes+36);label(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,channels)
 u32(24,rate);u32(28,rate*channels*2);u16(32,channels*2);u16(34,16);label(36,'data');u32(40,bytes)
 return header
}

export async function read(file,signal,clip){
 const input=new Input({source:new BlobSource(file),formats})
 const dispose=()=>input.dispose()
 signal.throwIfAborted()
 signal.addEventListener('abort',dispose,{once:true})
 try{
  const track=await input.getPrimaryAudioTrack()
  if(!track||!await track.canDecode())throw Error('Trình duyệt không hỗ trợ định dạng âm thanh này.')
  const [rate,channels,origin,endTime]=await Promise.all([
   track.getSampleRate(),track.getNumberOfChannels(),track.getFirstTimestamp(),track.computeDuration()
  ])
  const duration=endTime-origin
  const first=clip?Math.round(Number(clip.start)*rate):0
  const end=clip?.end?Number(clip.end):duration
  const last=Math.round((Math.abs(end-duration)<=.0005?duration:end)*rate)
  if(!(duration>0&&Number.isFinite(duration)))throw Error('Không đọc được thời lượng âm thanh.')
  if(first<0||first>=last||end>duration+.0005)throw Error('Kiểm tra điểm đầu và cuối. Thời lượng là '+duration.toFixed(3)+' giây.')
  const frames=last-first,bytes=frames*channels*2
  if(clip&&bytes>128*1024*1024)throw Error('Đoạn WAV vượt 128 MiB. Hãy chọn đoạn ngắn hơn.')
  const peaks=clip?null:new Float32Array(900)
  const pcm=clip?new DataView(new ArrayBuffer(bytes)):null
  const sink=new AudioBufferSink(track)
  let written=0
  for await(const {buffer,timestamp} of sink.buffers(origin+first/rate,origin+last/rate)){
   signal.throwIfAborted()
   if(buffer.sampleRate!==rate||buffer.numberOfChannels!==channels)throw Error('Thông số âm thanh thay đổi giữa tệp.')
   const offset=Math.round((timestamp-origin)*rate)-first
   const begin=Math.max(0,-offset),stop=Math.min(buffer.length,frames-offset)
   if(stop<=begin)continue
   written+=stop-begin
   for(let ch=0;ch<(clip?channels:1);ch++){
    const samples=buffer.getChannelData(ch)
    for(let i=begin;i<stop;i++){
     const frame=i+offset
     if(clip){
      const v=Math.min(1,Math.max(-1,samples[i]))
      pcm.setInt16((frame*channels+ch)*2,Math.round(v*(v<0?32768:32767)),true)
     }else{
      const x=Math.floor(frame*peaks.length/frames)
      peaks[x]=Math.max(peaks[x],Math.abs(samples[i]))
     }
    }
   }
  }
  if(!written)throw Error('Không đọc được mẫu âm thanh nào.')
  if(!clip)return {peaks,duration,channels,rate}
  return new File([wavHeader(rate,channels,bytes),pcm.buffer],'clip.wav',{type:'audio/wav'})
 }finally{
  signal.removeEventListener('abort',dispose)
  dispose()
 }
}
