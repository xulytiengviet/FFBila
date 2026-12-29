import {FFBila,analyze,backbone,wav16} from './sdk.mjs'
const $=id=>document.getElementById(id)
const input=$('input'),voice=$('voice'),synth=window.speechSynthesis
const status=s=>$('status').textContent=s
const local=()=>$('engine').value==='bb'
let revision=0,run=0,controller,rec,ctx,url
async function update(){
  const id=++revision
  $('count').textContent=input.value.length+' / 4000'
  try{
    const p=await analyze(input.value)
    if(id!==revision)return
    for(const key of ['phones','cvnss','digits','weights','ring'])
      $(key).textContent=Array.isArray(p[key])?p[key].join(' '):p[key]
    const missing=p.units.filter(u=>u.unknown).length
    $('coverage').textContent=p.units.filter(u=>u.phone).length+' âm tiết'
    $('info').textContent=p.weights.length+' trit · '+(missing?missing+' mục giữ nguyên vì thiếu âm vị':'Đã tra bảng âm vị')+(p.reversible?'':' · Giữ chính tả gốc')
  }catch(e){status(e.message)}
}
function draw(pcm){
  const g=$('wave').getContext('2d')
  g.clearRect(0,0,800,165)
  for(let x=0;x<200;x++){
    let peak=0
    if(pcm)for(let i=Math.floor(x*pcm.length/200);i<(x+1)*pcm.length/200;i++)peak=Math.max(peak,Math.abs(pcm[i]))
    g.fillStyle=pcm?'#7be0ff':'#7496e3'
    g.fillRect(x*4,82-peak*80,2,2+peak*160)
  }
}
function clearAudio(){
  $('player').pause()
  $('player').removeAttribute('src')
  $('player').hidden=$('save').hidden=true
  if(url)URL.revokeObjectURL(url)
  $('duration').textContent='Chọn Backbone để xem dạng sóng'
  $('format').textContent='PCM'
  draw()
}
function stop(){
  run++
  controller?.abort();rec?.abort();synth?.cancel()
  if(ctx && ctx.state!=='closed')ctx.close().catch(()=>{})
  ctx=null
  $('player').pause()
  $('read').disabled=false
  $('mic').disabled=false
  status('Đã dừng')
}
function voices(){
  voice.replaceChildren(new Option(local()?'Mặc định Backbone':'Mặc định vi-VN',''))
  if(!local())for(const v of synth?.getVoices()??[])
    if(/^vi(-|$)/i.test(v.lang))voice.add(new Option(v.name,v.voiceURI))
}
$('engine').onchange=()=>{
  stop();clearAudio();voices()
  $('connect').hidden=!local()
  if(!local())$('token').value=''
  $('read').textContent=local()?'▶　Tạo và phát WAV':'▶　Nghe thử'
  status(local()?'Cần Backbone đang chạy trên máy':'Web Speech · chỉ phát tiếng')
}
$('load').onclick=async()=>{
  stop()
  const id=run
  controller=new AbortController()
  try{
    const list=await backbone($('token').value).voices(controller.signal)
    if(id!==run)return
    voices()
    for(const v of list)voice.add(new Option(v.name,v.stable_id||v.id))
    status('Đã kết nối · '+list.length+' giọng')
  }catch(e){if(id===run)status(e.message+' · Kiểm tra token, cổng và quyền Origin.')}
}
$('read').onclick=async()=>{
  stop();clearAudio()
  const text=input.value.trim(),id=run
  if(!text)return status('Hãy nhập văn bản.')
  $('read').disabled=true
  try{
    if(!local()){
      const v=synth?.getVoices().find(v=>voice.value?v.voiceURI===voice.value:/^vi(-|$)/i.test(v.lang))
      if(!v)throw Error('Không có giọng vi-VN. Hãy thử Backbone.')
      const u=new SpeechSynthesisUtterance(text)
      u.voice=v;u.lang='vi-VN'
      status('Đang đọc · '+v.name)
      u.onend=u.onerror=e=>{if(run===id){$('read').disabled=false;status(e.error||'Đã đọc xong')}}
      synth.speak(u)
      return
    }
    controller=new AbortController()
    const signal=controller.signal
    const sdk=new FFBila(backbone($('token').value))
    const audio=ctx=new AudioContext()
    await audio.resume()
    let start=0,total=0,rate
    const chunks=[]
    status('Đang chờ Backbone…')
    for await(const part of sdk.stream(text,{signal,voice:voice.value||undefined})){
      if(id!==run)return
      const {pcm,index}=part
      rate=part.rate
      total+=pcm.length
      if(total>32000000)throw Error('Hãy chia nhỏ văn bản.')
      chunks.push(pcm)
      const b=audio.createBuffer(1,pcm.length,rate)
      b.copyToChannel(pcm,0)
      const node=audio.createBufferSource()
      node.buffer=b;node.connect(audio.destination)
      start=Math.max(start,audio.currentTime+.02)
      node.start(start);start+=b.duration
      status('Đã nhận đoạn '+(index+1))
      draw(pcm)
      $('duration').textContent=(total/rate).toFixed(2)+' giây'
      $('format').textContent=rate+' Hz · mono'
    }
    const pcm=new Float32Array(total)
    let pos=0
    for(const c of chunks){pcm.set(c,pos);pos+=c.length}
    draw(pcm)
    url=URL.createObjectURL(new Blob([wav16(pcm,rate)],{type:'audio/wav'}))
    $('save').href=$('player').src=url
    $('save').hidden=$('player').hidden=false
    status('Đã tạo WAV · '+chunks.length+' đoạn · giọng AI')
    $('read').disabled=false
  }catch(e){if(run===id){stop();status(e.message==='Failed to fetch'?'Không kết nối được Backbone. Kiểm tra dịch vụ và Origin.':e.message)}}
}
$('player').onplay=()=>{if(ctx){ctx.close();ctx=null}}
$('mic').onclick=()=>{
  stop()
  const ASR=window.SpeechRecognition||window.webkitSpeechRecognition
  if(!ASR)return status('Trình duyệt chưa hỗ trợ micro nhận dạng.')
  const r=rec=new ASR(),id=run
  r.lang='vi-VN'
  $('mic').disabled=true
  status('Đang nghe…')
  r.onresult=e=>{if(run===id){clearAudio();input.value=e.results[0][0].transcript.slice(0,4000);update();status('Đã nhận văn bản')}}
  r.onerror=e=>{if(run===id)status('Micro · '+e.error)}
  r.onend=()=>{if(run===id){rec=null;$('mic').disabled=false;if($('status').textContent==='Đang nghe…')status('Chưa có lời nói')}}
  try{r.start()}catch(e){stop();status(e.message)}
}
$('stop').onclick=stop
input.oninput=()=>{stop();clearAudio();status('Đã cập nhật văn bản');update()}
$('clear').onclick=()=>{input.value='';input.oninput();input.focus()}
synth?.addEventListener('voiceschanged',()=>{if(!local())voices()})
voices();draw();update()
