// Run with node tests/verify.cjs. Loads only the two local game sources.
// Measures Node simulation and command generation, not rendering, GPU time or phone FPS.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {performance}=require('node:perf_hooks')
const folder=path.resolve(__dirname,'../wechat')
const entry=fs.readFileSync(path.join(folder,'game.js'),'utf8')
const logic=require('./fixtures.cjs')(fs.readFileSync(path.join(folder,'core.js'),'utf8'),'modeName').replace('return {frame,resetClock',`return {
  screen(i){let v=viewport();return {clientX:v.x+(X(i)*z+ox)*v.s,clientY:v.y+(Y(i)*z+oy)*v.s,identifier:1}},
  home:H[0],gate:gates[0],connection:()=>roads.has(edge(gates[0],D[0]))&&degree(gates[0])===2&&!roads.has(edge(gates[0],gates[0]+23)),
  frame,resetClock`)
const failures=[]
function simulate(width,height,inset,home,cache=true){
 let seed=13,t=0,frame,draws=0,blits=0,events={},data={}
 let math=Object.create(Math)
 math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const date={now:()=>t}
 function context(){
  let c={}
  for(let k of 'fillText arc moveTo lineTo stroke fill beginPath closePath save restore translate scale rotate setTransform quadraticCurveTo clip setLineDash rect fillRect'.split(' '))c[k]=()=>draws++
  if(cache)c.drawImage=()=>{draws++;blits++}
  return c
 }
 const wx={
  createCanvas:()=>({getContext:()=>context()}),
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
 let first=game.get().core
 tap(game.get().buttons[0]);tap(game.get().buttons[0])
 assert.notEqual(game.get().core.home,first.home)
 checkArea()
 assert.equal(game.get().scene.mapTitle,'青屿港')
 assert.equal(game.get().scene.limit,20)
 assert(game.get().scene.bridges<=1)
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
 tap(game.get().buttons[8]);assert(game.get().scene.draining)
 tap(game.get().buttons[8]);assert(!game.get().scene.draining)
 tap(game.get().buttons[0]);checkArea()
 let holdAt=game.get().scene.t
 tap(game.get().buttons[0]);assert.equal(game.get().buttons.length,2);step(8)
 assert.equal(game.get().scene.t,holdAt)
 tap(game.get().buttons[1]);assert(connection());assert(!game.get().controls.confirmNew.open)
 tap(game.get().buttons[0]);tap(game.get().buttons[0]);tap(game.get().buttons[0])
 assert.equal(game.get().scene.mapTitle,'青屿港');assert.equal(game.get().scene.R.size,0)
 game.boot('harbor');step(5);checkArea()
 tap(game.get().buttons[7]);assert(game.get().scene.showHeat);checkArea()
 tap(game.get().buttons[7]);assert(!game.get().scene.showHeat)
 tap(game.get().buttons[3]);assert(game.get().scene.stop)
 draws=0;step(20);assert.equal(draws,0,'paused redraw')
 tap(game.get().buttons[4]);assert(!game.get().scene.stop)
 events.Hide();let hold=game.get().scene.t;step(5);assert.equal(game.get().scene.t,hold)
 events.Show();events.WindowResize();step(3)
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
const results=[]
for(let i=0;i<3;i++)results.push(simulate(844,390,47,21))
results.push(simulate(568,320,0,0),simulate(932,430,59,21),simulate(844,390,47,21,false))
console.table(results)
assert.equal(new Set(results.map(x=>x.score)).size,1,'different trip counts')
assert.deepEqual([...new Set(failures)],[])
console.log('PASS | 3 landscape sizes, random starts and safe restart, through-gate touch, menu, resources, pause, resume, cache and fallback')
