import { readBasket, updateOrderEstimate } from './basket.js?v=ca64c38d2b'

const $ = s => document.querySelector(s)
const all = s => [...document.querySelectorAll(s)]
const basketLink = $('[data-basket-link]')
if (basketLink) {
  function syncBasketLink() {
    const items = readBasket()
    basketLink.hidden = !items.length
    basketLink.querySelector('span').textContent = '(' + items.length + ')'
    $('header [data-order]').hidden = !!items.length
    updateOrderEstimate(items)
  }
  window.addEventListener('pageshow', syncBasketLink)
  window.addEventListener('storage', syncBasketLink)
  syncBasketLink()
}

const form = $('#order form')
const order = $('#order')
const statusText = order.querySelector('[role=status]')
all('[data-order]').forEach(button => button.onclick = () => {
  if (!form.querySelector('button').disabled) {
    statusText.textContent = ''
    form.hidden = false
  }
  order.showModal()
})
all('.close').forEach(button => button.onclick = () => button.closest('dialog').close())
order.onclick = e => {
  const box = order.getBoundingClientRect()
  if (e.target === order && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) order.close()
}
form.onsubmit = async e => {
  e.preventDefault()
  const data = Object.fromEntries(new FormData(form))
  if (!/^[78]?\d{10}$/.test(data.phone.replace(/[ ()+-]/g,''))) {
    statusText.textContent = 'Проверьте номер телефона'
    return
  }
  const btn = form.querySelector('button')
  if(form.hasAttribute('data-demo')){
    const lines=['Заявка на замер',data.name,data.phone,data.area,'',form.dataset.estimate]
    const file=new Blob(['\uFEFF',lines.join('\n')],{type:'text/plain;charset=utf-8'})
    const link=document.createElement('a')
    link.href=URL.createObjectURL(file)
    link.download='Заявка на замер.txt'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
    statusText.textContent='Заявка подготовлена для скачивания. Данные не отправлялись.'
    return
  }
  data.estimate=form.dataset.estimate
  btn.disabled = true
  statusText.textContent = 'Отправляем…'
  try {
    const result = await fetch('/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
    if (result.status !== 201) throw Error()
    form.reset()
    form.hidden = true
    statusText.textContent = 'Заявка принята. Спасибо!'
  } catch {
    statusText.textContent = 'Не удалось отправить. Попробуйте ещё раз.'
  } finally { btn.disabled = false }
}
