// SPDX-License-Identifier: Apache-2.0
// Requires installed models. Transcribe the PCM before tagging to avoid a metadata shortcut.
import assert from 'node:assert/strict'
import {writeFile,mkdtemp} from 'node:fs/promises'
import {resolve} from 'node:path'
import {speak,voices,transcribe} from './local.mjs'
import {readTag,openPackage,pack} from './archive.mjs'
const engine=process.argv[2]||'studio'
const text='Xin chào Việt Nam! Tôi đang ở Bến Tre. Má, mà, mả, mã, mạ.'
const directory=await mkdtemp(resolve('bila-check-'))
console.log(directory,await voices())
const hashes=new Set()
for(const v of ['nam','nu']){
  const wav=await speak(text,v)
  const {meta,source}=readTag(wav)
  assert.equal(meta.text,text)
  hashes.add(meta.sha256)
  await writeFile(resolve(directory,v+'.wav'),wav)
  const actual=await transcribe(source,engine)
  const session=pack(source,actual,engine)
  assert.deepEqual(openPackage(session).source,source)
  await writeFile(resolve(directory,v+'.bila'),session)
  console.log({v,text,actual,exact:actual===text})
}
assert.equal(hashes.size,2,'Hai giọng cho cùng một WAV')
