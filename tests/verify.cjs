// Run with node tests/verify.cjs. Loads only the two local game sources.
// Measures Node simulation and command generation, not rendering, GPU time or phone FPS.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {performance}=require('node:perf_hooks')
const folder=path.resolve(__dirname,'../wechat')
const entry=fs.readFileSync(path.join(folder,'game.js'),'utf8')
const logic=require('./fixtures.cjs')(fs.readFileSync(path.join(folder,'core.js'),'utf8'),'modeName').replace('return {frame,resetClock',`return {
  junction(kind){
   riverCells.clear();lotWings.clear();compactLots.clear();H[0]=26;D[0]=28;gates[0]=29
   const i=wide?atCell(17,10):120
   rings=1;signals=1;refreshTools()
   R.add(i)
   for(let v of [i-1,i+1]){
    R.add(v);roads.add(edge(i,v))
   }
   if(kind==='ramp'){passes=1;R.add(i+3*cols);links.push([i,i+3*cols])}
   else if(kind!=='straight'){R.add(i-cols);roads.add(edge(i,i-cols))}
   if(kind==='cross'){R.add(i+cols);roads.add(edge(i,i+cols))}
   if(kind==='wet')riverCells.add(i+cols)
   if(kind==='bend'){R.add(i-cols+1);roads.add(edge(i-cols,i-cols+1))}
   revision++;return i
  },
  width:cols,screen(i){let v=viewport();return {clientX:v.x+(X(i)*z+ox)*v.s,clientY:v.y+(Y(i)*z+oy)*v.s,identifier:1}},
  weekly(w=1){t=w*56;reward()},home:H[0],gate:gates[0],connection:()=>roads.has(edge(gates[0],D[0]))&&degree(gates[0])===2&&!roads.has(edge(gates[0],gates[0]+23)),
  frame,resetClock`)
const failures=[]
function simulate(width,height,inset,home,cache=true,kind){
 let seed=13,t=0,frame,draws=0,blits=0,events={},data={}
 let math=Object.create(Math)
 math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const date={now:()=>t}
 let frostSamples=0,screenCanvas
 function context(){
  let c={}
  for(let k of 'fillText arc moveTo lineTo stroke fill beginPath closePath save restore translate scale rotate setTransform quadraticCurveTo clip setLineDash rect fillRect'.split(' '))c[k]=()=>draws++
  if(cache)c.drawImage=(src)=>{if(src===screenCanvas)frostSamples++;draws++;blits++}
  return c
 }
 const wx={
  createCanvas(){const canvas={getContext:()=>context()};if(!screenCanvas)screenCanvas=canvas;return canvas},
  getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:2,safeArea:{left:inset,right:width-inset,top:0,bottom:height-home}}),
  getMenuButtonBoundingClientRect:()=>({left:width-inset-89,bottom:36}),
  getStorageSync:k=>data[k],setStorage:({key,data:value})=>{data[key]=value}
 }
 for(let id of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize'])wx['on'+id]=f=>events[id]=f
 let mod={}
 new Function('module','Math','Date',logic)(mod,math,date)
 const app=new Function('wx','require','requestAnimationFrame',entry+'\nreturn {get:()=>({scene,controls,buttons,audio:port.sound,core:game}),boot}')
 const game=app(wx,id=>{assert.equal(id,'./core.js');return mod.exports},cb=>{frame=cb})
 function step(n=1){while(n--){t+=1000/60;frame(t)}}
 const at=(x,y)=>({clientX:x,clientY:y,identifier:1})
 function tap(btn){let p=at(btn.x,btn.y);events.TouchStart({touches:[p]});events.TouchEnd({touches:[],changedTouches:[p]});step(4)}
 function checkArea(){
  const list=game.get().buttons
  let bad=list.filter(b=>b.x-b.w/2<inset||b.x+b.w/2>width-inset||b.y-b.h/2<0||b.y+b.h/2>height-home)
  if(bad.length)failures.push(width+'x'+height+': '+bad.length+' targets outside safe area')
 }
 checkArea()
 assert(!game.get().controls.confirmNew.open)
 if(kind){
  const core=game.get().core,i=core.junction(kind)
  step(4)
  const id=kind.startsWith('lamp')?'lamp':'ring'
  const b=game.get().buttons.find(x=>x.id===id),p=core.screen(i)
  const from=at(b.x,b.y),off=core.screen(i+1),near=at(p.clientX+(off.clientX-p.clientX)*.61,p.clientY)
  const down=q=>events.TouchStart({touches:[q]})
  const moveTo=q=>{events.TouchMove({touches:[q]});step(2)}
  const release=q=>{events.TouchEnd({touches:[],changedTouches:[q]});step(4)}
  const installed=()=>game.get().scene[id==='ring'?'circles':'lights'].has(i)
  assert(b&&b.count===1)
  if(['lampDrag','snap','cancel','back','pinch'].includes(kind)){
   down(from);moveTo(near);assert(!installed())
   if(kind==='cancel')events.TouchCancel()
   else if(kind==='back'){moveTo(from);release(from);assert.equal(game.get().controls.pen.className,'on')}
   else if(kind==='pinch'){events.TouchStart({touches:[near,off]});release(near)}
   else release(near)
   step(3)
  }else if(kind==='slide'||kind==='lampSlide'){
   tap(b);down(p);moveTo(off);step(2);assert(!installed())
   moveTo(near);release(near)
  }else if(kind==='erase'){
   tap(game.get().buttons.find(x=>x.id==='del'))
   down(core.screen(i-1));moveTo(at(p.clientX,p.clientY-.55*(off.clientX-p.clientX)))
   release(at(p.clientX,p.clientY-.55*(off.clientX-p.clientX)))
   assert(!game.get().scene.R.has(i));assert(game.get().scene.R.has(i-core.width))
   return false
  }else if(kind==='drag'){
   events.TouchStart({touches:[at(b.x,b.y)]});events.TouchMove({touches:[p]})
   events.TouchEnd({touches:[],changedTouches:[p]});step(5)
  }else{
   tap(b);assert.equal(game.get().controls.ring.className,'on')
   tap({x:p.clientX,y:p.clientY})
  }
  const placed=installed()
  const stock=()=>game.get().buttons.find(x=>x.id===id).count
  if(placed){
   assert.equal(stock(),0)
   tap(game.get().buttons.find(x=>x.id==='undo'))
   assert(!installed())
  }
  assert.equal(stock(),1)
  return placed
 }
 let first=game.get().core
 assert.equal(first.width,39)
 tap(game.get().buttons[0]);tap(game.get().buttons[0])
 assert.notEqual(game.get().core.home,first.home)
 checkArea()
 assert.equal(game.get().scene.mapTitle,'青屿城')
 assert.equal(game.get().scene.limit,20)
 assert(game.get().scene.bridges<=1)
 assert(!game.get().buttons.some(b=>b.id==='palette'))
 tap(game.get().buttons.find(b=>b.id==='city'));checkArea()
 tap(game.get().buttons[1]);assert(game.get().scene.marine);assert.equal(game.get().core.width,23)
 tap(game.get().buttons.find(b=>b.id==='city'));tap(game.get().buttons[0]);assert(!game.get().scene.marine)
 checkArea();tap(game.get().buttons[0]);assert(game.get().controls.menu.open)
 checkArea();let pausedAt=game.get().scene.t
 tap(game.get().buttons[2]);checkArea();assert.equal(game.get().buttons.length,13)
 tap(game.get().buttons[0]);assert(game.get().audio.musicDemo)
 tap(game.get().buttons[2]);assert.equal(game.get().audio.levels.music,50)
 tap(game.get().buttons[4]);assert.equal(game.get().audio.levels.music,60)
 tap(game.get().buttons[6]);assert.equal(game.get().audio.levels.effects,50)
 tap(game.get().buttons[11]);assert(!game.get().audio.musicDemo)
 step(5);assert.equal(game.get().scene.t,pausedAt)
 tap(game.get().buttons[12]);assert.equal(game.get().buttons.length,3)
 tap(game.get().buttons[1])
 // The last segment is one fast swipe across the entrance, ending BELOW the warehouse.
 game.boot('normal');step(3)
 const {screen,home:origin,gate,connection}=game.get().core
 events.TouchStart({touches:[screen(origin)]})
 for(let i of [origin+46,origin+48,origin+26,gate-69,gate-46,gate+23]){
  events.TouchMove({touches:[screen(i)]});step()
 }
 assert(connection(),'gate missing while swiping')
 events.TouchEnd({touches:[],changedTouches:[screen(gate+23)]});step(5)
 assert(connection()&&game.get().scene.started,'route not live after touch end')
 assert(game.get().scene.canUndo())
 tap(game.get().buttons.find(b=>b.id==='undo'));assert(game.get().scene.draining)
 tap(game.get().buttons.find(b=>b.id==='undo'));assert(!game.get().scene.draining)
 tap(game.get().buttons[0]);checkArea()
 let holdAt=game.get().scene.t
 tap(game.get().buttons[0]);assert.equal(game.get().buttons.length,2);step(8)
 assert.equal(game.get().scene.t,holdAt)
 tap(game.get().buttons[1]);assert(connection());assert(!game.get().controls.confirmNew.open)
 tap(game.get().buttons[0]);tap(game.get().buttons[0]);tap(game.get().buttons[0])
 assert.equal(game.get().scene.mapTitle,'青屿城');assert.equal(game.get().scene.R.size,0)
 game.boot('harbor');step(5);checkArea()
 assert(!game.get().buttons.some(b=>b.id==='heat'))
 tap(game.get().buttons.find(b=>b.id==='pause'));assert(game.get().scene.stop)
 draws=0;step(20);assert.equal(draws,0,'paused redraw')
 tap(game.get().buttons.find(b=>b.id==='play'));assert(!game.get().scene.stop)
 events.Hide();let hold=game.get().scene.t;step(5);assert.equal(game.get().scene.t,hold)
 events.Show();events.WindowResize();step(3)
 // Sliding between tools commits on release only. Sliding off never edits the map.
 const tool=id=>game.get().buttons.find(b=>b.tool&&b.id===id)
 const point=b=>at(b.x,b.y)
 const begin=p=>events.TouchStart({touches:[p]})
 const move=p=>{events.TouchMove({touches:[p]});step()}
 const end=p=>{events.TouchEnd({touches:[],changedTouches:[p]});step(3)}
 const water=game.get().scene.R.size,clear=at(width/2,height/2)
 begin(point(tool('pen')));move(point(tool('del')))
 assert.equal(game.get().controls.pen.className,'on')
 end(point(tool('del')));assert.equal(game.get().controls.del.className,'on')
 begin(point(tool('pan')));move(clear);end(clear)
 assert.equal(game.get().controls.del.className,'on')
 assert.equal(game.get().scene.R.size,water)
 tap(tool('pen'))
 const state=game.get(),roof=state.core.screen(state.core.home)
 begin(roof);end(roof);assert(game.get().controls.guide.textContent)
 begin(roof);end(roof);assert(!game.get().controls.guide.textContent)
 tap(game.get().buttons[0]);tap(game.get().buttons[2])
 const slider=game.get().buttons.find(b=>b.slider==='music')
 const before=data['qingyu-music'],far=at(slider.x+120,slider.y+18)
 begin(point(slider));move(far)
 assert.equal(game.get().audio.levels.music,100)
 assert.equal(data['qingyu-music'],before)
 events.TouchCancel();step()
 assert.equal(game.get().audio.levels.music,Number(before))
 begin(point(slider));move(far);end(far)
 assert.equal(data['qingyu-music'],'100')
 const outside={x:inset+20,y:height/2}
 tap(outside);assert.equal(game.get().buttons.length,3)
 tap(outside);assert(!game.get().controls.menu.open)
 assert.equal(game.get().scene.R.size,water)
 game.get().core.weekly();step();checkArea()
 tap(outside);assert(game.get().controls.pick.open)
 const eye=point(game.get().buttons.find(b=>b.peek))
 const stock=game.get().scene.limit
 begin(eye);step(24);end(eye)
 assert(game.get().controls.pick.open&&game.get().scene.limit===stock)
 assert.equal(frostSamples,cache?1:0,'one snapshot per popup, including peek')
 const [a,b]=game.get().buttons.map(point)
 begin(a);move(b);end(b)
 assert(!game.get().controls.pick.open)
 assert.equal(game.get().scene.limit,stock+24)
 step(35);assert.equal(game.get().scene.limit,stock+24)
 for(let w=2;w<=6;w++){
  game.get().core.weekly(w);step(22);checkArea()
  const {scene,buttons}=game.get(),i=w%2
  const [id,,num,tiles]=scene.offers[i],key={lamp:'signals',bridge:'bridges',link:'passes',ring:'rings'}[id]
  const item=buttons.find(b=>b.choice===i)
  begin(point(item));events.TouchCancel();step()
  assert(game.get().controls.pick.open)
  tap(item);assert(!game.get().controls.pick.open)
  assert.equal(game.get().scene.limit,scene.limit+tiles)
  if(num)assert.equal(game.get().scene[key],scene[key]+num)
  assert.equal(frostSamples,cache?w:0)
 }
 game.boot('harbor');step(60)
 let samples=[],commands=[];blits=0
 for(let i=0;i<420;i++){
  draws=0;let start=performance.now();step();samples.push(performance.now()-start);commands.push(draws)
 }
 let score=game.get().scene.score
 assert(score>0)
 if(cache)assert(blits>400,'static map not reused')
 let q=(a,p)=>a.sort((a,b)=>a-b)[Math.ceil(a.length*p)-1]
 return {screen:width+'x'+height,cache,score,p50ms:+q(samples,.5).toFixed(3),p95ms:+q(samples,.95).toFixed(3),medianCalls:q(commands,.5),blits}
}
for(const [w,h,inset,bottom] of [[568,320,0,0],[844,390,47,21],[932,430,59,21]]){
 for(const kind of ['tee','cross','drag','ramp','bend','wet','straight','lampDrag','lampSlide','snap','slide','back','cancel','pinch','erase']){
  const placed=simulate(w,h,inset,bottom,true,kind)
  assert.equal(placed,!['wet','straight','back','cancel','pinch','erase'].includes(kind),w+' ring '+kind)
 }
}
console.log('PASS | 45 WeChat placement, cancellation and erase scenarios')
const results=[]
for(let i=0;i<3;i++)results.push(simulate(844,390,47,21))
results.push(simulate(568,320,0,0),simulate(932,430,59,21),simulate(844,390,47,21,false))
console.table(results)
assert.equal(new Set(results.map(x=>x.score)).size,1,'different trip counts')
assert.deepEqual([...new Set(failures)],[])
console.log('PASS | 3 landscape sizes, random starts and safe restart, through-gate touch, menu, resources, pause, resume, cache and fallback')
