// 青屿城 · 微信小游戏入口。所有界面在同一上屏画布绘制。
const createGame=require('./core.js')
const canvas=wx.createCanvas()
let g=canvas.getContext('2d')
const ink='#164459',paper='#fffbed'
function rounded(ctx,x,y,w,h,r){
 r=Math.min(r,w/2,h/2)
 ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r)
 ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h)
 ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r)
 ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath()
}
class Trace{
 constructor(){this.ops=[]}
 moveTo(x,y){this.ops.push([0,x,y])}
 lineTo(x,y){
  // Collapse only straight, forward runs. Keep bends and individual strokes.
  const n=this.ops.length,b=this.ops[n-1],a=this.ops[n-2]
  if(a&&b[0]===1&&a[0]<=1){
   const dx=b[1]-a[1],dy=b[2]-a[2],vx=x-b[1],vy=y-b[2]
   if(Math.abs(dx*vy-dy*vx)<1e-7&&dx*vx+dy*vy>0){b[1]=x;b[2]=y;return}
  }
  this.ops.push([1,x,y])
 }
 quadraticCurveTo(x,y,u,v){this.ops.push([2,x,y,u,v])}
 roundRect(x,y,w,h,r){this.ops.push([3,x,y,w,h,r])}
 draw(ctx,fill){
  ctx.beginPath()
  for(let a of this.ops){
   if(a[0]===0)ctx.moveTo(a[1],a[2])
   else if(a[0]===1)ctx.lineTo(a[1],a[2])
   else if(a[0]===2)ctx.quadraticCurveTo(a[1],a[2],a[3],a[4])
   else rounded(ctx,a[1],a[2],a[3],a[4],a[5])}
  if(fill)ctx.fill();else ctx.stroke()
 }
}
const port={epoch:0,interaction:0,layer:null,style:{},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0}}}
// Keep short, packaged samples across restarts. No synthesis on the render thread.
function gameAudio(){
 const pool=new Map(),active=new Set()
 let effects=.9,context
 function nativeBand(names){
  const layers=names.map(name=>{
   let a=wx.createInnerAudioContext()
   a.volume=0;a.loop=true;a.src='music/'+name+'.mp3'
   return a
  })
  let running=false
  function stop(){if(running){running=false;for(let a of layers){a.volume=0;a.pause()}}}
  return {stop,apply(levels){
   if(!levels.some(v=>v>0)){stop();return}
   layers.forEach((a,i)=>{a.volume=levels[i]})
   if(!running){running=true;for(let a of layers)a.play()}
  }}
 }
 function musicContext(){
  if(!wx.createWebAudioContext||!wx.getFileSystemManager)return null
  if(!context)context=wx.createWebAudioContext()
  return context
 }
 function track(i,name){
  return new Promise((resolve,reject)=>wx.getFileSystemManager().readFile({
   filePath:'music/'+name+'.mp3',success:r=>resolve(r.data),fail:reject}))
 }
 function sample(id){
  if(pool.has(id))return pool.get(id)
  if(!wx.createInnerAudioContext)return null
  let a=wx.createInnerAudioContext({useWebAudioImplement:true})
  if(a.onEnded)a.onEnded(()=>active.delete(a))
  if(a.onError)a.onError(()=>{active.delete(a);pool.delete(id);if(a.destroy)a.destroy()})
  a.volume=effects;a.src='sound/'+id+'.wav'
  pool.set(id,a)
  return a
 }
 return {
  nativeBand,musicContext,track,
  volume(v){effects=v;for(let a of pool.values())a.volume=v},
  unlock(){if(!pool.size){sample('lay0');sample('erase')}},
  play(id){let a=sample(id);if(!a)return
   if(active.has(a))a.stop()
   active.add(a);a.play()
   if(id==='week5')sample('finish')
   if(id==='finish')sample('claim')
   if(id==='order')sample('pickup')},
  stop(){for(let a of active)try{a.stop()}catch{}active.clear()}
 }
}
port.speaker=gameAudio()
port.makeSheet=(width,height)=>{
 const sheet=wx.createCanvas()
 if(sheet===canvas||sheet===port.layer?.canvas)return null
 sheet.width=width;sheet.height=height
 return sheet
}
let W,H,D,top,left,right,bottom,capsule
function resize(){
 port.epoch++
 const sys=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()
 W=port.clientWidth=sys.windowWidth;H=port.clientHeight=sys.windowHeight;D=port.dpr=Math.min(2,sys.pixelRatio||1)
 const safe=sys.safeArea||{}
 top=Math.max(0,safe.top||0);left=Math.max(12,(safe.left||0)+6)
 right=Math.max(12,W-(safe.right||W)+6);bottom=Math.max(6,H-(safe.bottom||H))
 capsule=wx.getMenuButtonBoundingClientRect&&wx.getMenuButtonBoundingClientRect()
 port.margin=Math.max(left,right,36)
 port.uiTop=top+45
 port.uiBottom=bottom+61
 canvas.width=port.width=Math.round(W*D);canvas.height=port.height=Math.round(H*D)
 // Reuse a single off-screen canvas for the terrain and buildings.
 try{
 const cache=port.layer?port.layer.canvas:wx.createCanvas()
 if(cache!==canvas&&typeof g.drawImage==='function'){
 cache.width=canvas.width;cache.height=canvas.height
 const ctx=cache.getContext('2d')
 port.layer=ctx&&ctx!==g?{ctx,canvas:cache}:null}
 }catch(e){port.layer=null}
}
resize()
const storage={getItem(k){return wx.getStorageSync(k)},setItem(k,v){if((k==='qingyu-road-v1'||k==='qingyu-road-city')&&wx.setStorageSync)wx.setStorageSync(k,v);else if(wx.setStorage)wx.setStorage({key:k,data:v});else wx.setStorageSync(k,v)}}
let controls,game,buttons=[],sleeping=false,contact=null,pinch=0,scene,dirty=false
function $(id){return controls[id]||(controls[id]={textContent:'',className:'',open:false,showModal(){this.open=true},close(){this.open=false}})}
let listening=false,offerAt=null,delivery=null,cityChoice=false
function chooseCity(){cityChoice=true;port.sound.hush();$('menu').close();$('confirmNew').open=true;port.interaction++}
function reroll(){
 cityChoice=false
 if(scene.dead||!scene.started&&!scene.R.size)return boot()
 port.sound.hush();$('menu').close();$('confirmNew').open=true
}
function boot(mode){
 offerAt=null;delivery=null;cityChoice=false
 listening=false
 if(port.sound)port.sound.hush()
 if(hud)hud.key=null
 controls={};buttons=[];pinch=null;contact=null;pressed=null;dirty=false
 $('pen').className='on'
 game=createGame(port,g,$,storage,Trace,rounded,mode,paint)
 port.sound.onPreview(()=>port.interaction++)
 game.frame(0)
}
function box(x,y,w,h,r,f){if(!r){g.fillStyle=f;g.fillRect(x-w/2,y-h/2,w,h);return}g.beginPath();rounded(g,x-w/2,y-h/2,w,h,r);g.fillStyle=f;g.fill()}
function dot(x,y,r,f){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=f;g.fill()}
function text(v,x,y,n=13,f=ink){g.font='bold '+n+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=f;g.fillText(String(v),x,y)}
function hit(x,y,w,h,fn,meta){buttons.push({x,y,w,h,fn,...meta})}
function line(...p){g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke()}
function icon(id,x,y,r,fg,bg){
 g.save();g.translate(x,y);g.scale(r/17,r/17);g.lineWidth=2.5;g.lineCap=g.lineJoin='round';g.strokeStyle=fg
 switch(id){
 case 'undo':line(-3,-9,-11,-1,-3,7);line(-10,-1,4,-1);g.beginPath();g.arc(4,5,6,-Math.PI/2,Math.PI/2);g.stroke();line(4,11,0,11);break
 case 'sound':
  line(-10,-3,-6,-3,-1,-8,-1,8,-6,3,-10,3,-10,-3)
  if(port.sound.muted){line(4,-3,10,3);line(4,3,10,-3)}
  else for(let radius of [5,10]){g.beginPath();g.arc(0,0,radius,-.76,.76);g.stroke()}
  break
 case 'menuBtn':for(let j of [-6,0,6])line(-8,j,8,j);break
 case 'fit':for(let k=0;k<4;k++){line(-8,-3,-8,-8,-3,-8);g.rotate(Math.PI/2)}break
 case 'del':
  g.lineWidth=2.3
  line(-11,3,1,-9,10,0,1,9,-5,9,-11,3)
  line(-6,-2,3,7);line(4,9,11,9)
  break
 case 'pen':
  // A single curving road, with negative space for the centre markings.
  g.lineWidth=2.6
  for(let dx of [-5.6,5.6]){
   g.beginPath();g.moveTo(dx-5,10);g.quadraticCurveTo(dx-5,3,dx,0)
   g.quadraticCurveTo(dx+5,-3,dx+5,-10);g.stroke()
  }
  g.lineWidth=1.9;line(-5,10,-4.5,7);line(-1.5,1.1,1.5,-1.1);line(4.5,-7,5,-10)
  break
 case 'bridge':
  g.lineWidth=2.5
  line(-12,0,12,0);line(-8,-7,-8,7);line(8,-7,8,7)
  g.beginPath();g.moveTo(-8,-7);g.quadraticCurveTo(0,3,8,-7);g.stroke()
  g.lineWidth=1.8;line(-11,9,-6,8,-1,9,5,8,11,9)
  break
 case 'link':
  g.rotate(-Math.PI/4);g.lineWidth=2.5
  for(let x of [-3,3]){line(x,-11,x,-7);line(x,7,x,11)}
  line(-12,-3.5,12,-3.5);line(-12,3.5,12,3.5)
  for(let x of [-9,9])line(x,-5.5,x,5.5)
  break
 case 'ring':
  g.lineWidth=2.5
  for(let j=0;j<3;j++){
   g.beginPath();g.arc(0,0,8.5,-Math.PI/2,-.06);g.stroke()
   line(5,-3,8.5,0,11.5,-3.5)
   g.rotate(2*Math.PI/3)
  }
  break
 case 'lamp':
  box(0,0,14.5,24,7,fg)
  for(let y of [-5,5]){
   dot(0,y,4.5,bg);dot(0,y,3.5,y<0?'#fa6357':'#12bd86')
  }
  break
 case 'pan':
  g.lineWidth=2.4
  for(let k=0;k<4;k++){line(0,-4,0,-11);line(-3.5,-7.5,0,-11,3.5,-7.5);g.rotate(Math.PI/2)}
  dot(0,0,1.8,fg);break
 case 'pause':box(-4,0,5,17,1,fg);box(4,0,5,17,1,fg);break
 default:for(let u of id==='fast'?[-6,4]:[0]){g.beginPath();g.moveTo(u-4,-8);g.lineTo(u+6,0);g.lineTo(u-4,8);g.fillStyle=fg;g.fill()}
 }
 g.restore()
}
const gold='#ffbe4b',deep='#0e3442',mist='#dce8df'
function panel(x,y,w,h,r,dark=false){
 box(x+1,y+3,w,h,r,'#0e354039')
 box(x,y+1.5,w,h,r,dark?'#082c38':'#c4cdb6')
 box(x,y,w,h,r,dark?ink:paper)
}
function accent(id){
 return id==='del'?'#ff967c':id==='pan'?'#66e1c8':gold
}
function tool(id,x,y,r,count,chosen){
 const has=count!==undefined,rad=r+3.5,off=count===0&&!chosen
 const face=chosen?(id==='del'?'#b84538':'#123e50'):paper
 const fg=chosen?paper:id==='del'?'#c44e42':ink
 g.save();g.translate(x,y-(chosen?3:0))
 dot(0,2,rad+1,'#153e4933')
 if(chosen)dot(0,0,rad+1.7,accent(id))
 dot(0,0,rad,face)
 if(off)g.globalAlpha=.42
 icon(id,0,has?-2:0,r+1,fg,face)
 if(has){
  g.globalAlpha=1
  const w=count>99?29:count>9?23:17,cy=rad-2
  box(0,cy,w+2,16,8,face)
  box(0,cy,w,14,7,chosen?gold:off?'#dee4dc':ink)
  text(count,0,cy,11,chosen?deep:off?'#59666c':paper)
 }
 g.restore()
}
function button(id,x,y){
 let active=$(id).className==='active'||id==='menuBtn'
 let bg=active?ink:paper
 if(active){
  if(id==='pause')bg=gold
  if(id==='fast'||id==='play')bg='#097975'
  box(x,y,31,31,11,bg)
 }
 icon(id,x,y,15,active&&id!=='pause'?paper:ink,bg)
 hit(x,y,38,38,()=>$(id).onclick(),{id})
}
const toolIds=['del','pen','bridge','link','ring','lamp','pan']
const controlIds=['undo','pause','play','fast',...toolIds]
let hud=null
// One tightly packed control sheet, reused across rounds. The animated hand,
// touch feedback and modal panels stay live. No full-size UI framebuffer.
function rebuildHUD(s,stock,ids,gap,r,y,rowY,edge,screen){
 const parts=[],save=g,scale=Math.ceil(D)
 function area(x,y,w,h,u,v){
  if(!screen)return
  x=Math.round(x);y=Math.round(y)
  parts.push([u*scale,v*scale,w*scale,h*scale,x,y,w,h])
  g.setTransform(scale,0,0,scale,(u-x)*scale,(v-y)*scale)
 }
 try{
  if(screen){
   let sheet=screen.sheet
   g=screen.ctx
   if(g.clearRect){
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,sheet.width,sheet.height)
   }else sheet.width=548*scale
  }
  // Preserve the established traversal order of touch targets.
  area(left-4,rowY-21,246,44,0,0)
  panel(left+57,rowY,114,34,15)
  for(let [i,id] of ['menuBtn','fit'].entries())button(id,left+19+38*i,rowY)
  box(left+38,rowY,1,14,0,mist);box(left+76,rowY,1,14,0,mist)
  let first=Math.max(rowY+44,(capsule&&capsule.bottom||0)+23)
  area(W-right-40,first-21,44,122,500,0)
  panel(W-right-18,first+38,34,112,16)
  for(let [i,id] of ['pause','play','fast'].entries())button(id,W-right-18,first+i*38)
  area(left-4,rowY-21,246,44,0,0)
  button('sound',left+95,rowY)
  area(left-4,rowY+22,44,84,450,0)
  panel(left+18,rowY+45,35,35,14)
  g.save();if(!s.canUndo())g.globalAlpha=.38
  button('undo',left+18,rowY+45);g.restore()
  let span=Math.ceil(ids.length*gap)+20
  area(W/2-span/2,y-30,span,62,0,50)
  ids.forEach((id,i)=>{
   let x=W/2+(i-(ids.length-1)/2)*gap,active=$(id).className==='on'
   tool(id,x,y,r,stock[id],active)
   hit(x,y,gap,2*r+16,()=>{if(id!=='link'||stock.link>0)$(id).onclick()},{id,tool:true,count:stock[id]})
  })
  let mx=left+160
  if(mx+39<edge-190){
   area(left-4,rowY-21,246,44,0,0)
   panel(mx,rowY,76,34,15)
   text(s.marine?'重庆':'杭州',mx-9,rowY,13)
   g.save();g.translate(mx+18,rowY);g.strokeStyle=ink;g.lineWidth=1.8
   line(-4,-2,0,2,4,-2);g.restore()
   hit(mx,rowY,76,38,chooseCity,{id:"city"})
  }
  area(edge-188,rowY-21,192,44,252,0)
  panel(edge-92,rowY,184,34,15)
  box(edge-151,rowY,62,30,13,ink)
  g.strokeStyle=gold;g.lineWidth=1.9;g.lineJoin='round';g.lineCap='round'
  let bx=edge-169
  box(bx,rowY+1,16,6,2,gold)
  line(bx-6,rowY,bx-3,rowY-5,bx+3,rowY-5,bx+6,rowY)
  for(let side of [-1,1])dot(bx+4*side,rowY+4,2,gold)
  text(s.score,edge-143,rowY,s.score>=10000?10:s.score>=1000?12:15,paper)
  text($('time').textContent,edge-77,rowY-3,12)
  let weekday=Math.floor(s.t/8)%7
  for(let i=0;i<7;i++)box(edge-77+(i-3)*10,rowY+9,8,3,1.5,i<weekday?'#12938d':i===weekday?'#ef9c28':'#d3dfd9')
  dot(edge-18,rowY,13,ink)
  for(let k=0;k<4;k++)dot(edge-18+10*Math.cos(k*Math.PI/2),rowY+10*Math.sin(k*Math.PI/2),1,'#87b0b4')
  if(screen){
   // Drawing order differs from hit order. Composite each occupied area once.
   screen.parts=parts.filter((a,i)=>parts.findIndex(b=>b[0]===a[0]&&b[1]===a[1])===i)
   screen.buttons=buttons
  }
 }finally{g=save}
}
function controlsBar(s,r,y,rowY){
 let edge=Math.floor(capsule&&capsule.left>W*.55?capsule.left-9:W-right)
 let stock={pen:s.limit-s.R.size,bridge:s.bridges-s.water(),link:s.passes-s.links.length,ring:s.rings-s.circles.size,lamp:s.signals-s.lights.size}
 let ids=toolIds.filter(s.hasTool),gap=Math.min(57,(W-left-right-20)/ids.length)
 let key=[port.epoch,s.marine,s.score,$('time').textContent,port.sound.muted,$('undo').disabled,
  ids.join(''),stock.pen,stock.bridge,stock.link,stock.ring,stock.lamp,...controlIds.map(id=>$(id).className)].join('|')
 if(port.layer&&g.drawImage&&hud!==false){
  try{
   let scale=Math.ceil(D)
   if(!hud||hud.scale!==scale){
    let sheet=port.makeSheet(548*scale,124*scale),ctx=sheet&&sheet.getContext('2d')
    if(!ctx||ctx===g||ctx===port.layer.ctx||sheet===port.sprites)throw Error('no UI cache')
    hud={sheet,ctx,scale}
   }
   if(hud.key!==key){
    rebuildHUD(s,stock,ids,gap,r,y,rowY,edge,hud);hud.key=key
   }
   for(let a of hud.parts)g.drawImage(hud.sheet,...a)
   buttons=hud.buttons
  }catch(e){hud=false;buttons=[]}
 }
 if(!hud||!port.layer)rebuildHUD(s,stock,ids,gap,r,y,rowY,edge,null)
 let a=(s.t/8-.25)*Math.PI*2,x=edge-18
 g.strokeStyle=gold;g.lineWidth=2;g.lineCap='round'
 line(x,rowY,x+8*Math.cos(a),rowY+8*Math.sin(a));dot(x,rowY,1.9,paper)
 if(pressed&&!pressed.modal&&pressed.b){
  let b=pressed.b
  if(b.tool){
   box(b.x,b.y-1,b.w-5,b.h-3,15,'#ffffff36')
   let label=toolNames[b.id]+(b.count===undefined?'':'  '+b.count)
   let py=y-r-36
   box(b.x,py,94,30,15,deep)
   text(label,b.x,py,13,accent(b.id))
  }else box(b.x,b.y,b.w-4,b.h-5,12,'#449fa738')
 }
}
const toolNames={pen:'公路',del:'拆除',pan:'移动',bridge:'桥梁',lamp:'红绿灯',ring:'环岛',link:'高架'}
// Skyline and highway on the pause and supply cards.
function cityHeader(w,y,title,dusk){
 let x=-w/2+42,sky=dusk?'#25395b':'#16526b'
 box(0,y,w,80,19,sky);box(0,y+21,w,38,0,sky)
 dot(x,y-6,21,dusk?'#ffedbf':gold)
 if(dusk)dot(x+7,y-12,17,sky)
 for(let i=0;i<5;i++){
  let h=[21,30,15,36,24][i],u=x-27+i*14
  box(u,y+20-h/2,14,h,2,i%2?'#258789':'#103948')
  for(let k=0;k<h-9;k+=7)box(u-2,y+15-k,4,3,.5,'#ffe4a1')
 }
 box(0,y+21,w,11,0,'#2c777d')
 for(let u=-w/2+10;u<w/2-5;u+=19)box(u,y+21,10,2,1,'#ffffff99')
 box(0,y+34,w,15,0,paper)
 text(title,-37,y-5,title.length>9?16:18,paper)
}
// Sample the paused scene only on entry or after a window change.
let frost=null,frostEpoch=-1
const charcoal='#303338',frostWhite='#f3f4f4'
function supplyMask(intro){
 if(frostEpoch!==port.epoch){
  frostEpoch=port.epoch
  try{
   let w=Math.max(1,Math.round(W/9)),h=Math.max(1,Math.round(H/9))
   if(!frost)frost=port.makeSheet(w,h)
   if(frost){
    if(frost.width!==w)frost.width=w
    if(frost.height!==h)frost.height=h
    const ctx=frost.getContext('2d')
    ctx.imageSmoothingEnabled=true
    ctx.drawImage(canvas,0,0,canvas.width,canvas.height,0,0,w,h)
   }
  }catch(e){frost=null}
 }
 g.save()
 if(frost){
  try{
   g.imageSmoothingEnabled=true
   g.globalAlpha=intro
   g.drawImage(frost,0,0,frost.width,frost.height,0,0,W,H)
  }catch(e){frost=null}
 }
 g.globalAlpha=(frost ? .82 : .91)*(.68+.32*intro)
 g.fillStyle='#eef0f2';g.fillRect(0,0,W,H)
 g.restore()
}

const badgeScale=.82
function supplyBadge(id,num,tiles){
 const basic=id==='pen',u=basic?-6:31
 function count(x,n){
  dot(x,0,16,charcoal);dot(x,0,12.5,frostWhite);text(n,x,0,15,charcoal)
 }
 g.save();g.scale(badgeScale,badgeScale)
 g.save();g.translate(u,0);g.rotate(Math.PI/4)
 let side=basic?53:46
 box(0,0,side,side,8,charcoal);g.restore()
 icon('pen',u,0,basic?28:20,frostWhite,charcoal)
 count(basic?28:64,tiles)
 if(!basic){
  const x=num>1?-23:-18
  dot(x,0,36,frostWhite);dot(x,0,33,charcoal)
  icon(id,x,0,25,frostWhite,charcoal)
  if(num>1)count(x-32,num)
 }
 g.restore()
}
function drawSupplies(s){
 if(offerAt===null){offerAt=s.now;frostEpoch=-1}
 const age=Math.max(0,s.now-offerAt),intro=Math.min(1,age/220)
 if(age<320)port.interaction++
 const cx=(W+left-right)/2,cy=(H+top-bottom)/2+Math.min(20,Math.max(0,(H-top-bottom-440)/3))
 const scale=Math.min(1.75,(W-left-right-18)/410,(H-top-bottom-12)/254)
 const peek=pressed?.b?.peek,chosen=pressed?.b?.choice
 if(!peek){
  supplyMask(intro)
  g.save();g.translate(cx,cy);g.scale(scale,scale)
  g.fillStyle=charcoal;g.textAlign='left';g.textBaseline='middle'
  g.font='bold 29px sans-serif';g.fillText('第 '+Math.floor(s.t/56)+' 周',-157,-89)
  g.font='14px sans-serif';g.fillText('你想要为你的公路网选择哪一项升级？',-157,-53)
  g.restore()
 }
 s.offers.forEach(([id,name,num,tiles],i)=>{
  const x=cx+(i?90:-90)*scale,y=cy+47*scale
  const active=chosen===i,u=1-(1-Math.max(0,Math.min(1,(age-i*55)/245)))**3
  if(!peek){
   g.save();g.translate(x,y+(1-u)*14*scale)
   const size=scale*(.93+.07*u+(active?.055:0))
   g.scale(size,size);g.globalAlpha=(.25+.75*u)*(chosen!=null&&!active?.32:1)
   g.translate(0,-28);supplyBadge(id,num,tiles)
   text(id==='lamp'?'信号灯':num?name:'公路扩建',0,49,17,charcoal)
   g.font='14px sans-serif';g.fillText(tiles+' 个路砖',0,72)
   g.restore()
  }
  hit(x,y,165*scale,134*scale,()=>{
   if(!$('pick').open)return
   delivery={id,tiles,x,y:y-28*scale,scale,num,at:s.now,tone:charcoal}
   s.take(i);buttons=[]
  },{choice:i})
 })
 let ex=W-right-26,ey=H-bottom-26
 dot(ex,ey,21,peek?ink:paper)
 g.save();g.lineWidth=2.3;g.strokeStyle=peek?paper:ink
 g.beginPath();g.moveTo(ex-12,ey);g.quadraticCurveTo(ex,ey-16,ex+12,ey)
 g.quadraticCurveTo(ex,ey+16,ex-12,ey);g.stroke()
 dot(ex,ey,4,peek?paper:ink);g.restore()
 hit(ex,ey,46,46,()=>{},{peek:true})

}
function deliverSupplies(s){
 let u=Math.max(0,Math.min(1,(s.now-delivery.at)/420))
 if(u===1||blocked()){delivery=null;return}
 port.interaction++
 let v=u*u*(3-2*u)
 for(let id of delivery.id==='pen'?['pen']:[delivery.id,'pen']){
  let dest=buttons.find(b=>b.id===id)
  if(!dest)continue
  let start=delivery.x+delivery.scale*badgeScale*(delivery.id==='pen'?-6:id==='pen'?31:delivery.num>1?-23:-18)
  let x=start+(dest.x-start)*v,y=delivery.y+(dest.y-delivery.y)*v-44*Math.sin(u*Math.PI)
  g.save();g.globalAlpha=Math.min(1,(1-u)*5)
  dot(x,y,26-11*v,id==='pen'?ink:delivery.tone)
  icon(id,x,y,21-9*v,paper,id==='pen'?ink:delivery.tone)
  g.restore()
 }
}
function paint(s){
 scene=s;buttons=[];g.save();g.setTransform(D,0,0,D,0,0)
 let rowY=Math.ceil(top+23)
 let r=Math.min(18,Math.floor(H*.055),Math.floor((W-left-right-20)/7*.34)),y=Math.floor(H-bottom-r-15)
 if($('pick').open){
  routeCard=null;drawSupplies(s);g.restore();return
 }
 offerAt=null
 controlsBar(s,r,y,rowY)
 if(!blocked()&&!s.dead)gestureBadge()
 if(delivery)deliverSupplies(s)
 routeCard=null
 let note=$('guide').textContent
 if(note&&!pressed?.tool){
  let ny=port.routeY>y-r-74?rowY+45:y-r-35,parts=note.split(' · '),title=parts.shift(),info=parts.join('  ·  ')
  let width=0
  for(let ch of info)width+=ch===' '?4:ch.charCodeAt(0)<128?8:12
  let w=Math.min(W-left-right-90,Math.max(230,145+width))
  routeCard={x:W/2,y:ny,w,h:36,fn:port.closeRoute}
  panel(W/2,ny,w,34,16,true)
  box(W/2-w/2+49,ny,90,26,12,port.routeOpen?'#a0ebcd':'#ffc6a1')
  text(title,W/2-w/2+49,ny,12)
  text(info,W/2+33,ny,Math.min(12,12*(w-125)/width),paper)
  text('×',W/2+w/2-17,ny,18,paper)
 }
 if($('menu').open||$('confirmNew').open){
 buttons=[];g.fillStyle='rgba(9,37,54,0.45)';g.fillRect(0,0,W,H)
 let cx=(W+left-right)/2,cy=(H+top-bottom)/2,sc=Math.min(1,(W-left-right)/410,(H-top-bottom)/274)
 let halfHeight=$('confirmNew').open?90:132
 modalBounds={x:cx,y:cy,w:400*sc,h:halfHeight*2*sc}
 g.save();g.translate(cx,cy);g.scale(sc,sc)
 function action(x,y,w,h,label,fn,color){box(x,y+2,w,h,12,'#244c5327');box(x,y,w,h,12,color);text(label,x,y,14,color===ink?paper:ink);hit(cx+x*sc,cy+y*sc,w*sc,h*sc,fn)}
 if($('confirmNew').open&&cityChoice){
 panel(0,0,382,180,24);text('选择城市',0,-58,20)
 text(s.started?'开启新局会结束当前进度':'地形固定 · 每局建筑位置随机',0,-28,13)
 function city(n){if(s.started)s.retireSlot();storage.setItem('qingyu-road-city',n);boot()}
 action(-88,13,161,39,'杭州 · 西湖',()=>city('hz'),'#c6e2cd')
 action(88,13,161,39,'重庆 · 两江',()=>city('cq'),'#dbe4eb')
 action(0,62,337,32,'返回',()=>{$('confirmNew').close();cityChoice=false},'#f0f2eb')
 }else if($('confirmNew').open){
 panel(0,0,382,180,24);text('重新开始？',0,-52,19)
 text('本局进度会清空，最佳成绩会保留。',0,-13,14)
 action(-88,43,161,41,'开始新局',()=>{if(s.started)s.retireSlot();boot()},'#ffe2e6')
 action(88,43,161,41,'继续本局',()=>$('confirmNew').close(),'#cceee8')
 }else if(listening){
 let audio=port.sound
 panel(0,0,400,264,24)
 text('音乐与音效',-106,-104,17)
 action(19,-104,115,35,audio.musicDemo?'■ 停止试听':'▶ 林间小径',()=>audio.previewMusic(),audio.musicDemo?'#c7eedc':'#dedafa')
 action(134,-104,98,35,audio.muted?'开启声音':'全部静音',()=>audio.toggle(),'#d7efeb')
 function channel(key,label,y){
  let v=audio.levels[key]
  text(label,-153,y,14)
  action(-94,y,34,34,'−',()=>audio.setLevel(key,v-10),'#e1eeed')
  box(8,y,142,7,3.5,'#d7e3e4')
  if(v)box(-63+.71*v,y,1.42*v,7,3.5,'#167f82')
  let thumb=-63+1.42*v
  dot(thumb,y,pressed?.b?.slider===key?11:9,'#147977')
  dot(thumb,y,5,paper)
  hit(cx+8*sc,cy+y*sc,154*sc,36*sc,(p,live)=>audio.setLevel(key,((p.clientX-cx)/sc+63)/1.42,live),{slider:key})
  action(105,y,34,34,'+',()=>audio.setLevel(key,v+10),'#e1eeed')
  text(v+'%',154,y,13)
 }
 channel('music','音乐',-63);channel('effects','音效',-25)
 audio.labels.forEach((name,i)=>{
  let active=audio.playing===i,x=i%2?88:-88,y=i<2?17:58
  let fill=['#d5ecf5','#ffe4c4','#ffdce1','#e4def8'][i]
  let enabled=!audio.muted&&audio.levels.effects>0
  g.save();if(!enabled)g.globalAlpha=.48
  box(x,y,161,36,12,active?ink:fill)
  text(name,x+10,y,14,active?paper:ink)
  if(active)box(x-54,y,10,10,2,paper)
  else icon('play',x-54,y,10,ink,fill)
  if(enabled)hit(cx+x*sc,cy+y*sc,161*sc,36*sc,()=>audio.preview(i))
  g.restore()
 })
 action(0,101,337,36,'返回菜单',()=>{audio.hush();listening=false},'#d7efeb')
 }else{
 let resume=s.resumeCaption()
 panel(0,0,400,264,23)
 cityHeader(392,-88,s.dead?$('title').textContent:(s.marine?'重庆':'杭州')+' · 第 '+(1+Math.floor(s.t/56))+' 周',s.marine)
 const stats=[['送达订单',s.score],['最佳成绩',s.bestScore],['剩余公路',s.limit-s.R.size]]
 stats.forEach(([label,value],i)=>{
  let x=116*(i-1)
  box(x,-19,108,55,13,i===0?'#d8f2e9':'#edf0e3')
  text(value,x,-28,20,i===0?'#087370':ink)
  text(label,x,-6,12,'#50717a')
 })
 text(s.phaseLabel(),0,resume?24:35,13,'#537580')
 let y=resume?60:81
 action(-88,y,161,40,'随机新局',reroll,s.dead?gold:'#d9ece5')
 action(88,y,161,40,s.dead?'查看路网':'继续建设',()=>$('menu').close(),s.dead?'#d9ece5':gold)
 if(resume)action(0,103,337,34,resume,s.resumeLast,ink)
 action(133,-93,100,34,'音乐与音效',()=>{port.sound.hush();listening=true},'#d7efeb')
 }
 g.restore()
 if(pressed?.modal&&pressed.b&&!pressed.b.slider){
  let b=pressed.b
  box(b.x,b.y,b.w,b.h,12,'#0c485525')
 }
 }
 g.restore()
}
function touch(p,type){return {clientX:p.clientX==null?p.x:p.clientX,clientY:p.clientY==null?p.y:p.clientY,pointerId:p.identifier,isPrimary:true,button:0,type}}
function pair(ts){
 let a=touch(ts[0]),b=touch(ts[1])
 return {clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2,
  distance:Math.max(8,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
}
const blocked=()=>$('confirmNew').open||$('menu').open||$('pick').open
let pressed=null,modalBounds=null,routeCard=null,aim=null,strokePoint=null
function previewTool(id,p){
 const target=port.aimTool(id,p)
 aim={id,p,target}
}
function clearAim(){
 if(aim)port.aimTool(null)
 aim=null
}
function dropTool(id,p){
 const target=port.aimTool(id,p)
 clearAim()
 if(!target)return
 $(id).onclick()
 const event={...p,...target,type:'pointerdown'}
 port.onpointerdown(event);port.onpointerup({...event,type:'pointerup'});port.onpointerleave()
}
function gestureBadge(){
 const info=strokePoint&&port.strokeInfo()
 if(!aim&&!info)return
 const p=aim?aim.p:strokePoint
 const x=Math.max(left+40,Math.min(W-right-40,p.clientX)),y=p.clientY<top+84?p.clientY+46:p.clientY-48
 const fill=aim?(!aim.target||aim.target.remove?'#b8483f':aim.target.wait?'#925e13':'#087976'):info.cut?'#b8483f':deep
 const value=aim?(!aim.target?'×':aim.target.remove?'−':aim.target.wait?'…':'✓'):info.left
 const id=aim?aim.id:info.cut?'del':'pen'
 box(x,y+2,66,29,14,'#14384630');box(x,y,66,29,14,fill)
 text(toolNames[id],x-12,y,12,paper);text(value,x+16,y,14,paper)
}
function inside(p,b,pad=0){
 return Math.abs(p.clientX-b.x)<=b.w/2+pad&&Math.abs(p.clientY-b.y)<=b.h/2+pad
}
function dismissPanel(){
 if(listening){port.sound.hush();listening=false}
 else if($('confirmNew').open)$('confirmNew').close()
 else if(!scene.dead)$('menu').close()
}
function cancel(){
 clearAim();strokePoint=null
 if(pressed?.b?.slider)port.sound.setLevel(pressed.b.slider,pressed.initial)
 port.interaction++;port.onpointercancel();port.onpointerleave()
 pressed=null;contact=null;dirty=false;pinch=null
}
port.finishGesture=cancel
wx.onTouchStart(e=>{
 port.sound.unlock();port.interaction++
 let ts=e.touches
 if(ts.length>1){cancel();if(!blocked()&&!scene.dead)pinch=pair(ts);return}
 if(!ts.length)return
 let p=touch(ts[0],'pointerdown')
 let b=buttons.find(b=>inside(p,b))
 if(!blocked()&&routeCard&&inside(p,routeCard))b=routeCard
 // A button only fires on release. A second finger can still begin navigation.
 if(b){
  pressed={b,p,tool:b.tool,source:b.tool&&['ring','lamp'].includes(b.id)?b:null,modal:blocked()}
  if(b.slider){pressed.initial=port.sound.levels[b.slider];b.fn(p,true)}
  return
 }
 if(blocked()&&!$('pick').open&&modalBounds&&!inside(p,modalBounds)){
  pressed={p,modal:true,outside:true};return
 }
 if(blocked()||scene.dead)return
 contact=p;dirty=false
 if($('ring').className==='on'||$('lamp').className==='on')previewTool($('ring').className==='on'?'ring':'lamp',p)
})
wx.onTouchMove(e=>{
 port.interaction++
 if(pinch&&e.touches.length>1){
  let q=pair(e.touches)
  if(!blocked())port.navigate(pinch,q,q.distance/pinch.distance)
  pinch=q;return
 }
 if(pressed&&e.touches.length){
  let p=touch(e.touches[0]),b=pressed.b
  if(pressed.b?.peek)return
  if(pressed.b?.choice!=null){
   let next=buttons.find(item=>item.choice!=null&&inside(p,item))
   if(next)pressed.b=next
   else if(Math.abs(p.clientY-b.y)>b.h/2+8)pressed=null
   return
  }
  if(pressed.source&&!blocked()){
   if(p.clientY<pressed.source.y-pressed.source.h/2-4){pressed.lifted=true;previewTool(pressed.source.id,p)}
   else clearAim()
  }
  if(pressed.tool){pressed.p=p;pressed.b=buttons.find(item=>item.tool&&inside(p,item))}
  else if(pressed.outside){if(inside(p,modalBounds))pressed=null}
  else if(b.slider){pressed.p=p;b.fn(p,true)}
  else if(!inside(p,b,8))pressed=null
  return
 }
 if(!contact||!e.touches.length||blocked())return
 let p=touch(e.touches[0],'pointermove')
 if(aim){previewTool(aim.id,p);return}
 if(!dirty){
  if(Math.hypot(p.clientX-contact.clientX,p.clientY-contact.clientY)<5)return
  port.closeRoute();port.onpointerdown(contact);dirty=true
 }
 strokePoint=p;port.onpointermove(p)
})
wx.onTouchEnd(e=>{
 port.interaction++
 let pt=e.changedTouches&&e.changedTouches[0]
 if(pinch){pinch=e.touches.length>1?pair(e.touches):null;return}
 if(pressed){
  let {b,p,modal,outside,tool,source,lifted}=pressed;pressed=null
  let end=pt?touch(pt):p
  clearAim()
  if(blocked()!==modal)return
  if(source&&!scene.dead&&end.clientY<source.y-source.h/2&&!buttons.some(item=>inside(end,item))){
   dropTool(source.id,end);return
  }
  if(lifted)return
  if(outside){if(!inside(end,modalBounds)&&Math.hypot(end.clientX-p.clientX,end.clientY-p.clientY)<10)dismissPanel()}
  else if(tool){let target=buttons.find(item=>item.tool&&inside(end,item));if(target)target.fn(end)}
  else if(b.slider||inside(end,b,5))b.fn(end)
  return
 }
 if(!contact)return
 if(blocked()||scene.dead){cancel();return}
 let end=pt?touch(pt,'pointerup'):aim?.p||strokePoint||contact
 strokePoint=null
 if(aim){
  if(buttons.some(item=>inside(end,item)))clearAim()
  else dropTool(aim.id,end)
  contact=null;dirty=false;return
 }
 let tap=!dirty&&Math.hypot(end.clientX-contact.clientX,end.clientY-contact.clientY)<5
 if(!tap||!port.inspectTap(contact)){
  if(!tap)port.closeRoute()
  if(!dirty)port.onpointerdown(contact)
  port.onpointerup(tap?contact:end)
 }
 port.onpointerleave();contact=null;dirty=false
})
wx.onTouchCancel(cancel)
wx.onHide(()=>{sleeping=true;cancel();port.suspend();port.sound.hide(true)})
wx.onShow(()=>{sleeping=false;port.sound.hide(false);port.spriteTheme=null;if(!port.sprites)port.sprites=undefined;resize();game.resetClock()})
if(wx.onWindowResize)wx.onWindowResize(()=>{cancel();resize()})
boot()
function tick(now){if(!sleeping)game.frame(now);requestAnimationFrame(tick)}
requestAnimationFrame(tick)
