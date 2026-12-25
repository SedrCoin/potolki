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
toggle.innerHTML=phone+'Рилсы'
toggle.setAttribute('aria-haspopup','dialog')
works.querySelector('h2').after(toggle)
const reelDialog=document.querySelector('#reels')
const closeReels=reelDialog.querySelector('.reel-exit')
const slot=document.createElement('div')
slot.className='rail-slot'
let previousLeft=0, closing=false
const reduce=matchMedia('(prefers-reduced-motion: reduce)')

// Reparent the existing media only while the fullscreen viewer is open.
// The gallery keeps its height, current filter and horizontal position.
function openFeed(source){
  if(reelDialog.open)return
  const rect=source.getBoundingClientRect()
  previousLeft=rail.scrollLeft
  slot.style.height=rail.offsetHeight+'px'
  rail.replaceWith(slot)
  reelDialog.append(rail)
  reelDialog.showModal()
  rail.scrollTo({top:0,left:0,behavior:'instant'})
  works.dispatchEvent(new Event('gallerylayout'))
  if(reduce.matches)return
  const inset=[rect.top,innerWidth-rect.right,innerHeight-rect.bottom,rect.left].map(x=>Math.max(0,x)+'px').join(' ')
  reelDialog.animate([
    {clipPath:'inset('+inset+' round 36px)'},
    {clipPath:'inset(0px 0px 0px 0px round 0px)'}
  ],{duration:480,easing:'cubic-bezier(.22,.75,.19,1)'})
  rail.animate([{transform:'scale(1.05)'},{transform:'scale(1)'}],{duration:540,easing:'ease-out'})
}
function dismiss(){
  if(!reelDialog.open||closing)return
  if(reduce.matches)return reelDialog.close()
  closing=true
  reelDialog.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(3%) scale(.97)'}],
    {duration:185,easing:'ease-in'}).finished.then(()=>reelDialog.close())
}
closeReels.onclick=dismiss
reelDialog.oncancel=e=>{e.preventDefault();dismiss()}
reelDialog.onclose=()=>{
  closing=false
  slot.replaceWith(rail)
  rail.scrollTo({left:previousLeft,top:0,behavior:'instant'})
  works.dispatchEvent(new Event('gallerylayout'))
}
items.forEach(item=>{
  const bar=item.querySelector('figcaption')
  const frame=item.querySelector('.frame')
  if(!item.querySelector('video')){
    const whole=document.createElement('button')
    whole.className='reel-fit'
    whole.textContent='Целиком'
    whole.onclick=()=>{whole.textContent=item.classList.toggle('whole')?'На экран':'Целиком'}
    bar.append(whole)
  }
  frame.addEventListener('click',e=>{
    if(!reelDialog.open)return
    e.stopImmediatePropagation()
    bar.querySelector('button').click()
  },true)
})
preview.addEventListener('click',e=>{
  if(!mobile.matches || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return
  e.preventDefault()
  openFeed(preview)
})
toggle.onclick=()=>openFeed(toggle)
