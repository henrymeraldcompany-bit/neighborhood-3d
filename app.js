import * as T from './three.js'
import {neighborhood} from './model.js'
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas')
const icons={day:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',night:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',plus:'M12 5v14M5 12h14',minus:'M5 12h14',home:'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',labels:'M12 22S4 15 4 10a8 8 0 1 1 16 0c0 5-8 12-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',wide:'M2 5q10 4 20 0v14q-10-4-20 0ZM6 14l3-3 4 3 2-2 3 2',foot:'M15 4a1.8 1.8 0 1 1-3.6 0A1.8 1.8 0 1 1 15 4M6 12l1-4 5-1 3 4 4 1M12 7l-2 7 5 3 1 5M10 14l-2 5-4 2'}
for(let [id,d] of Object.entries(icons)){
 let el=$(id);el.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>')
 if(el.title)el.setAttribute('aria-label',el.title)
}
const r=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true
const scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,.045,180),V=(...p)=>new T.Vector3(...p)
const mobile=matchMedia('(pointer:coarse)').matches,controls=new T.OrbitControls(cam,canvas)
controls.maxPolarAngle=Math.PI*.541;controls.minDistance=1.3;controls.maxDistance=50;controls.screenSpacePanning=false
const sun=new T.DirectionalLight(0xffebcd,2),hemi=new T.HemisphereLight(0xdbe7ff,0xe4bc95,1.65)
sun.position.set(-17,31,8);sun.target.position.set(0,0,-11);scene.add(sun,hemi,sun.target)
Object.assign(sun.shadow.camera,{left:-27,right:27,top:25,bottom:-25,near:.3,far:87})
sun.shadow.mapSize.setScalar(mobile?1536:3072);sun.shadow.normalBias=.028;sun.shadow.bias=-.00015;sun.castShadow=true
scene.fog=new T.FogExp2(0xe1e4ee,.009)
let sky=new T.Mesh(new T.SphereGeometry(130,36,18),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{night:{value:0}},
 vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 ray;uniform float night;
 float hash(vec2 p){return fract(sin(dot(p,vec2(41.13,81.73)))*4314.41);}
 float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
 void main(){
 vec3 d=normalize(ray);float y=max(d.y,0.);
 vec2 p=d.xz/(.08+y)*1.25;float f=0.,a=.52;
 for(int i=0;i<7;i++){f+=a*n(p);p=mat2(1.6,1.28,-1.28,1.6)*p+13.;a*=.5;}
 vec3 sky=mix(vec3(.87,.88,.93),vec3(.16,.41,.77),pow(y,.56));
 float cloud=smoothstep(.31,.67,f);
 sky=mix(sky,mix(vec3(.64,.71,.79),vec3(1.,.975,.949),smoothstep(.38,.72,f)),cloud);
 float star=step(.9988,hash(floor(d.xz/(y+.1)*320.)))*smoothstep(.1,.48,y);
 vec3 moon=vec3(.9,.94,1.)*smoothstep(.99952,.99965,dot(d,normalize(vec3(.43,.52,-1.))));
 vec3 dark=mix(vec3(.055,.073,.142),vec3(.003,.009,.03),sqrt(y))+moon+star*.53;
 gl_FragColor=vec4(mix(sky,mix(dark,vec3(.045,.059,.1),cloud*.65),night),1.);
 #include <colorspace_fragment>
 }`}))
scene.add(sky)
controls.rotateSpeed=mobile?.48:.66
const obstacles=[]
let light=neighborhood(scene,obstacles)
// Clamp the camera along its sight line while keeping the intended orbit radius.
function avoidWalls(){
 const origin=controls.target,delta=cam.position.clone().sub(origin)
 let limit=1
 for(const [p,angle,w,d,h] of obstacles){
  const o=origin.clone().sub(p),c=Math.cos(angle),s=Math.sin(angle)
  let enter=0,exit=1
  for(const [q,v,b] of [[o.x*c-o.z*s,delta.x*c-delta.z*s,w],[o.z*c+o.x*s,delta.z*c+delta.x*s,d],[o.y,delta.y,h]]){
   if(Math.abs(v)<1e-6){if(Math.abs(q)>b)exit=-1;continue}
   const a=(-b-q)/v,t=(b-q)/v
   enter=Math.max(enter,Math.min(a,t));exit=Math.min(exit,Math.max(a,t))
  }
  if(enter>.015&&exit>enter)limit=Math.min(limit,enter)
 }
 cam.position.copy(origin).addScaledVector(delta,limit)
}
function active(id,val){$(id).setAttribute('aria-pressed',val)}
let dirty=true,wide=false,walking=false,pins=false,index=0,turn=0,tilt=0
function time(dark){
 active('night',dark);active('day',!dark);document.body.classList.toggle('dark',dark)
 sun.color.set(dark?0x95bfff:0xffebcd);sun.intensity=dark?.43:2.69;hemi.intensity=dark?.34:2.17
 hemi.color.set(dark?0x7291ce:0xdbe7ff);hemi.groundColor.set(dark?0x554960:0xe3bc9c)
 scene.fog.color.set(dark?0x212c48:0xe1e4ee);sky.material.uniforms.night.value=dark?1:0;light(dark);dirty=true
}
$('day').onclick=()=>time(false);$('night').onclick=()=>time(true)
const views=[
 ['Balcony',[0,5,0],[1.59,3.51,-13],61],
 ['Banana grove',[.2,4.1,-3],[-6,3.15,-12.5],60],
 ['Water tanks',[-2.6,2.65,-3.8],[-6.36,1.66,-10.4],54],
 ['Coconut palm',[1.2,4.36,-3.1],[5.77,4.2,-15],58],
 ['Courtyard',[1,5,-.56],[13.6,3.28,-10],56],
 ['Gate',[6,2.58,-5.58],[16.2,3.08,-11.05],63],
 ['Satellite dish',[0,5,0],[-10,4.64,-8.18],55],
 ['Rooftops',[9,19,6],[-1,4,-16],58]
]
let timer
function hint(s){clearTimeout(timer);$('hint').textContent=s;$('hint').style.opacity=1;timer=setTimeout(()=>$('hint').style.opacity=0,4300)}
function close(){$('list').hidden=true;$('place').setAttribute('aria-expanded',false)}
function goto(i,mode='orbit'){
 close();index=(i+views.length)%views.length;let [title,from,to,fov]=views[index]
 walking=mode==='walk';wide=mode==='wide';active('wide',wide);active('foot',walking)
 $('joystick').hidden=!walking;controls.enabled=!walking&&!wide
 cam.position.set(...from);controls.target.set(...to);cam.zoom=1
 cam.fov=fov+(innerWidth<innerHeight?17:0);cam.updateProjectionMatrix();controls.update()
 turn=0;tilt=-.016;drag=null
 if(walking){cam.position.set(4,1.68,-4);turn=.85;hint(mobile?'Drag to look · Use the stick to walk':'Drag to look · WASD or arrows to walk')}
 if(wide){cam.position.set(0,5,0);hint('Drag to look around')}
 $('place').innerHTML=(wide?'Panorama':walking?'Walk':title)+' <span style="font-size:11px">⌃</span>'
 document.body.classList.toggle('aerial',index===7)
 ;[...$('list').children].forEach((el,k)=>el.setAttribute('aria-pressed',k===index&&!walking&&!wide))
 dirty=true
}
views.forEach(([name],i)=>{let el=document.createElement('button');el.textContent=name;el.onclick=()=>goto(i);$('list').append(el)})
$('place').onclick=()=>{$('list').hidden=!$('list').hidden;$('place').setAttribute('aria-expanded',!$('list').hidden)}
$('home').onclick=()=>goto(0);$('prev').onclick=()=>goto(index-1);$('next').onclick=()=>goto(index+1)
$('wide').onclick=()=>goto(0,wide?'orbit':'wide');$('foot').onclick=()=>goto(4,walking?'orbit':'walk')
if(!document.fullscreenEnabled)$('full').hidden=true
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
function zoom(k){cam.zoom=Math.min(3,Math.max(.8,cam.zoom*k));cam.updateProjectionMatrix();dirty=true}
$('plus').onclick=()=>zoom(1.25);$('minus').onclick=()=>zoom(.8)
$('labels').onclick=()=>{pins=!pins;active('labels',pins);dirty=true}
const marks=[[1,-7,5.1,-13],[2,-3,.99,-10.5],[3,5.1,7,-15],[5,15.56,3.49,-11.18],[6,-1.44,5.45,-.34],[7,-2,13,-32]].map(([i,...p])=>{
 let el=document.createElement('button');el.className='pin';el.textContent=views[i][0];el.onclick=()=>goto(i);$('pins').append(el)
 return [el,V(...p)]
})
function labels(){
 let occupied=[]
 for(let [el,p] of marks){
  el.hidden=true;if(!pins)continue
  let q=p.clone().project(cam),x=(q.x+1)*.5*innerWidth,y=(1-q.y)*.5*innerHeight
  if(wide){
   let v=p.clone().sub(cam.position),ang=Math.atan2(v.x,-v.z)-turn
   x=innerWidth*(.5+Math.atan2(Math.sin(ang),Math.cos(ang))/span())
   y=innerHeight*.5-innerWidth*(v.y/Math.hypot(v.x,v.z)-tilt)/span()
  }else if(q.z>1||q.z<0)continue
  if(x<57||x>innerWidth-95||y<98||y>innerHeight-85||occupied.some(([a,b])=>Math.abs(x-a)<110&&Math.abs(y-b)<36))continue
  occupied.push([x,y]);el.hidden=false;el.style.left=x+'px';el.style.top=y+'px'
 }
}
const keys=new Set(),stick=$('joystick'),move={x:0,z:0}
onkeydown=e=>{keys.add(e.code);if(e.key==='Escape'){close();if(walking||wide)goto(0)}}
onkeyup=e=>keys.delete(e.code);onblur=()=>keys.clear()
function joy(e){let b=stick.getBoundingClientRect(),x=e.clientX-b.x-48,y=e.clientY-b.y-48,k=Math.max(31,Math.hypot(x,y));move.x=x/k;move.z=-y/k;stick.firstChild.style.transform='translate('+31*move.x+'px,'+(-31*move.z)+'px)'}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);joy(e)}
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))joy(e)}
stick.onlostpointercapture=()=>{move.x=move.z=0;stick.firstChild.style.transform=''}
let drag=null
canvas.addEventListener('pointerdown',e=>{close();$('hint').style.opacity=0;if(!controls.enabled){drag=e;canvas.setPointerCapture(e.pointerId)}})
canvas.addEventListener('pointermove',e=>{if(drag&&drag.pointerId===e.pointerId){
 turn-=(e.clientX-drag.clientX)*(wide?span()/innerWidth:.004);tilt=Math.min(.77,Math.max(-.7,tilt+(e.clientY-drag.clientY)*.003));drag=e;dirty=true
}})
canvas.addEventListener('lostpointercapture',()=>drag=null)
canvas.addEventListener('wheel',e=>{if(!controls.enabled)zoom(e.deltaY>0?.92:1.087)})
controls.addEventListener('change',()=>dirty=true)
function step(dt){
 let f=move.z+(keys.has('KeyW')||keys.has('ArrowUp'))-(keys.has('KeyS')||keys.has('ArrowDown'))
 let s=move.x+(keys.has('KeyD')||keys.has('ArrowRight'))-(keys.has('KeyA')||keys.has('ArrowLeft'))
 if(!f&&!s)return
 let pos=cam.position,dist=dt*3/Math.max(1,Math.hypot(f,s))
 let x=pos.x+dist*(f*Math.sin(turn)+s*Math.cos(turn)),z=pos.z+dist*(-f*Math.cos(turn)+s*Math.sin(turn))
 if(x>-10&&x<14&&z<1&&z> -11&&(x<10||z<-5.6)&&(x>3||Math.hypot(x,z)<8.5)&&(x<3||x>10||z>-9.4)){pos.set(x,1.68,z);dirty=true}
}
// Three adjacent perspective views are reprojected onto a cylinder, preserving verticals.
let panels,screen,ortho
function span(){return Math.min(3.48,Math.min(3.16,innerWidth/innerHeight*2.28)/cam.zoom)}
function panorama(){
 if(!panels){
  panels=[0,1,2].map(()=>new T.WebGLRenderTarget(1,1))
  screen=new T.Scene();ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms:{a:{value:panels[0].texture},b:{value:panels[1].texture},c:{value:panels[2].texture},param:{value:[0,0,0,0]}},
   vertexShader:'varying vec2 xy;void main(){xy=uv-.5;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 xy;uniform sampler2D a,b,c;uniform vec4 param;
   void main(){float i=floor((xy.x+.5)*3.);float angle=param.x*(xy.x-(i-1.)/3.);
   vec2 u=vec2(tan(angle)/param.y,(xy.y*param.z+param.w)/cos(angle))*.5+.5;
   gl_FragColor=i<.5?texture2D(a,u):i<1.5?texture2D(b,u):texture2D(c,u);
   #include <colorspace_fragment>
   }`
  })))
 }
 let w=span(),s=Math.tan(w/6),h=w*innerHeight/innerWidth,hh=(h*.5+Math.abs(tilt))/Math.cos(w/6)
 let density=Math.min(1100,innerWidth/w*r.getPixelRatio()*1.21)
 screen.children[0].material.uniforms.param.value=[w,s,h/hh,tilt/hh]
 for(let i=0;i<3;i++){
  let dest=panels[i];dest.setSize(Math.ceil(2*s*density),Math.ceil(2*hh*density))
  let eye=new T.PerspectiveCamera(2*Math.atan(hh)*180/Math.PI,s/hh,.045,180)
  eye.position.copy(cam.position);eye.rotation.y=-turn-(i-1)*w/3
  r.setRenderTarget(dest);r.render(scene,eye)
 }
 r.setRenderTarget(null);r.render(screen,ortho)
}
function resize(){
 r.setPixelRatio(Math.min(devicePixelRatio,mobile?1.35:2,Math.sqrt(2600000/innerWidth/innerHeight)))
 r.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.fov=views[index][3]+(cam.aspect<1?17:0);cam.updateProjectionMatrix();dirty=true
}
onresize=resize
function draw(){
 if(walking)cam.rotation.set(tilt,-turn,0,'YXZ')
 if(cam.position.y<.45)cam.position.y=.45
 const intended=cam.position.clone()
 if(controls.enabled)avoidWalls()
 sky.position.copy(cam.position)
 if(wide)panorama();else r.render(scene,cam)
 labels();cam.position.copy(intended);dirty=false
}
let last=performance.now()
function tick(now){
 if(walking)step(Math.min((now-last)*.001,.09));last=now
 if(dirty)draw()
 requestAnimationFrame(tick)
}
const query=new URLSearchParams(location.search),preset=query.get('view')
const start=Math.max(0,views.findIndex(([name])=>name.toLowerCase().replace(' ','-')===preset))
resize();time(query.get('time')==='night');goto(start,preset==='panorama'?'wide':preset==='walk'?'walk':'orbit');draw()
$('loader').hidden=true;if(!wide&&!walking)hint(mobile?'Drag to orbit · Pinch to zoom · Two fingers to pan':'Drag to orbit · Scroll to zoom · Right-drag to pan')
requestAnimationFrame(tick)
