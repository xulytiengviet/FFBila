// SPDX-License-Identifier: Apache-2.0
import {writeFile} from 'node:fs/promises'
import {project} from './core.mjs'
import {recognize,synthesize} from './voice.mjs'
const [op,a,b,c,...rest]=process.argv.slice(2)
try {
  if (op==='encode' && a) console.log(JSON.stringify(project(process.argv.slice(3).join(' '))))
  else if (op==='stt' && a) console.log(JSON.stringify(await recognize(a)))
  else if (op==='tts' && c && rest.length) {
    const {wav}=await synthesize(rest.join(' '),{engine:a,voice:b==='-'?undefined:b})
    await writeFile(c,wav,{flag:'wx'})
    console.log('Giọng do AI tạo • '+c)
  } else throw Error('node cli.mjs encode "văn bản" | stt file | tts cit|backbone voice output.wav "văn bản"')
} catch(e) {
  console.error(e.message, e.cause?.message??'')
  process.exitCode=1
}
