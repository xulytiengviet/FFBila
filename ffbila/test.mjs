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
test('browser module with stub controls',async()=>{
  const elements={}
  globalThis.document={getElementById:id=>elements[id]??={value:'Việt'}}
  globalThis.window={}
  const code=readFileSync(new URL('./index.html',import.meta.url),'utf8')
    .split('<script type="module">')[1].split('</script>')[0]
    .replace('./core.mjs',new URL('./core.mjs',import.meta.url).href)
  await import('data:text/javascript,'+encodeURIComponent(code))
  assert.equal(elements.digits.textContent,'353O3J3L')
  elements.mic.onclick()
  assert.match(elements.status.textContent,/chưa hỗ trợ/)
})
