// 青屿港 · 微信小游戏入口。所有界面在同一上屏画布绘制。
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
   active.add(a);a.play()},
  stop(){for(let a of active)try{a.stop()}catch{}active.clear()}
 }
}
port.speaker=gameAudio()
port.makeSheet=(width,height)=>{
 const sheet=wx.createCanvas()
 if(sheet===canvas||sheet===port.layer.canvas)return null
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
const storage={getItem(k){return wx.getStorageSync(k)},setItem(k,v){if(k==='qingyu-water-v1'&&wx.setStorageSync)wx.setStorageSync(k,v);else if(wx.setStorage)wx.setStorage({key:k,data:v});else wx.setStorageSync(k,v)}}
let controls,game,buttons=[],sleeping=false,contact=null,pinch=0,scene,dirty=false
function $(id){return controls[id]||(controls[id]={textContent:'',className:'',open:false,showModal(){this.open=true},close(){this.open=false}})}
let listening=false
function reroll(){
 if(scene.dead||!scene.started&&!scene.R.size)return boot()
 port.sound.hush();$('menu').close();$('confirmNew').open=true
}
function boot(mode){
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
function hit(x,y,w,h,fn){buttons.push({x,y,w,h,fn})}
function line(...p){g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke()}
function icon(id,x,y,r,fg,bg){
 g.save();g.translate(x,y);g.scale(r/17,r/17);g.lineWidth=2.5;g.lineCap=g.lineJoin='round';g.strokeStyle=fg
 switch(id){
 case 'heat':
  for(let i=0;i<3;i++){let h=8+6*i;box(-9+i*9,10-h/2,6,h,3,scene.trafficColors[i])}break
 case 'undo':line(-3,-9,-11,-1,-3,7);line(-10,-1,4,-1);g.beginPath();g.arc(4,5,6,-Math.PI/2,Math.PI/2);g.stroke();line(4,11,0,11);break
 case 'sound':
  line(-10,-3,-6,-3,-1,-8,-1,8,-6,3,-10,3,-10,-3)
  if(port.sound.muted){line(4,-3,10,3);line(4,3,10,-3)}
  else for(let radius of [5,10]){g.beginPath();g.arc(0,0,radius,-.76,.76);g.stroke()}
  break
 case 'menuBtn':for(let j of [-6,0,6])line(-8,j,8,j);break
 case 'palette':
  if(scene.marine){dot(-1,0,10,ink);dot(3,-4,8,paper);dot(6,-4,2.3,gold)}
  else{dot(0,0,6.3,'#f6ae2e');g.strokeStyle=ink;for(let i=0;i<8;i++){line(0,9.5,0,11);g.rotate(Math.PI/4)}}
  break
 case 'fit':for(let k=0;k<4;k++){line(-8,-3,-8,-8,-3,-8);g.rotate(Math.PI/2)}break
 case 'del':line(-9,2,2,-9,9,-2,-2,9,-9,2,-4,-3,3,4);line(-3,9,10,9);break
 case 'ring':for(let k=0;k<2;k++){g.beginPath();g.arc(0,0,9,.15,2.8);g.stroke();line(-9,0,-9,5,-4,4);g.rotate(Math.PI)}break
 case 'link':for(let y of [-1,5]){g.beginPath();g.moveTo(-10,y+4);g.quadraticCurveTo(0,y-14,10,y+4);g.stroke()}line(-6,0,-6,9);line(6,0,6,9);break
 case 'pen':for(let y of [-6,0,6]){g.beginPath();g.moveTo(-10,y);g.quadraticCurveTo(-6,y-4,-2,y);g.quadraticCurveTo(3,y+4,9,y);g.stroke()}break
 case 'bridge':
  line(-10,4,10,4);line(-7,-9,-7,8);line(7,-9,7,8)
  g.beginPath();g.moveTo(-11,-3);g.lineTo(-7,-7);g.quadraticCurveTo(0,2,7,-7);g.lineTo(11,-3);g.stroke()
  break
 case 'lamp':dot(0,-5.8,4.9,'#ff5660');dot(0,5.8,4.9,'#20dc91');break
 case 'pan':for(let k=0;k<4;k++){line(0,0,0,-10);line(-4,-6,0,-10,4,-6);g.rotate(Math.PI/2)}break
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
function tool(id,x,y,r,count,chosen){
 let bg=chosen?gold:ink
 g.save();g.translate(x,y)
 if(count===0&&!chosen)g.globalAlpha=.58
 let size=r*2+4
 if(chosen){
  box(0,1,size+2,size,12,'#c27a23')
  box(0,-1,size+2,size,12,bg)
  box(0,-size*.5+1,size*.6,1,1,'#ffdc80')
 }else if($('pick').open)box(0,0,size,size,12,bg)
 let has=count!==undefined
 icon(id,has?-2:0,has?-3:0,r,chosen?deep:paper,bg)
 if(has){
  let x=r*.84,y=r*.68,w=count>99?30:count>9?24:19
  box(x,y,w,18,9,deep);box(x,y,w-2.6,15.4,8,count?paper:'#ffb9a4')
  text(count,x,y,11)
 }
 g.restore()
}
function button(id,x,y){
 let active=$(id).className==='active'||id==='menuBtn'
 let bg=active?ink:paper
 if(active)box(x,y,30,30,10,bg)
 icon(id,x,y,14,active?paper:ink,bg)
 hit(x,y,38,38,()=>$(id).onclick())
}
const toolIds=['del','ring','link','pen','bridge','lamp','pan']
const controlIds=['heat','undo','pause','play','fast',...toolIds]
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
  panel(left+76,rowY,152,34,15)
  for(let [i,id] of ['menuBtn','palette','fit'].entries())button(id,left+19+38*i,rowY)
  box(left+76,rowY,1,14,0,mist);box(left+114,rowY,1,14,0,mist)
  let first=Math.max(rowY+44,(capsule&&capsule.bottom||0)+23)
  area(W-right-40,first-21,44,122,500,0)
  panel(W-right-18,first+38,34,112,16)
  for(let [i,id] of ['pause','play','fast'].entries())button(id,W-right-18,first+i*38)
  area(left-4,rowY-21,246,44,0,0)
  button('sound',left+133,rowY)
  area(left-4,rowY+22,44,84,450,0)
  panel(left+18,rowY+63,34,74,16)
  button('heat',left+18,rowY+44)
  g.save();if(!s.canUndo())g.globalAlpha=.38
  button('undo',left+18,rowY+82);g.restore()
  let span=Math.ceil(ids.length*gap)+20
  area(W/2-span/2,y-30,span,62,0,50)
  panel(W/2,y,span-10,r*2+14,17,true)
  ids.forEach((id,i)=>{
   let x=W/2+(i-(ids.length-1)/2)*gap,active=$(id).className==='on'
   tool(id,x,y,r,stock[id],active)
   hit(x,y,gap,2*r+16,()=>$(id).onclick())
  })
  let mx=left+198
  if(mx+39<edge-190){
   area(left-4,rowY-21,246,44,0,0)
   panel(mx,rowY,76,34,15)
   text('换一张',mx,rowY,13)
   hit(mx,rowY,76,38,reroll)
  }
  area(edge-188,rowY-21,192,44,252,0)
  panel(edge-92,rowY,184,34,15)
  box(edge-151,rowY,62,30,13,ink)
  g.strokeStyle=gold;g.lineWidth=1.9;g.lineJoin='round';g.lineCap='round'
  let bx=edge-169
  line(bx-7,rowY,bx-4,rowY+4,bx+4,rowY+4,bx+7,rowY,bx-7,rowY)
  box(bx,rowY-3,7,4,1,gold)
  text(s.score,edge-143,rowY,s.score>=10000?10:s.score>=1000?12:15,paper)
  text($('time').textContent,edge-77,rowY,12)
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
 if(pressed&&!pressed.modal){
  let b=pressed.b
  box(b.x,b.y,b.w-4,b.h-5,12,'#449fa738')
 }
}
// A miniature of the breakwater for the pause and weekly panels.
function harborHeader(w,y,title,dusk){
 let l=-w/2
 box(0,y,w,80,19,dusk?'#143755':'#16526b')
 box(0,y+21,w,38,0,dusk?'#143755':'#16526b')
 let x=l+42
 dot(x-2,y,22,dusk?'#ffdaa1':'#ffba56')
 if(dusk)dot(x+6,y-7,19,'#143755')
 g.lineJoin=g.lineCap='round';g.strokeStyle=paper;g.lineWidth=1.7
 for(let [a,b] of [[x-18,y-19],[x+21,y-12],[x+26,y-25]]){
  g.beginPath();g.moveTo(a-4,b);g.quadraticCurveTo(a-1,b,a,b+2);g.quadraticCurveTo(a+1,b,a+4,b);g.stroke()
 }
 function wave(y,f,offset){
  g.beginPath();g.moveTo(l,y)
  for(let j=0;j<6;j++){
   let x=l+j*w/6
   g.quadraticCurveTo(x+w/12,y+(j%2?offset:-offset),x+w/6,y)
  }
  g.lineTo(-l,y+18);g.lineTo(l,y+18);g.closePath();g.fillStyle=f;g.fill()
 }
 wave(y+15,dusk?'#21638a':'#2789a0',10)
 box(x+5,y+22,58,11,6,deep)
 box(x+6,y+5,12,25,2,'#fff3ce')
 box(x+6,y+4,12,6,0,'#f56147')
 box(x+6,y-7,16,4,2,deep)
 box(x+6,y-12,9,6,1,paper)
 box(x+6,y-12,5,5,1,'#ffb538')
 box(x+6,y-16,13,4,2,'#f65546')
 dot(x+6,y-18,3,'#f65546')
 wave(y+23,dusk?'#378da5':'#39b6b3',7)
 wave(y+30,paper,7)
 text(title,-37,y-5,title.length>9?16:18,paper)
}
function paint(s){
 scene=s;buttons=[];g.save();g.setTransform(D,0,0,D,0,0)
 let rowY=Math.ceil(top+23)
 let r=Math.min(18,Math.floor(H*.05),Math.floor((W-left-right-20)/7*.34)),y=Math.floor(H-bottom-r-11)
 controlsBar(s,r,y,rowY)
 if(s.showHeat&&!$('guide').textContent){
  let ly=y-r*1.7-21
  box(W/2,ly,188,26,13,ink)
  for(let i=0;i<3;i++){
   let x=W/2+60*(i-1)
   box(x-16,ly,11,7,3.5,s.trafficColors[i]);text(['畅通','缓行','拥堵'][i],x+7,ly,12,paper)
  }
 }
 let note=$('guide').textContent
 if(note){
  let ny=y-r*1.7-21
  let avail=W-left-right-78,size=Math.min(12,Math.max(9,(avail-18)/note.length))
  box(W/2,ny,Math.min(avail,24+note.length*size),26,13,'rgba(255,253,247,0.95)');text(note,W/2,ny,size)
 }
 if($('pick').open||$('menu').open||$('confirmNew').open){
 buttons=[];g.fillStyle='rgba(9,37,54,0.45)';g.fillRect(0,0,W,H)
 let cx=W/2,cy=H/2,sc=Math.min(1,(W-18)/410,(H-12)/274)
 g.save();g.translate(cx,cy);g.scale(sc,sc)
 function action(x,y,w,h,label,fn,color){box(x,y+2,w,h,12,'#244c5327');box(x,y,w,h,12,color);text(label,x,y,14,color===ink?paper:ink);hit(cx+x*sc,cy+y*sc,w*sc,h*sc,fn)}
 if($('pick').open){
 panel(0,0,390,252,23)
 harborHeader(382,-82,$('week').textContent,s.marine)
 text('选择一组补给',107,-86,13,paper)
 s.offers.forEach(([id,name,num,tiles],i)=>{let x=i?90:-90
 box(x,34,166,138,17,'#153e4a20')
 box(x,31,166,138,17,i?'#cceee5':'#ffebc1')
 if(num)tool(id,x-25,0,20,num,false);tool('pen',x+(num?24:0),0,16,tiles,true)
 text(num?name+' × '+num:'水道补给',x,44,15);text('水道 +'+tiles,x,70)
 hit(cx+x*sc,cy+29*sc,166*sc,132*sc,()=>s.take(i))})
 }else if($('confirmNew').open){
 panel(0,0,382,180,24);text('换一张地图？',0,-52,19)
 text('本局进度会清空，最佳成绩会保留。',0,-13,14)
 action(-88,43,161,41,'确认换图',()=>{if(s.started)s.retireSlot();boot()},'#ffe2e6')
 action(88,43,161,41,'继续本局',()=>$('confirmNew').close(),'#cceee8')
 }else if(listening){
 let audio=port.sound
 panel(0,0,400,264,24)
 text('音乐与音效',-106,-104,17)
 action(19,-104,115,35,audio.musicDemo?'■ 停止试听':'▶ 水巷小径',()=>audio.previewMusic(),audio.musicDemo?'#c7eedc':'#dedafa')
 action(134,-104,98,35,audio.muted?'开启声音':'全部静音',()=>audio.toggle(),'#d7efeb')
 function channel(key,label,y){
  let v=audio.levels[key]
  text(label,-153,y,14)
  action(-94,y,34,34,'−',()=>audio.setLevel(key,v-10),'#e1eeed')
  box(8,y,142,7,3.5,'#d7e3e4')
  if(v)box(-63+.71*v,y,1.42*v,7,3.5,'#167f82')
  dot(-63+1.42*v,y,6,'#167f82')
  hit(cx+8*sc,cy+y*sc,146*sc,32*sc,p=>audio.setLevel(key,((p.clientX-cx)/sc+63)/1.42))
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
 let resume=s.resumeCaption(),y=resume?0:22
 panel(0,0,400,264-y*2,23)
 harborHeader(392,-88+y,s.dead?$('title').textContent:s.mapTitle+' · 第 '+(1+Math.floor(s.t/56))+' 周',s.marine)
 box(0,-32+y,1,22,0,'#ccded7')
 text(s.score+' 单送达',-86,-32+y,17)
 text('最佳 '+s.bestScore,86,-32+y,17)
 text(s.phaseLabel(),0,-2+y,13,'#537580')
 action(-88,42+y,161,41,'随机新局',reroll,'#d9ece5')
 action(88,42+y,161,41,s.dead?'查看水网':'继续建设',()=>$('menu').close(),gold)
 if(resume)action(0,91,337,36,resume,s.resumeLast,ink)
 action(133,-93+y,100,32,'音乐与音效',()=>{port.sound.hush();listening=true},'#d7efeb')
 }
 g.restore()}
 g.restore()
}
function touch(p,type){return {clientX:p.clientX==null?p.x:p.clientX,clientY:p.clientY==null?p.y:p.clientY,pointerId:p.identifier,isPrimary:true,button:0,type}}
function pair(ts){
 let a=touch(ts[0]),b=touch(ts[1])
 return {clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2,
  distance:Math.max(8,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
}
const blocked=()=>$('confirmNew').open||$('menu').open||$('pick').open
let pressed=null
function cancel(){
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
 let b=buttons.find(b=>Math.abs(p.clientX-b.x)<=b.w/2&&Math.abs(p.clientY-b.y)<=b.h/2)
 // A button only fires on release. A second finger can still begin navigation.
 if(b){pressed={b,p,modal:blocked()};return}
 if(blocked()||scene.dead)return
 contact=p;dirty=false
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
  if(Math.abs(p.clientX-b.x)>b.w/2+8||Math.abs(p.clientY-b.y)>b.h/2+8)pressed=null
  return
 }
 if(!contact||!e.touches.length||blocked())return
 let p=touch(e.touches[0],'pointermove')
 if(!dirty){
  if(Math.hypot(p.clientX-contact.clientX,p.clientY-contact.clientY)<5)return
  port.onpointerdown(contact);dirty=true
 }
 port.onpointermove(p)
})
wx.onTouchEnd(e=>{
 port.interaction++
 let pt=e.changedTouches&&e.changedTouches[0]
 if(pinch){pinch=e.touches.length>1?pair(e.touches):null;return}
 if(pressed){
  let {b,p,modal}=pressed;pressed=null
  let end=pt?touch(pt):p
  if(blocked()===modal&&Math.abs(end.clientX-b.x)<=b.w/2+5&&Math.abs(end.clientY-b.y)<=b.h/2+5)b.fn(end)
  return
 }
 if(!contact)return
 if(blocked()||scene.dead){cancel();return}
 let end=pt?touch(pt,'pointerup'):contact
 let tap=!dirty&&Math.hypot(end.clientX-contact.clientX,end.clientY-contact.clientY)<5
 if(!tap||!port.inspectTap(contact)){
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
