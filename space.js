import * as T from './graphics.js?v=ca64c38d2b'

const H=2.85
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
const PI=Math.PI
const startAngle=.39
const vertexShader=`
varying vec3 world;
varying vec3 n;
varying vec2 tex;
void main(){
  vec4 point=modelMatrix*vec4(position,1.);
  world=point.xyz;
  n=normalize(mat3(modelMatrix)*normal);
  tex=uv;
  gl_Position=projectionMatrix*viewMatrix*point;
}`
// Surface lighting is evaluated in metres. Diffuse bounce from the window,
// edge occlusion, the recessed strips and the lamp pools meet on each wall.
const fragmentShader=`
varying vec3 world;
varying vec3 n;
varying vec2 tex;
uniform vec3 tint;
uniform vec2 halfRoom;
uniform vec4 edges;
uniform sampler2D grain;
uniform int mat;
uniform float height;
uniform float recess;
uniform int lights;
uniform vec3 lamps[72];
uniform float lines;
float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec3 p=world;
  vec3 normal=normalize(n);
  float l=max(0.,halfRoom.x+p.x-recess);
  float r=max(0.,halfRoom.x-p.x);
  float b=max(0.,halfRoom.y+p.z);
  float f=max(0.,halfRoom.y-p.z);
  float t=max(0.,height-p.y);
  float side=min(l,r), end=min(b,f);
  float wall=abs(normal.x)>.8?end:side;
  bool roof=mat==1;
  bool curtain=mat==3;
  float day=exp(-l*.46)*(.8+.2*sin(p.z*1.8));
  float dist=roof?min(side,end):min(wall,t);
  float amb=1.-.20*exp(-dist*8.)-.18*exp(-dist*48.);
  vec3 albedo=tint;
  if(mat==5)albedo*=texture2D(grain,tex).rgb;
  if(mat==2){
    vec2 uv=vec2(abs(normal.x)>.8?p.z:p.x,p.y);
    albedo*=texture2D(grain,uv*vec2(.72,.31)).rgb;
  }
  float indirect=.66 + .15*day + .06*smoothstep(0.,2.85,p.y);
  if(mat==5)indirect=.949+.047*day;
  if(roof){
    indirect=.775+.133*day+.038*cos(p.z*1.7);
    indirect-=.075*exp(-end*1.55)+.05*exp(-side*1.3);
    indirect+=.042*day*exp(-l*.8)*cos(p.z*6.28);
    albedo-=vec3(.01,.048,.08)*exp(-r*.88);
  }
  if(curtain){
    indirect=.82+.10*normal.z+.11*normal.x+.067*sin(p.z*20.);
    amb=1.-.47*exp(-t*9.);
  }
  if(mat==4){
    float fill=.09*normal.z-.16*normal.x+.24*normal.y;
    indirect=.61+fill+.11*day;
    amb=1.-.33*exp(-b*3.)-.18*exp(-abs(p.y-.406)*30.);
    albedo+=.085*(noise(floor(tex*vec2(900.,400.)))-.5);
  }
  vec3 c=albedo*indirect*amb;
  if(!roof&&!curtain&&mat!=5){
    float sun=smoothstep(.22,.38,t-l*.24)*smoothstep(.2,.48,l);
    float bar=smoothstep(.012,.065,abs(fract((t-l*.24)*1.25)-.5));
    c+=albedo*vec3(.2,.162,.11)*sun*(.35+.65*bar);
  }
  vec4 distances=vec4(l,b,r,f);
  float led=0.;
  if(roof){
    led=dot(edges,exp(-distances*22.)*.28+exp(-distances*3.8)*.075);
  }else{
    float along=dot(edges,exp(-max(distances-.042,vec4(0.))*16.));
    if(curtain)along=max(along,edges.x*(.72+.35*normal.x));
    led=along*(.79*exp(-t*12.)+.20*exp(-t*2.8));
  }
  c+=vec3(1.,.72,.38)*led*(.48+.52*albedo);
  if(lines>0. && roof){
    float dx=abs(abs(p.x)-halfRoom.x*.39);
    c+=vec3(.21,.17,.10)*exp(-dx*13.);
  }
  for(int i=0;i<72;i++){
    if(i>=lights)break;
    vec3 lamp=lamps[i];
    float d=distance(lamp.xy,p.xz);
    float drop=lamp.z;
    if(roof){
      if(drop>.0&&drop<.3)c+=vec3(.265,.292,.31)*exp(-d*d*5.8)+vec3(.06,.069,.086)*exp(-d*d);
      else if(drop>.0)c+=vec3(.16,.126,.091)*exp(-d*d*2.15);
      else c+=vec3(.13,.113,.09)*exp(-d*9.);
      c-=vec3(.2)*exp(-max(d-(drop>.0?.10:.064),0.)*65.);
    }else{
      float radius=(t+0.07)*.56;
      float pool=drop>.0?exp(-d*d*.9-abs(t-drop)*1.6):exp(-d*d/(radius*radius))*exp(-t*.43);
      vec3 bulb=drop>.0&&drop<.3?vec3(.38,.39,.4):vec3(.34,.26,.125);
      c+=bulb*pool*(.4+albedo*.6);
    }
  }
  // Soft shoulder keeps surface detail inside the light pools.
  c=min(c,vec3(.86))+.14*(1.-exp(-max(c-.86,vec3(0.))/.14));
  vec2 seed=p.xz+vec2(p.y*.07,p.y);
  c+=(noise(floor(seed*720.))-.5)*(curtain?.035:.014);
  gl_FragColor=vec4(c,1.);
}`

export function buildSpace(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'})
  const coarse=matchMedia('(pointer:coarse)').matches
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,coarse?1.5:2))
  const camera=new T.PerspectiveCamera(72,1,.02,180)
  const scene=new T.Scene()
  scene.background=new T.Color(0xf0f0ee)
  scene.add(new T.HemisphereLight(0xfff6e8,0xffddb5,1.45))
  const sun=new T.DirectionalLight(0xfff4dd,2.1)
  sun.position.set(-5,3,-2)
  scene.add(sun)
  const room=new T.Group()
  const fixtures=new T.Group()
  const templates=new Map()
  const ray=new T.Raycaster()
  const planeY=new T.Plane(new T.Vector3(0,1,0),-H)
  const hit=new T.Vector3()
  let picks=[]
  scene.add(room,fixtures)
  const loader=new T.TextureLoader()
  const wood=loader.load('walnut.webp',invalidate)
  wood.wrapS=wood.wrapT=T.RepeatWrapping
  const outside=loader.load('park.webp',invalidate)
  outside.colorSpace=T.SRGBColorSpace
  let config,previous,cx,cz,visible=false,scheduled=false,drag,autoPitch=.5
  let yaw=startAngle,goalYaw=yaw,pitch=.5,goalPitch=pitch,last=0
  let baseFov=72,zoom=1,goalZoom=1
  const pointers=new Map()
  const controls=document.querySelector('.camera-controls')
  const reset=controls.querySelector('#reset-camera')
  const zoomIn=controls.querySelector('#zoom-in')
  const zoomOut=controls.querySelector('#zoom-out')
  const common={
    halfRoom:{value:new T.Vector2()},edges:{value:new T.Vector4()},
    grain:{value:wood},height:{value:H},recess:{value:0},
    lamps:{value:Array.from({length:72},()=>new T.Vector3())},lights:{value:0},lines:{value:0}
  }
  const shade=(mat,r=1,g=1,b=1)=>new T.ShaderMaterial({
    vertexShader,fragmentShader,side:T.DoubleSide,
    uniforms:{...common,mat:{value:mat},tint:{value:new T.Vector3(r,g,b)}}
  })
  const raw=(color)=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
  const finish=(color,metalness=.1,roughness=.45)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const black=finish(0x23201d), shadow=raw(0x29251f), ivory=finish(0xfcf9f4)
  const brass=new T.ShaderMaterial({
    vertexShader,fragmentShader:`varying vec3 n; varying vec3 world;
    void main(){
      vec3 ref=reflect(normalize(world-cameraPosition),normalize(n));
      float window=pow(max(0.,-ref.x),8.);
      float highlight=pow(max(0.,ref.z),26.);
      float value=.38+.21*ref.y+.11*sin(12.*ref.x)+.62*window+.59*highlight;
      gl_FragColor=vec4(vec3(.18,.10,.045)+vec3(.81,.68,.49)*value,1.);
    }`
  })
  const diffuser=raw(0xfff9e7)
  const plaster=shade(0,1.02,1,.944), ceiling=shade(1,1.05,1.04,1.01)
  const walnut=shade(2,1.14,1.08,1.02),drape=shade(3,.91,.87,.80)
  const windowMat=new T.MeshBasicMaterial({map:outside,side:T.DoubleSide})
  const walls=['salon.webp','media-wall.webp'].map(url=>{
    const material=shade(5,1.02,1.04,1.07)
    material.uniforms.grain={value:loader.load(url,invalidate)}
    return material
  })
  const upholstery=shade(4,.95,.89,.81)
  const glass=new T.ShaderMaterial({
    vertexShader,fragmentShader:`varying vec3 n; varying vec3 world;
    void main(){
      vec3 normal=normalize(n);
      vec3 view=normalize(cameraPosition-world);
      float a=abs(dot(normal,view));
      float reflection=pow(max(0.,-reflect(-view,normal).x),35.);
      float cap=.165*smoothstep(.56,1.,normal.y);
      vec3 milk=mix(vec3(.77,.68,.54),vec3(1.,.945,.799),sqrt(a));
      milk+=vec3(.07,.058,.158)*a*a-cap+.14*reflection;
      gl_FragColor=vec4(milk,1.);
    }`
  })
  const haloMap=document.createElement('canvas')
  haloMap.width=haloMap.height=128
  const paint=haloMap.getContext('2d')
  const glow=paint.createRadialGradient(64,64,0,64,64,64)
  for(const [t,a] of [[0,1],[.14,.6],[.39,.17],[.72,.03],[1,0]])glow.addColorStop(t,'rgba(255,230,177,'+a+')')
  paint.fillStyle=glow;paint.fillRect(0,0,128,128)
  const bloom=new T.SpriteMaterial({map:new T.CanvasTexture(haloMap),opacity:.23,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  function mesh(shape,material,x,y,z,group=room){
    const object=new T.Mesh(shape,material)
    object.position.set(x,y,z);group.add(object)
    return object
  }
  const cube=new T.BoxGeometry()
  const face=new T.PlaneGeometry()
  function box(w,h,d,x,y,z,material,group){
    const obj=mesh(cube,material,x,y,z,group)
    obj.scale.set(w,h,d)
    return obj
  }
  function plane(w,h,x,y,z,angle,mat){
    const obj=mesh(face,mat,x,y,z)
    obj.scale.set(w,h,1)
    obj.rotation.y=angle
    return obj
  }
  function tube(rt,rb,h,x,y,z,material,group=room){
    return mesh(new T.CylinderGeometry(rt,rb,h,40),material,x,y,z,group)
  }
  function flare(x,y,z,size,group){
    const s=new T.Sprite(bloom)
    s.scale.setScalar(size)
    s.position.set(x,y,z)
    group.add(s)
  }
  function pleats(start,span,offset){
    const count=Math.ceil(span/.135)*12
    const fabric=new T.PlaneGeometry(1,1,count,20)
    const points=fabric.attributes.position
    for(let i=0;i<points.count;i++){
      const u=points.getX(i)+.5,v=points.getY(i)+.5
      const phase=u*count*PI/6+.22*Math.sin(19*u+v*1.55)
      const wave=(.05-.012*v)*Math.cos(phase)+.008*Math.cos(2*phase)
      points.setXYZ(i,offset+wave+.012*Math.sin(v*5+u*5),.03+v*(H-.042),start+span*u)
    }
    fabric.computeVertexNormals()
    mesh(fabric,drape,-cx,0,0)
  }
  function architecture(c){
    const W=c.width,D=c.depth
    const niche=c.rail ? .22 : 0
    const [windowLED,rearLED,rightLED,frontLED]=common.edges.value.toArray()
    const offset=.047
    const left=-cx+niche+offset
    const cut=W-niche-offset*2
    box(W,.12,D,0,H+.14,0,shadow)
    box(cut,.04,D-offset*2,niche/2,H+.02,0,ceiling)
    box(W,.08,D,0,-.045,0,walnut)
    const panel=Math.min(W,6.6)
    for(let i=0;i<2;i++){
      const z=(i?1:-1)*cz
      plane(W,H+.1,0,H/2,z,i*PI,plaster)
      if(W>2.65)plane(panel,H,cx-panel/2,H/2,z*.999,i*PI,walls[i])
      if(W>panel)plane(W-panel,H,-panel/2,H/2,z*.999,i*PI,walnut)
    }
    plane(D,H+.1,cx,H/2,0,-PI/2,plaster)
    plane(D*1.6,H*1.42,-cx-.38,H*.8,0,PI/2,windowMat)
    box(.08,.075,D,-cx+.02,H-.019,0,black)
    box(.08,.12,D,-cx+.02,.05,0,black)
    const panes=Math.max(2,Math.round(D/1.1))
    for(let i=0;i<=panes;i++)box(.085,.99*H,.048,-cx+.028,H/2,D*i/panes-cz,black)
    if(c.rail){
      box(.054,.048,D,-cx+.15,H+.014,0,black)
      pleats(-cz,.225*D,.144)
      pleats(cz-.23*D,.23*D,.144)
    }
    const boards=Math.ceil(D/.72)
    for(let i=0;i<boards;i++)box(.026,H,D/boards-.006,cx-.015,H/2,-cz+(i+.5)*D/boards,walnut)
    if(W>2&&D>2){
      const sw=Math.min(W*.71,3.3)
      mesh(new T.RoundedBoxGeometry(sw,.37,.98,4,.106),upholstery,-W*.07,.24,-cz+.63)
      for(const side of [-1,1]){
        mesh(new T.RoundedBoxGeometry(sw/2-.012,.16,.74,4,.077),upholstery,-W*.07+side*sw*.25,.45,-cz+.73)
        mesh(new T.RoundedBoxGeometry(sw/2-.018,.56,.28,4,.1),upholstery,-W*.07+side*sw*.25,.64,-cz+.26).rotation.x=-.14
      }
      tube(.56,.56,.065,.13,.36,.15,walnut)
      tube(.31,.36,.34,.13,.17,.15,walnut)
    }
    // A concealed emitter set above the membrane, behind an aluminium lip.
    for(const [on,z] of [[rearLED,-cz],[frontLED,cz]]){
      const sign=z<0?1:-1
      box(cut,.02,.018,niche/2,H+.026,z+sign*.015,on?diffuser:shadow)
      if(on)box(cut,.015,.017,niche/2,H-.002,z+sign*.042,diffuser)
    }
    for(const [on,x] of [[windowLED,left],[rightLED,cx-offset]]){
      const sign=x===left?-1:1
      box(.018,.02,D,x+sign*.008,H+.026,0,on?diffuser:shadow)
      if(on)box(.015,.014,D,x+sign*.004,H-.002,0,diffuser)
    }
    for(const side of [-1,1]){
      const x=side*cx*.39
      if(c.finish==='lines')box(.055,.014,D*.91,x,H-.004,0,diffuser)
      if(c.finish==='tracks'){
        box(.052,.026,D*.86,x,H-.009,0,black)
        for(const z of [-D*.31,-D*.18,D*.28]){
          tube(.022,.022,.07,x,H-.05,z,black)
          tube(.046,.046,.138,x,H-.136,z,black)
          tube(.036,.036,.004,x,H-.206,z,diffuser)
        }
      }
    }
  }
  // Rounded triangular diffuser with a recessed inner bezel, in local XZ.
  const ledWhite=raw(0xffffff),reflector=raw(0x949392)
  function petal(group,angle,y,small){
    const shape=small?[[.017,0],[.193,-.095],[.204,0],[.193,.095]]
                     :[[.025,0],[.237,-.177],[.322,-.145],[.337,0],[.322,.145],[.237,.177]]
    const pts=[]
    for(let i=0;i<shape.length;i++){
      const a=shape[(i+shape.length-1)%shape.length],b=shape[i],c=shape[(i+1)%shape.length]
      for(let j=0;j<14;j++){
        const t=j/14
        pts.push([0,1].map(k=>b[k]+.5*((a[k]-b[k])*(1-t)**2+(c[k]-b[k])*t*t)))
      }
    }
    // Generate the side faces and the lens as continuous bands.
    const band=(profile,material)=>{
      const geo=new T.PlaneGeometry(1,1,pts.length,profile.length-1)
      const attr=geo.attributes.position
      for(let i=0;i<=pts.length;i++){
        const p=pts[i%pts.length],a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length]
        const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
        profile.forEach(([w,h],j)=>attr.setXYZ(i+j*(pts.length+1),p[0]+dz*w/len,h,p[1]-dx*w/len))
      }
      geo.computeVertexNormals()
      mesh(geo,material,0,y,0,group).rotation.y=angle
    }
    band([[.021,.005],[.021,-.016],[.017,-.02],[-.008,-.02]],ledWhite)
    band([[-.008,-.02],[-.014,-.02],[-.014,.009],[.021,.009],[.021,.005]],reflector)
  }
  function lamp(group,type){
    if(type==='spot'){
      tube(.064,.062,.007,0,-.004,0,ivory,group)
      tube(.055,.055,.003,0,-.009,0,black,group)
      mesh(new T.TorusGeometry(.049,.005,12,48),brass,0,-.011,0,group).rotation.x=PI/2
      tube(.042,.041,.002,0,-.012,0,diffuser,group)
      flare(0,-.016,0,.38,group)
      return
    }
    if(config.model==='petals'){
      tube(.165,.16,.039,0,-.021,0,ivory,group)
      tube(.145,.145,.011,0,-.044,0,ledWhite,group)
      tube(.042,.042,.049,0,-.073,0,ivory,group)
      for(let i=0;i<4;i++){
        petal(group,i*PI/2,-.057,false)
        petal(group,i*PI/2+PI/4,-.107,true)
      }
      flare(0,-.135,0,1.14,group)
      return
    }
    tube(.104,.104,.038,0,-.018,0,black,group)
    tube(.011,.011,.55,0,-.287,0,brass,group)
    tube(.045,.045,.147,0,-.558,0,brass,group)
    for(let i=0;i<6;i++){
      const a=i*PI/3+.23
      const x=.34*Math.cos(a),z=.34*Math.sin(a),y=-.51-(i%2)*.097
      const bar=tube(.009,.009,.34,x/2,y,z/2,brass,group)
      bar.rotation.order='YXZ'
      bar.rotation.y=PI/2-a
      bar.rotation.x=PI/2
      tube(.026,.034,.064,x,y-.021,z,brass,group)
      tube(.042,.042,.011,x,y-.05,z,brass,group)
      mesh(new T.SphereGeometry(.097,40,28),glass,x,y-.141,z,group)
      flare(x,y-.141,z,.55,group)
    }
  }
  let roomKey
  function update(c){
    const key=JSON.stringify(c)
    if(key===previous&&config===c)return
    previous=key;config=c
    cx=c.width/2;cz=c.depth/2
    common.halfRoom.value.set(cx,cz)
    common.recess.value=c.rail ? .22 : 0
    common.lines.value=c.finish==='lines'?1:0
    const pattern=c.finish==='floating'?'all':c.lighting
    common.edges.value.set(...[['window','all'],['back','corner','all'],['corner','all'],['all']].map(arr=>Number(arr.includes(pattern))))
    // Fixture edits keep the room and the existing GPU buffers intact.
    const nextKey=[c.width,c.depth,c.rail,c.finish,pattern].join('/')
    if(roomKey!==nextKey){
      room.traverse(m=>{if(m.isMesh&&m.geometry!==face&&m.geometry!==cube)m.geometry.dispose()})
      room.clear()
      architecture(c)
      roomKey=nextKey
    }
    fixtures.clear()
    picks=[]
    let count=0
    for(const type of ['spot','pendant']){
      for(const point of c.layout[type]){
        const {x,z}=point
        const kind=type==='spot'?type:c.model
        if(!templates.has(kind)){
          const sample=new T.Group()
          lamp(sample,type)
          templates.set(kind,sample)
        }
        const fixture=templates.get(kind).clone()
        const safe=type==='spot' ? .1 : Math.min(.45,cx*.65,cz*.65)
        const worldX=(x-.5)*Math.max(.05,c.width-safe*2-common.recess.value)+common.recess.value/2
        const worldZ=(z-.5)*Math.max(.05,c.depth-safe*2)
        fixture.position.set(worldX,H,worldZ)
        fixtures.add(fixture)
        const lightId=count
        const drop=type==='spot'?0:c.model==='petals'?.1:.7
        const handle={fixture,point,safe,lightId,drop}
        fixture.userData.handle=handle
        fixture.traverse(m=>{if(m.isMesh)m.userData.handle=handle})
        picks.push(fixture)
        common.lamps.value[count++].set(worldX,worldZ,drop)
      }
    }
    common.lights.value=count
    autoPitch=clamp(Math.atan2(H-1.19,cz*1.86)+.134,.27,1.14)
    if(reset.disabled)pitch=goalPitch=autoPitch
    invalidate()
  }
  function render(now){
    scheduled=false
    if(!visible||!config)return
    const dt=clamp((now-last)/1000,.001,.04);last=now
    const alpha=1-Math.exp(-dt*(drag?24:12))
    yaw+=(goalYaw-yaw)*alpha
    pitch+=(goalPitch-pitch)*alpha
    zoom+=(goalZoom-zoom)*alpha
    const fov=2*Math.atan(Math.tan(baseFov*PI/360)/zoom)*180/PI
    if(Math.abs(camera.fov-fov)>.005){
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    const sx=Math.sin(startAngle),sz=Math.cos(startAngle)
    const radius=.925/Math.hypot(sx/cx,sz/cz)
    camera.position.set(sx*radius,1.19,sz*radius)
    camera.rotation.set(pitch,yaw,0,'YXZ')
    renderer.render(scene,camera)
    if(Math.abs(yaw-goalYaw)+Math.abs(pitch-goalPitch)+Math.abs(zoom-goalZoom)>.00025)invalidate()
  }
  function invalidate(){
    if(!scheduled&&visible){scheduled=true;requestAnimationFrame(render)}
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    camera.aspect=w/h
    baseFov=clamp(84/Math.sqrt(camera.aspect),62,camera.aspect<.8?102:88)
    camera.updateProjectionMatrix()
    renderer.setSize(w,h,false)
    invalidate()
  }
  new ResizeObserver(resize).observe(canvas)
  function turn(dx,dy){
    goalYaw+=dx
    goalPitch=clamp(goalPitch+dy,-.75,1.53)
    updateControls()
    invalidate()
  }
  function updateControls(){
    zoomIn.disabled=goalZoom>=2.6
    zoomOut.disabled=goalZoom<=.75
    reset.disabled=Math.abs(Math.sin((goalYaw-startAngle)/2))+Math.abs(goalPitch-autoPitch)+Math.abs(goalZoom-1)<.001
  }
  function magnify(ratio){
    goalZoom=clamp(goalZoom*ratio,.75,2.6)
    updateControls()
    invalidate()
  }
  function pinchDistance(){
    const [a,b]=pointers.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  function cast(e){
    const box=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-box.left)*2/box.width-1,1-(e.clientY-box.top)*2/box.height),camera)
    return ray.ray.intersectPlane(planeY,hit)
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||pointers.size>=2||pointers.has(e.pointerId))return
    if(pointers.size&&e.pointerType!=='touch')return
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    canvas.setPointerCapture(e.pointerId)
    if(pointers.size===2){
      drag=null
      return
    }
    drag={id:e.pointerId}
    planeY.constant=-H
    if(cast(e)){
      const pick=ray.intersectObjects(picks,true).find(h=>h.object.isMesh)
      let handle=pick?.object.userData.handle
      if(!handle){
        let nearest=e.pointerType==='touch'?19:9
        const rect=canvas.getBoundingClientRect()
        for(const obj of picks){
          const anchor=obj.position.clone()
          anchor.y-=obj.userData.handle.drop
          const projected=anchor.project(camera)
          if(Math.abs(projected.z)>1)continue
          const dx=rect.left+rect.width*(projected.x+1)/2-e.clientX
          const dy=rect.top+rect.height*(1-projected.y)/2-e.clientY
          const gap=Math.hypot(dx,dy)
          if(gap<nearest){nearest=gap;handle=obj.userData.handle}
        }
      }
      if(handle){
        planeY.constant=pick?-pick.point.y:handle.drop-H
        cast(e)
        drag.handle=handle
        drag.start=hit.clone().sub(handle.fixture.position)
      }
    }
  }
  canvas.onpointermove=e=>{
    const point=pointers.get(e.pointerId)
    if(!point)return
    const dx=e.clientX-point.x,dy=e.clientY-point.y
    const oldDistance=pointers.size===2?pinchDistance():0
    point.x=e.clientX
    point.y=e.clientY
    if(pointers.size===2){
      const distance=pinchDistance()
      if(oldDistance>0&&distance>0)magnify(distance/oldDistance)
      return
    }
    if(drag?.handle){
      if(!cast(e))return
      hit.sub(drag.start)
      const {fixture,point,safe,lightId}=drag.handle
      const inset=common.recess.value
      const w=Math.max(.05,config.width-2*safe-inset),d=Math.max(.05,config.depth-2*safe)
      point.x=clamp(.5+(hit.x-inset/2)/w,.02,.98)
      point.z=clamp(.5+hit.z/d,.02,.98)
      point.manual=true
      fixture.position.x=(point.x-.5)*w+inset/2
      fixture.position.z=(point.z-.5)*d
      const lamp=common.lamps.value[lightId]
      lamp.x=fixture.position.x;lamp.y=fixture.position.z
      previous=JSON.stringify(config)
      invalidate()
      return
    }
    const factor=2.5/Math.max(300,Math.min(880,canvas.clientWidth))/goalZoom
    turn(dx*factor,dy*factor)
  }
  function release(e){
    pointers.delete(e.pointerId)
    if(drag?.id===e.pointerId)drag=null
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    const delta=e.deltaMode===1?e.deltaY*16:e.deltaMode===2?e.deltaY*canvas.clientHeight:e.deltaY
    magnify(Math.exp(-delta*.002))
  },{passive:false})
  canvas.onkeydown=e=>{
    const direction={ArrowLeft:[.11,0],ArrowRight:[-.11,0],ArrowUp:[0,.09],ArrowDown:[0,-.09]}[e.key]
    if(direction){e.preventDefault();turn(...direction)}
    if(e.key==='+'||e.key==='='){e.preventDefault();magnify(1.2)}
    if(e.key==='-'){e.preventDefault();magnify(1/1.2)}
    if(e.key==='0'){e.preventDefault();reset.click()}
  }
  zoomIn.onclick=()=>magnify(1.2)
  zoomOut.onclick=()=>magnify(1/1.2)
  reset.onclick=()=>{
    goalYaw=startAngle+Math.round((yaw-startAngle)/(2*PI))*2*PI
    goalPitch=autoPitch
    goalZoom=1
    updateControls()
    invalidate()
  }
  return {update,show(active){
    if(active===visible)return
    visible=active
    canvas.hidden=!active
    controls.hidden=!active
    if(active)resize()
    else{pointers.clear();drag=null}
  }}
}
