// Normalized points in the placement area, projected onto the plan and the ceiling.
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const tau=Math.PI*2

function arrange(config,key){
  const count=config[key], points=config.layout[key]
  if(points.length===count)return
  const manual=points.filter(p=>p.manual).slice(0,count)
  const columns=Math.max(1,Math.round(Math.sqrt(count*1.35)))
  const rows=Math.ceil(count/columns)
  const grid=[]
  for(let i=0;i<count;i++){
    const row=Math.floor(i/columns),size=Math.min(columns,count-row*columns)
    const z=rows===1?(key==='spot' ? .22 : .5):.14+.526*row/(rows-1)
    const x=(i%columns+.5)/size
    grid.push({x,z})
  }
  for(const p of manual){
    const dist=q=>Math.hypot(p.x-q.x,p.z-q.z)
    const near=grid.reduce((a,b)=>dist(a)<dist(b)?a:b)
    grid.splice(grid.indexOf(near),1)
  }
  config.layout[key]=manual.concat(grid)
}

export function createRoom(canvas){
  const ctx=canvas.getContext('2d')
  const studio=canvas.parentElement, hint=studio.querySelector('.hint')
  const topControls=studio.querySelector('.studio-top'),bottomControls=studio.querySelector('.studio-bottom')
  let mode='room', config, width, height, drag, targets=[], space
  let scale, centerX, centerY
  const project=(x,z)=>[centerX+(x-.5)*config.width*scale,centerY-(z-.5)*config.depth*scale]
  let initTimer,loading=false
  function deferScene(){
    clearTimeout(initTimer)
    initTimer=setTimeout(initialize,130)
  }
  async function initialize(){
    if(loading)return
    loading=true
    window.removeEventListener('scroll',deferScene)
    observer.disconnect()
    try{
      const {buildSpace}=await import('./space.js?v=ca64c38d2b')
      space=buildSpace(studio.querySelector('#space'))
      draw()
    }catch(error){
      console.warn('3D',error)
      studio.querySelector('[data-view=room]').hidden=true
      view('plan')
    }
  }
  const observer=new IntersectionObserver(entries=>{
    if(entries.at(-1).isIntersecting){
      window.addEventListener('scroll',deferScene,{passive:true})
      deferScene()
    }else{
      window.removeEventListener('scroll',deferScene)
      clearTimeout(initTimer)
    }
  },{rootMargin:'180px'})
  observer.observe(studio)
  function path(points){
    ctx.beginPath()
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
  }
  function polygon(points,color){
    path(points);ctx.closePath();ctx.fillStyle=color;ctx.fill()
  }
  function line(points,color,size,glow=0){
    path(points);ctx.lineWidth=size;ctx.strokeStyle=color
    if(glow){ctx.shadowBlur=glow*ctx.getTransform().a;ctx.shadowColor='#ffc466'}
    ctx.stroke();ctx.shadowBlur=0
  }
  function oval(p,rx,ry,color){
    ctx.beginPath()
    ctx.ellipse(...p,rx,ry,0,0,tau)
    ctx.fillStyle=color;ctx.fill()
  }
  function board(){
    const {width:w,depth:d}=config
    const bounds=studio.getBoundingClientRect()
    const top=topControls.getBoundingClientRect().bottom-bounds.top+12
    const bottom=bounds.bottom-bottomControls.getBoundingClientRect().top+24
    scale=Math.min((width-66)/w,Math.max(1,height-top-bottom)/d)
    centerX=width/2
    centerY=top+(height-top-bottom)/2
    const rim=[[0,0],[1,0],[1,1],[0,1],[0,0]].map(([x,z])=>project(x,z))
    polygon(rim,'#faf9f5')
    line(rim,'#aaa398',1.5)
    const metres=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' м'
    ctx.font='500 13px Onest, sans-serif';ctx.textAlign='center';ctx.fillStyle='#504c45'
    ctx.fillText(metres(w),centerX,centerY+d*scale/2+17)
    ctx.save()
    ctx.translate(centerX-w*scale/2-9,centerY)
    ctx.rotate(-Math.PI/2)
    ctx.fillText(metres(d),0,0)
    ctx.restore()
    const preset=config.finish==='floating'?'all':config.lighting
    const selected={none:[],back:[0],corner:[0,1],window:[3],all:[0,1,2,3]}[preset]
    for(const i of selected)line([rim[i],rim[i+1]],'#e69c31',4)
    if(config.rail)line([project(.03,0),project(.03,1)],'#483929',3)
    if(['lines','tracks'].includes(config.finish)){
      for(const x of [.305,.695])line([project(x,.06),project(x,.94)],config.finish==='tracks'?'#272625':'#f5c35b',4)
    }
  }
  function fixture({key,point}){
    const inset=config.rail ? .22 : 0
    const safe=key==='spot' ? .1 : Math.min(.45,config.width*.325,config.depth*.325)
    const w=Math.max(.05,config.width-inset-2*safe),d=Math.max(.05,config.depth-2*safe)
    const p=[centerX+((point.x-.5)*w+inset/2)*scale,centerY-(point.z-.5)*d*scale]
    const r=key==='spot'?clamp(.065*scale,3,10):clamp(.37*scale,7,40)
    targets.push({point,p,w,d,inset,center:p,r:Math.max(14,r)})
    oval(p,r,r,'#292929')
    oval(p,r*.72,r*.72,'#ffd979')
    if(key==='pendant'&&config.model==='petals'){
      for(const dx of [-1,1])for(const dy of [-1,1])oval([p[0]+dx*r*.31,p[1]+dy*r*.31],r*.23,r*.23,'#fdfaf2')
    }else if(key==='pendant')oval(p,r*.45,r*.45,'#292929')
  }
  function draw(){
    if(!config)return
    space?.show(mode==='room')
    if(mode==='room'){
      space?.update(config)
      ctx.clearRect(0,0,width,height)
      canvas.hidden=true
      hint.hidden=true
      return
    }
    canvas.hidden=false
    if(!width||!height)return
    targets=[]
    ctx.clearRect(0,0,width,height)
    hint.hidden=!config.spot&&!config.pendant
    hint.textContent='Перемещайте светильники'
    board()
    const fixtures=[]
    for(const key of ['spot','pendant'])config.layout[key].forEach((point,index)=>fixtures.push({key,point,index}))
    fixtures.sort((a,b)=>a.point.z-b.point.z).forEach(fixture)
    canvas.classList.toggle('movable',!!fixtures.length)
    canvas.setAttribute('aria-label','Потолок '+config.area+' м². Люстр '+config.pendant+', светильников '+config.spot)
  }
  let resizeFrame
  const resizeObserver=new ResizeObserver(()=>{
    cancelAnimationFrame(resizeFrame)
    resizeFrame=requestAnimationFrame(()=>{
      if(mode!=='plan')return
      width=canvas.clientWidth;height=canvas.clientHeight
      const dpr=Math.min(2,window.devicePixelRatio||1)
      const pixelWidth=Math.round(width*dpr),pixelHeight=Math.round(height*dpr)
      if(canvas.width!==pixelWidth||canvas.height!==pixelHeight){
        canvas.width=pixelWidth;canvas.height=pixelHeight
      }
      ctx.setTransform(dpr,0,0,dpr,0,0)
      draw()
    })
  })
  for(const element of [canvas,topControls,bottomControls])resizeObserver.observe(element)
  const mouse=e=>{
    const rect=canvas.getBoundingClientRect()
    return [e.clientX-rect.left,e.clientY-rect.top]
  }
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return
    const [x,y]=mouse(e)
    const target=[...targets].reverse().find(t=>Math.hypot(t.center[0]-x,t.center[1]-y)<=t.r)
    if(!target)return
    canvas.setPointerCapture(e.pointerId)
    drag={x,y,target,id:e.pointerId}
  }
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const [x,y]=mouse(e)
    const {point,p,w,d,inset}=drag.target
    point.x=clamp(.5+(p[0]+x-drag.x-centerX-inset*scale/2)/(w*scale),.02,.98)
    point.z=clamp(.5-(p[1]+y-drag.y-centerY)/(d*scale),.02,.98)
    point.manual=true
    draw()
  }
  canvas.onlostpointercapture=()=>{drag=null}
  function view(next){
    mode=next
    studio.dataset.view=mode
    studio.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===mode))
    draw()
  }
  return {
    set(c){
      config=c
      arrange(config,'spot')
      arrange(config,'pendant')
      draw()
    },view
  }
}
