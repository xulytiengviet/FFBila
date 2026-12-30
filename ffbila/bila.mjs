// SPDX-License-Identifier: Apache-2.0
import {writeFile} from 'node:fs/promises'
import {project} from './core.mjs'
import {pack,openPackage,readTag,limit} from './archive.mjs'
import {input,speak,capture,voices} from './local.mjs'
const [op,a,b,c]=process.argv.slice(2)
const utf8=new TextDecoder('utf8',{fatal:true,ignoreBOM:true})
const save=(file,data)=>writeFile(file,data,{flag:'wx'})
const usage=`FFBila 0.3 · Node 22+
  voices
  pack text.txt text.bila
  stt input.wav session.bila [studio|bkai]
  tts nam|nu text.txt|session.bila output.wav
  text session.bila|output.wav original.txt
  restore session.bila original.bin
  inspect session.bila|output.wav
  verify session.bila|output.wav`
function record(data) {
  const r=readTag(data)??openPackage(data)
  return r.meta
}
try{
  if(op==='voices') console.log(await voices())
  else if(op==='pack'&&a&&b){
    const raw=await input(a,1<<20)
    await save(b,pack(raw,utf8.decode(raw),'text'))
  }else if(op==='stt'&&a&&b){
    const result=await capture(await input(a),c)
    await save(b,result.archive)
    console.log(JSON.stringify({mode:result.mode,text:result.text}))
  }else if(op==='tts'&&a&&b&&c){
    const data=await input(b,limit+(4<<20)+40)
    const text=/\.bila$/i.test(b)?openPackage(data).meta.text:utf8.decode(data)
    await save(c,await speak(text,a))
    console.log('WAV do AI tạo, có nhúng văn bản gốc')
  }else if(op==='restore'&&a&&b){
    await save(b,openPackage(await input(a,limit+(4<<20)+40)).source)
  }else if(['text','inspect','verify'].includes(op)&&a){
    const meta=record(await input(a,limit+(4<<20)+40))
    if(op==='text'&&b)await save(b,meta.text)
    else if(op==='inspect')console.log(JSON.stringify({...meta,...project(meta.text)}))
    else if(op==='verify')console.log('OK',meta.id,meta.sha256)
    else throw Error(usage)
  }else if(!op||op==='--help')console.log(usage)
  else throw Error(usage)
}catch(err){
  console.error(err.message,err.cause?.message??'')
  process.exitCode=1
}
