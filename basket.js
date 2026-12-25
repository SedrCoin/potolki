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

const money = x => x.toLocaleString('ru-RU',{maximumFractionDigits:2}) + ' ₽'
const number = x => String(x).replace('.',',')

export const storageKey = 'potolki-basket-v2'
const models={globe:'Люстра с плафонами',petals:'LED-люстра'}
const round = value=>Math.round(value*100)/100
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
const grandTotal = items=>items.reduce((s,c)=>s+total(c),0)

function estimateText(items){
  return ['Натяжные потолки. Предварительная смета с монтажом','',
    ...items.flatMap((c,i)=>['Комната '+(i+1)+'. '+finishes[c.finish][0],
      ...lines(c).map(l=>l.text+' = '+money(l.sum)), 'За комнату '+money(total(c)), '']),
    'Итого '+money(grandTotal(items)),'Цены ориентировочные.'].join('\n')
}

function readBasket(){
  let items=[]
  try{
    const stored=JSON.parse(localStorage.getItem(storageKey))
    if(Array.isArray(stored))items=stored.filter(c=>c && Object.hasOwn(finishes,c.finish)
      && Number.isFinite(c.area)&&c.area>=1&&c.area<=500&&c.width>0&&c.depth>0
      && ['none','window','back','corner','all'].includes(c.lighting)
      && Number.isInteger(c.spot)&&c.spot>=0&&c.spot<=64&&Number.isInteger(c.pendant)&&c.pendant>=0&&c.pendant<=8
      && ['spot','pendant'].every(k=>Array.isArray(c.layout?.[k])&&c.layout[k].length===c[k]&&
        c.layout[k].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=0&&p.x<=1&&p.z>=0&&p.z<=1)))
  }catch{}
  for(const config of items){
    if(!Object.hasOwn(models,config.model))config.model='globe'
    lengths(config)
  }
  return items
}
function updateOrderEstimate(items){
  const summary=document.querySelector('#quote-summary')
  summary.hidden=!items.length
  summary.textContent=items.length?'Смета на '+number(round(items.reduce((sum,c)=>sum+c.area,0)))+' м², '+money(grandTotal(items)):''
  document.querySelector('#order form').dataset.estimate=items.length?estimateText(items):''
}
export {finishes,fields,models,round,money,number,lengths,lines,total,grandTotal,estimateText,readBasket,updateOrderEstimate}
