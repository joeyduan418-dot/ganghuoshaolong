const rand=Math.random,clamp=x=>Math.max(0,Math.min(1,x)),{sin,cos,PI}=Math
let W,H,D,scene=-1,p=0,x=.5,y=.5,down=false,last=0,energy=0,stamp=0,locked=0,waterAt=-1000,stream,moving=-10000,handTime=0
const table=Float32Array.from({length:4096},(_,i)=>Math.sin(i*2*Math.PI/4096)),waveSin=t=>table[(t*651.89865|0)&4095],waveCos=t=>table[((t*651.89865|0)+1024)&4095]
let N=innerWidth<700?38000:72000, A=()=>new Float32Array(N),X=A(),Y=A(),vx=A(),vy=A(),seed=A(),depth=A(),phase=A(),data=new Float32Array(N*6),maps={},sparks=[],rings=[],trail=[],brush=[],flip=1,polarity=1,prevX=.5,prevY=.5,flowX=0,flowY=0,birth=0,init=false,traceTime=0
const gl=view.getContext('webgl',{alpha:false,antialias:false}),c=gl?null:view.getContext('2d')
function resize(){W=innerWidth;H=innerHeight;D=Math.min(devicePixelRatio,1.65);view.width=W*D;view.height=H*D;if(gl)gl.viewport(0,0,view.width,view.height);else c.setTransform(D,0,0,D,0,0)}
onresize=resize;resize()
let screen
if(gl){
 let prog=gl.createProgram()
 function shader(type,source){
 let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
 gl.attachShader(prog,s)}
 shader(gl.VERTEX_SHADER,'attribute vec2 pos;attribute vec3 col;attribute float size;uniform vec3 screen; varying vec3 color; void main(){gl_Position=vec4((pos/screen.xy*2.-1.)*vec2(1.,-1.),0.,1.);gl_PointSize=size*screen.z;color=col;}')
 shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 color;void main(){vec2 xy=gl_PointCoord-.5; float r=max(0.,1.-dot(xy,xy)*4.);gl_FragColor=vec4(color*r*r,1.);}')
 gl.linkProgram(prog);gl.useProgram(prog)
 screen=gl.getUniformLocation(prog,'screen')
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 for(let [name,size,offset] of [['pos',2,0],['col',3,8],['size',1,20]]){
 let k=gl.getAttribLocation(prog,name);gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,size,gl.FLOAT,false,24,offset)}
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
}
function present(){
 if(gl){
 gl.clearColor(.019,.012,.009,1);gl.clear(gl.COLOR_BUFFER_BIT)
 gl.uniform3f(screen,W,H,D);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);gl.drawArrays(gl.POINTS,0,N)
 }else{
 let w=view.width,h=view.height,img=c.createImageData(w,h),pixels=img.data
 new Uint32Array(pixels.buffer).fill(0xff030305)
 for(let j=0;j<data.length;j+=6){
 let u=Math.round(data[j]*D),v=Math.round(data[j+1]*D)
 if(u<0||v<0||u>=w||v>=h)continue
 let a=(v*w+u)*4,f=data[j+5]*D
 for(let b=0;b<3;b++){let light=data[j+2+b]*f*115;pixels[a+b]+=light;if(f>1.5){pixels[a+b+4]+=light*.36;pixels[a+b+4*w]+=light*.36}if(f>3)pixels[a+b+4*w+4]+=light*.48}
 }c.putImageData(img,0,0)
 }
}
for(let i=0;i<N;i++){X[i]=rand()*W;Y[i]=rand()*H;seed[i]=rand();depth[i]=rand()-.5;phase[i]=rand()*6.28}
function split(v){v=(v|v<<8)&0x00ff00ff;v=(v|v<<4)&0x0f0f0f0f;v=(v|v<<2)&0x33333333;return (v|v<<1)&0x55555555}
function sample(img,key,n,cols){
 let canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width=Math.floor(img.width/cols)-2,cut=key===1?436:Math.floor(img.height/cols),top=n>=2?cut:0,h=canvas.height=n>=2?img.height-cut:cut
 g.drawImage(img,-Math.floor(n%2*img.width/2)-1,-top)
 let rgb=g.getImageData(0,0,w,h).data,all=[]
 for(let k=0;k<rgb.length;k+=4){
 let v=Math.max(rgb[k],rgb[k+1])
 if(v<25||rand()>Math.min(.98,v/165))continue
 let u=(k>>2)%w,j=Math.floor((k>>2)/w)
 if(key===2&&j<311)continue
 all.push({k,m:split(u*1023/w)|split(j*1023/h)<<1})
 }
 all.sort((a,b)=>a.m-b.m)
 let target=new Float32Array(N*5)
 for(let i=0;i<N;i++){
 let j=i*5,k=all[Math.floor(i/N*all.length)].k
 target[j]=((k>>2)%w+rand())/w-.5;target[j+1]=(Math.floor((k>>2)/w)+rand())/h-.5
 if(key===1){
 target[j+1]=(target[j+1]+.5)*h/510-([219,221,216,249][n]/510)
 target[j]*=.92
 }
 let gain=key==="soul"?.54:key===5?.58:.82
 for(let a=0;a<3;a++)target[j+2+a]=gain*rgb[k+a]/255
 }
 maps[key+'-'+(key===1&&n===3?2:n)]=target
}
async function loadArt(){
 for(let key of ['soul',1,'dance',5,3,2]){
 let im=new Image();im.src=key+(key===5?'.webp':'.png');await im.decode()
 let cols=[1,3,5].includes(key)?2:1
 for(let n=0;n<cols*cols;n++){
 if(key===1&&n===2||key===3&&n>2||key===5&&n===1)continue
 sample(im,key,n,cols);await new Promise(r=>setTimeout(r,12))
 }
 }
}
loadArt()
let layer=document.createElement('canvas');view.after(layer)
let ink=layer.getContext('2d')
layer.style.pointerEvents='none'
function emit(X,Y,num,speed){
 for(let i=0;i<num;i++)sparks.push({x:X,y:Y,vx:(rand()-.5)*speed*1.6,vy:-(rand()+.18)*speed,life:.5+rand()*1.5})
}
function shower(dt,t){
 if(layer.width!==view.width||layer.height!==view.height){layer.width=view.width;layer.height=view.height;ink.setTransform(D,0,0,D,0,0)}
 let g=ink;g.clearRect(0,0,W,H);g.globalCompositeOperation='lighter'
 if(scene===4&&p<3){
 let power=(burnAt===null?.15:.69+.27*energy+.18*sin(p*PI/3))*(1-clamp((p-2.65)/.35))
 if(power>0){
 for(let side of [0,1]){
 let source=W*(side?.94:.06)
 emit(source,H*.95,Math.ceil(dt*1550*power),H*(.82+rand()*.62))
 }
 if(rand()<dt*7*power)emit(rand()*W,H*.88,135,H*1.25)
 }}
 sparks=sparks.filter(s=>{
 let a=s.x,b=s.y;s.x+=dt*s.vx;s.y+=dt*s.vy;s.vy+=dt*H*1.2;s.life-=dt; a=s.x-s.vx*.012;b=s.y-s.vy*.012
 g.strokeStyle=s.life>1?'#ffe59e':s.life>.55?'#ffa02d':'#c3380c';g.globalAlpha=clamp(s.life*1.7);g.lineWidth=s.life>1?1.65:1;g.beginPath();g.moveTo(a,b);g.lineTo(s.x,s.y);g.stroke();g.fillRect(s.x,s.y,1.6,1.6)
 return s.life>0&&s.y<H})
 
 rings=rings.filter(([u,v,b])=>{
 let age=t-b;g.fillStyle='#f5c380';g.globalAlpha=.8*clamp(1-age/3)
 for(let i=0;i<380;i++)g.fillRect(u+cos(i*2.4)*age*140,v+sin(i*2.4)*age*23,1,1)
 return age<3})
 if(scene>=0&&scene!==2&&(down||stream&&performance.now()-handTime<350)){
 g.globalAlpha=.9;g.strokeStyle='#ffdf96';g.beginPath();g.arc(x*W,y*H,12,0,7);g.stroke();g.fillStyle='#fff0b1';g.fillRect(x*W-2,y*H-2,4,4)
 }
}
let paint=A(),paintStage=-1,spine=[],headX=0,headY=0,lastScene=-5,trailX=.5,trailY=.5
let stillAt=0,swipeReady=false,heading=0,turn=0,lastMove=0
const ease=v=>clamp(v)**2*(3-2*clamp(v))
function welcome(w,h,dt,t,active){
 const fire=scene===4
 const elapsed=fire&&burnAt!==null?Math.min(10,t-burnAt*.001):0
 const idle=fire&&!active?ease((t-moving*.001-.45)/.85)*ease(elapsed/.9):0
 const hx=x+idle*(.5+.29*sin(elapsed*1.95)-x)
 const hy=y+idle*(.5+.24*sin(elapsed*3.9+.3)-y)
 const live=fire?1:ease((p-1.65)/1.3), response=1-Math.exp(-dt*11)
 const xx=(hx-.5)*Math.min(W*.72,w*1.28), yy=(hy-.5)*H*.51
 if(!spine.length){
  for(let m=0;m<=160;m++){
   let l=m/160
   spine.push([(.19-.64*l)*w,h*(-.197*cos(8.35*l+.06)+.012)])
  }
  heading=turn=0;trailX=hx;trailY=hy
 }
 let dx=hx-trailX,dy=hy-trailY
 if(live>0&&Math.hypot(dx,dy)>.018){
  if(Math.abs(dx)>.014)polarity=dx<0?-1:1
  turn=Math.max(-.72,Math.min(.72,Math.atan2(dy,Math.abs(dx)+.005)))
  trailX=hx;trailY=hy;lastMove=t
 }
 flip+=(polarity-flip)*response
 heading+=((t-lastMove<.28?turn:0)-heading)*response
 const anchor=spine[0], tx=soft(xx,.33*W)-.125*w*flip,ty=soft(yy,.205*H)-.11*w*sin(heading)
 anchor[0]+=response*(.19*w*(1-live)+live*tx-anchor[0])
 anchor[1]+=response*(-.185*h*(1-live)+live*ty-anchor[1])
 const spacing=w*.00505
 for(let m=0;m<=160;m++){
  let l=m/160,b=spine[m],k=joints[m]
  if(m){
   let prev=spine[m-1],ax=b[0]-prev[0],ay=b[1]-prev[1]
   const bias=Math.exp(-m/18)*dt*12
   ax-=spacing*flip*bias
   ay+=spacing*bias*(-sin(heading)+.95*(1-flip*flip)*cos(m*.065))
   const len=Math.hypot(ax,ay)||1
   b[0]=prev[0]+spacing*ax/len;b[1]=prev[1]+spacing*ay/len
  }
  const wave=live*(.028+.014*energy+(fire ? .018 : 0))*w*sin(10*l-t*3.9)*Math.min(1,l*7)
  k[0]=soft(b[0]+wave*.36,W*.38)
  k[1]=soft(b[1]+wave,H*.245)
  k[2]=h*(.111-.05*l)*(1+.13*cos(l*10-t*2))*(1-.8*ease((l-.87)/.13))
  k[3]=.32+.17*sin(l*10-t*2)
 }
 for(let m=0;m<=160;m++){
  const a=joints[Math.max(0,m-4)],b=joints[Math.min(160,m+4)],k=joints[m]
  const len=Math.hypot(a[0]-b[0],a[1]-b[1])||1
  k[4]=(a[0]-b[0])/len;k[5]=(a[1]-b[1])/len
 }
}

// Joint centres and their projected cross-section frames, from neck to tail.
const joints=Array.from({length:161},()=>new Float32Array(8))
function bend(w,h,t){
 const sink=immersion
 for(let m=0;m<=160;m++){
 const l=m/160,j=joints[m],phase=8.35*l+.06
 j[0]=(.19-.64*l)*w
 // The belly touches first; the tail follows with a short delay.
 const fall=clamp((sink-.31*l)/.69)
 j[1]=h*(-.197*cos(phase)-.031+ .88*fall*(.68+.32*fall))
 j[2]=h*(.118-.054*l)*.88*(1-.76*clamp((l-.88)/.12))
 j[3]=.33
 }
 for(let m=0;m<=160;m++){
 let j=joints[m],a=joints[Math.max(0,m-1)],b=joints[Math.min(160,m+1)]
 const len=Math.hypot(a[0]-b[0],a[1]-b[1])||1
 j[4]=(a[0]-b[0])/len;j[5]=(a[1]-b[1])/len

 }

}
function headCloud(src,bone){
 const ids=[]
 for(let i=0;i<src.length;i+=5){
 let x=src[i],y=src[i+1]
 if(bone?x>.13&&y<.045:x>.155||x>.034&&y<-.11)ids.push(i)
 }
 return ids
}

let face,brow,immersion=0,ascent=0
const launchX=A(),launchY=A(),inkX=A(),inkY=A()
const strokes=verseMasks.map(mask=>{
 const bits=atob(mask),points=[]
 for(let i=0;i<bits.length*8;i++)if(bits.charCodeAt(i>>3)&(1<<(i%8)))points.push(i)
 return points
})
// Sample strokes once so the constellation stays legible as it shimmers.
for(let i=0;i<N;i++){
 const pts=strokes[i%8],point=pts[Math.floor(rand()*pts.length)]
 inkX[i]=(point%152+rand()-76)/144
 inkY[i]=(Math.floor(point/152)+rand()-76)/144+[.01,-.03,.015,.035,-.04,.015,.045,-.02][i%8]
}
// Each bone point keeps its impact time and shares a crest with nearby impacts.
const impact=A(),originX=A(),crestTime=A(),fronts=new Map()
function touchSurface(i,u,t){
 const zone=Math.round(u*8)
 let front=fronts.get(zone)
 if(!front||t-front.t>.24){
  front={t,u};fronts.set(zone,front)
 }
 impact[i]=t;originX[i]=front.u;crestTime[i]=front.t
}
function soft(d,l){return Math.abs(d)<l?d:Math.sign(d)*(l+l*.13*Math.tanh((Math.abs(d)-l)/(l*.13)))}
function loop(ms){
 let elapsed=Math.min(.45,(ms-last)/1000),dt=Math.min(.05,elapsed),t=ms*.001;last=ms
 energy*=Math.exp(-dt*2.1)
 tickBurn(ms)
 if(down)act(0,0,dt,false)
 let active=down||stream&&ms-handTime<350
 if(scene===2){
 const zone=selectedJar()
 if(zone!==jar||!active)zoneStart=ms
 jar=zone
 const target=jar<0?Math.max(-.21,Math.min(.21,(x-.5)*W/stageWidth())):mouths[jar]
 nozzle+=(target-nozzle)*(1-Math.exp(-elapsed*20))
 pouring=active&&ms-zoneStart>220&&(down||hold>.7)&&jar>=0&&fill[jar]<1&&Math.abs(nozzle-target)<.012&&ms>locked
 if(pouring){
 fill[jar]=Math.min(1,fill[jar]+Math.min(elapsed,(ms-zoneStart-220)/1000)*.8)
 p=fill[0]+fill[1]+fill[2]
 if(ms-stamp>400){fx(2);stamp=ms}
 if(fill[jar]===1){locked=ms+360;swipe=[]}
 update()
 }
 }
 if(!(scene===3&&p>=2)&&!active&&ms-moving>600&&scene!==2){x+=dt*(.5-x)*.55;y+=dt*(.5-y)*.55}
 let mx=x*W,my=y*H
 flowX=.62*flowX+.38*(x-prevX)*W;flowY=.62*flowY+.38*(y-prevY)*H;prevX=x;prevY=y
 let homePage=scene<0,mobile=W<=740,cx=homePage&&!mobile?W*.687:W/2,cy=homePage?(mobile?H*.302:H*.48):H*.5
 let width=Math.min(W*.95,H*1.06),f=Math.min(3,p),key=scene
 if(scene<=0){
 width=mobile?Math.min(H*.73,W*1.84):Math.min(W*1.01,H*1.33)
 if(!homePage)width=Math.min(W*(p>1?1.56-.61*(p-1):1.56),H*1.06)
 key='soul';f=0
 }
 if(scene===2||scene===4)f=0
 if(scene===5){
 if(immersion<1){immersion=Math.min(1,p,immersion+elapsed*.44);if(immersion===1)update()}
 if(immersion<1)f=0
 }
 let lo=Math.floor(f),mix=f-lo,from=maps[key+'-'+lo],to=maps[key+'-'+(lo+1)]
 if(scene===3&&p>=2)to=null
 if(scene===5&&p<2){from=maps['5-3'];to=p>=1?maps['5-2']:null}
 // Keep the soul as the source through the ending. Never morph back to the pool.
 const portrait=W<H*.94
 const em=portrait?Math.min(W*.165,H*.124):Math.min(W*.091,H*.164)
 const sending=scene===5&&p>2.45
 if(scene===5&&p>=2){from=maps['5-2'];to=null}
 if(sending){
 if(!ascent)for(let i=0;i<N;i++){launchX[i]=X[i]/W;launchY[i]=Y[i]/H}
 const target=p===3?1.58:clamp((p-2.45)/.55)*.66
 ascent=Math.min(target,ascent+Math.min(elapsed,.07)*.44)
 }
 if(scene===0&&p>1){to=maps['1-0'];mix=p-1}
 let fly=scene===4||scene===3&&p>2||scene===5&&immersion<1
 if(fly){from=maps['dance-0'];to=null;width*=.91;if(scene===3||scene===4)welcome(width,width*.5625,dt,t,active);else bend(width,width*.5625,t)
 if(from&&maps['5-0']&&maps['5-3']&&maps['3-0']){
 face??=headCloud(from,false);brow??=headCloud(maps['5-0'],true)
 }else from=null}
 let h=width*.5625,scale=Math.max(.72,Math.min(1.55,width/1080)),radius=Math.min(W,H)*.158,dt60=dt*60,damping=Math.exp(-dt*7.8),age=(ms-birth)*.001
 if(scene!==1||paintStage!==lo){if(paintStage>=0)paint.fill(0);paintStage=scene===1?lo:-1}
 if(scene!==lastScene){lastScene=scene;birth=ms;age=0}
 let attract=1-Math.exp(-dt*(scene===4||scene===3&&p>=2||scene===5&&p<1.44?15:6.4)),near=active||ms-moving<450
 // Project the door leaves into depth about their fixed outer posts.
 const angle=scene===3?ease(p)*1.46:0,doorCos=cos(angle),doorSin=sin(angle)
 const surface=stageWidth()
 let skeleton=maps['5-0']
 for(let i=0;i<N;i++){
 let j=i*5,k=i*6,r=seed[i],z=depth[i],a=phase[i],u=0,v=0,R=.65,G=.25,B=.063,size=1.9,dx,dy,bright=1
 if(i%50===0||!from){
 dx=(r*W+t*6*(z+.5))%W;dy=((a/6.29+1-(t*.016*(z+.55))%1)%1)*H;bright=.32
 }else{
 u=from[j];v=from[j+1];R=from[j+2];G=from[j+3];B=from[j+4]
 let q=0,bloom=0
 if(to){
 q=clamp(((scene===3&&p<1?(p-.48)/.52:mix)-r*.76)/.24)
 if(scene===1){
 let tx=cx+to[j]*width-mx,ty=cy+to[j+1]*h-my
 if(active&&mix>0&&energy>.01&&tx*tx+ty*ty<radius*radius)paint[i]=clamp(paint[i]+dt*6)
 q=Math.max(paint[i],clamp((mix-.16-r*.65)/.19))
 }
 if(scene===5&&lo===1)q=clamp(((mix-.44)/.56-r*.62)/.38)
 q=q*q*(3-2*q)
 bloom=q*(1-q)*4
 u+=(to[j]-u)*q;v+=(to[j+1]-v)*q
 R+=(to[j+2]-R)*q;G+=(to[j+3]-G)*q;B+=(to[j+4]-B)*q
 }
 dx=cx+u*width;dy=cy+v*h
 if(scene===0&&p<1)bloom=1-p
 if(homePage){dx+=(x-.5)*z*55;dy+=(y-.5)*z*35}
 if(scene===2){
 const column=Math.max(0,Math.min(2,Math.round(u/.138)+1)),level=fill[column]
 if(i%6===1){
 // Two moving plumes curve together at the selected rim.
 let q=(r+t*(.54+.11*z))%1,side=z>0?1:-1,remaining=1-q
 let edge=.21*remaining*remaining,tip=nozzle
 let arc=waveSin(q*PI)*.035+waveSin(t*3+q*6)*remaining*.013
 let gap=pouring?0:.004
 dx=cx+width*(tip+side*edge+(.002+.009*remaining)*waveCos(4*a+t*3+q*6))
 dy=cy+width*(-.079-gap-.148*remaining-arc+(.002+.012*remaining)*waveSin(a*5+t*2))
 R=1;G=.68+z*.18;B=.33;bright=(p>=3?0:pouring?.57:.26)*(.46+.54*clamp(remaining*8))*clamp(q*7)
 }else if(i%6===2){
 let q=(r+t*1.58)%1,side=waveCos(a+t)
 dx=cx+width*(nozzle+side*(.004+.023*q*q))
 dy=cy+width*(-.084+q*(.26-.224*(jar<0?0:fill[jar])))
 R=1;G=.63;B=.21;bright=pouring?.67*(1-q*.46):0
 }else if(i%6===3){
 dx=cx+width*(mouths[column]+z*.084)
 dy=cy+width*(.181-r*.244*level+.006*waveSin(a+t*2))
 R=1;G=.6;B=.24;bright=(.54+.16*waveCos(t*4+a))*clamp(level*6)
 }else bright=1+level*.46+(jar===column&&v<-.105?.62:0)
 }
 if(scene===3&&p<2){
 const U=from[j],V=from[j+1],side=U<0?-1:1
 let doorX=U,doorY=V
 if(p<1){
 const reach=Math.max(0,.184-Math.abs(U))
 const perspective=1/(1+2.55*reach*doorSin)
 doorX=side*(Math.abs(U)+reach*(1-doorCos))*perspective
 doorY=V*perspective
 }else{
 // Fold the open-door artwork back into the projected doorposts.
 if(Math.abs(U)>.21)doorX=side*(.115+.42*(Math.abs(U)-.21))
 }
 if(to){
 const dest=to[j]
 const projected=p<1&&Math.abs(dest)>.21?Math.sign(dest)*(.115+.42*(Math.abs(dest)-.21)):dest
 doorX+=(projected-doorX)*q
 doorY+=(to[j+1]-doorY)*q
 }
 dx=cx+width*doorX;dy=cy+h*doorY
 }
 if(fly){
 const water=scene===5,line=stageWidth()*.159
 if(water&&i%5===4){
 let pool=maps['5-3']
 dx=cx+pool[j]*stageWidth();dy=cy+pool[j+1]*stageWidth()*.5625
 R=pool[j+2];G=pool[j+3];B=pool[j+4];bright=1.7
 }else{
 const head=i%10<4,l=head?0:r
 const burn=water?1:scene===4?clamp((p/3-.74*(1-l)-.08*(z+.5))/.18):0
 const ash=4*burn*(1-burn)
 let px,py
 if(head){
 const id=face[(r*face.length)|0],bone=brow[((z+.5)*brow.length)|0],neck=joints[0]
 px=neck[0]+width*((from[id]-.19)*(1-burn)+(skeleton[bone]-.19)*burn)
 py=neck[1]+h*((from[id+1]+.185)*(1-burn)+(skeleton[bone+1]+.194)*burn)
 if(!water){
 const u=px-neck[0],v=py-neck[1],c=cos(heading),s=sin(heading)
 px=neck[0]+flip*(u*c-v*s)+(1-flip*flip)*width*(z*.095+.034*polarity)
 py=neck[1]+v*c+u*s
 }
 R=from[id+2];G=from[id+3];B=from[id+4];bright=1.24
 }else{
 const ring=i%3!==0,idx=ring?Math.round(l*16)*10:Math.floor(l*160)
 const k=joints[idx],theta=ring?a:Math.round(a*8/(2*PI))*PI/4
 const at=l*160,lower=Math.floor(at),skin=joints[lower],adj=joints[lower+1],front=waveCos(a),side=waveSin(a)
 const feather=1-Math.abs((l*24%1)*2-1),flap=.92+.18*waveSin(t*4+l*24)
 const skirt=clamp((side-.38)*2)*feather*flap*skin[2]
 const crest=clamp((-side-.79)*5)*feather*skin[2]
 const scallop=.95+.05*waveCos(l*32*PI)+.072*waveSin(l*86+5*a)
 const rad=skin[2]*scallop
 const sx=skin[0]+(adj[0]-skin[0])*(at-lower)-.48*(skirt+crest)+rad*(front*skin[3]*skin[4]-side*skin[5])
 const sy=skin[1]+(adj[1]-skin[1])*(at-lower)+.52*skirt-.32*crest+rad*(front*skin[3]*skin[5]+side*skin[4])
 const across=waveSin(theta)*k[2],deep=waveCos(theta)*k[2]*k[3]
 const rail=i%7===0?1:burn
 px=sx+(k[0]+deep*k[4]-across*k[5]-sx)*rail
 py=sy+(k[1]+deep*k[5]+across*k[4]-sy)*rail
 R=1;G=.52+.19*front;B=.15+.11*front
 bright=(.33+.67*clamp(front+.1))*(.68-.34*side)*(.7+.3*waveCos(86*l+5*a))
 if(i%7===0)bright=.85
 if(skirt>0&&i%7!==0){bright=.56+.33*feather;G=.54+.24*feather;B=.14}
 if(side<-.85&&i%7!==0){R=.92;G=.17;B=.035;bright=.78}
 }
 R+=(1-R)*burn;G+=(.57-G)*burn;B+=(.17-B)*burn
 bright=bright*(1-burn)+burn*(head?.31:.16)+ash*1.28
 px+=ash*z*width*.105;py-=ash*h*(.04+.17*(z+.5))
 if(scene===3){
 const origin=maps['3-2']
 const emerge=ease((p-2-l*.43)/.57)
 if(origin&&emerge<1){
 const rem=1-emerge
 px=px*emerge+origin[j]*width/.91*rem
 py=py*emerge+origin[j+1]*h/.91*rem
 R+=(origin[j+2]-R)*rem;G+=(origin[j+3]-G)*rem;B+=(origin[j+4]-B)*rem
 bright+=(1-bright)*rem
 }
 }
 if(water){
 if(!impact[i]&&immersion>0&&py>=line)touchSurface(i,px/surface,t)
 if(!impact[i])bright*=1+.7*ease((py-line+.04*h)/(.04*h))
 }
 dx=cx+px;dy=cy+py
 }
 }
 if(scene===5&&!fly&&p<1.44){bright*=(i%5===4?1.7:.08)+(i%5===4?-.7:.92)*ease((p-1)/.44);dy+=8*waveSin(32*u+t*4)*energy}
 if(scene===5&&!fly&&v>.17)dy+=waveSin(u*55+t*3+a*.09)*3
 if(scene===5&&p>=2&&!sending)dx+=width*.14*(x-.5)*(.72-v)
 if(bloom>0){dx+=bloom*(waveCos(a+t)*.08+z*.18)*width;dy+=bloom*waveSin(a*5+t)*h*.18}
 let sprinkle=r>.94?1+30*(r-.94):1
 dx+=waveSin(t*1.1+a*5+v*8)*sprinkle*1.3+waveCos(t+v*5)*z*6
 dy+=waveCos(t*1.23+a+u*6)*sprinkle*1.25+waveSin(t*1.5+u*7)*3
 if(scene===5&&impact[i]&&p<1.5){
 // The same particle fans out from the impact into a foreshortened wave.
 const life=Math.max(0,t-impact[i]),clock=t-crestTime[i]
 const fade=1-ease((life-.48)/1.22),release=ease((p-1.04)/.40)
 const band=i%3,join=ease(life/.19)
 const rad=(.012+.255*clock/(1+.44*clock))*(1-.17*band)+.004*z
 const waveX=cx+surface*(originX[i]+rad*waveCos(a))
 const waveY=cy+surface*(.159+rad*.21*waveSin(a)+.0014*z)
 const glow=(.21+.21*(1-join)+.14*waveCos(7*a-3*t))*(1-.2*band)
 const mixOut=fly?0:Math.max(release,ease((life-1.58)/.45))
 const blend=join*(1-mixOut)
 if(fly){dx=X[i];dy=cy+surface*.159}
 dx+=(waveX-dx)*blend;dy+=(waveY-dy)*blend
 R+=(.97-R)*(1-mixOut);G+=(.64+.16*z-G)*(1-mixOut);B+=(.29+.18*z-B)*(1-mixOut)
 bright+=(glow*fade-bright)*(1-mixOut)
 bright*=1- .92*ease((Math.abs(waveX-cx)/W-.38)/.06)*(1-mixOut)
 }
 if(sending){
 // Release higher points first; stray stars continue upward after the hand stops.
 const water=ease((v-.295)/.082)
 const delay=.23*r+.16*clamp(v+.5)
 const flight=clamp((ascent-delay)/(1-delay))
 const rise=.22*flight+.78*flight*flight
 const flicker=.5+.5*waveSin(t*5+a*7)
 const gold=ease(flight*4)
 const drift=z*.44+.09*waveSin(a+flight*5)+.035*waveSin(12*v+flight*8)
 dx=W*launchX[i]+width*drift*flight*(1-water)
 dy=H*(launchY[i]-rise*(launchY[i]+.14+.28*r)*(1-water))
 R+=(1-R)*gold;G+=(.72+.19*z-G)*gold;B+=(.36+.13*z-B)*gold
 const veil=1-ease((flight-.36-.24*r)/.4)
 bright=(1-water)*veil*(1+gold*(flicker*(i%17===0?1.5:.42)-.6))+water*(1-.94*ease(ascent*1.7))
 const star=i%19===0
 const scatter=ease(flight*5)
 bright*=1+scatter*(star?1.3*flicker:-.94)
 size+=scatter*(star?1.55:-.48)
 // Only stars below their destination join the inscription; the others rise past it.
 const letter=i%8,upper=letter<3
 const row=portrait?(upper?-.72:.62):0
 const col=portrait?(upper?letter-1:letter-5):letter-3.5
 const targetY=H*.475+em*(row+inkY[i])
 if(launchY[i]*H>targetY+em*.06&&i%7!==0){
 const targetX=cx+em*(col*1.03+inkX[i]+(portrait?0:upper?-.16:.16))
 const path=clamp((ascent-delay*.72)/(1.08+.14*r+.021*letter))
 const resolve=ease((path-.27)/.73)
 const arc=4*path*(1-path)
 const dust=i%13===0?1:.035
 dx=launchX[i]*W+(targetX-launchX[i]*W)*ease(path)+arc*width*drift*.58+resolve*dust*em*.19*waveSin(t*.8+a)
 dy=launchY[i]*H+(targetY-launchY[i]*H)*ease(path)+resolve*dust*em*.14*waveCos(t*.92+a)
 const spark=.5+.5*waveSin(t*2.2+a+letter)
 const weight=(portrait&&!upper?1.48:1)*(letter===0||letter===2?1.35:letter===3?.68:1)
 const intensity=Math.min(1.12,em*em/N*5.6*weight)
 const amount=resolve*intensity*(.72+.6*spark)*(dust===1?.28:1)
 bright=bright*(1-resolve)+amount
 R+=(1-R)*resolve;G+=(.72+.15*spark-G)*resolve;B+=(.34+.23*spark-B)*resolve
 size+=(1.82+.42*spark+(i%103===0?1.45:0)-size)*resolve
 }
 }
 if(age<1.25&&init&&scene!==5){let scatter=waveSin(PI*age/1.25);dx+=scatter*z*width*.16;dy+=scatter*waveSin(a)*h*.12}
 }
 if(!init&&from){X[i]=dx;Y[i]=dy}
 if(scene===2&&age>1.25&&(i%6===1||i%6===2)&&i%50!==0){
 X[i]=dx;Y[i]=dy;vx[i]=vy[i]=0
 }
 let ax=X[i]-mx,ay=Y[i]-my,rr=ax*ax+ay*ay
 if(!sending&&!(scene===5&&impact[i]&&p<1.44)&&scene!==3&&scene!==4&&near&&rr<radius*radius&&scene!==2&&!(scene===5&&fly)){
 let strength=1-rr/(radius*radius),pull=scene===0&&p<1?-.045:.052
 let impulse=strength*strength*dt60*(.7+z*.72)
 vx[i]+=((ax*pull-ay*.03)*.48+Math.max(-16,Math.min(16,flowX))*.06)*impulse
 vy[i]+=((ay*pull+ax*.03)*.48+Math.max(-16,Math.min(16,flowY))*.06)*impulse
 bright*=1+strength*1.9
 }
 vx[i]*=damping;vy[i]*=damping
 X[i]+=(dx-X[i])*attract+vx[i]*dt60;Y[i]+=(dy-Y[i])*attract+vy[i]*dt60
 if(sending&&i%50!==0&&from){
 vx[i]=vy[i]=0
 X[i]=dx;Y[i]=dy
 }else if(!homePage&&i%50!==0&&from){
 let safeX=W*.425,safeY=H*.31
 
 X[i]=cx+soft(X[i]-cx,safeX);Y[i]=cy+soft(Y[i]-cy,safeY)
 }
 let pulse=(scene===1?.67:1)*bright*(.93+.25*waveSin(t*2.1+a*8))
 data[k]=X[i];data[k+1]=Y[i];data[k+2]=R*pulse;data[k+3]=G*pulse;data[k+4]=B*pulse;data[k+5]=scale*(size+z*1.14+(r>.988?1.9:0))
 }
 if(from)init=true
 present();shower(dt,t)

 requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
const names=['序章','制龙','制药','接龙','烧龙','化龙'],steps=[
['唤醒龙魂','聚气','赋形'],
['扎制竹骨','裱糊白纸','彩绘完成'],
['引流入筒','一筒已满','两筒已满','三筒齐备'],
['开门迎龙','龙首探门','牵引出门','游龙起舞'],
['钢花初绽','火中舞龙','烈火焚纸','烬落余生'],
['残龙归水','余烬入水','聚灵化龙','龙归天地']]
let zoneStart=0,hold=0,previous,model,session=0,swipe=[],burnAt=null,lift=0,jar=-1,nozzle=0,pouring=false
const mouths=[-.135,.002,.14]
function stageWidth(){return Math.min(W*.95,H*1.06)}
function selectedJar(){
 const u=(x-.5)*W/stageWidth(),margin=jar===1?.012:0
 if(jar===0&&u<-.054)return 0
 if(jar===2&&u>.054)return 2
 return u<-.067-margin?0:u>.071+margin?2:1
}
let fill=[0,0,0]
function finishSwipe(now){
 swipe=swipe.filter(a=>now-a.t<1100)
 if(swipe.some(a=>a.x-x>.18&&Math.abs(a.y-y)<.17)){
 swipe=[];next.click();return
 }
 swipe.push({x,y,t:now})
}
function tickBurn(ms){
 if(scene!==4||burnAt===null||p>=3)return
 p=3*clamp((ms-burnAt)/10000)
 if(ms-stamp>290&&p<2.9){fx(4);stamp=ms}
 if(p===3){tone(80,3,.26,.03,out,ac.currentTime,35);locked=ms+600;swipe=[]}
 update()
}
nav.innerHTML=names.map((name,i)=>(i?'<span></span>':'')+'<button><b></b>'+name+'</button>').join('')
let tabs=[...nav.querySelectorAll('button')]
tabs.forEach((b,i)=>b.onclick=()=>go(i));tabs[0].className='on'
function update(){
 let end=p>=(scene<=1?2:scene===3?4:3),n=Math.min(3,Math.floor(p)),cam=!!stream
 let guide=[
 [cam?'握拳保持，凝聚龙魂':'长按画面，凝聚龙魂',cam?'张开手掌，化作竹骨':'松开后再次长按，化作竹骨'],
 ['来回轻扫，糊上白纸','来回轻扫，完成彩绘'],
 ['左右移动选择竹筒','移至中间的竹筒，停留凝聚','移至右侧竹筒，停留凝聚'],
 [cam?'单手横挥，双门向内开启':'按住横拖，双门向内开启','挥手引出龙头','缓缓牵引，聚出龙身与龙尾','左右折返，上下盘旋'],
 [cam?'向上挥手，扬起钢花':'按住向上滑动，扬起钢花','舞动纸龙，穿过钢花','持续舞动，纸尽露骨'],
 ['缓缓下压，让竹骨入水','横向轻拂水面，再向上托起龙魂','左右轻挥，引龙魂游动']
 ][scene][n]
 if(scene===2&&!end){
 let count=fill.filter(v=>v===1).length
 n=count
 guide='左右移动选筒，停留装填 · '+count+' / 3'
 }
 if(scene===4&&burnAt!==null&&!end)guide='钢花飞舞 · 可自由舞龙或放下手休息'
 if(scene===5&&p===1&&immersion<1)guide='竹骨正缓缓入水'
 if(scene===5&&p>=1.5&&p<2)guide='向上托起，唤回龙魂'
 if(scene===5&&p>=2.45&&p<3)guide='向上轻送，让龙魂化作星光'
 if(!cam&&[1,2,3,4,5].includes(scene)&&!(scene===3&&n===0)&&scene!==4&&!(scene===5&&p===1&&immersion<1))guide='按住画面 · '+guide
 let label=scene===0?'序章':('第'+'〇一二三四五'[scene]+'幕')
 meta.textContent=label+' · '+steps[scene][n]
 titleText.textContent=scene===0?'唤魂':names[scene]
 hint.textContent=scene===3&&end?(cam?'自由舞龙 · 停稳后左滑进入烧龙':'自由舞龙 · 点击按钮进入烧龙'):end?(scene===5?'':'向左滑动进入下一幕'):guide
 if(scene===5&&end)view.setAttribute('aria-label','烧完龙才算过完年')
 else view.removeAttribute('aria-label')
 meter.hidden=end;bar.style.width=100*p/(scene<=1?2:scene===3?4:3)+'%'
 next.hidden=!end;next.textContent=scene===5?'再启旅程':'进入'+names[scene+1]
}
function go(i){
 audio();ascent=0;impact.fill(0);fronts.clear();rings=[];scene=i;immersion=0;p=hold=lift=0;waterAt=-1000;swipe=[];burnAt=null;jar=-1;nozzle=0;pouring=false;fill.fill(0);down=false;previous=null;locked=performance.now()+650;x=y=.5;trailX=.5;flip=polarity=1;headX=.72*W;headY=.4*H;spine=[];if(i!==4)sparks=[];hush(false)
 hero.hidden=i>=0;stage.hidden=hud.hidden=i<0
 tabs.forEach((b,j)=>b.className=j===Math.max(i,0)?'on':'')
 sound.lastElementChild.textContent=muted?'开启声音':'关闭声音'
 if(i>=0){update();if(i!==5)fx(i)}
}
start.onclick=()=>go(0);home.onclick=()=>go(-1);next.onclick=()=>go(scene===5?-1:scene+1)
sound.onclick=()=>{if(ac)muted=!muted;audio();out.gain.setTargetAtTime(muted?0:.65,ac.currentTime,.08);sound.lastElementChild.textContent=muted?'开启声音':'关闭声音';sound.style.opacity=muted?.6:1}
function say(s){msg.textContent=s;clearTimeout(say.id);say.id=setTimeout(()=>msg.textContent='',4200)}
full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{say('浏览器未允许全屏，请使用浏览器全屏功能')}}
function act(dx,dy,dt,cam,fist=false){
 let now=performance.now(),d=Math.hypot(dx,dy)
 if(scene<0||now<locked)return
 if(!next.hidden){
 if(scene===5)return
 if(scene===3){
  if(!cam)return
  if(!swipeReady){
   if(d>.008)stillAt=now
   if(now-stillAt>600){swipeReady=true;swipe=[];hint.textContent='向左滑动进入烧龙'}
   return
  }
 }
 if(dx||dy||cam)finishSwipe(now);return}
 let delta=0,n=Math.floor(p)
 if(scene===0){if(!n?(!cam||fist):(!cam||!fist))delta=dt*.52}
 if(scene===1)delta=Math.min(d*.65,dt*.52)
 if(scene===2){
 return
 }
 if(scene===3){
 if(n===0){
 delta=Math.abs(dx)*3.7
 }else delta=Math.min(d*.66,dt*.55)
 
 }
 if(scene===4&&p<3){
 if(burnAt===null){
 lift=Math.max(0,lift-dy)
 if(lift>.105){burnAt=now;energy=1;fx(4);update()}
 }
 }
 if(scene===5){
 if(p>=1&&immersion<1)return
 if(p<1){
 delta=Math.max(0,dy)*2.75
 if(delta>0&&p+delta>=.82)delta=1-p
 }
 else if(p<1.5)delta=Math.min(1.5-p,Math.abs(dx)*.8)
 else if(p<2)delta=Math.max(0,-dy)*1.45
 else if(p<2.45)delta=Math.min(2.45-p,Math.abs(dx)*.91)
 else delta=Math.max(0,-dy)*1.9
 if(p<1.5&&delta>0&&now-waterAt>460){fx(5);waterAt=now;if(p>=1)rings.push([x*W,.5*H+stageWidth()*.159,now*.001])}
 }
 if(scene===5&&d>.001)energy=Math.min(1,energy+d*4)
 if(d>.001&&scene!==5){energy=Math.min(1,energy+d*4);emit(x*W,y*H,4,80)}
 if(!delta||next.hidden===false)return
 p=Math.min(n+1,p+delta)
 if(scene!==5&&now-stamp>(scene===4?240:480)){fx(scene);stamp=now}
 if(Math.floor(p)>n){
 if(scene===3&&p===4){stillAt=now;swipeReady=false}
 locked=now+(scene===3&&p===1?350:650)
 swipe=[];if(scene===0)down=false
 if(scene===5&&p===2){fx(0);hush(true)}
 
 }
 update()
}
function move(X,Y){
 let now=performance.now(),dt=Math.min(.07,(now-moving)/1000),dx=X-x,dy=Y-y
 x=X;y=Y;moving=now
 if(down)act(dx,dy,dt,false)
}
view.onpointerdown=e=>{if(scene<0)return;zoneStart=performance.now();swipe=[];lift=0;view.setPointerCapture(e.pointerId);move(e.clientX/W,e.clientY/H);down=true;if(scene!==3&&scene!==5&&!next.hidden)finishSwipe(performance.now())}
view.onpointermove=e=>move(e.clientX/W,e.clientY/H)
view.onpointerup=view.onpointercancel=view.onlostpointercapture=()=>{down=false;zoneStart=performance.now()}
window.addEventListener('blur',()=>{down=false;zoneStart=performance.now()})
function closeCam(){
 session++;stream?.getTracks().forEach(t=>t.stop());stream=null;vid.srcObject=null;camBox.hidden=true;camera.lastElementChild.textContent='手势交互';previous=null;if(scene>=0)update()
}
function hands(res){
 if(!stream||down)return
 let a=res.multiHandLandmarks||[],now=performance.now()
 if(!a.length){handTime=0;previous=null;hold=0;swipe=[];lift=0;statusText.textContent='请将手放入画面';return}
 let l=a[0],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),fist=[8,12,16,20].filter(i=>distance(l[i],l[0])<distance(l[i-2],l[0])*1.15).length>=3
 let X=clamp((.88-l[9].x)/.76),Y=clamp((l[9].y-.14)/.7),dt=Math.min(.12,(now-handTime)/1000)
 handTime=moving=now
 if(!previous){x=X;y=Y;hold=0}
 previous=true;hold+=dt
 let dx=(X-x)*.53,dy=(Y-y)*.53;x+=dx;y+=dy
 statusText.textContent=hold<.85?'稳定手势…':fist?'握拳':'手掌跟随中'
 if(hold<(next.hidden?.7:.12))return
 if(Math.hypot(dx,dy)<.008)dx=dy=0
 act(dx,dy,dt,true,fist)
}
async function openCam(id){
 closeCam();let token=session
 camera.lastElementChild.textContent='连接中…'
 try{
 let s=await navigator.mediaDevices.getUserMedia({video:id?{deviceId:{exact:id}}:{facingMode:'user',width:640,height:480}})
 if(session!==token){s.getTracks().forEach(t=>t.stop());return}
 stream=s;vid.srcObject=s;await vid.play();camBox.hidden=false;statusText.textContent='正在加载手势识别…'
 devices.replaceChildren(...(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput').map((d,i)=>new Option(d.label||'摄像头 '+(i+1),d.deviceId)))
 devices.value=s.getVideoTracks()[0].getSettings().deviceId
 camera.lastElementChild.textContent='关闭手势'
 if(scene<0)go(0);else update()
 if(!window.Hands)await new Promise((ok,no)=>{let sc=document.createElement('script');sc.src='mp/hands.js';sc.onload=ok;sc.onerror=no;document.head.append(sc)})
 if(!model){model=new Hands({locateFile:f=>'mp/'+f});model.setOptions({maxNumHands:1,modelComplexity:0,minDetectionConfidence:.65,minTrackingConfidence:.6});model.onResults(hands)}
 while(token===session){await model.send({image:vid});await new Promise(r=>setTimeout(r,30))}
 }catch(e){if(token===session){closeCam();say('摄像头或手势识别不可用，请检查权限，或用鼠标、触屏体验')}}
}
camera.onclick=()=>{audio();if(stream)closeCam();else openCam()};devices.onchange=()=>openCam(devices.value)
onpagehide=closeCam
