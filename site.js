const $ = s => document.querySelector(s)
const all = s => [...document.querySelectorAll(s)]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const menu = $('#menu')
function setMenu(open) {
  menu.setAttribute('aria-expanded', open)
  menu.textContent = open ? 'Закрыть' : 'Меню'
}
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true')
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) setMenu(false)
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') setMenu(false)
})

// Keep the bottom corner of the final letter behind the illuminated edge.
const edge = $('#edge')
const scene = $('.scene')
const line = $('h1 span + span')
function alignTitle() {
  const box = scene.getBoundingClientRect()
  const left = $('.intro').getBoundingClientRect().left
  const y = ($('.intro').getBoundingClientRect().top - box.top + line.offsetHeight * 1.58) * 450 / box.height
  let low = 0, high = edge.getTotalLength()
  for (let i = 0; i < 13; i++) {
    const mid = (low + high) / 2
    if (edge.getPointAtLength(mid).y > y) low = mid
    else high = mid
  }
  const right = Math.min(box.left + edge.getPointAtLength(high).x * box.width / 800, document.documentElement.clientWidth * .975)
  line.style.setProperty('--offset', Math.max(0, right - left - line.offsetWidth) + 'px')
}
const titleObserver = new ResizeObserver(alignTitle)
titleObserver.observe(scene)
titleObserver.observe(line)
alignTitle()

const rail = $('.rail')
const works = $('#works')
const items = all('.rail figure')
const viewer = $('#viewer')
const order = $('#order')
const videos = all('.rail video')
const visible = new Set()
const ratios = new Map()
const paused = new Set()

function syncPlayback() {
  const canPlay=!document.hidden && !document.querySelector('dialog[open]:not(#reels)')
  const reels=$('#reels').open
  for (const v of videos) {
    const active = canPlay && visible.has(v) && !paused.has(v) && !v.closest('figure').hidden &&
      (!reels || ratios.get(v)>=.45)
    if (active && v.paused) v.play().catch(() => {
      if (visible.has(v) && v.paused && (ratios.get(v) || 0)>=.45) v.closest('figure').querySelector('.play').textContent = 'Смотреть'
    })
    if (!active && !v.paused) v.pause()
  }
}
const visibility = new IntersectionObserver(entries => {
  for (const e of entries) {
    ratios.set(e.target,e.intersectionRatio)
    if (e.isIntersecting) visible.add(e.target)
    else visible.delete(e.target)
  }
  syncPlayback()
},{threshold:[0,.45]})
for (const video of videos) {
  const btn = video.closest('figure').querySelector('.play')
  video.muted = true
  visibility.observe(video)
  video.onplaying = () => {
    btn.textContent = 'Пауза'
    syncPlayback()
  }
  video.ontimeupdate = () => {
    const target=$('#reels').open?btn.parentNode:video.parentNode
    target.style.setProperty('--progress', video.currentTime / video.duration || 0)
  }
  btn.onclick = () => {
    if (video.paused) {
      paused.delete(video)
      visible.add(video)
    } else {
      paused.add(video)
      btn.textContent = 'Продолжить'
    }
    syncPlayback()
  }
}
document.addEventListener('visibilitychange', syncPlayback)
const mediaObserver=new MutationObserver(syncPlayback)
all('dialog').forEach(el=>mediaObserver.observe(el,{attributes:true,attributeFilter:['open']}))

const frames = () => items.filter(item => !item.hidden)
const motion = () => reduced.matches ? 'instant' : 'smooth'
function updateTrack() {
  if($('#reels').open || !rail.scrollWidth)return
  const max = rail.scrollWidth - rail.clientWidth
  const position = Math.max(0, Math.min(rail.scrollLeft, max))
  $('.track div').style.transform = 'translateX(' + position / rail.scrollWidth * 100 + '%) scaleX(' + rail.clientWidth / rail.scrollWidth + ')'
  $('.controls [data-step="-1"]').disabled = position < 1
  $('.controls [data-step="1"]').disabled = position >= max - 1
  $('.controls').hidden = max < 1
}
rail.addEventListener('scroll', updateTrack, { passive:true })
works.addEventListener('gallerylayout',()=>{updateTrack();syncPlayback()})
new ResizeObserver(updateTrack).observe(rail)
all('.controls button').forEach(button => button.onclick = () => {
  const forward = button.dataset.step === '1'
  const list = frames()
  const positions = list.map(item => item.offsetLeft - list[0].offsetLeft)
  const left = forward ? positions.find(x => x > rail.scrollLeft + 2)
    : positions.reverse().find(x => x < rail.scrollLeft - 2)
  rail.scrollTo({left:left ?? 0, behavior:motion()})
})
all('.filters button').forEach(button => button.onclick = () => {
  all('.filters button').forEach(b => b.setAttribute('aria-pressed', b === button))
  const filter = button.dataset.filter
  items.forEach(item => {
    item.hidden = filter !== 'all' && !item.querySelector(filter)
  })
  rail.scrollLeft = 0
  updateTrack()
  syncPlayback()
  if (!reduced.matches) frames().forEach((item, index) => {
    item.animate([{opacity:.3,transform:'translateY(25px)'},{opacity:1,transform:'none'}],
      {duration:420,delay:index*45,fill:'backwards',easing:'ease-out'})
  })
})

let current
const full = $('.full')
function showItem(item) {
  current = item
  const source = item.querySelector('img,video')
  const media = source.cloneNode()
  if (!viewer.open) viewer.showModal()
  syncPlayback()
  full.replaceChildren(media)
  if (media.tagName === 'VIDEO') {
    media.muted = true
    media.controls = true
    media.currentTime = source.currentTime
    media.play().catch(() => {})
  }
  $('.viewer-nav span').textContent = item.querySelector('figcaption').firstChild.textContent
  if (!reduced.matches) media.animate([{opacity:.25,transform:'scale(.96)'},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'})
}
function stepFull(by) {
  const list = frames()
  showItem(list[(list.indexOf(current)+by+list.length)%list.length])
}
items.forEach(item => item.querySelector('.frame').onclick = () => showItem(item))
all('.viewer-nav button').forEach(b => b.onclick = () => stepFull(Number(b.dataset.step)))
viewer.onkeydown = e => {
  if (e.target.tagName === 'VIDEO') return
  if (e.key === 'ArrowLeft') stepFull(-1)
  if (e.key === 'ArrowRight') stepFull(1)
}
let touchX
full.addEventListener('touchstart', e => { touchX = e.touches[0].clientX }, {passive:true})
full.addEventListener('touchend', e => {
  const dx = touchX - e.changedTouches[0].clientX
  if (Math.abs(dx) > 65) stepFull(Math.sign(dx))
}, {passive:true})
viewer.onclose = () => {
  full.replaceChildren()
  syncPlayback()
}
if (!reduced.matches) {
  const appear = new IntersectionObserver(entries => {
    entries.forEach(({target,isIntersecting}) => {
      if (!isIntersecting) return
      appear.unobserve(target)
      const frame = target.matches('.frame')
      target.animate(frame ? [{clipPath:'inset(0 0 75%)',transform:'scale(.96)'},{clipPath:'inset(0)',transform:'none'}] :
        [{opacity:0,translate:'0 34px'},{opacity:1,translate:'0 0'}], {
          duration:frame ? 880 : 700, easing:'cubic-bezier(.16,.76,.22,1)',
          delay:frame ? Math.min(items.indexOf(target.parentElement)*65,240) : 0,fill:'backwards'
        })
    })
  }, {threshold:.05})
  const targets=matchMedia('(max-width:750px),(pointer:coarse)').matches?'.block h2, .block .section-head':'.frame, .block h2, .section-head, article'
  all(targets).forEach(el => appear.observe(el))
}

const form = $('#order form')
const statusText = $('[role=status]')
all('[data-order]').forEach(button => button.onclick = () => {
  if (!form.querySelector('button').disabled) {
    statusText.textContent = ''
    form.hidden = false
  }
  order.showModal()
  syncPlayback()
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
