import { createRoom } from './room.js'

// Примерные ставки с монтажом, в рублях. Материалы и работы считаются один раз.
const finishes = {
  matte: ['Матовый',800],
  floating: ['Парящий',1100],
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
const storageKey = 'potolki-basket-v1'
let items = []
let editing = null
let current
const rows = {}
const empty = () => ({finish:'matte',area:20,cornice:0,led:0,pendant:0,spot:0,layout:{pendant:[],spot:[]}})
function node(tag,text,cls) {
  const el=document.createElement(tag)
  el.textContent=text
  if(cls)el.className=cls
  return el
}
for(const [id,[name]] of Object.entries(finishes)) finish.add(new Option(name,id))
for(const [key,[label,unit]] of Object.entries(fields)){
  const row = node('label','','quantity')
  const description = node('span',label)
  const rate = node('small','')
  description.append(rate)
  const measure = node('span','','measure')
  const input = document.createElement('input')
  input.inputMode = unit === 'шт.' ? 'numeric':'decimal'
  input.name = key
  input.placeholder = '0'
  input.autocomplete='off'
  input.setAttribute('aria-label',label+', '+unit)
  input.onfocus=()=>input.select()
  input.onblur=()=>{
    if(input.getAttribute('aria-invalid') !== 'true') input.value=current[key]?number(current[key]):''
  }
  measure.append(input,node('b',unit))
  row.append(description,measure)
  $('#quantities').append(row)
  rows[key]={input,rate}
}
function lines(config){
  return Object.entries(fields).filter(([k])=>config[k]>0).map(([k,[name,unit,price]])=>{
    const rate = k==='area'?finishes[config.finish][1]:price
    const sum = Math.round(rate*config[k]*100)/100
    return {text:(k==='area'?'Полотно с монтажом':name)+' '+number(config[k])+' '+unit+' × '+money(rate),sum}
  })
}
const total = config => lines(config).reduce((s,l)=>s+l.sum,0)
const grandTotal = ()=>items.reduce((s,c)=>s+total(c),0)
function validate(key,raw){
  const n=Number(raw)
  if (key==='spot'||key==='pendant') {
    const max=key==='spot'?64:8
    if(!/^\d*$/.test(raw)||n>max) return fields[key][0]+' от 0 до '+max+' шт.'
  }else if(!/^\d+(\.\d{0,2})?$/.test(raw||'0') || n>9999 || (key==='area' && !n)){
    return key==='area'?'Укажите площадь от 0,01 до 9999 м²':'Укажите длину от 0 до 9999 м'
  }
  return ''
}
function refresh(){
  current.finish=finish.value
  let error=''
  for(const [key,{input,rate}] of Object.entries(rows)){
    const raw=input.value.trim().replace(',','.')
    const issue=validate(key,raw)
    input.setAttribute('aria-invalid',Boolean(issue))
    error ||= issue
    const price=key==='area'?finishes[finish.value][1]:fields[key][2]
    rate.textContent=money(price)+' / '+fields[key][1]
    if(!issue)current[key]=Number(raw)
  }
  $('#estimate-note').textContent=error||'Примерно с монтажом'
  $('#amount').textContent=error?'':money(total(current))
  $('#add').disabled=!!error
  room.set(current)
}
function load(config,id=null){
  current=structuredClone(config)
  editing=id
  finish.value=current.finish
  for(const [key,{input}] of Object.entries(rows))input.value=current[key]?number(current[key]):''
  $('#add').textContent=id===null?'В корзину':'Сохранить'
  refresh()
}
form.addEventListener('input',refresh)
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
$('#save-estimate').onclick=()=>{
  const text=['Натяжные потолки. Предварительная смета с монтажом','',
    ...items.flatMap((c,i)=>['Комната '+(i+1)+'. '+finishes[c.finish][0],
      ...lines(c).map(l=>l.text+' = '+money(l.sum)), 'За комнату '+money(total(c)), '']),
    'Итого '+money(grandTotal()),'Цены ориентировочные.'].join('\n')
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
  && Object.keys(fields).every(k=>Number.isFinite(c[k])&&!validate(k,String(c[k])))
  && ['spot','pendant'].every(k=>Array.isArray(c.layout?.[k])&&c.layout[k].length===c[k]&&
     c.layout[k].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=0&&p.x<=1&&p.z>=0&&p.z<=1)))
}catch{}
load(empty())
updateCart()
