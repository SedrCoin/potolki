const mobile = matchMedia('(max-width:750px), (pointer:coarse) and (max-width:1024px)')
const works = document.querySelector('#works')
const preview = document.querySelector('.preview')
const rail = works.querySelector('.rail')
const items = [...rail.querySelectorAll('figure')]
const phone = `<svg class="reel-phone" viewBox="0 0 24 30" width="24" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="3.5" y="1.75" width="17" height="26.5" rx="4"/>
  <path d="M12 19V8m-4.25 4.25L12 8l4.25 4.25M10 24h4"/>
</svg>`
preview.insertAdjacentHTML('beforeend',phone)
const toggle = document.createElement('button')
toggle.className='reel-toggle'
toggle.innerHTML=phone
toggle.setAttribute('aria-label','Смотреть работы вертикально')
works.querySelector('h2').after(toggle)

// One set of media for both layouts. The browser handles swipes and momentum.
let dismissed=false
let selected=0
function layout() {
  const reels=mobile.matches && !dismissed
  works.classList.toggle('reel-mode',reels)
  document.documentElement.classList.toggle('has-reels',reels)
  rail.tabIndex=reels?-1:0
  if(reels) {
    works.querySelector('[data-filter=all]').setAttribute('aria-pressed','true')
    works.querySelectorAll('[data-filter]:not([data-filter=all])').forEach(btn=>btn.setAttribute('aria-pressed','false'))
    items.forEach(item=>{item.hidden=false})
    rail.scrollLeft=0
  }
  works.dispatchEvent(new Event('gallerylayout'))
}
function openFeed(index) {
  dismissed=false
  layout()
  items[index].scrollIntoView({block:'start',behavior:'instant'})
}
items.forEach((item,index)=>{
  item.classList.add('reel')
  const bar=item.querySelector('figcaption')
  const frame=item.querySelector('.frame')
  const exit=document.createElement('button')
  exit.className='reel-exit'
  exit.setAttribute('aria-label','Вернуться в галерею')
  exit.textContent='×'
  exit.onclick=()=>{
    dismissed=true
    selected=index
    layout()
    rail.scrollTo({left:item.offsetLeft-items[0].offsetLeft,behavior:'instant'})
    works.scrollIntoView({behavior:'instant'})
    toggle.focus({preventScroll:true})
  }
  item.append(exit)
  if(!item.querySelector('video')){
    const whole=document.createElement('button')
    whole.className='reel-fit'
    whole.textContent='Целиком'
    whole.onclick=()=>{whole.textContent=item.classList.toggle('whole')?'На экран':'Целиком'}
    bar.append(whole)
  }
  frame.addEventListener('click',e=>{
    if(!works.classList.contains('reel-mode'))return
    e.stopImmediatePropagation()
    bar.querySelector('button').click()
  },true)
})
preview.addEventListener('click',e=>{
  if(!mobile.matches || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return
  e.preventDefault()
  openFeed(0)
})
toggle.onclick=()=>openFeed(selected)
mobile.addEventListener('change',layout)
layout()
