// SPDX-License-Identifier: Apache-2.0
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdtemp,rm,readFile,writeFile,stat} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {readWav} from './sdk.mjs'
import {pack,tagWav,readTag,limit} from './archive.mjs'

const run=promisify(execFile)
const root=process.env.FFBILA_STUDIO ? resolve(process.env.FFBILA_STUDIO) : process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA,'LongNgo','GiongViet-x64') : null
const opts={cwd:root,windowsHide:true,timeout:600000,maxBuffer:2**20}
const utf8=new TextDecoder('utf8',{fatal:true,ignoreBOM:true})
export async function input(file,max=limit) {
  const s=await stat(file)
  if(!s.isFile()||s.size>max||!s.size)throw Error('Tệp rỗng hoặc vượt giới hạn')
  return readFile(file)
}
async function job(fn) {
  const dir=await mkdtemp(join(tmpdir(),'ffbila-'))
  try{return await fn(dir)}finally{await rm(dir,{force:true,recursive:true})}
}

export async function voices(){
  if(!root)throw Error('Cần đặt FFBILA_STUDIO')
  const names=JSON.parse(await readFile(join(root,'voices.json'),'utf8'))
  const find=(env,labels)=>{
    if(env)return env
    const key=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d').replace(/[^a-z]/g,'')
    return names.find(n=>labels.includes(key(n)))
  }
  const nam=find(process.env.FFBILA_NAM,['haidang','minhquan'])
  const nu=find(process.env.FFBILA_NU,['hamy','duyenhamy','ngocanh','maiphuong'])
  if(!nam||!nu||nam===nu||!names.includes(nam)||!names.includes(nu))
    throw Error('Đặt FFBILA_NAM và FFBILA_NU khác nhau theo voices.json: '+names.join(', '))
  return {nam,nu}
}

export async function speak(text,voice) {
  if(!['nam','nu'].includes(voice))throw Error('Chọn nam hoặc nu')
  const spoken=text.normalize('NFC').replace(/^\uFEFF/,'').trim()
  if(!spoken||[...spoken].length>3000)throw Error('Cần 1–3000 ký tự để đọc')
  const preset=(await voices())[voice]
  return job(async dir=>{
    const src=join(dir,'text.txt'),dst=join(dir,'out.wav')
    await writeFile(src,spoken)
    await run(join(root,'py','Scripts','python.exe'),['-X','utf8','turbo.py','speak',src,dst,preset],opts)
    const wav=await input(dst)
    readWav(wav)
    return tagWav(wav,text,voice)
  })
}

export async function transcribe(source,engine='studio') {
  if(!['studio','bkai'].includes(engine))throw Error('Chọn studio hoặc bkai')
  return job(async dir=>{
    const raw=join(dir,'source'),wav=join(dir,'mono.wav'),txt=join(dir,'out.txt')
    await writeFile(raw,source)
    await run('ffmpeg',['-nostdin','-v','error','-protocol_whitelist','file',
      '-format_whitelist','wav,mp3,flac,ogg,mov,matroska,webm,aac','-i',raw,
      '-map','0:a:0','-t','601','-ac','1','-ar','16000','-c:a','pcm_s16le',wav],
      {windowsHide:true,timeout:120000})
    const audio=await input(wav)
    if(readWav(audio).pcm.length>9600000)throw Error('Tối đa 10 phút')
    let text
    if(engine==='bkai'){
      const res=await fetch('http://127.0.0.1:8080/transcribe',{method:'POST',body:audio,
        headers:{'Content-Type':'audio/wav'},redirect:'error',signal:AbortSignal.timeout(300000)})
      if(!res.ok)throw Error('BKAI HTTP '+res.status)
      text=(await res.json()).text
    }else{
      if(!root)throw Error('Cần đặt FFBILA_STUDIO')
      await run(join(root,'voice-core.exe'),['stt',wav,txt],opts)
      text=utf8.decode(await input(txt,1<<20)).trim()
    }
    if(typeof text!=='string'||!text.trim())throw Error('Không nhận được lời nói')
    return text
  })
}

export async function capture(source,engine='studio') {
  const tagged=readTag(source)
  if(tagged)return {text:tagged.meta.text,mode:'metadata',archive:pack(source,tagged.meta.text,'metadata')}
  const text=await transcribe(source,engine)
  return {text,mode:engine,archive:pack(source,text,engine)}
}
