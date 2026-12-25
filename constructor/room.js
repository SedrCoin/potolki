// Layout coordinates run from 0 to 1 across the ceiling. All three views
// project the same fixture anchors; depth h points down from the membrane.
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
    const z=rows===1?(key==='spot' ? .22 : .5):.14+.62*row/(rows-1)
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
  let mode='room', config, width, height, drag, targets=[], angle=-.5, tilt=.68
  let scale, centerX, centerY
  const light='#fff9dc'
  const project=(x,z,h=0)=>{
    if(mode==='room'){
      const depth=1/(1-.632*z)
      // Keep anchors inside the photograph as the near corners leave the frame.
      const span=Math.min(630,420*depth)
      return [width*(330+(x-.5)*span)/660,height*(470-(160-h*420)*depth)/495]
    }
    const a=mode==='plan'?0:angle
    const u=x-.5, v=(z-.5)*.8
    const r=u*Math.cos(a)-v*Math.sin(a), d=u*Math.sin(a)+v*Math.cos(a)
    if(mode==='plan')return [centerX+r*scale,centerY-d*scale]
    return [centerX+r*scale,centerY+(-d*Math.sin(tilt)+h*Math.cos(tilt))*scale]
  }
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
  function halo([x,y],r,brightness){
    if(mode==='plan')return
    const fill=ctx.createRadialGradient(x,y,0,x,y,r)
    fill.addColorStop(0,'rgba(255,235,184,'+brightness+')')
    fill.addColorStop(1,'rgba(255,230,167,0)')
    ctx.fillStyle=fill;ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  const corners=[[0,0],[1,0],[1,1],[0,1]]
  function board(){
    const a=mode==='plan'?0:angle
    const spanX=Math.abs(Math.cos(a))+.8*Math.abs(Math.sin(a))
    const spanY=(Math.abs(Math.sin(a))+.8*Math.abs(Math.cos(a)))*(mode==='plan'?1:Math.sin(tilt))
    const margin=width<500?38:50
    const top=width<500?56:76
    const bottom=mode==='plan'&&(config.spot||config.pendant)?60:39
    scale=Math.min((width-2*margin)/spanX,(height-top-bottom)/(spanY+(mode==='plan'?0:.17)))
    centerX=width/2
    centerY=top+(height-top-bottom)/2-(mode==='plan'?0:scale*.05)
    const topEdge=corners.map(([x,z])=>project(x,z,-.052))
    const bottomEdge=corners.map(([x,z])=>project(x,z))
    if(mode==='orbit'){
      ctx.shadowColor='#3930194a';ctx.shadowBlur=scale*.08;ctx.shadowOffsetY=scale*.08
      polygon(bottomEdge,'#ccc6bb')
      ctx.shadowColor='transparent';ctx.shadowOffsetY=0;ctx.shadowBlur=0
      for(let i=0;i<4;i++){
        const j=(i+1)%4
        polygon([topEdge[i],topEdge[j],bottomEdge[j],bottomEdge[i]],i%2?'#aba397':'#c3baae')
      }
    }
    polygon(bottomEdge,'#faf9f5')
    line([...bottomEdge,bottomEdge[0]],'#aaa398',1)
    if(mode==='plan'){
      const span=Math.sqrt(config.area/.8)
      const metres=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' м'
      ctx.font='500 13px Onest, sans-serif';ctx.textAlign='center';ctx.fillStyle='#504c45'
      ctx.fillText(metres(span),centerX,centerY+.4*scale+18)
      ctx.save()
      ctx.translate(centerX-scale/2-9,centerY)
      ctx.rotate(-Math.PI/2)
      ctx.fillText(metres(span*.8),0,0)
      ctx.restore()
    }
  }
  function setup(){
    const w=Math.sqrt(config.area/.8),d=w*.8
    const size=mode==='room'?width:scale
    const edge=(x,z)=>{
      if(mode!=='room')return project(x,z)
      const depth=1/(1-.68*z)
      const p=[width*(330+(x-.5)*420*depth)/660,height*(470-160*depth)/495]
      return p
    }
    const rim=[...corners,corners[0]].map(([x,z])=>edge(x,z))
    const outline=config.finish==='floating' ? .025 : 0
    if(config.finish==='floating'){
      line(rim,'#483929',Math.max(3,.014*size))
      line(rim,light,Math.max(2,.008*size),size*.044)
      line(rim,'#ffdea0',Math.max(1,.004*size),size*.024)
    }
    if(config.led){
      let left=config.led
      const stripEdge=(x,z)=>edge(x*(1-2*outline)+outline,z*(1-2*outline)+outline)
      const strip=[stripEdge(0,0)]
      for(let i=0;i<4&&left>0;i++){
        const distance=i%2?d:w
        const part=Math.min(1,left/distance)
        const [x,z]=corners[i],[u,v]=corners[(i+1)%4]
        strip.push(stripEdge(x+(u-x)*part,z+(v-z)*part))
        left-=distance
      }
      line(strip,'#ffc079',size*.014,size*.055)
      line(strip,light,Math.max(2,size*.007),size*.022)
    }
    if(config.finish==='lines'||config.finish==='tracks'){
      for(const x of [.31,.69]){
        const track=[project(x,.06),project(x,.93)]
        if(config.finish==='lines'){
          line(track,'#ffe7b0',size*.017,size*.03)
          line(track,'#fffef2',size*.013,size*.01)
        }else{
          line(track,'#24221e',Math.max(3,size*.011))
          for(const z of [.19,.32,.72]){
            const p=project(x,z), end=project(x+.018,z,.025)
            line([p,end],'#2d2925',size*.019)
            oval(end,size*.009,size*.008,light)
          }
        }
      }
    }
    if(config.cornice){
      const length=Math.min(config.cornice/d,1)
      if(mode==='room'){
        const end=edge(0,length), start=edge(0,0)
        ctx.save()
        path([start,end,[end[0],height],[start[0],height]])
        ctx.clip()
        ctx.fillStyle='rgba(237,228,203,.7)'
        ctx.fillRect(0,0,width,height)
        for(let x=0;x<start[0];x+=width*.023){
          const fold=ctx.createLinearGradient(x,0,x+width*.023,0)
          fold.addColorStop(0,'#574d40a8')
          fold.addColorStop(.68,'#fffbed77')
          fold.addColorStop(1,'#574d40a8')
          ctx.fillStyle=fold;ctx.fillRect(x,0,width*.023,height)
        }
        ctx.restore()
      }
      line([edge(.017,0),edge(.017,length)],'#695c50',size*.018)
      line([edge(.017,0),edge(.017,length)],'#33291f',size*.006)
    }
  }
  function fixture({key,point,index}){
    const {x,z}=point,p=project(x,z)
    const base=mode==='room'?width*.63/(1-.632*z):scale
    const r=clamp(base*.014,3.8,16)
    const flat=mode==='plan'?1:mode==='room' ? .43 : Math.sin(tilt)
    const isSpot=key==='spot'
    const down=project(x,z,.135)
    const radius=base*(config.pendant>2 ? .049 : .073)
    const center=isSpot?p:down
    targets.push({point,key,index,p,center,r:isSpot?Math.max(14,r*1.7):Math.max(15,radius)})
    halo(p,isSpot?r*4:radius*1.7,.45)
    oval(p,r*1.18,r*1.18*flat,'#34302b')
    if(isSpot){
      ctx.shadowBlur=mode==='plan'?0:r*2
      ctx.shadowColor='#fffac5'
      oval(p,r*.81,r*.81*flat,mode==='plan'?'#ffcd68':'#fffef2')
      ctx.shadowBlur=0
    }else{
      if(mode!=='plan')for(const side of [-1,1]){
        line([p,[down[0]+radius*side*.88,down[1]]],'#6c5340',1)
      }
      halo(down,radius*1.6,.48)
      ctx.beginPath()
      ctx.ellipse(...down,radius,radius*flat*.8,0,0,tau)
      ctx.strokeStyle='#81542d';ctx.lineWidth=Math.max(2,radius*.14);ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(down[0],down[1]+1,radius,radius*flat*.8,0,0,tau)
      ctx.strokeStyle=light;ctx.lineWidth=Math.max(1,radius*.075)
      ctx.shadowColor='#ffc968';ctx.shadowBlur=radius*.35;ctx.stroke();ctx.shadowBlur=0
    }
  }
  function draw(){
    if(!config||!width||!height)return
    targets=[]
    ctx.clearRect(0,0,width,height)
    if(mode!=='room')board()
    setup()
    const fixtures=[]
    for(const key of ['spot','pendant'])config.layout[key].forEach((point,index)=>fixtures.push({key,point,index}))
    fixtures.sort((a,b)=>a.point.z-b.point.z).forEach(fixture)
    canvas.classList.toggle('movable',mode!=='room'||!!fixtures.length)
    hint.hidden=mode==='room'||(mode==='plan'&&!fixtures.length)
    hint.textContent=mode==='orbit'?'Потяните, чтобы повернуть':fixtures.length?'Перемещайте светильники':''
    canvas.setAttribute('aria-label','Потолок '+config.area+' м². Люстр '+config.pendant+', светильников '+config.spot)
  }
  new ResizeObserver(()=>{
    width=canvas.clientWidth;height=canvas.clientHeight
    const dpr=Math.min(2,window.devicePixelRatio||1)
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)
    ctx.setTransform(dpr,0,0,dpr,0,0)
    draw()
  }).observe(canvas)
  const mouse=e=>{
    const rect=canvas.getBoundingClientRect()
    return [e.clientX-rect.left,e.clientY-rect.top]
  }
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return
    const [x,y]=mouse(e)
    const target=[...targets].reverse().find(t=>Math.hypot(t.center[0]-x,t.center[1]-y)<=t.r)
    if(mode!=='orbit'&&!target)return
    canvas.setPointerCapture(e.pointerId)
    drag={x,y,angle,tilt,target,id:e.pointerId}
  }
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const [x,y]=mouse(e)
    if(mode==='orbit'){
      angle=drag.angle+(x-drag.x)*.012
      tilt=clamp(drag.tilt-(y-drag.y)*.009,.24,1.42)
    }else{
      const {point,p}=drag.target
      const u=p[0]+x-drag.x,v=p[1]+y-drag.y
      if(mode==='plan'){
        point.x=clamp(.5+(u-centerX)/scale,.06,.94)
        point.z=clamp(.5-(v-centerY)/(.8*scale),.06,.94)
      }else{
        const depth=clamp((470-v/height*495)/160,1.04,2.4)
        point.z=(1-1/depth)/.632
        point.x=clamp(.5+(u/width*660-330)/Math.min(630,420*depth),.06,.94)
      }
      point.manual=true
    }
    draw()
  }
  canvas.onlostpointercapture=()=>{drag=null}
  return {
    set(c){
      config=c
      arrange(config,'spot')
      arrange(config,'pendant')
      draw()
    },
    view(next){
      mode=next
      studio.dataset.view=mode
      studio.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===mode))
      draw()
    }
  }
}
