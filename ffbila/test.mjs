// SPDX-License-Identifier: Apache-2.0
import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {project,cell,unpack,speechText,dotIR} from './core.mjs'
import {recognize,synthesize} from './voice.mjs'

test('CRT and invalid streams',()=>{
  for(let i=0;i<108;i++) assert.equal(cell(i%27,i%4),i)
  for(const a of [[0],[0,0],[108,1],[cell(10,0),1],[cell(9,0),cell(12,1)]])
    assert.throws(()=>unpack(a))
})
test('Vietnamese, six tones, fallback and CIR',()=>{
  assert.equal(project('Việt').digits,'353O3J3L')
  assert.equal(new Set('ma mà má mả mã mạ'.split(' ').map(s=>project(s).digits)).size,6)
  for(const s of ['Việt Nam'.normalize('NFD'),'Đường về Bến Tre!','Vidf','🇻🇳 2026','']){
    const p=project(s)
    assert.equal(unpack(p.ring),p.cvnss)
    assert.equal(speechText(p),s.normalize('NFC'))
    assert.equal(dotIR(p,p.weights).weights.length,p.digits.length*3)
  }
  assert.equal(project('Vidf').reversible,false)
})
const wav=execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=duration=1','-ac','2','-f','wav','pipe:1'])
test('CIT and Backbone HTTP contracts with fixture audio',async t=>{
  const calls=[]
  const srv=createServer(async (req,res)=>{
    let body=''
    for await(const data of req)body+=data
    calls.push([req.url,JSON.parse(body)])
    res.end(wav)
  })
  srv.listen(0,'127.0.0.1')
  t.after(()=>srv.close())
  await once(srv,'listening')
  const port=srv.address().port
  for(const engine of ['cit','backbone']){
    const result=await synthesize(project('Việt'),{engine,port,voice:'A',key:''})
    assert.deepEqual(result.wav,wav)
  }
  assert.deepEqual(calls,[['/api/tts/generate',{text:'Việt',voice_id:'A'}],['/v1/tts',{text:'Việt',voice:'A'}]])
  await assert.rejects(synthesize('a'.repeat(241),{engine:'backbone'}))
})
test('FFmpeg to fixture recognizer, 16000 floats per second',{skip:process.platform==='win32'},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'bila-'))
  t.after(()=>rmSync(dir,{recursive:true}))
  const bridge=join(dir,'bridge'),path=join(dir,'giọng thử.wav')
  writeFileSync(path,wav)
  writeFileSync(bridge,`#!/usr/bin/env node
let n=0
process.stdin.on('data',b=>n+=b.length).on('end',()=>{
 if(n!==64000)process.exit(1)
 console.log(JSON.stringify([{text:'Việt',start:0,end:1}]))
})`,{mode:0o700})
  const p=await recognize(path,{asr:'fixture',vad:'fixture',bridge})
  assert.equal(p.cvnss,'Vidf')
  assert.equal(p.words[0].end,1)
})
import {FFBila,analyze,readWav,wav16,segments,backbone} from './sdk.mjs'
test('G2P and unknowns',async()=>{
  const p=await analyze('Tôi yêu tiếng Việt 2026')
  assert.equal(p.phones,'t̪ˈoj ˈiɛw t̪ˈiɛɜŋ vˈiɛ6t̪ 2026')
  assert.ok(p.units.at(-1).unknown)
})
test('stream order and sample assembly',async()=>{
  const sdk=new FFBila({
    generate:p=>[p.units.length],
    acoustic:([n])=>[n/4,-1,1],
    vocoder:frames=>({pcm:Float32Array.from(frames),rate:48000})
  })
  const seq=[]
  const result=await sdk.synthesize('Xin chào! Việt Nam.',{onStage:e=>seq.push(e.name)})
  assert.deepEqual(seq,['frontend','backbone','acoustic','vocoder','pcm','frontend','backbone','acoustic','vocoder','pcm'])
  assert.deepEqual([...readWav(result.wav).pcm],[.75,-1,32767/32768,.75,-1,32767/32768])
})
test('cancellation, invalid PCM, chunking',async()=>{
  assert.throws(()=>wav16(Float32Array.of(NaN),16000))
  assert.throws(()=>readWav(new Uint8Array(60)))
  await assert.rejects(new FFBila({}).synthesize('Xin',{signal:AbortSignal.abort()}),{name:'AbortError'})
  assert.deepEqual([...segments('😀'.repeat(481))].map(x=>[...x].length),[240,240,1])
})
test('session authentication and WAV response',async t=>{
  const old=global.fetch
  t.after(()=>global.fetch=old)
  global.fetch=async (url,opts)=>{
    assert.equal(url,'http://127.0.0.1:8765/v1/tts')
    assert.equal(opts.headers.Authorization,'Bearer sample')
    assert.equal(JSON.parse(opts.body).text,'Việt')
    return new Response(wav16(Float32Array.of(.5),48000))
  }
  assert.equal((await new FFBila(backbone('sample')).synthesize('Việt')).pcm[0],.5)
  await assert.rejects(backbone('').voices(),/token/)
})
