// SPDX-License-Identifier: Apache-2.0
import {createHash,randomUUID} from 'node:crypto'
import {project,unpack,cell} from './core.mjs'

const hash = b => createHash('sha256').update(b).digest('hex')
const utf8 = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true})
const check = ok => { if (!ok) throw Error('Gói BILA hỏng hoặc không tương thích') }
export const limit = 64 * 1024 ** 2
const alphabet = '0123456789ABCDEFGHIJKLMNOPQ'

export function decodeDigits(digits) {
  check(typeof digits==='string' && digits.length<=1048576)
  return unpack(Array.from(digits,(d,i)=>cell(alphabet.indexOf(d),i%2)))
}
export function decodeTrits(weights) {
  check(Array.isArray(weights) && weights.length<=3145728 && weights.length%3===0 &&
    weights.every(t=>[-1,0,1].includes(t)))
  let digits=''
  for(let i=0;i<weights.length;i+=3)
    digits+=alphabet[13+9*weights[i]+3*weights[i+1]+weights[i+2]]
  return decodeDigits(digits)
}

// A record always binds one source and one exact string. No content-based deduplication.
function describe(audio,text,engine,voice,id=randomUUID()) {
  check(Buffer.isBuffer(audio) && audio.length>0 && audio.length<=limit)
  check(['studio','bkai','turbo','text','metadata'].includes(engine))
  check(engine==='turbo'?['nam','nu'].includes(voice):voice===null)
  check(typeof id==='string' && /^[a-f0-9-]{36}$/.test(id))
  const {codec,profile,cvnss,digits}=project(text)
  check(engine!=='text'||audio.equals(Buffer.from(text)))
  return {format:'BILA1',id,engine,voice,sha256:hash(audio),text,codec,profile,cvnss,digits}
}
function header(meta) {
  const body=Buffer.from(JSON.stringify(meta))
  const prefix=Buffer.alloc(8)
  prefix.write('BIL1')
  prefix.writeUInt32LE(body.length,4)
  return Buffer.concat([prefix,body,Buffer.from(hash(body),'hex')])
}
export function pack(source,text,engine,voice=null) {
  return Buffer.concat([header(describe(source,text,engine,voice)),source])
}
function parse(bytes) {
  check(bytes.length>=40 && bytes.toString('latin1',0,4)==='BIL1')
  const n=bytes.readUInt32LE(4)
  check(n<=4*1024**2 && n+40<=bytes.length)
  const data=bytes.subarray(8,8+n)
  check(hash(data)===bytes.toString('hex',8+n,40+n))
  return {meta:JSON.parse(utf8.decode(data)),source:bytes.subarray(40+n)}
}
function verify({meta,source}) {
  check(JSON.stringify(meta)===JSON.stringify(describe(source,meta.text,meta.engine,meta.voice,meta.id)))
  return {meta,source}
}
export function openPackage(bytes) { return verify(parse(bytes)) }

// Store a BILA header as a RIFF ancillary chunk. Hash covers the pre-tag WAV.
export function tagWav(wav,text,voice) {
  const source=Buffer.from(wav)
  check(source.length>=44 && source.length%2===0 && source.readUInt32LE(4)===source.length-8)
  check(readTag(source)===null)
  const body=header(describe(source,text,'turbo',voice))
  const chunk=Buffer.alloc(8)
  chunk.write('bila')
  chunk.writeUInt32LE(body.length,4)
  const out=Buffer.concat([source,chunk,body,Buffer.alloc(body.length%2)])
  check(out.length<=limit)
  out.writeUInt32LE(out.length-8,4)
  return out
}
export function readTag(bytes) {
  if(bytes.toString('latin1',0,4)!=='RIFF'||bytes.toString('latin1',8,12)!=='WAVE')return null
  for(let i=12;i+8<=bytes.length;){
    const n=bytes.readUInt32LE(i+4),next=i+8+n+n%2
    if(bytes.toString('latin1',i,i+4)==='bila'){
      check(next===bytes.length && bytes.readUInt32LE(4)===next-8)
      if(n%2)check(bytes[next-1]===0)
      const {meta,source:extra}=parse(bytes.subarray(i+8,i+8+n))
      check(!extra.length && meta.engine==='turbo')
      const source=Buffer.from(bytes.subarray(0,i))
      source.writeUInt32LE(i-8,4)
      return verify({meta,source})
    }
    i=next
  }
  return null
}
