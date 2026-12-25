const mobile = matchMedia('(max-width: 750px), (pointer: coarse) and (max-width: 1024px)')
const works = document.querySelector('#works')
const preview = document.querySelector('.preview')
const phone = `<svg class="reel-phone" viewBox="0 0 24 30" width="24" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="3.5" y="1.75" width="17" height="26.5" rx="4"/>
  <path d="M12 19V8m-4.25 4.25L12 8l4.25 4.25M10 24h4"/>
</svg>`
preview.insertAdjacentHTML('beforeend', phone)
const feed = document.createElement('div')
feed.className = 'reel-feed'
feed.setAttribute('role','region')
feed.setAttribute('aria-label','Наши работы')
works.append(feed)

const toggle = document.createElement('button')
toggle.className = 'reel-toggle'
toggle.innerHTML = phone
toggle.setAttribute('aria-label','Смотреть работы вертикально')
works.querySelector('h2').after(toggle)

const slides = []
let current = null
let dismissed = false
function syncVideo() {
  const active = !document.hidden && !document.querySelector('dialog[open]') &&
    works.classList.contains('reel-mode') && current
  for (const slide of slides) {
    if (!slide.video) continue
    const {video,action} = slide
    if (slide !== active || slide.paused) {
      video.pause()
    } else if (video.paused) {
      video.play().catch(() => {
        if (slide === current && video.paused) action.textContent = 'Смотреть'
      })
    }
  }
}

const intersection = new IntersectionObserver(entries => {
  for (const event of entries) {
    event.target.classList.toggle('on-screen',event.intersectionRatio >= .5)
    if (event.intersectionRatio >= .5) current = slides.find(s => s.frame === event.target)
    else if (current?.frame === event.target) current = null
  }
  syncVideo()
}, {threshold:[0,.5]})

function createSlide(item) {
  const caption = item.querySelector('figcaption').firstChild.textContent.trim()
  const frame = document.createElement('div')
  frame.className = 'reel'
  frame.innerHTML = `
    <button class="reel-exit" aria-label="Вернуться в галерею">×</button>
    <div class="reel-bar"><span></span><button></button></div>`
  const media = item.querySelector('video,img').cloneNode()
  const video = media.tagName === 'VIDEO' ? media : null
  const action = frame.querySelector('.reel-bar button')
  const slide = {frame,video,action,paused:false}
  frame.querySelector('.reel-bar span').textContent = caption
  if (video) {
    video.autoplay = false
    video.muted = true
    video.playsInline = true
    video.setAttribute('aria-label',caption)
    video.onplaying = () => {
      if (current !== slide || slide.paused) video.pause()
      else action.textContent = 'Пауза'
    }
    video.ontimeupdate = () => {
      frame.style.setProperty('--played', video.currentTime / video.duration || 0)
    }
    action.textContent = 'Пауза'
    action.onclick = () => {
      slide.paused = !video.paused
      action.textContent = slide.paused ? 'Смотреть' : 'Пауза'
      syncVideo()
    }
  } else {
    action.textContent = 'Целиком'
    action.onclick = () => {
      action.textContent = frame.classList.toggle('whole') ? 'На экран' : 'Целиком'
    }
  }
  media.onclick = () => action.click()
  frame.querySelector('.reel-exit').onclick = () => {
    dismissed = true
    updateLayout()
    works.scrollIntoView({behavior:'instant'})
    toggle.focus({preventScroll:true})
  }
  frame.prepend(media)
  slides.push(slide)
  feed.append(frame)
  intersection.observe(frame)
}

function updateLayout() {
  if (mobile.matches && !slides.length) {
    works.querySelectorAll('.rail figure').forEach(createSlide)
  }
  works.classList.toggle('reel-mode',mobile.matches && !dismissed)
  if (!works.classList.contains('reel-mode')) current = null
  syncVideo()
}

function openFeed() {
  dismissed = false
  updateLayout()
  works.scrollIntoView({block:'start'})
}
preview.addEventListener('click', event => {
  if (!mobile.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  openFeed()
})
toggle.onclick = openFeed
mobile.addEventListener('change', updateLayout)
document.addEventListener('visibilitychange',syncVideo)
const dialogs = new MutationObserver(syncVideo)
for (const dialog of document.querySelectorAll('dialog')) {
  dialogs.observe(dialog,{attributes:true,attributeFilter:['open']})
}
updateLayout()

// Keep short vertical swipes on one frame. Beyond either end, scroll normally.
let touch = null
document.addEventListener('touchstart', event => {
  touch = event.touches.length === 1 && works.classList.contains('reel-mode')
    ? {y:event.touches[0].clientY, top:scrollY} : null
}, {passive:true})
document.addEventListener('touchend', event => {
  if (!touch || event.touches.length || !works.classList.contains('reel-mode')) return
  const start = scrollY + works.getBoundingClientRect().top
  const height = feed.clientHeight / slides.length
  const first = (touch.top - start) / height
  const pos = (scrollY - start) / height
  const dy = touch.y - event.changedTouches[0].clientY
  touch = null
  if (Math.abs(dy) < 38 || pos < -.5 || pos > slides.length - .5) return
  if (first < -.5 && dy < 0 || first > slides.length - .5 && dy > 0) return
  const index = first < -.5 ? 0 : first > slides.length - .5 ? slides.length-1 :
    Math.round(first) + (Math.abs(dy) >= height * .11 ? Math.sign(dy) : 0)
  requestAnimationFrame(() => scrollTo({top:Math.round(start + index * height)}))
}, {passive:true})
