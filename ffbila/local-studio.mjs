// SPDX-License-Identifier: Apache-2.0
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {execFile} from 'node:child_process'
import {project} from './core.mjs'
import {pack,openPackage,readTag,limit} from './archive.mjs'
import {speak,capture} from './local.mjs'
const html=await readFile(new URL('studio.html',import.meta.url))
const utf8=new TextDecoder('utf8',{fatal:true,ignoreBOM:true})
let origin,busy=false
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; media-src blob:; frame-ancestors 'none'; base-uri 'none'")
  if('http://'+req.headers.host!==origin)return res.writeHead(403).end()
  if(req.method==='GET'&&req.url==='/')return res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(html)
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-bila']!=='1')
    return res.writeHead(403).end()
  if(busy)return res.writeHead(409).end('Đang xử lý một phiên khác')
  busy=true
  try{
    let size=0
    const chunks=[]
    for await(const part of req){
      if((size+=part.length)>limit+4194344)throw Error('Tệp quá lớn')
      chunks.push(part)
    }
    const data=Buffer.concat(chunks)
    let out
    switch(req.url){
      case '/nam':case '/nu':out=await speak(utf8.decode(data),req.url.slice(1));break
      case '/studio':case '/bkai':
        if(data.length>limit)throw Error('Giới hạn bản thu 64 MiB')
        out=(await capture(data,req.url.slice(1))).archive;break
      case '/pack':out=pack(data,utf8.decode(data),'text');break
      case '/restore':out=openPackage(data).source;break
      case '/inspect':{
        const {meta}=readTag(data)??openPackage(data)
        const {weights}=project(meta.text)
        out=JSON.stringify({...meta,trits:weights.slice(0,90),count:weights.length})
        break
      }
      default:throw Error('Tác vụ không hợp lệ')
    }
    res.end(out)
  }catch(e){res.writeHead(400).end(e.message)}
  finally{busy=false}
})
server.listen(0,'127.0.0.1',()=>{
  origin='http://127.0.0.1:'+server.address().port
  console.log(origin+'  •  Ctrl+C để đóng')
  if(process.platform==='win32')execFile('explorer.exe',[origin],()=>{})
})
