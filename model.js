import * as T from './three.js'
const {sin,cos,PI,sqrt,pow,abs,max,min}=Math, tau=PI*2
let seed=583
function r(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296}
const pick=a=>a[Math.floor(r(0,a.length))], V=(...a)=>new T.Vector3(...a)
const tint=(c,k)=>new T.Color(c).multiplyScalar(k)
const up=V(0,1,0), east=V(1,0,0), dir=a=>V(sin(a),0,-cos(a))
const add=(p,d,k=1,y=0)=>p.clone().addScaledVector(d,k).addScaledVector(up,y)
const mid=(p,q,s=.5)=>p.clone().lerp(q,s)
const polar=(px,d,y=0)=>add(V(0,y,0),dir((px-1024)/650),d)
const rust=0x614739, iron=0x353030, cement=0x938677, sand=0xd6ad82
// Seeded fractal grain. Material UVs are in metres except for the leaves.
function texture(type,n=512){
 const data=new Uint8ClampedArray(n*n*4), noise=new Float32Array(n*n)
 for(let m=4;m<=n;m*=2){
  let grid=Float32Array.from({length:m*m},()=>r(-1,1))
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
   let u=x*m/n,v=y*m/n,a=u|0,b=v|0,j=(a+1)%m,k=(b+1)%m
   u-=a;v-=b; noise[i]+=((grid[b*m+a]*(1-u)+grid[b*m+j]*u)*(1-v)+(grid[k*m+a]*(1-u)+grid[k*m+j]*u)*v)*pow(4/m,.22)
  }
 }
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
  let f=noise[i],u=x/n,v=y/n, t=215+f*21+r(-15,15),R=t,G=t,B=t
  if(type==='soil'){
   let g=211+f*31+r(-29,29)+(r()<.025?r(-100,70):0); R=g;G=g-f*4;B=g-f*8
  }else if(type==='leaf'){
   let w=abs(v-.5)*2, a=(u-w*.042+f*.001)*tau
   let g=201+sin(a*112)*11+sin(a*57)*8+sin(a*244)*7+f*19+r(-6,6)+w*14
   R=g;G=g;B=g
   if(w<.026*(1-u*.8)){R=255;G=255;B=183}
   if(f+w*1.8+u>3.84){R=195;G=116;B=65}
  }else if(type==='roof'){
   let h=(u*32)%1
   R=G=B=(h<.14?165:h<.24?248:h<.29?195:218)+f*15+r(-6,6)
  }else if(type==='tiles'){
   let h=v*24%1,x1=(u*15+.5*((v*24|0)%2))%1
   R=G=B=(h<.08||x1<.045?130:192+42*h)+f*17+r(-12,12)
  }else if(type==='dish'&&f>.57){R=178+f*13;G=106-f*23;B=63-f*20}
  else if(type==='bark'){let a=sin(u*132+f)*17+sin(u*258+f)*13;R=G=B=t+a}
  data[i*4]=R;data[i*4+1]=G;data[i*4+2]=B;data[i*4+3]=255
 }
 let tex=new T.DataTexture(new Uint8Array(data.buffer),n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;return tex
}
export function neighborhood(scene,obstacles){
 seed=583
 const mobile=matchMedia("(pointer:coarse)").matches, materials={},batches={},glows=[],spots=[]
 for(let key of ['plaster','roof','tiles','soil','bark','dish','leaf','solid','lit','glass','shade']){
  let map=['solid','lit','glass','shade'].includes(key)?null:texture(key,key==='leaf'||key==='soil'||key==='roof'?512:256)
  let mat=materials[key]=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,map,
   shininess:key==='roof'?26:10,specular:key==='leaf'?0x202217:key==='roof'?0x302620:0x0a0908})
  if(['plaster','roof','soil','bark','tiles'].includes(key)){mat.bumpMap=map;mat.bumpScale=key==='soil'?.046:.017}
  if(key==='leaf')mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*0.12;\n#include <opaque_fragment>')}
 }
 // Pack triangles by material, cutting draw calls on phones.
 function vertex(b,p,c,u,v){
  b.p.push(p.x,p.y,p.z);b.c.push(c.r,c.g,c.b);b.uv.push(u,v)
 }
 function face(a,b,c,d,col,k='solid',uv,colors){
  const buf=batches[k]??={p:[],c:[],uv:[],idx:[]},i=buf.p.length/3
  let color=new T.Color(col)
  if(!uv){let w=a.distanceTo(b)*.4,h=a.distanceTo(d||c)*.4;uv=[0,0,w,0,w,h,0,h]}
  vertex(buf,a,colors?.[0]||color,uv[0],uv[1]);vertex(buf,b,colors?.[1]||color,uv[2],uv[3])
  vertex(buf,c,colors?.[2]||color,uv[4],uv[5]);buf.idx.push(i,i+1,i+2)
  if(d){vertex(buf,d,colors?.[3]||color,uv[6],uv[7]);buf.idx.push(i,i+2,i+3)}
 }
 function box(p,w,h,l,col,k='solid',ang=0){
  let dx=V(cos(ang),0,-sin(ang)).multiplyScalar(w/2),dz=dir(-ang).multiplyScalar(-l/2)
  let pts=[-1,1].flatMap(y=>[-1,1].flatMap(z=>[-1,1].map(x=>add(add(p,dx,x,y*h/2),dz,z))))
  for(let [a,b,c,d] of [[4,5,7,6],[1,0,2,3],[0,1,5,4],[2,6,7,3],[0,4,6,2],[3,7,5,1]])face(pts[a],pts[b],pts[c],pts[d],col,k)
 }
 function tube(a,b,rad,col,n=6,r2=rad,k='solid',caps=false){
  let v=b.clone().sub(a).normalize(),x=v.clone().cross(abs(v.y)>.98?east:up).normalize(),y=v.clone().cross(x),p,q
  let len=a.distanceTo(b)
  for(let i=0;i<=n;i++){
   let t=i/n*tau,d=x.clone().multiplyScalar(cos(t)).addScaledVector(y,sin(t)),s=add(a,d,rad),e=add(b,d,r2)
   if(i){let u=(i-1)/n,m=i/n;face(p,s,e,q,col,k,[u,0,m,0,m,len*.45,u,len*.45]);if(caps){face(a,s,p,null,col,k);face(b,q,e,null,col,k)}}
   p=s;q=e
  }
 }
 const post=(p,h,w,c,k='solid',n=8,w2=w)=>tube(p,add(p,up,h),w,c,n,w2,k,true)
 function wire(p,q,slack,w=.015,c=0x2a2420){
  let a=p;for(let i=1;i<=12;i++){let t=i/12,b=mid(p,q,t);b.y-=4*t*(1-t)*slack;tube(a,b,w,c,4);a=b}
 }
 function flush(){
  for(let [k,b] of Object.entries(batches)){
   const g=new T.BufferGeometry()
   for(let [a,l,s] of [['position',b.p,3],['color',b.c,3],['uv',b.uv,2]])g.setAttribute(a,new T.Float32BufferAttribute(l,s))
   g.setIndex(b.idx);g.computeVertexNormals();let mesh=new T.Mesh(g,materials[k]);scene.add(mesh)
   mesh.receiveShadow=true;mesh.castShadow=k!=='soil'&&k!=='shade';delete batches[k]
  }
 }
 // Soft contact shadows in a ground atlas, with a worn lane to the gate.
 let atlas=document.createElement('canvas');atlas.width=atlas.height=1536
 let ctx=atlas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,1536,1536);ctx.translate(768,768);ctx.scale(24,24)
 function shade(p,w,h=w,alpha=.6,angle=0,color='42,27,16'){
  ctx.save();ctx.translate(p.x,p.z);ctx.rotate(-angle);ctx.scale(w,h)
  let g=ctx.createRadialGradient(0,0,0,0,0,1)
  for(let [s,a] of [[0,1],[.52,.64],[1,0]])g.addColorStop(s,'rgba('+color+','+a*alpha+')')
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 function ground(){
  const g=new T.PlaneGeometry(220,220,70,70);g.rotateX(-PI/2)
  let pos=g.attributes.position,uv=g.attributes.uv,colors=[]
  for(let i=0;i<pos.count;i++){
   let x=pos.getX(i),z=pos.getZ(i),soil=sin(x*1.3+sin(.8*z))+sin(z*1.6)+cos(x*.65+z*.29)
   pos.setY(i,-.008+soil*.005+r(-.004,.004));uv.setXY(i,x/6,z/6)
   let c=tint(sand,r(.88,1.08)+soil*.046);colors.push(c.r,c.g,c.b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  let tex=new T.CanvasTexture(atlas);tex.flipY=false;tex.colorSpace=T.SRGBColorSpace
  let mat=materials.soil.clone();mat.onBeforeCompile=s=>{
   s.uniforms.atlas={value:tex};s.fragmentShader='uniform sampler2D atlas;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=texture2D(atlas, vMapUv * .09375 + .5).rgb;')
  }
  let m=new T.Mesh(g,mat);m.receiveShadow=true;scene.add(m)
 }
 // Local coordinates for façades and their projecting trim.
 function frame(p,ang){
  const x=V(cos(ang),0,-sin(ang)),z=V(sin(ang),0,cos(ang))
  const pt=(a,y,b)=>add(add(p,x,a,y),z,b)
  return [pt,(a,y,b,w,h,d,c,k='solid')=>box(pt(a,y,b),w,h,d,c,k,ang)]
 }
 function hip(p,ang,w,d,rise,c,tile=false,detail=true){
  const [pt,B]=frame(p,ang), W=w/2,D=d/2,edge=[pt(-W,0,D),pt(W,0,D),pt(W,0,-D),pt(-W,0,-D)]
  let ridge=edge.map((_,i)=>pt((i===1||i===2?1:-1)*max(0,W-D),rise,(i<2?1:-1)*max(0,D-W)))
  B(0,-.1,0,w,.2,d,tint(c,.71),'plaster');B(0,-.23,0,w-.18,.09,d-.18,0x473832)
  for(let i=0;i<4;i++){
   let j=(i+1)%4,a=edge[i],b=edge[j],e=ridge[i],f=ridge[j],len=a.distanceTo(b),h=min(W,D),s=tile?4.6:6.6
   face(a,b,f,e,c,tile?'tiles':'roof',[0,0,len/s,0,(len-h)/s,h/s,h/s,h/s])
   tube(a,e,.065,tint(c,1.1),6);tube(a,b,.051,c,6)
   if(e.distanceTo(f)>.1)tube(e,f,.09,c,8)
   if(detail&&!tile)for(let t=.34;t<len;t+=.37){
    let m=min(h,t,len-t),base=mid(a,b,t/len)
    tube(base,add(base,dir(-ang-i*PI/2),m,rise*m/h),.022,tint(c,1.02),4)
   }
  }
 }
 function house(p,ang,w,d,floors,c,roof,rise,style='',far=false){
  let H=3.15*floors+.34,[pt,B]=frame(p,ang)
  obstacles.push([p,ang,w/2+.91,d/2+.91,H+rise+.19]);shade(p,w*.96,d*.9,.94,ang);B(0,H/2,0,w,H,d,c,'plaster')
  B(0,.29,0,w+.11,.58,d+.11,tint(c,.45),'plaster')
  B(0,H-.15,0,w+.2,.22,d+.2,tint(c,.67))
  hip(pt(0,H,0),ang,w+1.35,d+1.35,rise,roof,style==='tile',!far)
  for(let j=0;j<4;j++){
   let width=j%2?d:w,depth=j%2?w:d,angle=ang+j*PI/2
   let [P,F]=frame(add(p,dir(-angle),-depth/2),angle)
   let n=max(2,Math.round(width/3.36))
   for(let y=0;y<floors;y++){
    let base=.24+3.15*y
    if(!far&&y&&style!=='grey')F(0,base,0,width+.04,.16,.19,tint(c,.8),'plaster')
    for(let i=0;i<n;i++){
     let x=width*((i+.5)/n-.5),door=!y&&i===Math.floor(n/2),small=style==='grey'&&i%3===1
     let balcony=(style==='flats'||style==='peach')&&i%2===0&&y&&j%2===0
     let h=door?2.38:small?.65:balcony?2.17:1.42,ww=door?1.25:small?.94:balcony?2.63:1.65,b=base+2.54-h,cy=b+h/2
     let edge=style==='grey'&&i===0?0xdf8780:style==='peach'?0x965848:0xe7daca
     F(x,cy,.032,ww+.16,h+.15,.09,edge)
     F(x,cy,.087,ww,h,.07,door?iron:pick([0x353338,0x3c3735,0x485051,0x25212a]),!door&&r()<.5?'lit':'glass')
     if(far)continue
     F(x,b,.138,ww+.28,.078,.25,edge)
     F(x,cy+h*.5+.1,.13,ww+.19,.061,.31,tint(c,.7))
     if(door){F(x+.43,cy,.171,.08,.2,.09,cement);F(x,base-.14,.28,1.75,.28,.65,cement);continue}
     for(let m=-1;m<=1;m++)F(x+m*ww*.48,cy,.15,.044,h,.036,0xb6aea1)
     F(x,cy+.28*h,.161,ww,.043,.036,0x8b8176)
     if(balcony){
      F(x,base,.4,ww+.32,.18,1.05,0xb38b79)
      for(let k of [-1,1])F(x+k*ww*.5,base+1.35,.45,.27,2.72,.85,c,'plaster')
      for(let k=0;k<6;k++)F(x,base+.21+.17*k,.91,ww,.035,.035,iron)
      for(let k of [-1,0,1])F(x+ww*k*.33,base+.55,.91,.036,1.1,.032,iron)
     }else if(r()<.21){
      F(x+ww*.5+.42,cy+.26,.23,.77,.52,.45,0xd5cbb8)
      tube(P(x+ww*.5+.51,cy+.26,.45),P(x+ww*.5+.51,cy+.26,.48),.2,0x736963,10,.2,'solid',true)
     }
    }
   }
   if(!far){let a=P(width/2-.19,.09,.17);post(a,H,.052,0x766458);tube(add(a,up,H),P(width/2-.19,H,.58),.06,0x736957)}
  }
 }
 function tank(p,axis,length,rad,old=false,closed=false){
  let at=f=>add(p,axis,length*f),color=old?0x514b49:0x25252a
  let bands=[[0,.77],[.025,.88],[.08,.97],[.13,1],[.86,1],[.93,.96],[.98,.9],[1,.82]]
  for(let i=1;i<bands.length;i++){
   let [s,u]=bands[i-1],[t,v]=bands[i];tube(at(s),at(t),rad*u,color,26,rad*v,old?'bark':'plaster')
  }
  for(let i of [.13,.24,.48,.52,.75,.86])tube(at(i),at(i+.017),rad*1.018,old?0x615954:0x3e3c3d,26)
  tube(at(0),at(.007),rad*.78,old?0x875433:color,26,rad*.78,'plaster',true)
  tube(at(.994),at(1),rad*.83,old?0x855d37:color,26,rad*.82,'plaster',true)
  if(!closed){
   tube(at(1),at(1.055),rad*.37,iron,24,rad*.37,'solid',true)
   tube(at(1.055),at(1.056),rad*.32,0x100f11,24,rad*.32,'solid',true)
   if(old)for(let i=0;i<9;i++){
    let d=V(axis.z*cos(i*tau/9),sin(i*tau/9),-axis.x*cos(i*tau/9))
    tube(add(at(1),d,.36*rad),add(at(.997),d,.74*rad),.036,0x695442,5)
   }
  }
 }
 function tower(p,h,big){
  let [P,B]=frame(p,-.2),s=big?1.65:.82
  for(let i of [-1,1])for(let j of [-1,1]){
   post(P(i*s,0,j*s),h+2,.052,iron)
   for(let y=0;y<h-.01;y+=2){
    let k=min(h,y+2);tube(P(i*s,y,j*s),P(j*s,k,-i*s),.032,rust,4)
    tube(P(i*s,k,j*s),P(j*s,k,-i*s),.036,iron)
   }
  }
  B(0,h,0,s*2+.3,.17,s*2+.3,iron)
  for(let y of [h+1,h+1.8])for(let i of [-1,1]){
   B(0,y,s*i,s*2,.045,.045,iron);B(s*i,y,0,.045,.045,s*2,iron)
  }
  if(big){for(let i of [-1,1])for(let j of [-1,1])tank(P(.8*i,h,.8*j),up,1.99,.76);for(let j of [-1,1])tank(P(.8*j,h+2,-.6),up,1.64,.72)}
  else tank(P(0,h,0),up,1.74,.72)
 }
 // Skyline behind the grove
 house(V(-32,0,1),1.58,12,11,3,0xd5c3a5,0xab8e7b,2.9,'flats')
 house(V(-29,0,-14),1.15,15,14,2,0xf1b48d,0x938c86,7.15,'tile')
 house(V(-30,0,-33),.48,23,13,5,0xf8ad61,0xc68b75,3.6,'flats')
 house(V(-14,0,-29), .42,10,12,3,0xb7b7a4,0xe2c6aa,3.12,'flats')
 house(V(0,0,-37),.03,21,12,3,0xaaa9a2,0xe1bfa8,3.45,'grey')
 house(V(21,0,-42),-.47,20,11,3,0xe4b27d,0x906752,1.05,'flats')
 house(V(32,0,-23),-.91,22,14,3,0xe4a67e,0xbd8972,2.4,'peach')
 house(V(29,0,-7),-1.21,12,10,2,0xa69375,0x96816b,.45,'grey')
 tower(polar(607,27),8.01,true);tower(polar(943,28),9.52,false);tank(V(4,9.95,-32),up,1.72,.77)
 for(let i=0;i<22;i++){
  let p=add(V(),dir(i*tau/22),r(58,68));house(p,i*tau/22,r(10,15),11,pick([2,3,4]),pick([0xc88b63,0xabb3a2,0xdcbd97,0xcda380]),pick([0x8e7063,0x956151,0x90817b]),r(2,4),'',true)
 }
 for(let i=0;i<5;i++)house(V((i-2)*16,0,26),PI,12,11,i%2+2,0xdab391,0xa37663,3,'flats',true)
 flush()

 // The gate, outbuilding, fence and distribution poles
 const gate=polar(1646,19),ga=-1.32
 {
  let [P,B]=frame(gate,ga)
  for(let s of [-1,1]){
   B(s*1.68,1.62,0,3.33,3.22,.12,0x52382e,'plaster')
   B(s*3.53,1.76,0,.38,3.55,.47,cement,'plaster')
   B(s*7.25,1.34,-.07,7,2.7,.27,0x97816b,'plaster')
   B(s*7.25,2.72,-.07,7.2,.12,.35,cement)
   for(let i=0;i<=9;i++){
    let x=s*(.08+i*.355)
    B(x,1.65,.081,.037,3.25,.042,iron)
    post(P(x,3.25,0),.17,.042,iron,'solid',5,.003)
   }
   for(let y of [.16,2.54,3.18])B(s*1.68,y,.11,3.33,.076,.065,rust)
   B(s*.21,1.46,.15,.21,.07,.095,iron)
  }
  B(-1.03,1.89,.13,.44,.58,.02,0xc4b99e)
  for(let i=0;i<6;i++)B(-1.03,2.09-i*.061,.15,r(.16,.34),.012,.01,iron)
  shade(gate,8,1.5,.86,ga)
  for(let j of [-1,1]){
   let a=P(-5.45,-.1,-1+j*.73);post(a,9.4,.14,0x60534a,'bark',8,.094)
   for(let y of [7.5,8.35,9.18]){
    B(-5.45,y,-1+j*.73,2.15,.084,.09,iron)
    for(let i of [-1,0,1]){
     let p=P(-5.45+.83*i,y,-1+j*.73);post(p,.25,.054,0xb09d87)
     for(let t of [.08,.14,.2])post(add(p,up,t),.037,.082,0x51453c)
     wire(add(p,up,.25),P(17,y-.64+i*.26,-1+j*1.1),r(.86,1.6),.016)
    }
   }
  }
  B(-5.45,5.84,-1,1.35,1.5,1.5,0x393534,'plaster')
  for(let i=0;i<15;i++)B(-6.1+i*.09,5.84,-.21,.042,1.29,.19,iron)
  post(P(-3.68,-.08,.57),8.42,.095,cement)
  for(let i=0;i<17;i++){
   let h=r(5.45,8.1),p=P(-5.45,h,-.21),b=P(-3.68,h+r(-.6,.5),.56)
   wire(p,b,r(.01,.55),.018);wire(b,P(11,r(4.7,7.12),1.6),r(.12,1),r(.011,.024))
   wire(p,P(-17,r(4.7,9),-6),r(.45,1.4))
  }
 }
 {
  let p=polar(1321,16.7),[P,B]=frame(p,-.6)
  obstacles.push([p,-.6,2.03,2.2,2.75]);B(0,1.18,0,3.4,2.38,3.6,0x664633,'plaster');B(0,2.44,0,3.84,.15,4.17,0x625148,'roof')
  B(.37,1.06,1.85,1.21,2.11,.12,0x48342a,'bark');B(-.92,.44,2,.52,.88,.14,0xb39978)
  for(let i=0;i<18;i++)B(-1.66+i*.19,1.2,1.824,.02,2.39,.035,rust)
  shade(p,3,3,.86)
  for(let i=0;i<10;i++){
   let a=V(-19+i*2.6,0,-16.7);post(a,2.23,.064,rust)
   box(add(a,east,1.3,1),2.6,2,.08,pick([0x736252,0x765548,0x63564e]),'roof')
  }
 }
 // Ochre house on the right with cantilevered, grilled veranda
 {
  let p=V(16,0,-1.05),ang=-1.97,[P,B]=frame(p,ang),c=0xc09456
  obstacles.push([P(0,0,.5),ang,5.3,5.11,9.55]);B(0,3.34,0,9,6.69,7,c,'plaster');shade(p,8,7,.91,ang)
  hip(P(0,6.84,.48),ang,10.2,9.67,2.56,0xb0a18a)
  B(-1.52,3.31,4.2,6.15,.27,1.69,c);B(-1.5,3.84,4.95,6.14,1.03,.19,c,'plaster')
  for(let i of [-4.41,1.41])B(i,5.01,4.2,.33,3.47,1.7,c,'plaster')
  B(-1.5,6.51,4.98,6.15,.42,.25,c)
  for(let i=0;i<24;i++)B(-4.19+i*.234,5.31,4.98,.038,1.99,.048,iron)
  for(let i=0;i<4;i++)B(-1.5,4.52+i*.53,4.98,5.8,.038,.04,iron)
  B(-1.5,5.22,3.55,5.76,2.55,.13,0x292222,'lit')
  for(let i=0;i<10;i++)B(r(-4,.84),4.15,4.13,.38,r(1.1,2),.59,pick([0x405878,0x744137,rust,iron]),'bark')
  B(-2.4,1.34,3.59,1.28,2.69,.21,iron);B(-2.4,1.34,3.71,1.11,2.52,.08,0x553526,'bark')
  for(let y of [.72,1.94])B(-2.4,y,3.78,.82,.9,.086,0x41261a,'plaster')
  B(-2.86,1.32,3.88,.14,.09,.05,cement)
  B(1.08,3.4,3.96,.15,6.78,.15,0x6d5441)
  for(let side of [1,-1])for(let y of [1.8,4.98])for(let i of [-1,1]){
   B(4.54*side,y,i*1.64,.13,1.54,1.29,iron,'lit');B(4.66*side,y,i*1.64,.032,1.61,.06,cement)
  }
  post(P(.8,0,4.54),.94,.37,0x254677);B(-2.41,.093,3.99,1.93,.18,1,cement)
 }
 // Fallen tanks
 for(let [x,d,angle,old] of [[423,11.76,-.15,true],[663,11.91,-1.32,true],[860,11.12,.26,true],[480,5.75,.14,true]]){
  let p=polar(x,d,.825),axis=dir(angle).negate()
  tank(add(p,axis,-1.21),axis,2.42,.84,old,x===860);shade(p,1.29,2.15,.94,angle)
 }
 // Rusted offset reflector just outside the balcony
 {
  const p=polar(116,1.55,5.43),a=1.23,axis=V(sin(a),.24,cos(a)).normalize(),dx=V(cos(a),0,-sin(a)),dy=axis.clone().cross(dx)
  const pt=(t,h)=>add(add(add(p,dx,.439*h*cos(t)),dy,.46*h*sin(t)),axis,.081*h*h)
  const uv=(t,h)=>[.5+.5*h*cos(t),.5+.5*h*sin(t)]
  for(let i=0;i<64;i++){
   let s=i*tau/64,t=(i+1)*tau/64
   for(let j=0;j<10;j++){
    let h=j/10,k=(j+1)/10
    face(pt(s,h),pt(s,k),pt(t,k),pt(t,h),0xe5ded1,'dish',[...uv(s,h),...uv(s,k),...uv(t,k),...uv(t,h)])
   }
   tube(pt(s,1),pt(t,1),.009,0x8e8474)
  }
  for(let i=0;i<4;i++){let b=pt(i*PI/2,.24);tube(b,add(b,axis,.012),.012,iron,8,.012,'solid',true)}
  let head=add(add(add(p,axis,.29),dy,-.21),dx,.134),base=add(pt(-PI/2,1),axis,.038)
  tube(pt(-PI/2,1),base,.025,rust);tube(base,head,.024,rust,4);tube(head,add(head,axis,.11),.048,iron,12,.046,'solid',true)
  tube(add(head,axis,.11),add(head,axis,.126),.041,cement,10,.04,'solid',true)
  let start=add(head,axis,.065),prev=start
  for(let i=1;i<23;i++){let t=i/22,b=add(add(start,dx,-.34*sin(PI*t)),dy,-.83*t*t);tube(prev,b,.008,0x17151a);prev=b}
  wire(prev,add(p,up,-1.32),.07,.008);let back=add(p,axis,-.09),mount=add(add(back,dx,-.66),up,-.41);tube(mount,back,.031,iron);tube(add(mount,up,-5.4),mount,.041,iron);tube(p,back,.069,rust);wire(add(p,up,-1.32),mount,.14,.01)
 }
 flush()
 // Banana leaves are split into independently drooping ribbons along the midrib.
 function banana(p,H,size,lite=false){
  let a=r(0,tau),top=add(p,dir(a),r(.02,.43),H),width=.124*size
  tube(p,top,width*1.47,0x84643a,9,width*.69,'bark')
  shade(p,2.4*size,2.18*size,.74);shade(p,.74,.65,.93)
  for(let i=0;i<(lite?7:17);i++){
   let d=dir(i*2.4+a),side=dir(i*2.4+a+PI/2),base=mid(p,top,r(.22,.98))
   let q=add(base,d,width*1.28),l=r(.37,1.63),m=add(q,d,r(.066,.36),-l*.32),b=add(m,d,r(-.05,.21),-l*.68)
   if(b.y<0)b.y=.04
   let w=r(.04,.129),c=pick([0x70452d,0x925538,0xb88048,0x47291c,0x895835])
   face(q,add(m,side,w),b,add(m,side,-w),c,'bark');tube(m,b,.019,c,3,.004)
  }
  let count=lite?8:12
  for(let i=0;i<count;i++){
   let age=i/count,theta=a+i*2.4+r(-.28,.28),d=dir(theta),side=dir(theta+PI/2)
   let s=add(top,d,.035,-age*.65),len=size*r(2.08,3.34),long=len*(.26+min(1,age*2)*.76),lift=len*(1.03-age*.83),fall=len*(.16+age*.67),bend=r(-.42,.42)
   let w=r(.36,.54)*size*(i===0?.43:1),roll=r(-.68,.68),n=lite?7:mobile?16:23
   let col=i===0?0x94bb42:age>.79&&r()<.42?pick([0x867339,0x946236]):pick([0x55802f,0x698744,0x3c602c,0x607838,0x355b27,0x385126,0x7f983b])
   let spine=t=>add(add(s,d,long*(1.22*t-.22*t*t),lift*(1.6*t-.6*t*t)-fall*t*t*t),side,bend*t*t)
   let pt=(t,u,flop=0)=>{
    let ww=w*pow(max(0,sin(PI*max(0,(t-.115)/.885))),.52)*(1.2-.36*t)
    return add(add(spine(t),side,ww*u*cos(roll),ww*(u*roll-abs(u)*(.28+.24*sin(16*t+theta))-u*u*flop)),d,.18*ww*abs(u))
   }
   for(let j=0;j<n;j++){
    let t=j/n,e=(j+1)/n
    if(j<3||(!mobile&&!lite))tube(spine(t),spine(e),.029*(1-t)+.004,0xa5b252,4,.029*(1-e)+.003)
    if(e<.115)continue
    for(let k of [-1,1]){
     let torn=!lite&&r()<(.17+.43*age)&&t>.21, tear=torn?r(.04,.28)/n:0,flop=torn?r(.11,.79):0,u=torn?r(.68,1):1
     let c=tint(col,r(.81,1.12)*(k===1?1:.85)),h=tint(c,.68),l=tint(c,1.26)
     face(spine(t),spine(e),pt(e-tear,k*u,flop),pt(t+tear,k*u,flop),c,'leaf',[t,.5,e,.5,e,.5+.5*k,t,.5+.5*k],[h,h,l,l])
    }
   }
  }
 }
 for(let [x,d,h,s] of [[214,14,4.84,1],[305,12.42,4.62,1],[399,14.4,4.37,1.12],[501,12.9,3.48,.8],[563,15,4.35,1],[635,15,4.74,1],[757,11.94,3.28,.96],[817,13.3,2.1,.71],[931,13.2,3.39,1.12],[1020,12.9,3.72,1],[1101,12.43,3.01,.91],[693,14,2.2,.59],[550,11.94,1.14,.51]])banana(polar(x,d),h,s)
 flush()
 for(let row=0;row<(mobile?2:3);row++)for(let i=0;i<14;i++)banana(polar(161+i*69+r(-29,29),16.9+row*2.54+r(-1,1)),r(3,5.4),r(.79,1.18),true)
 flush()
 function coconut(p,H,scale,far=false){
  let bend=dir(r(0,tau)),stem=t=>add(p,bend,.33*sin(t*3.7),H*t),top=stem(1)
  shade(p,2.38,2.38,.76)
  let steps=far?10:61
  for(let i=0;i<steps;i++){
   let t=i/steps,w=(.19+.19*pow(1-t,7))*scale
   tube(stem(t),stem(t+1/steps),w,tint(0x89705a,r(.54,1.02)),9,w*.926,'bark')
  }
  for(let i=0;i<(far?12:34);i++){
   let a=i*2.4+.77,d=dir(a),side=dir(a+PI/2),t=i/(far?12:34),len=scale*r(3.1,4.62),h=len*(1.21-1.63*t),drop=len*(.48+.34*t),sway=r(-.48,.48)
   let arc=f=>add(add(top,d,len*min(.97,.17+t*1.54)*sin(f*1.43),h*f-drop*f*f),side,sway*f*f)
   let col=pick([0x375326,0x52602e,0x4a6026,0x344a21,0x607335,0x6b7736])
   if(t>.95)col=0x897345
   for(let j=0;j<12;j++)tube(arc(j/12),arc((j+1)/12),.066*scale*(1-j/12),0x736533,5,.066*scale*(1-(j+1)/12))
   let n=far?10:mobile?41:61
   for(let j=1;j<=n;j++)for(let k of [-1,1]){
    let f=j/(n+1),m=arc(f),w=scale*(.17+.74*sin(PI*f)**.58)*r(.83,1.11),end=add(add(m,side,k*w*.69,-w*r(.49,1.09)),d,w*.42)
    let q=mid(m,end);q.y+=.145*w
    let v=arc(f+.65/n).sub(m),c=tint(col,r(.71,1.35))
    face(m,add(m,v),add(q,v),q,c);face(q,add(q,v),end,null,c)
   }
  }
  for(let i=0;i<15;i++){let q=add(top,dir(i*2.4),.38*scale,r(-.7,-.14));post(q,.29*scale,.154*scale,pick([0x878037,0x6d5530,0xa88746]))}
 }
 coconut(polar(1235,15.9),6.29,1.09)
 for(let i of [61,562,882,1389,1872,2376,2871,3220])coconut(polar(i,41),r(6,8),1.18,true)
 flush()
 // Branching canopy, firewood, roadside scrub and scattered pebbles
 function tree(p,H,w){
  let top=add(p,dir(r(0,tau)),.22,H*.54);shade(p,w*1.45,w*1.23,.84)
  tube(p,top,H*.04,rust,8,H*.023,'bark')
  for(let j=0;j<24;j++){
   let t=r(.1,1),d=dir(j*2.4),b=add(top,d,w*t,H*(.47-.33*t)+r(-.4,.4))
   let m=mid(top,b);m.y-=.34
   tube(top,m,H*.014,0x503927,5,.034);tube(m,b,.04,0x563a27,4,.012)
   for(let k=0;k<(mobile?58:108);k++){
    let a=dir(r(0,tau)),q=add(b,a,w*r(.01,.47),w*r(-.33,.33)),v=dir(r(0,tau)),side=V(-v.z,0,v.x)
    let l=r(.062,.2)*Math.min(1.4,w*.63),c=tint(pick([0x406022,0x4d692b,0x375123,0x729035]),max(.33,.9+(q.y-b.y)*.65))
    face(add(q,v,-l),add(q,side,l*.49,l*.44),add(q,v,l,r(-l,l)),add(q,side,-l*.49),c)
   }
  }
 }
 for(let [x,d,h,w] of [[1056,22,8.49,3.65],[1415,15.2,4.45,2.42],[1732,14,3.37,1.15],[160,12,3.78,2.25],[815,23,6.7,2.4],[1351,23,5.5,2.86],[377,21,6.3,2.55],[1981,22,5,2.1]])tree(polar(x,d),h,w)
 for(let i=0;i<8;i++)tree(V(r(-22,22),0,r(10,17)),r(4,8),r(2,3))
 flush()
 for(let i=0;i<127;i++){
  let p=polar(r(1128,1334),r(11.42,14.2),r(.06,.47)),d=dir(r(0,tau)),w=r(.032,.125)
  let q=add(p,d,r(.39,1.67),r(-.04,.28));tube(p,q,w,pick([rust,0x75543c,0x956448,0x604333]),6,w*.68,'bark',true)
  if(i%3===0)tube(mid(p,q),add(mid(p,q),dir(i),.31,.34),w*.6,rust,5,.022)
  shade(p,1.23,.82,.31)
 }
 for(let i=0;i<(mobile?1800:3200);i++){
  let p=polar(r(90,1890),r(3.34,18),.015),w=r(.012,.069)
  if(i%5===0&&p.z< -3){let d=dir(i);face(p,add(p,d,.073,.046),add(p,d,.246),add(p,east,.052),pick([0x62402c,0xac7444,0xaa956a,0x63432b]));continue}
  if(p.x>4&&p.z< -1)w*=.6
  face(add(p,east,-w),add(p,dir(i),w,w*.6),add(p,east,w),add(p,dir(i),-w),pick([0x67472f,0x947459,0xb29b82,0xe2c094,0x87634c]))
 }
 for(let j=0;j<150;j++){
  let p=polar(r(125,1280),r(10.25,16.5));shade(p,.74,.68,.52)
  for(let i=0;i<42;i++){
   let q=add(p,dir(i),r(0,.56)),d=dir(i*2.4)
   face(q,add(q,d,.056),add(q,dir(i),r(.05,.23),r(.06,.37)),null,pick([0x576329,0x849044,0x4d5728]))
  }
 }
 for(let j=0;j<32;j++){
  let p=polar(pick([740,1495,1510])+r(-29,29),r(11.8,12.34),.1)
  if(p.x>3)p.multiplyScalar(1.51)
  p.y=r(-.07,-.014);let c=pick([0xb0ada2,0x728891,0x787467,0x9c8763,0xe3d6bc])
  let apex=add(p,dir(j),.062,.19+.094*sin(j))
  tube(p,apex,.16,c,6,.112,'plaster',true);tube(apex,add(p,up,.27),.112,c,6,.043,'plaster',true);post(add(p,up,.27),.057,.086,c);shade(p,.47,.51,.52)
 }
 flush();ground()
 // Warm pools on the earth at night
 let gc=document.createElement('canvas');gc.width=gc.height=128;let cx=gc.getContext('2d'),gradient=cx.createRadialGradient(64,64,0,64,64,64)
 for(let [f,a] of [[0,1],[.12,.45],[.4,.12],[1,0]])gradient.addColorStop(f,'rgba(255,190,105,'+a+')')
 cx.fillStyle=gradient;cx.fillRect(0,0,128,128)
 let sm=new T.SpriteMaterial({map:new T.CanvasTexture(gc),blending:T.AdditiveBlending,transparent:true,depthWrite:false})
 for(let p of [polar(1596,17.9,3.7),polar(1831,10.9,3.02),polar(1342,14.34,2.14),polar(367,21,5.2),V(1,4,7)]){
  let l=new T.PointLight(0xffaf59,0,10,1.65);l.position.copy(p);scene.add(l);spots.push(l)
  let glow=new T.Sprite(sm);glow.position.copy(p);glow.scale.setScalar(2.5);scene.add(glow);glows.push(glow)
 }
 return dark=>{
  materials.lit.emissive.set(dark?0xffac50:0);materials.lit.emissiveIntensity=.94
  materials.glass.emissive.set(dark?0x261d19:0)
  for(let l of spots){l.visible=dark;l.intensity=21}
  for(let g of glows)g.visible=dark
 }
}
