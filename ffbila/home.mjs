import {project} from './sdk.mjs'
const $=id=>document.getElementById(id)
const tones=['ngang','sắc','huyền','hỏi','ngã','nặng']
const buttons=[...document.querySelectorAll('.tones button')]
function shape(parent,name,attrs){
  const el=document.createElementNS('http://www.w3.org/2000/svg',name)
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
  $(parent).append(el)
  return el
}
const marks=Array.from({length:108},(_,i)=>shape('cells','path',{
  d:'M260 8v'+(i%9===0?13:7),transform:'rotate('+i*360/108+' 260 125)','stroke-width':2.5
}))
function select(index){
  const text=buttons[index].textContent
  const {cvnss,digits,ring}=project(text)
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  $('syllable').textContent=text
  $('tone').textContent='Thanh '+tones[index]
  $('encoded').textContent=cvnss
  $('base').textContent=digits
  $('indices').textContent=ring.join(' ')
  marks.forEach((el,i)=>el.setAttribute('stroke',ring.includes(i)?'#ffda77':'#699bef'))
  $('ribbon').replaceChildren()
  for(let j=0;j<40;j++){
    let d=''
    for(let x=0;x<=520;x+=2){
      const t=x/520,phase=j/39
      const y=125+(75*Math.sin(t*16+phase*3+index*.65)+36*Math.cos(t*24-phase*4))*Math.sin(t*Math.PI)**.7
      d+=(x?'L':'M')+x+' '+y.toFixed(1)
    }
    shape('ribbon','path',{d,opacity:.64,'stroke-width':.95})
  }
}
buttons.forEach((b,i)=>b.onclick=()=>select(i))
select(1)
const commands=$('code').textContent
$('example').onclick=()=>{
  const js=$('lang').textContent==='TERMINAL'
  $('code').textContent=js?`import { analyze } from './sdk.mjs'

const p = await analyze('Tôi yêu tiếng Việt')
console.log(p.phones, p.cvnss, p.ring)`:commands
  $('lang').textContent=js?'JAVASCRIPT':'TERMINAL'
  $('example').textContent=js?'← Lệnh cài đặt':'Xem ví dụ JavaScript →'
  $('copy').textContent='Sao chép'
}
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('code').textContent);$('copy').textContent='Đã chép'}
  catch{const range=document.createRange();range.selectNodeContents($('code'));getSelection().removeAllRanges();getSelection().addRange(range);$('copy').textContent='Nhấn Ctrl+C'}
}
