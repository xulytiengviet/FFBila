// SPDX-License-Identifier: Apache-2.0
import {writeFile} from 'node:fs/promises'
import {FFBila,backbone,cit,analyze} from './sdk.mjs'
const [op,a,b,c,...rest]=process.argv.slice(2)
try {
  if (op==='encode' && a) console.log(JSON.stringify(await analyze(process.argv.slice(3).join(' '))))
  else if (op==='stt' && a) console.log(JSON.stringify(await new FFBila().recognize(a)))
  else if (op==='tts' && c && rest.length) {
    if(!['cit','backbone'].includes(a))throw Error('Chọn cit hoặc backbone')
    const sdk=new FFBila(a==='cit'?cit():backbone(process.env.BACKBONE_WEB_TOKEN))
    const {wav}=await sdk.synthesize(rest.join(' '),{voice:b==='-'?undefined:b})
    await writeFile(c,wav,{flag:'wx'})
    console.log('Giọng do AI tạo • '+c)
  } else throw Error('node cli.mjs encode "văn bản" | stt file | tts cit|backbone voice output.wav "văn bản"')
} catch(e) {
  console.error(e.message, e.cause?.message??'')
  process.exitCode=1
}
