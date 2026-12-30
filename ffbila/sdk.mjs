// SPDX-License-Identifier: Apache-2.0
import {project,speechText} from './core.mjs'
export * from './core.mjs'
export const version='0.3.0'
let dictionary
async function load(){
  const url=new URL('./phones.tsv',import.meta.url)
  let data
  if(url.protocol==='file:' && typeof process!=='undefined')
    data=await (await import('node:fs/promises')).readFile(url,'utf8')
  else {
    const res=await fetch(url)
    if(!res.ok) throw Error('Không tải được B27-G2P')
    data=await res.text()
  }
  const words=new Map()
  for(const row of data.trimEnd().split(/\r?\n/)){
    const [code,word,phone]=row.split('\t')
    if(!phone) throw Error('Bảng âm vị bị lỗi')
    if(!words.has(word)||project(word).cvnss.toLowerCase()===code) words.set(word,{code,phone})
  }
  return words
}

export async function analyze(input){
  const packet=project(typeof input==='string'?input:input.text)
  const words=await (dictionary??=load().catch(e=>{dictionary=null;throw e}))
  const text=speechText(packet).replace(/\s+/gu,' ').trim()
  const units=Array.from(text.matchAll(/[\p{L}\p{M}]+|\p{N}+|[^\s]/gu),m=>{
    const word=m[0], entry=words.get(word.toLowerCase())
    return {word,offset:m.index,code:entry?.code,phone:entry?.phone,
      unknown:!entry&&/[\p{L}\p{N}]/u.test(word)}
  })
  return {...packet,spoken:text,units,phones:units.map(u=>u.phone??u.word).join(' ')}
}

export function* segments(text){
  for(const {segment} of new Intl.Segmenter('vi',{granularity:'sentence'}).segment(text)){
    const chars=Array.from(segment.trim())
    for(let i=0;i<chars.length;){
      let j=Math.min(i+240,chars.length)
      if(j<chars.length){
        let k=j
        while(k>i && chars[k]!==' ') k--
        if(k>i) j=k
      }
      const part=chars.slice(i,j).join('').trim()
      if(part) yield part
      i=j
      while(chars[i]===' ') i++
    }
  }
}

export function wav16(pcm,rate){
  if(!(pcm instanceof Float32Array)||!pcm.length||!Number.isInteger(rate)||rate<8000||rate>192000)
    throw Error('Cần PCM mono Float32 và tần số mẫu hợp lệ')
  const buf=new Uint8Array(44+2*pcm.length),v=new DataView(buf.buffer)
  const tag=(offset,s)=>buf.set(new TextEncoder().encode(s),offset)
  tag(0,'RIFF'); tag(8,'WAVEfmt ');tag(36,'data')
  for(const [i,n] of [[4,buf.length-8],[16,16],[24,rate],[28,rate*2],[40,buf.length-44]])v.setUint32(i,n,true)
  for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(i,n,true)
  pcm.forEach((x,i)=>{
    if(!Number.isFinite(x))throw Error('PCM không hữu hạn')
    v.setInt16(44+i*2,Math.max(-32768,Math.min(32767,Math.round(x*32768))),true)
  })
  return buf
}

export function readWav(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const tag=i=>v.getUint32(i,false)
  if(bytes.length<44||tag(0)!==0x52494646||tag(8)!==0x57415645)throw Error('Không phải WAV')
  let rate
  for(let i=12;i+8<=bytes.length;){
    const n=v.getUint32(i+4,true),p=i+8
    if(n>bytes.length-p && n!==0xffffffff)break
    if(tag(i)===0x666d7420 && n>=16 && v.getUint16(p,true)===1 &&
       v.getUint16(p+2,true)===1 && v.getUint16(p+14,true)===16) rate=v.getUint32(p+4,true)
    if(tag(i)===0x64617461 && rate>=8000 && rate<=192000){
      const size=Math.min(n,bytes.length-p)
      if(!size||size%2)break
      const pcm=new Float32Array(size/2)
      for(let j=0;j<pcm.length;j++)pcm[j]=v.getInt16(p+j*2,true)/32768
      return {pcm,rate}
    }
    i=p+n+(n%2)
  }
  throw Error('SDK cần WAV PCM16 mono')
}

export function backbone(token){
  async function call(path,body,signal){
    if(!token?.trim())throw Error('Cần token phiên Backbone')
    const res=await fetch('http://127.0.0.1:8765/v1/'+path,{
      method:body?'POST':'GET',redirect:'error',cache:'no-store',
      headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined,
      signal:AbortSignal.any([AbortSignal.timeout(180000),...(signal?[signal]:[])])
    })
    if(!res.ok)throw Error('Backbone HTTP '+res.status)
    return res
  }
  return {
    async voices(signal){return (await (await call('voices',null,signal)).json()).voices},
    async render(front,{voice,signal}){
      const res=await call('tts',{text:front.spoken,voice},signal)
      return readWav(new Uint8Array(await res.arrayBuffer()))
    }
  }
}

export function cit(voiceId){
  return {async render(front,{voice}){
    const {synthesize}=await import('./voice.mjs')
    return readWav((await synthesize(front,{engine:'cit',voice:voice||voiceId})).wav)
  }}
}

export class FFBila {
  constructor(engine){this.engine=engine}
  analyze(input){return analyze(input)}
  async recognize(path,options){
    const {recognize}=await import('./voice.mjs')
    const p=await recognize(path,options)
    return {...await analyze(p),words:p.words}
  }
  async *stream(input,{signal,voice,onStage=()=>{}}={}){
    const engine=this.engine
    if(!engine)throw Error('Chưa chọn engine')
    const source=typeof input==='string'?input:input.text
    if(!source.trim()||source.length>65536)throw Error('Cần 1–65536 ký tự')
    let index=0,rate
    for(const part of segments(source.normalize('NFC'))){
      const step=name=>{signal?.throwIfAborted();onStage({name,index})}
      step('frontend')
      const front=await analyze(part), options={signal,voice,index}
      let audio
      if(engine.render){
        step('runtime')
        audio=await engine.render(front,options)
      }else{
        step('backbone')
        const tokens=await engine.generate(front,options)
        step('acoustic')
        const frames=await engine.acoustic(tokens,options)
        step('vocoder')
        audio=await engine.vocoder(frames,options)
      }
      step('pcm')
      if(rate && audio.rate!==rate)throw Error('Tần số mẫu thay đổi giữa các đoạn')
      rate=audio.rate
      const wav=wav16(audio.pcm,rate)
      yield {index,front,pcm:audio.pcm,rate,wav,aiGenerated:true}
      index++
    }
  }
  async synthesize(input,opts){
    let rate,length=0
    const parts=[]
    for await(const part of this.stream(input,opts)){
      length+=part.pcm.length
      if(length>32000000)throw Error('Dùng stream() cho bản ghi dài')
      rate=part.rate
      parts.push(part.pcm)
    }
    const pcm=new Float32Array(length)
    let offset=0
    for(const p of parts){pcm.set(p,offset);offset+=p.length}
    return {pcm,rate,wav:wav16(pcm,rate),aiGenerated:true}
  }
}
