// SPDX-License-Identifier: Apache-2.0
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {project,wav16} from './sdk.mjs'
import {pack,openPackage,readTag,tagWav,decodeTrits,decodeDigits} from './archive.mjs'
import {capture,speak} from './local.mjs'

const text='\uFEFF  Xin chào Việt Nam!\r\nLý lí hòa hoà Vidf 🎧  '.normalize('NFD')
const wav=Buffer.from(wav16(Float32Array.from({length:1600},(_,i)=>.1*Math.sin(i/5)),16000))
test('exact UTF-8, even when normalized or ambiguous',()=>{
  for(const t of [text,'Vidf','tôi muốn chuyển tiền','ma má mà mả mã mạ','𠀀 🇻🇳','a\0b']){
    const src=Buffer.from(t)
    const {meta,source}=openPackage(pack(src,t,'text'))
    assert.equal(meta.text,t)
    assert.deepEqual(source,src)
    assert.equal(decodeDigits(meta.digits),meta.cvnss)
    assert.equal(decodeTrits(project(t).weights),meta.cvnss)
  }
  assert.throws(()=>decodeDigits('QQ'))
  assert.throws(()=>decodeTrits([1,1,2]))
})
test('same transcript, independent records and exact recordings',()=>{
  const second=Buffer.from(wav)
  second[44]^=1
  const a=openPackage(pack(wav,text,'studio')),b=openPackage(pack(second,text,'studio'))
  assert.notEqual(a.meta.id,b.meta.id)
  assert.notEqual(a.meta.sha256,b.meta.sha256)
  assert.deepEqual(b.source,second)
  assert.deepEqual(a.source,wav)
})
test('both voice labels, metadata extraction and unchanged decoded PCM',async()=>{
  const decode=b=>execFileSync('ffmpeg',['-v','error','-i','pipe:0','-f','s16le','pipe:1'],{input:b})
  for(const v of ['nam','nu']){
    const out=tagWav(wav,text,v)
    const {meta,source}=readTag(out)
    assert.equal(meta.voice,v)
    assert.equal(meta.text,text)
    assert.deepEqual(source,wav)
    assert.deepEqual(decode(out),decode(wav))
    const result=await capture(out)
    assert.equal(result.mode,'metadata')
    assert.deepEqual(openPackage(result.archive).source,out)
  }
  assert.throws(()=>tagWav(wav,text,'other'))
  await assert.rejects(speak(text,'other'))
})
test('corrupt payloads rejected',()=>{
  for(const [data,read] of [[pack(wav,text,'bkai'),openPackage],[tagWav(wav,text,'nu'),readTag]]){
    for(const pos of [44,data.length-2]){
      const bad=Buffer.from(data)
      bad[pos]^=1
      assert.throws(()=>read(bad))
    }
    assert.throws(()=>read(data.subarray(0,-1)))
  }
})
test('BKAI local HTTP contract with FFmpeg resampling and fixture response',async t=>{
  const original=global.fetch
  t.after(()=>global.fetch=original)
  global.fetch=async(url,options)=>{
    assert.equal(url,'http://127.0.0.1:8080/transcribe')
    assert.equal(options.redirect,'error')
    assert.equal(options.body.readUInt32LE(24),16000)
    return Response.json({text:'xin chào'})
  }
  const src=Buffer.from(wav16(new Float32Array(5000),44100))
  const r=await capture(src,'bkai')
  assert.equal(r.text,'xin chào')
  assert.deepEqual(openPackage(r.archive).source,src)
})
test('CLI round trip without model, including BOM, refuses overwrite',()=>{
  const cwd=mkdtempSync(join(tmpdir(),'bila-cli-'))
  const cli=(...args)=>execFileSync(process.execPath,[fileURLToPath(new URL('bila.mjs',import.meta.url)),...args],{cwd,stdio:'pipe'})
  try{
    writeFileSync(join(cwd,'a.txt'),text)
    cli('pack','a.txt','a.bila')
    cli('verify','a.bila')
    cli('restore','a.bila','b.txt')
    assert.equal(readFileSync(join(cwd,'b.txt'),'utf8'),text)
    assert.throws(()=>cli('restore','a.bila','b.txt'))
    writeFileSync(join(cwd,'a.wav'),tagWav(wav,text,'nu'))
    cli('stt','a.wav','session.bila')
    cli('text','session.bila','c.txt')
    assert.equal(readFileSync(join(cwd,'c.txt'),'utf8'),text)
  }finally{rmSync(cwd,{recursive:true,force:true})}
})
import {spawn} from 'node:child_process'
import {once} from 'node:events'
test('loopback Studio rejects foreign requests, restores TXT exactly',async t=>{
  const server=spawn(process.execPath,[fileURLToPath(new URL('local-studio.mjs',import.meta.url))])
  t.after(()=>server.kill())
  const [line]=await once(server.stdout,'data')
  const origin=line.toString().split(' ')[0]
  const html=await (await fetch(origin)).text()
  assert.match(html,/Giọng nữ/)
  new Function(html.split('<script>')[1].split('</script>')[0])
  const post=(route,body,from=origin)=>fetch(origin+'/'+route,{method:'POST',headers:{origin:from,'x-bila':'1'},body})
  assert.equal((await post('pack',text,'https://example.org')).status,403)
  const data=await (await post('pack',text)).arrayBuffer()
  assert.equal((await (await post('inspect',data)).json()).text,text)
  assert.deepEqual(Buffer.from(await (await post('restore',data)).arrayBuffer()),Buffer.from(text))
})
