// SPDX-License-Identifier: Apache-2.0
import {spawn} from 'node:child_process'
import {pipeline} from 'node:stream/promises'
import {resolve} from 'node:path'
import {project,speechText} from './core.mjs'

function run(cmd,args) {
  const child = spawn(cmd,args,{windowsHide:true,stdio:['pipe','pipe','inherit']})
  const done = new Promise((ok,fail)=>{
    child.once('error',fail)
    child.once('close',code=>code===0 ? ok() : fail(Error(cmd+' exit '+code)))
  })
  return {child,done}
}

async function collect(stream,limit) {
  let size=0
  const chunks=[]
  for await (const chunk of stream) {
    size+=chunk.length
    if (size>limit) throw Error('Phản hồi quá lớn')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

export async function recognize(path,{asr=process.env.FFBILA_ASR,vad=process.env.FFBILA_VAD,
  bridge=process.env.FFBILA_BRIDGE || resolve('tiny-vi'),ffmpeg='ffmpeg'}={}) {
  if (!path || !asr || !vad) throw Error('Cần tệp âm thanh, FFBILA_ASR và FFBILA_VAD')
  const audio=run(ffmpeg,['-nostdin','-v','error','-protocol_whitelist','file','-i',resolve(path),
    '-map','0:a:0','-ac','1','-ar','16000','-f','f32le','pipe:1'])
  audio.child.stdin.end()
  const stt=run(bridge,[asr,vad])
  try {
    const [data]=await Promise.all([collect(stt.child.stdout,8<<20),audio.done,stt.done,
      pipeline(audio.child.stdout,stt.child.stdin)])
    const words=data.toString('utf8').split(/\r?\n/).filter(Boolean).flatMap(line=>{
      const list=JSON.parse(line)
      if (!Array.isArray(list) || list.some(w=>typeof w.text!=='string' ||
          !Number.isFinite(w.start) || !Number.isFinite(w.end) || w.start<0 || w.end<w.start))
        throw Error('TinyASR trả về dữ liệu sai')
      return list
    })
    return {...project(words.map(w=>w.text).join(' ').trim()),words}
  } finally {
    audio.child.kill()
    stt.child.kill()
  }
}

export async function synthesize(input,{engine='cit',voice,port,key=process.env.CIT_API_KEY,token=process.env.BACKBONE_WEB_TOKEN}={}) {
  const packet=typeof input==='string'?project(input):input
  const text=speechText(packet)
  const cit=engine==='cit'
  if (!cit && engine!=='backbone') throw Error('Chọn cit hoặc backbone')
  if (!text.trim() || (cit && !voice)) throw Error('Thiếu nội dung hoặc voice_id')
  if (!cit && [...text].length>240) throw Error('Backbone nhận tối đa 240 ký tự')
  port ??= cit ? 8001 : 8765
  if (!Number.isInteger(port) || port<1 || port>65535) throw Error('Cổng không hợp lệ')
  const route=cit?'/api/tts/generate':'/v1/tts'
  const headers={'content-type':'application/json'}
  if (cit && key) headers['X-API-Key']=key
  if (!cit && token) headers.Authorization='Bearer '+token
  const res=await fetch('http://127.0.0.1:'+port+route,{method:'POST',headers,
    redirect:'error',signal:AbortSignal.timeout(180000),
    body:JSON.stringify(cit?{text,voice_id:voice}:{text,voice})})
  if (!res.ok) { await res.body?.cancel(); throw Error(engine+' HTTP '+res.status) }
  const wav=await collect(res.body,128<<20)
  if (wav.length<=44 || wav.toString('ascii',0,4)!=='RIFF' || wav.toString('ascii',8,12)!=='WAVE')
    throw Error('Cần phản hồi WAV')
  return {packet,wav,engine,aiGenerated:true}
}
