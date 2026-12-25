import { createRoom } from './room.js?v=ca64c38d2b'
import './order.js?v=ca64c38d2b'
import { finishes, fields, models, round, money, number, storageKey, lengths, lines, total, grandTotal, estimateText, readBasket, updateOrderEstimate } from './basket.js?v=ca64c38d2b'

const $ = s => document.querySelector(s)
const form = $('#estimate')
const finish = $('#finish')
const cart = $('#cart')
const room = createRoom($('#model'))
const settings=$('#settings')
const panels=[...form.querySelectorAll('[data-panel]')]
const add=$('#add')
function selectPanel(value) {
  $('.room-options').hidden=value!=='room'
  $('.light-options').hidden=value!=='light'
  for(const btn of panels)btn.setAttribute('aria-pressed',btn.dataset.panel===value)
}
for(const btn of panels)btn.onclick=()=>selectPanel(btn.dataset.panel)
document.querySelectorAll('[data-settings]').forEach(button=>{
  button.onclick=()=>{
    selectPanel(button.dataset.settings)
    settings.showModal()
  }
})
$('[data-done]').onclick=()=>settings.close()

let items = readBasket()
let editing = null
let current
const rows = {}
const parse = str => {
  const clean=str.trim().replace(',','.')
  return /^\d+(\.\d{0,2})?$/.test(clean)?Number(clean):NaN
}
const area=form.elements.area
const light=form.elements.led
const cornice=$('#cornice')
const dims=$('#size')
const sizes=$('#size-form')
const autoSize = m2 => {
  const width=round(Math.sqrt(m2/.8))
  return {width,depth:round(m2/width)}
}
const empty = () => ({finish:'matte',area:20,...autoSize(20),rail:false,lighting:'none',cornice:0,led:0,pendant:0,model:'globe',spot:0,layout:{pendant:[],spot:[]}})
const maxPendants=area=>Math.min(8,Math.ceil(area/20))
const model=document.createElement('select')
model.setAttribute('aria-label','Вид люстры')
for(const [value,title] of Object.entries(models))model.add(new Option(title,value))
model.onchange=()=>{
  current.model=model.value
  current.pendant=Math.max(1,current.pendant)
  refresh()
}
function node(tag,text,cls) {
  const el=document.createElement(tag)
  el.textContent=text
  if(cls)el.className=cls
  return el
}
for(const [id,[name,price]] of Object.entries(finishes)) finish.add(new Option(name,id))
for(const key of ['pendant','spot']){
  const [name,unit,price]=fields[key]
  const row=node('div','','quantity')
  const description=node('span',key==='pendant'?'':name)
  if(key==='pendant')description.append(model)
  description.append(node('small',money(price)+' / '+unit))
  const stepper=node('div','','stepper')
  const count=node('output','0')
  const buttons=[-1,1].map(delta=>{
    const button=node('button',delta===1?'+':'−')
    button.type='button'
    button.setAttribute('aria-label',(delta===1?'Добавить ':'Убрать ')+(key==='spot'?'светильник':'люстру'))
    button.onclick=()=>{
      current[key]+=delta
      refresh()
    }
    return button
  })
  stepper.append(buttons[0],count,buttons[1])
  row.append(description,stepper)
  $('#quantities').append(row)
  rows[key]={buttons,count,note:description.querySelector('small')}
}
function refresh(){
  current.finish=finish.value
  current.lighting=light.value
  lengths(current)
  const {width,depth}=current
  $('#dimensions').textContent=number(width)+' × '+number(depth)+' м'
  const price=(n,key)=>number(n)+' м, '+money(n*fields[key][2])
  cornice.textContent=current.rail?'Убрать':'Добавить'
  cornice.setAttribute('aria-pressed',current.rail)
  $('#rail-price').textContent='У окна, '+price(depth,'cornice')
  const included=current.finish==='floating'
  light.disabled=included
  light.closest('label').hidden=included
  $('#included-light').hidden=!included
  $('#led-price').textContent=current.led?price(current.led,'led'):money(fields.led[2])+' / м'
  const limit=maxPendants(current.area)
  current.pendant=Math.min(limit,current.pendant)
  rows.pendant.note.textContent=(limit===1?'Советуем 1 шт. за ':'Советуем до '+limit+' шт. по ')+money(fields.pendant[2])
  for(const [key,{buttons,count}] of Object.entries(rows)){
    count.textContent=current[key]
    buttons[0].disabled=!current[key]
    buttons[1].disabled=current[key]>=(key==='spot'?64:limit)
  }
  const valid=current.area===parse(area.value)
  area.setAttribute('aria-invalid',!valid)
  $('#estimate-note').textContent=valid?'С монтажом, '+money(finishes[current.finish][1])+' / м²':'Площадь от 1 до 500 м²'
  $('#amount').textContent=valid?'≈ '+money(total(current)):''
  add.disabled=!valid
  room.set(current)
}
function load(config,id=null){
  selectPanel('room')
  current=structuredClone(config)
  model.value=current.model
  editing=id
  finish.value=current.finish
  light.value=current.lighting
  area.value=number(current.area)
  add.textContent=id===null?'В корзину':'Сохранить'
  refresh()
}
finish.onchange=light.onchange=refresh
cornice.onclick=()=>{current.rail=!current.rail;refresh()}
area.onfocus=()=>area.select()
area.oninput=()=>{
  const n=parse(area.value)
  if(n>=1&&n<=500&&n!==current.area)Object.assign(current,{area:n},autoSize(n))
  refresh()
}
function showDimensions(){
  sizes.elements.width.value=number(current.width)
  sizes.elements.depth.value=number(current.depth)
  $('#size-error').textContent=''
  dims.showModal()
}
$('#dimensions').onclick=$('[data-size]').onclick=showDimensions
for(const sheet of [settings,dims]){
  let pressedOutside=false
  const outside=event=>{
    const rect=sheet.getBoundingClientRect()
    return event.target===sheet&&(event.clientX<rect.left||event.clientX>rect.right||
      event.clientY<rect.top||event.clientY>rect.bottom)
  }
  sheet.addEventListener('pointerdown',event=>{pressedOutside=outside(event)})
  sheet.addEventListener('click',event=>{
    if(pressedOutside&&outside(event))sheet.close()
    pressedOutside=false
  })

  const grip=sheet.querySelector('.sheet-grab')
  let swipe
  grip.onpointerdown=event=>{
    if(swipe || event.button!==0)return
    grip.setPointerCapture(event.pointerId)
    swipe={id:event.pointerId,startY:event.clientY}
  }
  grip.onpointermove=event=>{
    if(swipe?.id!==event.pointerId)return
    sheet.style.setProperty('--sheet-offset',Math.max(0,event.clientY-swipe.startY)+'px')
  }
  grip.onpointerup=event=>{
    if(swipe?.id===event.pointerId&&event.clientY-swipe.startY>55)sheet.close()
  }
  grip.onlostpointercapture=()=>{
    sheet.style.removeProperty('--sheet-offset')
    swipe=null
  }
}

sizes.onsubmit=e=>{
  e.preventDefault()
  const width=parse(sizes.elements.width.value),depth=parse(sizes.elements.depth.value)
  const value=round(width*depth)
  if(!(width>=.8&&depth>=.8&&width<=30&&depth<=30&&value>=1&&value<=500)){
    $('#size-error').textContent='Стороны от 0,8 до 30 м. Площадь от 1 до 500 м².'
    return
  }
  Object.assign(current,{width,depth,area:value})
  area.value=number(value)
  dims.close()
  refresh()
}
form.onsubmit=e=>{
  e.preventDefault()
  refresh()
  if(settings.open || add.disabled)return
  if(editing===null)items.push(structuredClone(current))
  else items[editing]=structuredClone(current)
  save()
  load(empty())
  showCart()
  cart.scrollTop=cart.scrollHeight
}
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify(items))}catch{}
  updateCart()
}
function updateCart(){
  document.querySelectorAll('[data-cart]').forEach(btn=>{
    btn.hidden=!items.length
    btn.querySelector('span').textContent='('+items.length+')'
  })
  updateOrderEstimate(items)
}
function showCart(){
  const target=$('#rooms')
  target.replaceChildren()
  items.forEach((config,i)=>{
    const el=node('div','','cart-room')
    const title=node('h3',finishes[config.finish][0])
    title.append(node('span',money(total(config))))
    el.append(title)
    for(const entry of lines(config)){
      const row=node('div','','line-item')
      row.append(node('span',entry.text),node('span',money(entry.sum)))
      el.append(row)
    }
    const actions=node('div','','cart-actions')
    const edit=node('button','Изменить')
    const remove=node('button','Удалить')
    edit.onclick=()=>{load(config,i); cart.close(); $('[data-settings=room]').focus({preventScroll:true})}
    remove.onclick=()=>{
      items.splice(i,1)
      if(editing===i)load(empty())
      else if(editing!==null&&editing>i)editing--
      save()
      if(items.length)showCart()
      else cart.close()
    }
    actions.append(edit,remove)
    el.append(actions)
    target.append(el)
  })
  $('#cart-total').textContent=money(grandTotal(items))
  if(!cart.open)cart.showModal()
}
document.querySelectorAll('[data-cart]').forEach(btn=>btn.onclick=showCart)
$('#another').onclick=()=>{load(empty());cart.close();$('[data-settings=room]').focus({preventScroll:true})}
$('#save-estimate').onclick=()=>{
  const text=estimateText(items)
  const link=document.createElement('a')
  link.download='Смета потолков.txt'
  link.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
document.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>room.view(btn.dataset.view))
load(empty())
updateCart()

if(location.hash==='#cart'){
  history.replaceState(null,'',location.pathname+location.search)
  if(items.length)showCart()
}
window.addEventListener('pageshow',event=>{
  if(!event.persisted)return
  items=readBasket()
  updateCart()
  if(cart.open){
    if(items.length)showCart()
    else cart.close()
  }
})
