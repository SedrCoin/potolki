import { createRoom } from './room.js?v=10bfdb47f1'

// Примерные ставки с монтажом, в рублях. Материалы и работы считаются один раз.
const finishes = {
  matte: ['Матовый',800],
  floating: ['Парящий с подсветкой',1100],
  lines: ['Световые линии',1350],
  tracks: ['Трековый свет',1500]
}
const fields = {
  area: ['Площадь','м²',0],
  cornice: ['Скрытый карниз','м',1800],
  led: ['Подсветка','м',900],
  pendant: ['Люстры','шт.',1200],
  spot: ['Точечные светильники','шт.',500]
}
const $ = s => document.querySelector(s)
const form = $('#estimate')
const finish = $('#finish')
const cart = $('#cart')
const money = x => x.toLocaleString('ru-RU',{maximumFractionDigits:2}) + ' ₽'
const number = x => String(x).replace('.',',')
const room = createRoom($('#model'))
const studio=$('.studio')
const largeRoom=$('#large-room')
const expand=$('#expand-room')
const panels=[...form.querySelectorAll('[data-panel]')]
function selectPanel(value) {
  $('.configuration').dataset.active=value
  for(const btn of panels)btn.setAttribute('aria-pressed',btn.dataset.panel===value)
}
for(const btn of panels)btn.onclick=()=>selectPanel(btn.dataset.panel)
function expandLabel(text) {
  expand.title=text
  expand.setAttribute('aria-label',text)
}
expand.onclick=()=>{
  if(largeRoom.open){largeRoom.close();return}
  largeRoom.append(studio)
  expandLabel('Свернуть')
  largeRoom.showModal()
  expand.focus({preventScroll:true})
}
largeRoom.onclose=()=>{
  $('.studio-slot').append(studio)
  expandLabel('На весь экран')
  expand.focus({preventScroll:true})
}
const storageKey = 'potolki-basket-v2'
let items = []
let editing = null
let current
const rows = {}
const round = value=>Math.round(value*100)/100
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
const models={globe:'Люстра с плафонами',petals:'LED-люстра'}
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
function lengths(config){
  const {width:w,depth:d}=config
  const metres={none:0,back:w,window:d,corner:w+d,all:2*(w+d)}
  config.cornice=config.rail?d:0
  config.led=config.finish==='floating'?0:round(metres[config.lighting])
}
function lines(config){
  return Object.entries(fields).filter(([k])=>config[k]>0).map(([k,[name,unit,price]])=>{
    const rate = k==='area'?finishes[config.finish][1]:price
    const sum = Math.round(rate*config[k]*100)/100
    const label=k==='area'?'Полотно с монтажом':k==='pendant'?models[config.model]:name
    return {text:label+' '+number(config[k])+' '+unit+' × '+money(rate),sum}
  })
}
const total = config => lines(config).reduce((s,l)=>s+l.sum,0)
const grandTotal = ()=>items.reduce((s,c)=>s+total(c),0)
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
  $('#add').disabled=!valid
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
  $('#add').textContent=id===null?'В корзину':'Сохранить'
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
$('#dimensions').onclick=()=>{
  sizes.elements.width.value=number(current.width)
  sizes.elements.depth.value=number(current.depth)
  $('#size-error').textContent=''
  dims.showModal()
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
  if($('#add').disabled)return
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
  $('header [data-order]').hidden=!!items.length
  const summary=$('#quote-summary')
  summary.hidden=!items.length
  summary.textContent=items.length?'Смета на '+number(round(items.reduce((sum,c)=>sum+c.area,0)))+' м², '+money(grandTotal()):''
  $('#order form').dataset.estimate=items.length?estimateText():''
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
    edit.onclick=()=>{load(config,i); cart.close(); $('#area').scrollIntoView()}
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
  $('#cart-total').textContent=money(grandTotal())
  if(!cart.open)cart.showModal()
}
document.querySelectorAll('[data-cart]').forEach(btn=>btn.onclick=showCart)
$('#another').onclick=()=>{load(empty());cart.close();$('#area').scrollIntoView()}
function estimateText(){
  return ['Натяжные потолки. Предварительная смета с монтажом','',
    ...items.flatMap((c,i)=>['Комната '+(i+1)+'. '+finishes[c.finish][0],
      ...lines(c).map(l=>l.text+' = '+money(l.sum)), 'За комнату '+money(total(c)), '']),
    'Итого '+money(grandTotal()),'Цены ориентировочные.'].join('\n')
}
$('#save-estimate').onclick=()=>{
  const text=estimateText()
  const link=document.createElement('a')
  link.download='Смета потолков.txt'
  link.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
document.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>room.view(btn.dataset.view))
try{
 const stored=JSON.parse(localStorage.getItem(storageKey))
 if(Array.isArray(stored))items=stored.filter(c=>c && Object.hasOwn(finishes,c.finish)
  && Number.isFinite(c.area)&&c.area>=1&&c.area<=500&&c.width>0&&c.depth>0
  && ['none','window','back','corner','all'].includes(c.lighting)
  && Number.isInteger(c.spot)&&c.spot>=0&&c.spot<=64&&Number.isInteger(c.pendant)&&c.pendant>=0&&c.pendant<=8
  && ['spot','pendant'].every(k=>Array.isArray(c.layout?.[k])&&c.layout[k].length===c[k]&&
     c.layout[k].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=0&&p.x<=1&&p.z>=0&&p.z<=1)))
}catch{}
items.forEach(c=>{
  if(!Object.hasOwn(models,c.model))c.model='globe'
  lengths(c)
})
load(empty())
updateCart()
