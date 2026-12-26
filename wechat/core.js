// 青屿城 · 微信版随机路网与车辆调度。
module.exports=function(c,g,$,localStorage,Trace,rounded,modeName,paintHUD){

const C=['#3286e4','#f15350','#fa9d1c','#aa5dd5','#1c9e6b','#5862aa'],R=new Set(),H=[],D=[],hc=[0],dc=[0],Q=[1],alarm=[0],due=[13.2],born=new Map(),cars=[],X=i=>i%cols*60+30,Y=i=>Math.floor(i/cols)*60+30
// Adaptive score. All three stems share the same transport and loop length.
function musicPlayer(out){
 let engine=null,loading=false,ready=false,desired=[0,0,0]
 const names=['tide','wood','brush']
 function usingContext(ctx,buffers){
  let sources=[],gains=[],position=0,origin=0
  const duration=Math.min(48,...buffers.map(b=>b.duration))
  function stop(){
   if(!sources.length)return
   position=(position+Math.max(0,ctx.currentTime-origin))%duration
   for(let source of sources){try{source.stop();source.disconnect()}catch{}}
   for(let g of gains)try{g.disconnect()}catch{}
   sources=[];gains=[]
  }
  return {stop,apply(levels){
   if(!levels.some(v=>v>0)){stop();return}
   if(ctx.state==='suspended'&&ctx.resume){let p=ctx.resume();if(p&&p.catch)p.catch(()=>{})}
   if(!sources.length){
    for(let buffer of buffers){
     let source=ctx.createBufferSource(),gain=ctx.createGain()
     source.buffer=buffer;source.loop=true;source.loopStart=0;source.loopEnd=duration
     gain.gain.value=0;source.connect(gain);gain.connect(ctx.destination)
     sources.push(source);gains.push(gain)}
    origin=ctx.currentTime+.045
    for(let source of sources)source.start(origin,position)
   }
   gains.forEach((g,i)=>{
    let a=g.gain
    if(a.setTargetAtTime)a.setTargetAtTime(levels[i],ctx.currentTime,.025)
    else a.value=levels[i]})
  }}
 }
 function apply(){
  if(!engine)return
  try{engine.apply(desired)}catch{try{engine.stop()}catch{}engine=null;fallback()}
 }
 let triedFallback=false
 function fallback(){
  if(triedFallback||!out.nativeBand)return
  triedFallback=true
  try{engine=out.nativeBand(names);apply()}catch{}
 }
 function prepare(){
  if(loading||!out||!out.musicContext)return
  loading=true
  try{
   let ctx=out.musicContext()
   if(!ctx||!ctx.decodeAudioData||!ctx.createGain||!ctx.createBufferSource){fallback();return}
   Promise.all(names.map((name,i)=>out.track(i,name).then(bytes=>new Promise((resolve,reject)=>{
    let p=ctx.decodeAudioData(bytes,resolve,reject)
    if(p&&p.then)p.then(resolve,reject)
   })))).then(buffers=>{
    engine=usingContext(ctx,buffers);apply()
   }).catch(fallback)
  }catch{fallback()}
 }
 let previous=null,level=0,wood=0,brush=0
 function silence(){
  level=0;previous=null;desired=[0,0,0]
  if(engine)try{engine.stop()}catch{}
 }
 function mix(now,target,traffic,night=false){
  if(!ready&&!target)return
  if(previous!==null&&now>=previous&&now-previous<33)return
  let dt=previous===null?.04:Math.min(.16,Math.max(.001,(now-previous)/1000))
  previous=now
  if(!target&&!level)return
  const glide=(v,x,seconds)=>Math.abs(v-x)<.001?x:v+(x-v)*(1-Math.exp(-dt/seconds))
  level=glide(level,target,target<level?(target===0?.115:.21):.52)
  // Bring the rhythmic layers in earlier for the night palette.
  wood=glide(wood,Math.min(1,Math.max(night ? .56 : 0,(traffic-2)/5)),1.45)
  brush=glide(brush,Math.min(1,Math.max(night ? .38 : 0,(traffic-(night?3:6))/6)),1.9)
  let next=[level,level*.78*wood,level*.86*brush]
  if(next.every((v,i)=>v===desired[i]))return
  desired=next;apply()
 }
 return {mix,silence,start(){ready=true;prepare()}}
}
function soundDesk(output,storage){
 const band=musicPlayer(output)
 let demo=false,armed=false
 function saved(key,initial){
  try{let raw=storage.getItem('qingyu-'+key)
   if(raw!==''&&raw!=null&&Number.isFinite(+raw))return Math.max(0,Math.min(100,+raw))}
  catch{}
  return initial
 }
 const levels={music:saved('music',60),effects:saved('effects',90)}
 function setLevel(key,value,live=false){
  if(!Object.hasOwnProperty.call(levels,key)||!Number.isFinite(value))return
  levels[key]=Math.max(0,Math.min(100,Math.round(value)))
  if(!live)try{storage.setItem('qingyu-'+key,String(levels[key]))}catch{}
  if(key==='effects'&&output&&output.volume)output.volume(levels.effects/100)
  if(key==='music'&&levels.music===0)band.silence()
  notify()
 }
 function previewMusic(){
  let was=demo;hush()
  if(!was&&!muted&&!hidden&&levels.music){unlock();demo=true;notify()}
 }
 function scoreMix(now,paused,traffic,alarm,week,night=false,choosing=false){
  if(!armed||hidden||muted)return
  let volume=levels.music/100
  if(demo)band.mix(now,volume,12)
  else band.mix(now,paused?0:volume*Math.min(rewardUntil>Date.now()&&levels.effects?.30:1,choosing ? .48 :alarm>=12?.13:alarm>0?.36:week>=51?.46:1),traffic,night)
 }
 let lastOrder=-Infinity,lastPickup=-Infinity,lastRelief=-Infinity,rewardUntil=-Infinity
 let muted=false,hidden=false,lastRoad=-Infinity,lastWarn=-Infinity,lastKind='',pitch=0
 try{muted=storage.getItem('qingyu-muted')==='1'}catch{}
 // Audition on wall time while the menu freezes simulation.
 const tracks=[
  ['铺设公路',175,180,'lay0','lay1','lay2','lay0','lay1'],
  ['拆除公路',240,200,'erase','erase','erase'],
  ['仓库超时',1000,1320,'warn','warn','warn','timeout'],
  ['周末倒计时',1000,1100,'week5','week4','week3','week2','week1','finish']
 ]
 let audition=-1,timer=null,notify=()=>{}
 function hush(){
  if(demo){demo=false;notify()}
  if(timer!==null){clearTimeout(timer);timer=null}
  if(audition!==-1){audition=-1;notify()}
  try{output.stop()}catch{}
 }
 function preview(index){
  let same=audition===index
  hush()
  if(same||muted||hidden||!output||!tracks[index])return
  unlock()
  let [,step,tail,...notes]=tracks[index],pos=0
  audition=index;notify()
  function next(){
   if(pos===notes.length){timer=null;audition=-1;notify();return}
   try{output.play(notes[pos++])}catch{hush();return}
   timer=setTimeout(next,pos===notes.length?tail:step)
  }
  next()
 }
 function unlock(){
  if(!muted&&!hidden&&output)try{
   output.unlock()
   if(!armed){armed=true;if(output.volume)output.volume(levels.effects/100)}
   band.start()
  }catch{}
 }
 function cue(id){
  if(!output||muted||hidden)return
  let now=Date.now()
  if(!levels.effects)return
  // Real-time intervals keep dense traffic quiet even at double speed.
  if(id==='finish'||id==='claim')rewardUntil=now+(id==='finish'?840:560)
  if(id==='order'||id==='pickup'||id==='relief'){
   if(now<rewardUntil||now-lastRelief<520)return
   if(id==='order'){
    if(now-lastOrder<1250||now-lastPickup<400)return
    lastOrder=now
   }else if(id==='pickup'){
    if(now-lastPickup<320)return
    lastPickup=now
   }else lastRelief=now
  }
  if(id==='lay'||id==='erase'){
   if(lastKind===id&&now-lastRoad<72)return
   lastRoad=now;lastKind=id
   if(id==='lay'){id+=''+pitch;pitch=(pitch+1)%3}
  }else if(id==='warn'){
   if(now-lastWarn<360)return
   lastWarn=now
  }else if(id==='timeout')hush()
  try{output.play(id)}catch{}
 }
 function toggle(){
  muted=!muted
  try{storage.setItem('qingyu-muted',muted?'1':'0')}catch{}
  if(muted){hush();band.silence()}else{unlock();lastRoad=-Infinity;cue('lay')}
 }
 return {cue,toggle,unlock,hush,preview,scoreMix,levels,setLevel,previewMusic,get musicDemo(){return demo},labels:tracks.map(row=>row[0]),get playing(){return audition},
 onPreview(fn){notify=fn},get muted(){return muted},get hidden(){return hidden},hide(flag){hidden=flag;if(flag){hush();band.silence()}else if(armed)unlock()}}
}
let soundStorage
try{soundStorage=localStorage}catch{}
const sound=c.sound||(c.sound=soundDesk(c.speaker,soundStorage))
$('sound').onclick=()=>sound.toggle()
const mapTitle='青屿城',recordKey='qingyu-road-best',lastKey='qingyu-road-last'
const riverCells=new Set(),wet=i=>riverCells.has(i),gates=[]
const atCell=(x,y)=>y*cols+x
let runs=[],treeSeed=0
const lotWings=new Map(),compactLots=new Map(),shortWings=new Set()
// Each city owns a fixed chart; both rendering and bridge costs use its cells.
function chartWater(){
 const chart=marine
  ? [[[8,-50],[8,3],[9,4],[9,6],[10,7],[10,64]],[[65,5],[16,5],[13,8],[11,8],[10,7]]]
  : [[[8,-50],[8,3],[9,4],[9,6],[10,7],[10,10],[8,12],[8,64]],[[9,6],[14,6],[16,8],[19,8],[23,4],[65,4]]]
 if(wide){
  chart.splice(0,chart.length,
   [[20,-12],[20,9],[21,10],[21,12],[22,13],[22,16],[20,18],[20,35]],
   [[21,12],[26,12],[28,14],[31,14],[35,10],[52,10]],
   [[-12,16],[5,16],[8,13],[8,10]],[[30,-10],[30,3],[33,6],[33,12]])
  // Parallel strokes share the same shoreline and collision raster.
  for(const [y,x,end] of [[6,6,8],[7,5,9],[8,4,10],[9,4,10],[10,4,10],[11,5,9],[12,6,8]])chart.push([[x,y],[end,y]])
 }
 runs=chart.map(run=>run.map(p=>p.slice()))
 riverCells.clear()
 for(const run of runs)for(let k=1;k<run.length;k++){
  const [a,b]=run[k-1],[x,y]=run[k],n=Math.max(Math.abs(x-a),Math.abs(y-b))
  for(let j=0;j<=n;j++){
   const u=Math.round(a+(x-a)*j/n),v=Math.round(b+(y-b)*j/n)
   if(u>=0&&u<cols&&v>=0&&v<rows)riverCells.add(atCell(u,v))
  }
 }
 treeSeed=marine?52117:36173
}
// Two full dry tiles in every direction, including diagonal banks.
function inlandHome(i){
 const x=i%cols,y=Math.floor(i/cols)
 // The west shore lies outside the grid. Reserve its two bordering columns
 // in both palettes so switching cities never puts a new garage on the lake.
 if(x<2)return false
 for(let row=Math.max(0,y-2);row<=Math.min(rows-1,y+2);row++)
  for(let col=x-2;col<=Math.min(cols-1,x+2);col++)
   if(wet(atCell(col,row)))return false
 return true
}
function newHarbor(){
 const cityKey=lastKey+(marine?'-cq':'-hz')
 let last=c.lastLayout?.city===Number(marine)?c.lastLayout:null
 if(!last)try{last=JSON.parse(localStorage.getItem(cityKey))}catch{}
 last=last||{}
 const cross=Math.random()<.35
 const lots=[]
 for(let y=1;y<=7;y++)for(let x=1;x<=13;x++)lots.push(atCell(x+(wide?12:0),y+(wide?6:0)))
 function shuffled(){
  let a=lots.filter(i=>!wet(i))
  for(let k=a.length-1;k>0;k--){
   let j=Math.floor(Math.random()*(k+1));[a[k],a[j]]=[a[j],a[k]]
  }
  return a
 }
 // Match a single pointer stroke from the garage to the lot entrance.
 function locksOnLine(h,g,avoid=-1){
  let x=h%cols,y=Math.floor(h/cols),dx=g%cols-x,dy=Math.floor(g/cols)-y
  let count=Math.max(Math.abs(dx),Math.abs(dy)),prev=h,cost=0
  for(let k=1;k<=count;k++){
   let v=atCell(Math.round(x+dx*k/count),Math.round(y+dy*k/count))
   if(v===avoid||cutsBank(prev,v))return Infinity
   if(wet(v))cost++
   prev=v
  }
  return cost
 }
 chartWater()
 const outline=[...riverCells].sort((a,b)=>a-b).join(',')
 for(let attempt=0;attempt<5;attempt++){
  let homes=shuffled().filter(inlandHome),depots=shuffled().filter(d=>!near(d).some(wet))
  for(let h of homes){
   if(h===last.h||h===last.d)continue
   for(let d of depots){
    if(d===last.d||d===last.h||gap2(h,d)<36||gap2(h,d)>100)continue
    let dx=h%cols-d%cols,dy=Math.floor(h/cols)-Math.floor(d/cols)
    let g=d+(Math.abs(dx)>=Math.abs(dy)?Math.sign(dx):cols*Math.sign(dy))
    if(wet(g)||near(g).some(wet)||!near(h).some(v=>!wet(v)&&!cutsBank(h,v)))continue
    if(!wingFree(d,g,h)||!fitsLot(d,g))continue
    let wing=wingOf(d,g),cost=locksOnLine(h,g,wing)
    if(cost>1||attempt<3&&cost!==Number(cross)||locksOnLine(h,d,wing)>cost)continue
    H.push(h);D.push(d);gates.push(g);reserveWing(d,g);bridges=cost
    c.lastLayout={h,d,outline,city:Number(marine)}
    try{localStorage.setItem(cityKey,JSON.stringify(c.lastLayout))}catch{}
    return
   }
  }
 }
 throw Error('无法生成可通车的开局')
}
function riverPath(stream,points){
 let [x,y]=points[0];stream.moveTo(x,y)
 for(let j=1;j<points.length-1;j++){
  let [u,v]=points[j],[e,f]=points[j+1],a=Math.hypot(u-x,v-y),b=Math.hypot(e-u,f-v)
  let r=Math.min(.85,a*.48,b*.48)
  if(r>0){
   stream.lineTo(u+(x-u)*r/a,v+(y-v)*r/a)
   stream.quadraticCurveTo(u,v,u+(e-u)*r/b,v+(f-v)*r/b)
  }else stream.lineTo(u,v)
  x=u;y=v
 }
 stream.lineTo(...points[points.length-1])
}
// The same grid centreline drives bridge costs and the visible shoreline.
function drawRiver(){
 let stream=new Trace()
 for(let run of runs)riverPath(stream,run)
 // Join the lake's parallel strips so there are no lines across open water.
 if(wide)for(let x=4;x<=10;x++){
  const inset=Math.max(0,Math.abs(x-7)-1)
  stream.moveTo(x,6+inset);stream.lineTo(x,12-inset)
 }
 g.save();g.translate(30,30);g.scale(60,60)
 for(let [w,f] of (marine
  ?[[72,'#344256'],[67,'#829295'],[60,'#27506a'],[53,'#285876']]
  :[[72,'#b4d8c0'],[68,'#fff5dc'],[60,'#68bfc7'],[53,'#79cdd3']])){
  g.lineWidth=w/60;g.strokeStyle=f;stream.draw(g,false)
 }
 g.restore()
}

let marine=false,signals=0,rings=0,bestScore=0,preview=null
try{bestScore=Number(localStorage.getItem(recordKey))||0;marine=(localStorage.getItem('qingyu-road-city')||'hz')==='cq'}catch{}
const cuttingRoad=()=>erase||rightDrag
const road=()=>cuttingRoad()?'#fbffff':marine?'#354352':'#fff5dc'
const border=()=>cuttingRoad()?'#dae5e5':marine?'#1f2e40':'#83a99e'
// Shared construction checks return silently on mobile.
function hint(){}
function viewport(){
let w=c.clientWidth,h=c.clientHeight,pad=Math.max(c.uiTop||0,Math.min(54,h*.14)),bottom=Math.max(c.uiBottom||0,Math.min(75,h*.18)),s=Math.min((w-2*c.margin)/1380,(h-pad-bottom)/840)
if(wide)return {w,h,s,x:w/2-cols*30*base*s,y:pad+(h-bottom-pad)/2-rows*30*base*s}
// Centre the whole number of buildable rows and columns, easing between stages.
let span=(count,scale)=>60*Math.floor((count/scale+4)/60)*scale
let adjust=size=>{
let stages=[1.55,1.39,1.235,1.125,1.04]
let i=stages.findIndex(v=>base>=v);if(i<=0)return span(size,base)
let a=stages[i-1],b=stages[i],u=(a-base)/(a-b)
return span(size,a)*(1-u)+span(size,b)*u}
return {w,h,s,x:(w-adjust(1380)*s)/2,y:pad+(h-bottom-pad-adjust(840)*s)/2}
}
let bridges=0,passes=0,links=[],start=null,high=false
// Saved games retain their original row width and packed road keys.
const wideCols=39,wideRows=21,maxCells=wideCols*wideRows
let wide,cols,rows,cells,stride,neighbors
function configureGrid(expanded){
 wide=expanded
 cols=wide?wideCols:23;rows=wide?wideRows:14;cells=cols*rows;stride=wide?1024:512
 const offsets=[-1,1,-cols,cols,-cols-1,cols+1,-cols+1,cols-1]
 neighbors=Array.from({length:cells},(_,i)=>offsets.map(k=>i+k).filter(v=>v>=0&&v<cells&&Math.abs(X(i)-X(v))<=60))
}
configureGrid(!marine)
const near=i=>neighbors[i]
function water(){let count=0;for(let i of R)if(wet(i))count++;return count}
function express(a,b){
 for(let i=0;i<links.length;i++){
  let l=links[i]
  if((a===l[0]||a===l[1])&&(b===l[0]||b===l[1]))return true
 }
 return false
}
// Minimum new bridge cells between two banks, using the same grid as the drawing tool.
function cutsBank(i,j){
if(wet(i)||wet(j)||Math.abs(X(i)-X(j))!==60||Math.abs(Y(i)-Y(j))!==60)return false
return wet(i-i%cols+j%cols)&&wet(j-j%cols+i%cols)}
function bridgeCosts(h,site=-1,wing=-1){
let cost=Array(cells).fill(Infinity),queue=[h];cost[h]=0
while(queue.length){
let u=queue.shift()
for(let v of near(u)){
if(v===site||v===wing||!unlocked(v)||cutsBank(u,v)||D.includes(v)||gates.includes(v)||wingReserved(v)||H.includes(v)&&v!==h)continue
let d=cost[u]+(wet(v)&&!R.has(v)?1:0)
if(d<cost[v]){cost[v]=d;queue.push(v)}
}}
return cost}
let offers=[]
const kits=[['bridge','桥梁',1,16],['lamp','红绿灯',1,16],['link','高架',1,12],['ring','环岛',1,14],['pen','公路',0,24]]
const schedule=[[0,4],[1,0],[3,1],[2,0],[4,3],[2,1]]
function hasTool(id){return ({bridge:bridges,lamp:signals,link:passes,ring:rings})[id]!==0}
function refreshTools(){for(let id of ['bridge','lamp','link','ring'])$(id).hidden=!hasTool(id)}
function reward(){
if(c.finishGesture)c.finishGesture()
let w=Math.floor(t/56)
offers=schedule[(w-1)%schedule.length].map(i=>kits[i])
$('week').textContent='第 '+w+' 周 · '+demand(t).phase

$('pick').showModal()
saveProgress(true)
}
function take(i){if(!$('pick').open)return
let [id,name,num,tiles]=offers[i];limit+=tiles
if(id==='bridge')bridges+=num
if(id==='link')passes+=num
if(id==='lamp')signals+=num
if(id==='ring')rings+=num
refreshTools();$('pick').close();sound.cue('claim');saveProgress(true);hint((num?name+' +'+num+'　':'')+'公路 +'+tiles)
}
$('pick').oncancel=e=>e.preventDefault()
let n=1,t=0,score=0,limit=20,stop=false,speed=1,erase=false,last=null,dead=false,clock=0
const edge=(a,b)=>Math.min(a,b)*stride+Math.max(a,b),roads=new Set(),pending=new Set(),lights=new Set(),locks=new Map()
let started=false
const openNode=i=>R.has(i)||H.includes(i)||D.includes(i)
function remove(i,animate=false){
if(animate||pending.has(i)){
 const arms=near(i).filter(v=>roads.has(edge(i,v))||retracting.get(v)?.arms.includes(i))
 retreat(i,arms)
}
mapRevision++
revision++
R.delete(i);pending.delete(i);lights.delete(i);locks.delete(i)
for(let v of near(i))roads.delete(edge(i,v))
links=links.filter(l=>{if(!l.includes(i))return true;if(animate)retreatLink(l);return false})}
function knots(u,v,rate){return rate>100?185:86}
// Reuse routing buffers and reconstruct the winning route only.
const distTo=new Float64Array(maxCells),via=new Int16Array(maxCells),laneLoad=new Map()
// Only roads are transit nodes. Buildings are endpoints, not shortcuts.
let draining=null
let revision=0,charted=-1,selected=null,inspection=null,reviewAt=0
const region=new Int16Array(maxCells)
function chartNetwork(){
 if(charted===revision)return
 region.fill(0)
 let id=0
 for(let first of R){
  if(region[first]||pending.has(first))continue
  let q=[first];region[first]=++id
  function add(v){
   if(!region[v]&&R.has(v)&&!pending.has(v)){region[v]=id;q.push(v)}
  }
  for(let i=0;i<q.length;i++){
   let u=q[i]
   for(let v of neighbors[u])if(roads.has(edge(u,v)))add(v)
   for(let [a,b] of links){if(a===u)add(b);if(b===u)add(a)}
  }
 }
 charted=revision
}
function connected(h,j){
 chartNetwork()
 let gate=gates[j]
 return !!region[gate]&&roads.has(edge(gate,D[j]))&&region[outlet(h)]===region[gate]
}
function servedBy(j){
 return H.filter((h,i)=>hc[i]===dc[j]&&connected(h,j))
}
// Sample directed reaches in simulation time. Stopped cars count more
// than moving traffic. Moored cars and the return lane are independent.
const flow=new Map(),direction=(u,v)=>u*stride+v
let flowClock=0
function sampleFlow(dt){
 flowClock+=dt
 if(flowClock<.25)return
 let elapsed=flowClock;flowClock=0
 for(let x of flow.values()){x.count=0;x.delay=0}
 for(let k of cars){
  if(k.turn!=null)continue
  let i=Math.floor(k.a),u=k.p[i],v=k.p[i+1]
  if(v==null)continue
  let code=direction(u,v),x=flow.get(code)
  if(!x){x={count:0,delay:0,level:0};flow.set(code,x)}
  x.count++
  x.delay+=Math.max(0,Math.min(1,((k.still||0)-.2)/2.4))
 }
 for(let [code,x] of flow){
  let u=Math.floor(code/stride),v=code%stride
  let length=Math.max(1,Math.hypot(X(u)-X(v),Y(u)-Y(v))/60)
  let target=Math.min(1,x.count*.16/length+.95*x.delay)
  x.level+=(target-x.level)*(1-Math.exp(-elapsed/(target>x.level ? .66 : 2.4)))
  if(!x.count&&x.level<.012)flow.delete(code)
 }
}
function pressure(u,v){
 let x=flow.get(direction(u,v))
 return x?x.level:0
}
function severity(u,v){
 let x=Math.max(pressure(u,v),pressure(v,u))
 return x>=.65?2:x>=.29?1:0
}
function demand(now){
 // Spread peak demand over five weeks while late depots are opening.
 let w=now/56,interval=w<2?8-.65*w:w<5?6.7-.6*(w-2):Math.max(3.2,4.9-.34*(w-5))
 return {phase:w<2?'起步期':w<5?'扩建期':'高峰期',interval,station:w<2?43:w<5?36:31,home:w<2?18:w<5?15:12}
}
const LEVEL_ONE_ORDER_SCALE=1.65
function orderGap(j){
 const interval=demand(t).interval
 if(!large.has(j))return interval*LEVEL_ONE_ORDER_SCALE
 // Gradually ease upgraded sites when several districts share the roads.
 const load=Math.max(0,Math.min(1,(n-6)/6))*Math.max(0,Math.min(1,(t/56-4)/4))
 // Use completed jobs so a struggling depot never accelerates just by waiting.
 const ramp=Math.max(0,Math.min(1,(served[j]-12)/8))
 return interval*(1.25+(.8+.12*load-1.25)*ramp)
}
function phaseLabel(){let d=demand(t);return d.phase+' · 普通仓每 '+(d.interval*LEVEL_ONE_ORDER_SCALE).toFixed(1)+' 秒一单'}
// Both routing and admission use the same clock. The end of each phase
// leaves 0.3 game seconds for a car that has already crossed the line.
const signalHalf=2.8,signalCycle=2*signalHalf,greenTime=signalHalf-.3
function travelTime(u,v,rate,elapsed,prior){
 let crossing=Math.hypot(X(u)-X(v),Y(u)-Y(v))/knots(u,v,rate)
 if(lights.has(v)) {
  let phase=lampPhase(v,u,t+elapsed+Math.max(0,crossing-.42))
  if(phase>=greenTime)crossing+=signalCycle-phase
 }
 if(circles.has(v))crossing+=.48
 if(prior!=null&&(X(u)-X(prior))*(X(v)-X(u))+(Y(u)-Y(prior))*(Y(v)-Y(u))<0)crossing+=.45
 // Keep the penalty directional so a queue of returning cars doesn't
 // make a free outbound lane look blocked. Old observations lose weight.
 return crossing+((laneLoad.get(direction(u,v))||0)+pressure(u,v)*2.6)/(1+elapsed*.14)
}
function path(a,b,skip,forbidden,launch=false,incoming=null){
let queue=[],seq=0
distTo.fill(Infinity);distTo[a]=0;laneLoad.clear()
for(let k of cars){
 if(k===skip||k.turn!=null)continue
 // Forecast the next two directed edges without penalizing the opposite lane.
 let i=Math.floor(k.a)
 for(let m=i;m<=i+2&&k.p[m+1]!=null;m++){
  let code=direction(k.p[m],k.p[m+1])
  let delay=m===i?.23+Math.min(2.25,k.still||0)*.85:m===i+1?.16:.08
  laneLoad.set(code,(laneLoad.get(code)||0)+delay)
 }
}
function earlier(x,y){return x.d<y.d||x.d===y.d&&x.seq<y.seq}
function push(v,d){
 let e={v,d,seq:seq++},i=queue.length
 while(i>0){let p=(i-1)>>1;if(!earlier(e,queue[p]))break;queue[i]=queue[p];i=p}
 queue[i]=e
}
function pop(){
 let r=queue[0],tail=queue.pop()
 if(queue.length){
 let i=0
 while(i*2+1<queue.length){
 let j=i*2+1;if(j+1<queue.length&&earlier(queue[j+1],queue[j]))j++
 if(!earlier(queue[j],tail))break
 queue[i]=queue[j];i=j}
 queue[i]=tail}
 return r}
push(a,0)
while(queue.length){
 let {v:u,d}=pop()
 if(d!==distTo[u])continue
 if(u===b){let result=[];for(let i=b;i!==a;i=via[i])result.push(i);result.push(a);result.reverse();result.cost=d;return result}
 function visit(v,rate){
 if(launch&&draining&&draining.has(edge(u,v)))return
 if((forbidden&&forbidden.has(v))||pending.has(v)||(!R.has(v)&&v!==b))return
 let cost=d+travelTime(u,v,rate,d,u===a?incoming:via[u])
 if(cost<distTo[v]){distTo[v]=cost;via[v]=u;push(v,cost)}}
 for(let l of links){if(l[0]===u)visit(l[1],240);else if(l[1]===u)visit(l[0],240)}
 for(let v of neighbors[u])if(roads.has(edge(u,v)))visit(v,90)
}}
// Only change the untravelled tail before the car enters the curve.
function reconsider(k,i){
 if(k.a-i>=.47||k.admission!=null||k.bay!=null||i+2>=k.p.length||t<(k.retryAt||0))return
 k.retryAt=t+1.5
 let v=k.p[i+1],tail=path(v,k.p[k.p.length-1],k,new Set(k.p.slice(0,i+1)),true,k.p[i])
 if(!tail||tail[1]===k.p[i+2])return
 let cost=0
 for(let m=i+1;m<k.p.length-1;m++){
  let u=k.p[m],w=k.p[m+1]
  cost+=travelTime(u,w,express(u,w)?240:90,cost,k.p[m-1])
 }
 if(cost>tail.cost+.48){
  const original=k.p
  k.p=original.slice(0,i+1).concat(tail)
  // A turn can already affect the lateral offset on the approach.
  if(k.pose&&!clearToMove(k)){k.p=original;return}
  k.retryAt=t+4
 }
}
function rect(x,y,w,h,r,f){g.fillStyle=f;if(!r){g.fillRect(x-w/2,y-h/2,w,h);return}g.beginPath();rounded(g,x-w/2,y-h/2,w,h,r);g.fill()}
function label(s,x,y,z,f){g.fillStyle=f;g.font='bold '+z+'px system-ui';g.textAlign='center';g.fillText(s,x,y)}
let signal=false
// A paved gate always has one spur to its own depot, even in the middle of a drag.
function attachGate(i){
 let j=gates.indexOf(i)
 if(j<0||!R.has(i)||pending.has(i)||roads.has(edge(i,D[j])))return false
 roads.add(edge(i,D[j]))
 return true
}
// A parking lot is a terminal. Its warehouse spur is internal; every other
// connection, including an overpass, shares the single outside slot.
function drivewayFree(i){
 let j=gates.indexOf(i)
 return j<0||(!near(i).some(v=>v!==D[j]&&roads.has(edge(i,v)))&&!links.some(l=>l.includes(i)))
}
function canJoin(i,v){
 if(wingReserved(i)||wingReserved(v))return false
 if(D.includes(i)&&gates[D.indexOf(i)]!==v||D.includes(v)&&gates[D.indexOf(v)]!==i)return false
 if(roads.has(edge(i,v)))return true
 if(gates.includes(i)&&gates.includes(v))return false
 return (D.includes(v)||drivewayFree(i))&&(D.includes(i)||drivewayFree(v))
}
function siteForLot(i){
 if(degree(i)>1||links.some(l=>l.includes(i))||lights.has(i))return false
 if(near(i).some(v=>gates.includes(v)&&roads.has(edge(i,v))))return false
 return true
}
// A vertical forecourt has a left/right entrance and its building is north;
// a horizontal forecourt has an upper/lower entrance and its building is east.
const wingOf=(d,g)=>Y(d)===Y(g)?d-cols:d+1
function wingOwner(i){
 for(let [d,record] of lotWings){
  const j=D.indexOf(d)
  if(j>=0&&gates[j]===record.gate&&record.wing===i)return j
 }
 return -1
}
const wingReserved=i=>wingOwner(i)>=0
// Coordinates are world units. A two-cell centre gap is only 120 units,
// while the long edge of a full parking apron spans 138 units.
function lotBounds(d,gate,short=false){
 const vertical=Y(d)===Y(gate),reach=short?68:92
 const x=X(d),y=Y(d)
 const body=vertical?[x-45,y-reach,x+45,y+46]:[x-46,y-45,x+reach,y+45]
 const gx=X(gate),gy=Y(gate)
 return [body,[gx-17,gy-17,gx+17,gy+17]]
}
function lotsConflict(a,b,gap=12){
 return a.some(r=>b.some(s=>r[0]<s[2]+gap&&r[2]+gap>s[0]&&r[1]<s[3]+gap&&r[3]+gap>s[1]))
}
function fitsLot(d,gate){
 const bounds=lotBounds(d,gate),[l,t,r,b]=bounds[0]
 if(!inDistrict(l,t,r,b))return false
 return D.every((other,j)=>!lotsConflict(bounds,lotBounds(other,gates[j],shortWings.has(other))))
}
function restoreLotSpacing(){
 shortWings.clear()
 for(let j=0;j<D.length;j++)for(let k=0;k<j;k++){
  const a=lotBounds(D[j],gates[j]),b=lotBounds(D[k],gates[k])
  if(!lotsConflict(a,b,4))continue
  // Keep both entrances, road paths, and car coordinates unchanged.
  const smallA=lotBounds(D[j],gates[j],true),smallB=lotBounds(D[k],gates[k],true)
  if(!lotsConflict(smallA,b,4))shortWings.add(D[j])
  else if(!lotsConflict(a,smallB,4))shortWings.add(D[k])
  else {shortWings.add(D[j]);shortWings.add(D[k])}
 }
}
function wingFree(d,g,h=-1){
 let w=wingOf(d,g)
 return w!==h&&near(d).includes(w)&&unlocked(w)&&!wet(w)&&!openNode(w)&&!gates.includes(w)&&!wingReserved(w)&&!near(w).some(v=>circles.has(v))
}
function reserveWing(d,g){lotWings.set(d,{gate:g,wing:wingOf(d,g)})}
function compactLot(j){return compactLots.get(D[j])===gates[j]}
function possibleGates(i,h,minGap=9){
const options=[i-1,i+1,i-cols,i+cols].filter(v=>v>=0&&v<cells&&Math.abs(X(i)-X(v))<=60&&unlocked(v)&&!wet(v)&&!H.includes(v)&&!D.includes(v)&&!gates.includes(v)&&!wingReserved(v)&&wingFree(i,v,h)&&fitsLot(i,v)&&!circles.has(v)&&!pending.has(v)&&siteForLot(v)&&(h==null||gap2(v,h)>=minGap)&&H.every(u=>gap2(v,u)>=minGap))
return h==null?options:options.sort((a,b)=>gap2(a,h)-gap2(b,h))
}
function gateFor(i,h){return possibleGates(i,h)[0]}
function heading(j){return Math.atan2(Y(D[j])-Y(gates[j]),X(D[j])-X(gates[j]))}
const outlet=h=>near(h).find(v=>roads.has(edge(h,v)))
let ringMode=false,handle=null,waitingCircle=null
const paving=new Map(),circles=new Set(),clearing=new Map(),cleared=new Set()
function circleJunction(i){
 const arms=degree(i)
 return arms>=3||arms===2&&rampAt(i)
}
function degree(i){
 let count=0
 for(let v of neighbors[i])if(roads.has(edge(i,v)))count++
 return count
}
function scenery(i){return !wet(i)&&((i*73+treeSeed)%101<10||((i+treeSeed)*37)%113<3)}
function tile(i,prev,quiet=false){
mapRevision++
revision++
if(i<0||i>=cells||!unlocked(i))return false
if(erase||rightDrag){
if(!R.has(i)||pending.has(i))return
if(cars.some(k=>k.p.includes(i)))pending.add(i);else remove(i,!quiet)
if(!quiet)sound.cue('erase')
return}
if(wingReserved(i))return false
if(wet(i)&&!R.has(i)&&prev==null&&!quiet)return false
if(prev!=null){
if(!canJoin(i,prev))return false
if(cutsBank(i,prev)){hint('沿水面格修路并设置桥梁',i);return false}
if(D.includes(i)&&gates[D.indexOf(i)]!==prev||D.includes(prev)&&gates[D.indexOf(prev)]!==i){hint('从仓库前的停车场入口接入',D.includes(i)?gates[D.indexOf(i)]:gates[D.indexOf(prev)]);return false}
if(H.includes(prev)&&H.includes(i))return false
if(Math.abs(i-prev)!==1&&Math.abs(i-prev)!==cols&&roads.has(edge(prev-prev%cols+i%cols,i-i%cols+prev%cols))){hint('公路交叉需要共用一个交汇点',i);return false}
}
let changed=!openNode(i)||pending.has(i)
if(!H.includes(i)&&!D.includes(i)&&R.size<limit&&(!wet(i)||water()<bridges)){if(!R.has(i)&&scenery(i)&&!cleared.has(i)){cleared.add(i);clearing.set(i,Date.now())}R.add(i)}
if(!openNode(i)){hint(R.size>=limit?'公路不足，拆除闲置路段可回收':'桥梁不足，周末可选补给',i);return false}
pending.delete(i)
if(prev!=null&&openNode(prev)&&openNode(i)&&(R.has(prev)||R.has(i))){
let h=H.includes(prev)?prev:H.includes(i)?i:null
if(h!==null){
let old=outlet(h),v=h===i?prev:i
if(old!=null&&old!==v){roads.delete(edge(h,old))
if(!near(old).some(k=>roads.has(edge(old,k)))&&!links.some(l=>l.includes(old))){
if(cars.some(k=>k.p.includes(old)))pending.add(old);else remove(old)}}}
if(!roads.has(edge(prev,i)))changed=true
roads.add(edge(prev,i))}
if(attachGate(i))changed=true
if(R.has(i))retracting.delete(i)
if(changed&&!quiet){
 sound.cue('lay')
 if(R.has(i)&&!wet(i)&&!gates.includes(i)&&!strokeStart?.r.has(i)){
  paving.set(i,{at:Date.now(),prev})
 }
}
}
let base=wide?23/15:1.55,z=base,ox=0,oy=0,drag=null,panning=false,hover=-1
function clamp(){
let margin=72
if(wide){
 const x=cols*30*(base-z),y=rows*30*(base-z)
 ox=Math.max(x-690*(z/base-1)-margin,Math.min(x+690*(z/base-1)+margin,ox))
 oy=Math.max(y-420*(z/base-1)-margin,Math.min(y+420*(z/base-1)+margin,oy));return
}
ox=Math.max(1380*(1-z/base)-margin,Math.min(margin,ox))
oy=Math.max(840*(1-z/base)-margin,Math.min(margin,oy))}
let camera=null
const ease=u=>u*u*(3-2*u)
function zoom(v,x=690,y=420){
camera={home:v<=base,px:ox,py:oy,from:z/base,to:Math.max(1,Math.min(3/base,v/base)),x,y,elapsed:0}}
function viewStep(dt){
if(!camera||drag||last!=null)return
let a=camera;a.elapsed+=dt
let u=Math.min(1,a.elapsed/.22),v=base*(a.from+(a.to-a.from)*ease(u))
if(a.tx!=null){let e=ease(u);z=v;ox=a.px+(a.tx-a.px)*e;oy=a.py+(a.ty-a.py)*e;clamp()}
else if(a.home){ox=a.px*(1-u);oy=a.py*(1-u);z=v}
else{ox=a.x-(a.x-ox)*v/z;oy=a.y-(a.y-oy)*v/z;z=v;clamp()}
$('scale').textContent=Math.round(z/base*100)+'%'
if(u===1)camera=null}
function districtBounds(){
 if(!wide)return [0,0,1380/base,840/base]
 const k=Math.min(6,Math.floor(t/56))
 return [(12-2*k)*60,(6-k)*60,(27+2*k)*60,(15+k)*60]
}
function inDistrict(l,top,r,b){
 const [x,y,endX,endY]=districtBounds()
 return l>=x&&top>=y&&r<=endX&&b<=endY
}
function unlocked(i){
 if(wide){
  const k=Math.min(6,Math.floor(t/56))
  return Math.abs(i%cols-19)<=7+2*k&&Math.abs(Math.floor(i/cols)-10)<=4+k
 }
 return X(i)+26<=1380/base&&Y(i)+26<=840/base}
let expandForSpace=false
function expand(){
if(last!==null||drag||handle)return
if(wide){
 const stage=Math.min(6,Math.floor(t/56))
 const scale=k=>Math.min(23/(15+4*k),14/(9+2*k))
 const u=stage===6?0:ease(Math.max(0,1-(56-t%56)/1.6))
 const next=scale(stage)+(scale(stage+1)-scale(stage))*u
 if(next<base){
  const ratio=next/base
  base=next;z*=ratio;ox*=ratio;oy*=ratio;clamp()
 }
 return
}
// Dense river maps unlock two outer columns and one row before the seventh port.
let scales=[1.55,1.39,1.235,1.125,1.04],stage=Math.min(3,n-1)
let u=stage===3&&n!==6&&!expandForSpace?0:ease(Math.max(0,Math.min(1,1-(nextStation-t)/1.6)))
let next=n>=7?1.04:scales[stage]+((scales[stage+1]??1)-scales[stage])*u
if(next>=base)return
let ratio=next/base
base=next;z*=ratio;ox*=ratio;oy*=ratio;clamp()
}
function point(e){let r=c.getBoundingClientRect(),v=viewport();return [(e.clientX-r.left-v.x)/v.s,(e.clientY-r.top-v.y)/v.s]}
// During a two-finger gesture the same map point follows the moving midpoint.
c.navigate=(from,to,ratio)=>{
 if(dead||last!=null||!Number.isFinite(ratio)||ratio<=0)return
 camera=null
 let [ax,ay]=point(from),[bx,by]=point(to),scale=Math.max(base,Math.min(3,z*ratio))
 ox=bx-(ax-ox)*scale/z;oy=by-(ay-oy)*scale/z
 z=scale;clamp()
 if(z===base)ox=oy=0
}
// Tapping a roof or a parking lot should not begin a construction gesture.
c.closeRoute=()=>{selected=null;inspection=null}
c.inspectTap=e=>{
 if(dead||panning||erase||ringMode||signal||high||$('bridge').className==='on'||grab(e))return false
 let [x,y]=cell(e)
 if(x<0||x>=cols||y<0||y>=rows)return false
 let i=atCell(x,y),owner=wingOwner(i)
 if(owner>=0)i=D[owner]
 let gate=gates.indexOf(i)
 if(gate>=0&&roads.has(edge(i,D[gate]))&&!circles.has(i)&&!lights.has(i))i=D[gate]
 let [u,v]=world(e)
 for(let badge of badgeTargets){
  if(Math.hypot(u-badge.x,v-badge.y)<badge.radius){locatePort(badge.j);return true}
 }
 if(!D.includes(i)&&!H.includes(i))return false
 selected=selected===i?null:i;inspection=null;reviewAt=0
 return true
}
c.suspend=()=>{
 if(started&&!dead&&!stop)playback(true,speed)
 saveProgress(true)
}
function cell(e){let [a,b]=point(e);return [Math.floor((a-ox)/z/60),Math.floor((b-oy)/z/60)]}
c.onwheel=e=>{e.preventDefault();zoom((camera?camera.to*base:z)*Math.exp(-e.deltaY*.0015),...point(e))}
$('pan').onclick=()=>{let v=!panning;mode(false);panning=v;$('pan').className=v?'on':'';if(v)$('pen').className=''}
// Pick the closest usable junction within a short thumb-sized radius.
// Keep exact hits on existing tools so a nearby junction cannot steal removal.
let aiming=null
c.aimTool=(id,e)=>{
 if(!id){aiming=null;return}
 const [x,y]=world(e),v=viewport(),scale=v.s*z,ring=id==='ring'
 const installed=ring?circles:lights,stock=(ring?rings:signals)-installed.size
 const cx=Math.floor(x/60),cy=Math.floor(y/60)
 let best=null,radius=Math.max(43,Math.min(51,19/scale))
 for(let a=Math.max(0,cx-1);a<=Math.min(cols-1,cx+1);a++)
 for(let b=Math.max(0,cy-1);b<=Math.min(rows-1,cy+1);b++){
  const i=atCell(a,b),d=Math.hypot(x-X(i),y-Y(i))
  if(d>radius||!R.has(i))continue
  const remove=installed.has(i)||ring&&waitingCircle===i
  if(remove&&(a!==cx||b!==cy))continue
  if(!remove&&(stock<=0||(ring?!roomForCircle(i):degree(i)<3||pending.has(i))))continue
  radius=d
  best={i,remove,clientX:v.x+(X(i)*z+ox)*v.s,clientY:v.y+(Y(i)*z+oy)*v.s}
 }
 if(best&&ring&&!best.remove)best.wait=cars.some(k=>inRoundabout(k,best.i))
 aiming={id,best}
 return best
}
c.strokeInfo=()=>last!=null&&pointer&&!drag&&!handle?{cut:erase||rightDrag,left:limit-R.size}:null
function move(e){let [x,y]=cell(e)
if(x<0||x>=cols||y<0||y>=rows)return
if(ringMode&&!rightDrag){
let i=y*cols+x
if(waitingCircle===i){waitingCircle=null;mode(false);return}
if(circles.has(i)){if(!setCircle(i,false))return hint('请等车辆通过再改环岛',i)}
else if(circles.size<rings&&R.has(i)&&!wet(i)&&circleJunction(i)){
if(!roomForCircle(i))return hint('环岛周围空间不足',i)
if(cars.some(k=>inRoundabout(k,i))){
 waitingCircle=i;mode(false);return
}
waitingCircle=null
if(!setCircle(i,true))return hint('请等车辆通过再改环岛',i)
lights.delete(i)}
else return hint(circles.size>=rings?'环岛库存不足':'选择陆地上的三岔或十字交汇处',i)
mode(false);return}
if(signal&&!rightDrag){let i=y*cols+x
if(lights.has(i))lights.delete(i)
else if(R.has(i)&&lights.size<signals&&degree(i)>=3){if(!setCircle(i,false))return hint('请等车辆驶离交汇处',i);lights.add(i)}
else return hint(lights.size>=signals?'红绿灯库存不足':'请选择三岔或十字交汇处',i)
mode(false);return}
if(high&&!rightDrag){let m=y*cols+x
if(m!==start&&(!drivewayFree(m)||start!=null&&(!drivewayFree(start)||gates.includes(m)&&gates.includes(start))))return
if(!R.has(m)||pending.has(m))return hint('请选择现有公路上的端点',m)
if(start===null)start=m
else if(m===start)start=null
else if(passes>links.length&&!express(start,m)&&!near(start).includes(m)){links.push([start,m]);revision++;sound.cue('lay');mode(false)}
else hint('请拉开两个端点的距离',m)
return}
let target=y*cols+x,previousPoint=strokeStart?.previousPoint
if(!erase&&!rightDrag){
 let [wx,wy]=world(e),mouth=mouthAt(wx,wy)
 if(strokeStart)strokeStart.previousPoint=[wx,wy]
 const lot=D.includes(target)||wingReserved(target)||insideYard(wx,wy),gate=gates.indexOf(target)
 if(mouth>=0){target=gates[mouth];x=target%cols;y=Math.floor(target/cols)}
 else if(lot||gate>=0){return}

 // A stroke that has arrived at a shipyard is complete. Only a new stroke
 // can turn its outlet, even when the finger slides past the roof.
 if(last!=null&&last!==dragOrigin&&H.includes(last))return

}
if(last===null){if(tile(target)!==false){last=target;dragOrigin=target;if(strokeStart)strokeStart.origin=target}return}


if(last===target)return
// A small overlap at tile boundaries absorbs sideways wobble during erasing.
if((erase||rightDrag)&&(e.type==='pointermove'||e.type==='pointerup')){
 const [px,py]=world(e)
 if(Math.abs(px-X(last))<37)x=last%cols
 if(Math.abs(py-Y(last))<37)y=Math.floor(last/cols)
 target=atCell(x,y)
 if(target===last)return
}
let a=last%cols,b=Math.floor(last/cols),dx=x-a,dy=y-b,steps=Math.max(Math.abs(dx),Math.abs(dy))
if(!erase&&!rightDrag&&steps===1&&(!dx||!dy)&&e.type==='pointermove'){
let [px,py]=world(e)
let u=Math.abs(px-X(last)),v=Math.abs(py-Y(last))
if(Math.max(u,v)<40)return
// Do not create a short elbow while crossing a cell corner diagonally.
if(Math.min(u,v)>.45*Math.max(u,v)){
 let diagonal=last+Math.sign(px-X(last))+cols*Math.sign(py-Y(last))
 if(H.includes(last)||H.includes(target)||near(last).includes(diagonal)&&H.includes(diagonal))return
}
}
for(let k=1;k<=steps;k++){
let v=Math.round(b+dy*k/steps)*cols+Math.round(a+dx*k/steps)
if(!erase&&!rightDrag&&k<steps&&gates.includes(v)&&
 (!previousPoint||!crossesMouth(gates.indexOf(v),previousPoint,world(e))))return
if(!erase&&!rightDrag&&k<steps&&(H.includes(v)&&k+1<steps||D.includes(v))){hint('请绕开建筑',v);return}
if(tile(v,last)===false){if(strokeStart)strokeStart.blocked=true;return}
last=v
if(!erase&&!rightDrag&&H.includes(v))return
}}
let rightDrag=false,dragOrigin=null,strokeStart=null
// Consolidate a straight freehand stroke into runs of 45° and axial steps.
// Only replace fresh, empty ground. Existing roads and intentional turns stay put.
// An empty map has one tested direct crossing. The number of move
// events in a straight drag must not alter its cost or require extra locks.
function openingLine(){
 let a=H[0],b=gates[0],x=a%cols,y=Math.floor(a/cols),dx=b%cols-x,dy=Math.floor(b/cols)-y
 let count=Math.max(Math.abs(dx),Math.abs(dy)),line=[a]
 for(let k=1;k<=count;k++)line.push(atCell(Math.round(x+dx*k/count),Math.round(y+dy*k/count)))
 return line
}
function finishOpening(end){
 let b=strokeStart
 if(started||!b||b.r.size||b.roads.size||last==null)return false
 let h=H[0],d=D[0],gate=gates[0],pier=i=>i===gate||i===d
 if(!(b.origin===h&&end===gate||b.origin===gate&&end===h))return false
 let src=b.origin,dx=X(end)-X(src),dy=Y(end)-Y(src),len=Math.hypot(dx,dy)
 for(let [x,y] of b.raw){
  let u=((x-X(src))*dx+(y-Y(src))*dy)/len
  if(u< -25||u>len+25||Math.abs(dx*(y-Y(src))-dy*(x-X(src)))>len*25)return false
 }
 let line=openingLine()
 if(line.length-1>limit||line.filter(wet).length>bridges)return false
 for(let k=1;k<line.length;k++)if(cutsBank(line[k-1],line[k]))return false
 if(R.size===line.length-1&&line.every((v,k)=>!k||roads.has(edge(line[k-1],v)))&&connected(h,0))return true
 for(let i of [...R]){
  remove(i)
  if(!line.includes(i)){
   paving.delete(i)
   if(!b.cleared.has(i)){cleared.delete(i);clearing.delete(i)}
  }
 }
 for(let k=1;k<line.length;k++)tile(line[k],line[k-1],true)

 return true
}
function smoothStroke(){
let b=strokeStart
if(!b||last==null||b.origin==null||last===b.origin||b.raw.length<3||b.blocked)return
let src=b.origin,dst=last
if(D.includes(src)||H.includes(dst)||!H.includes(src)&&b.r.has(src))return
let u=D.includes(dst)?gates[D.indexOf(dst)]:dst
let dx=X(dst)-X(src),dy=Y(dst)-Y(src),len=Math.hypot(dx,dy)
if(len<135||b.raw.some(([x,y])=>Math.abs(dx*(y-Y(src))-dy*(x-X(src)))>len*30))return
let fresh=[...R].filter(i=>!b.r.has(i))
if(fresh.some(i=>gates.includes(i)||wet(i)||cars.some(k=>k.p.includes(i)))||fresh.length<3)return
if([...b.r].some(i=>!R.has(i))||[...b.roads].some(i=>!roads.has(i)))return
if([...roads].some(k=>!b.roads.has(k)&&[Math.floor(k/stride),k%stride].some(i=>b.r.has(i)||!fresh.includes(i)&&i!==src&&i!==dst)))return
let x=src%cols,y=Math.floor(src/cols),tx=u%cols,ty=Math.floor(u/cols),list=[]
while(x!==tx||y!==ty){
x+=Math.sign(tx-x);y+=Math.sign(ty-y);let v=y*cols+x
if(H.includes(v)||D.includes(v)||gates.includes(v)||wingReserved(v)||wet(v)||b.r.has(v)||!unlocked(v))return
list.push(v)}
if(gates.includes(src)&&!canJoin(src,list[0]))return
if(dst!==u)list.push(dst)
if(list.length>fresh.length+(D.includes(dst)?1:0))return
for(let i of fresh){remove(i);if(!b.cleared.has(i)){cleared.delete(i);clearing.delete(i)}}
let prev=src
for(let v of list){tile(v,prev,true);prev=v}
}
c.oncontextmenu=e=>e.preventDefault()
function world(e){let [x,y]=point(e);return [(x-ox)/z,(y-oy)/z]}
function grab(e){
let [x,y]=world(e)
return links.find(l=>{let [a,b]=l,[dx,dy]=offset(a,b);return Math.hypot(x-(X(a)+X(b))/2-dx,y-(Y(a)+Y(b))/2-dy)<17})}
// The undo stack contains infrastructure only. Time, spawning, freight,
// weekly supplies and ships remain live. A gesture is one transaction.
const builds=[],landFields={R,roads,pending,lights,circles,cleared}
let editing=null
function captureBuild(){
 let record={links:links.map(l=>[l[0],l[1],l.curve&&l.curve.slice()])}
 for(let [name,items] of Object.entries(landFields))record[name]=[...items]
 return record
}
function reconcileTools(){
 for(let i of circles)if(!circleJunction(i))setCircle(i,false)
 for(let i of lights)if(degree(i)<3)lights.delete(i)
}
function commitBuild(){
 if(!editing)return
 let before=editing;editing=null
 // A bridge needs two bank contacts. Roll back new half-built crossings,
 // even if the gesture ended in the river or reached the resource limit.
 const previous=new Set(before.R),seen=new Set()
 for(const first of R){
  if(!wet(first)||seen.has(first))continue
  const queue=[first],banks=new Set()
  seen.add(first)
  for(let j=0;j<queue.length;j++)for(const v of near(queue[j])){
   if(!roads.has(edge(queue[j],v)))continue
   if(!wet(v))banks.add(v)
   else if(!seen.has(v)){seen.add(v);queue.push(v)}
  }
  if(banks.size<2)for(const i of queue)if(!previous.has(i)&&!cars.some(k=>k.p.includes(i))){
   remove(i);paving.delete(i)
  }
 }

 reconcileTools()
 let after=captureBuild()
 if(JSON.stringify(before)===JSON.stringify(after))return
 if(draining){draining=null;hint('已取消等待撤销')}
 builds.push(before)
 if(builds.length>12)builds.shift()
}
function restoreBuild(record){
 for(let [name,items] of Object.entries(landFields)){
  items.clear();for(let item of record[name])items.add(item)
 }
 links=record.links.map(([a,b,curve])=>{let l=[a,b];if(curve)l.curve=curve.slice();return l})
 // Ports created between gestures retain their automatic spur.
 for(let i of gates)attachGate(i)
 revision++
}
function canUndo(){return !dead&&(waitingCircle!=null||builds.length>0)}
function undoBuild(){
 if(waitingCircle!=null){waitingCircle=null;return}
 if(dead||editing||last!=null||drag||handle)return
 if(draining){draining=null;hint('已取消等待撤销');return}
 if(!builds.length)return hint('本局还没有可撤销的建设')
 let record=builds[builds.length-1]
 draining=new Set()
 for(let id of roads){
  if(record.roads.includes(id))continue
  let a=Math.floor(id/stride),b=id%stride
  if(D.includes(a)&&record.R.includes(b)||D.includes(b)&&record.R.includes(a))continue
  draining.add(id)
 }
 for(let l of links){
  if(!record.links.some(([a,b,curve])=>a===l[0]&&b===l[1]&&JSON.stringify(curve)===JSON.stringify(l.curve)))draining.add(edge(l[0],l[1]))
 }
 for(let i of new Set([...circles,...record.circles])){
  if(circles.has(i)!==record.circles.includes(i))for(let v of neighbors[i])draining.add(edge(i,v))
 }
 if(!tryUndo())hint(stop?'恢复播放后，车辆离开再撤销':'等待车辆通过 · 再点取消')
}
function tryUndo(){
 if(!draining||editing)return false
 let record=builds[builds.length-1]
 // Never invalidate a route under a live car. Suppress new departures over
 // these edges while the final trip and its return finish.
 if(cars.some(k=>k.p.some((v,i)=>i>0&&draining.has(edge(k.p[i-1],v)))))return false
 let retired=record.pending.filter(i=>!R.has(i))
 if(record.R.some(i=>!retired.includes(i)&&(H.includes(i)||D.includes(i)))||record.circles.some(i=>gates.includes(i)&&!circles.has(i)&&!R.has(i))){
  builds.length=0;draining=null;hint('新建筑已占用原位置，无法恢复');return true
 }
 let current=captureBuild()
 restoreBuild(record)
 for(let i of retired)remove(i)
 let newJunction=gates.some(v=>{
  if(degree(v)+links.filter(l=>l.includes(v)).length<=2)return false
  let prior=current.roads.filter(id=>Math.floor(id/stride)===v||id%stride===v).length
  return prior+current.links.filter(l=>l[0]===v||l[1]===v).length<=2
 })
 if(newJunction||!safeLayout()){
  restoreBuild(current);draining=null;hint('车辆靠得太近，稍后再撤销');return true
 }
 for(let id of draining){
  let a=Math.floor(id/stride),b=id%stride
  flow.delete(direction(a,b));flow.delete(direction(b,a))
 }
 builds.pop();draining=null;inspection=null
 clearing.clear();paving.clear();retracting.clear();retiringLinks.clear();cutClock=0
 for(let [a,b,curve] of current.links)if(!express(a,b))retreatLink([a,b],curve)
 let oldEdges=new Set(current.roads)
 let removed=current.R.filter(i=>!R.has(i)).reverse()
 removed.forEach((i,k)=>retreat(i,near(i).filter(v=>oldEdges.has(edge(i,v))),Math.min(120,k*20)))
 for(let i of locks.keys())if(!R.has(i))locks.delete(i)
 reconcileTools();mode(false);sound.cue('erase')
 hint('已撤销 · 剩余 '+(limit-R.size)+' 格公路')
 saveProgress(true)
 return true
}
$('undo').onclick=undoBuild
c.onpointerdown=e=>{
if(dead||!e.isPrimary&&e.isPrimary!==undefined)return
if(e.button===2||e.button===0&&!panning){
 editing=captureBuild()
 c.setPointerCapture(e.pointerId)
}
let [px,py]=cell(e)
if(selected!==atCell(px,py))selected=null
if((e.button===2||erase)&&grab(e)){
let l=grab(e)
if(cars.some(k=>k.p.some((v,i)=>v===l[0]&&(k.p[i-1]===l[1]||k.p[i+1]===l[1])))){hint('高架仍有车辆通行');return}
retreatLink(l);links.splice(links.indexOf(l),1);revision++;sound.cue('erase');hint('高架已回收');return}
if(e.button===0&&!panning&&!erase&&!signal&&!ringMode&&(handle=grab(e))){c.setPointerCapture(e.pointerId);return}
if(e.button===1||panning&&e.button===0){drag=point(e);c.setPointerCapture(e.pointerId);return}if(e.button!==0&&e.button!==2)return;rightDrag=e.button===2;
if(!rightDrag&&!erase&&!signal&&!ringMode&&!high)strokeStart={r:new Set(R),water:water(),roads:new Set(roads),raw:[],cleared:new Set(cleared)}
c.setPointerCapture(e.pointerId);move(e)}
c.onpointerleave=()=>{hover=-1;pointer=null}
c.onpointermove=e=>{
if(handle){
let [a,b]=handle,[x,y]=world(e),dx=X(b)-X(a),dy=Y(b)-Y(a),len=Math.hypot(dx,dy)
let nx=-dy/len,ny=dx/len,m=(X(a)+X(b))/2,n=(Y(a)+Y(b))/2
let h=Math.max(-len*.5,Math.min(len*.5,(x-m)*nx+(y-n)*ny))
for(let k=1;k<20;k++){let u=k/20,p=X(a)+dx*u,q=Y(a)+dy*u,w=4*u*(1-u)
const [l,top,right,bottom]=districtBounds()
for(let [r,v,min,max] of [[p,nx*w,l,right],[q,ny*w,top,bottom]])if(v&&r+v*h<min+16)h=(min+16-r)/v;else if(v&&r+v*h>max-16)h=(max-16-r)/v}
let old=handle.curve
mapRevision++;handle.curve=[nx*h,ny*h]
if(!safeLayout()){handle.curve=old;hint('车辆靠得太近，请稍后再调弯度')}
return}
c.style.cursor=grab(e)?'grab':'crosshair'
if(drag){let p=point(e);ox+=p[0]-drag[0];oy+=p[1]-drag[1];drag=p;clamp();return}
if(strokeStart)strokeStart.raw.push(world(e))
pointer=world(e);let [x,y]=cell(e);hover=x<0||x>=cols||y<0||y>=rows||!unlocked(y*cols+x)?-1:y*cols+x;if(last!==null)move(e)}
c.onpointerup=e=>{let [ux,uy]=cell(e),end=uy*cols+ux
let mouth=mouthAt(...world(e));if(mouth>=0)end=gates[mouth];else if(gates.includes(end)||D.includes(end)||wingReserved(end))end=-1
if(last!==null||high&&start!=null&&end!==start&&e.button===0&&R.has(end)&&!handle&&!drag)move(e);
if(!finishOpening(end))smoothStroke()
if(strokeStart&&strokeStart.origin===end&&last===end&&(H.includes(end)||D.includes(end))&&strokeStart.raw.every(([x,y])=>Math.hypot(x-X(end),y-Y(end))<42)){
 selected=selected===end?null:end;reviewAt=0;inspection=null
}

c.onpointercancel()}
c.onpointercancel=c.onlostpointercapture=()=>{commitBuild();pointer=null;strokeStart=null;handle=null;drag=null;last=null;dragOrigin=null;rightDrag=false}
$('ring').onclick=()=>{mode(false);ringMode=true;$('pen').className='';$('ring').className='on'}
function mode(v){selected=null;$('bridge').className='';ringMode=false;$('ring').className='';panning=false;$('pan').className="";signal=false; $("lamp").className="";high=false;start=null;$('link').className="";erase=v;$('pen').className=v?'':'on';$('del').className=v?'on':''}
$('pen').onclick=()=>mode(false);$('del').onclick=()=>mode(true)
$('lamp').onclick=()=>{mode(false);signal=true;$('pen').className='';$('lamp').className='on'}
$('link').onclick=()=>{mode(false);if(links.length<passes){high=true;$('pen').className='';$('link').className='on'}else hint('高架库存不足')}
function playback(paused,rate){if(paused)sound.hush();stop=paused;speed=rate;for(let id of ['pause','play','fast'])$(id).className=id===(stop?'pause':speed===2?'fast':'play')?'active':''}
$('pause').onclick=()=>playback(!stop,speed)
$('play').onclick=()=>playback(false,1)
$('fast').onclick=()=>playback(false,speed===2?1:2)
playback(false,1)
let nextHome=18,nextStation=43,nextDispatch=0
// Offers missed by a reachable yard, tracked independently for each port.
// Count real departures, never the four dispatch polls per second.
const missedTrips=new Map()
const names=['蓝','粉','橙','紫','绿','靛']
function available(exclude=-1){
return Array.from({length:cells},(_,i)=>i).filter(i=>unlocked(i)&&!wet(i)&&!openNode(i)&&!wingReserved(i)&&!gates.includes(i)&&!near(i).some(v=>circles.has(v))&&i!==exclude&&near(i).some(v=>v>=0&&v<cells&&v!==exclude&&unlocked(v)&&!wet(v)&&!cutsBank(i,v)&&!H.includes(v)&&!D.includes(v)))}
function home(i,color){revision++;H.push(i);hc.push(color);born.set(i,t)}
const served=Array(12).fill(0),large=new Set(),capacity=j=>large.has(j)?8:6
// One local resume slot. Restore only into a fresh, unedited board.
const resumeKey='qingyu-road-v1',arrayFields={H,D,hc,dc,Q,alarm,due,gates,served},setFields={R,roads,large,lights,circles,pending,cleared,riverCells}
let checkpoint=null,nextWrite=0,storageWarned=false
function snapshot(){
 let state={version:1,wide,yardVersion:2,city:Number(marine),t,score,limit,base,bridges,passes,signals,rings,nextHome,nextStation,nextDispatch,speed,
  runs,treeSeed,rotation:[...missedTrips],layout:c.lastLayout,waiting:!!$('pick').open,born:[...born],
  routes:links.map(l=>[l[0],l[1],l.curve]),fleet:cars.map(({pose,...k})=>k),reservations:[]}
 for(let [id,items] of Object.entries(arrayFields))state[id]=items
 for(let [id,items] of Object.entries(setFields))state[id]=[...items]
 for(let [v,entries] of locks)for(let [car,pass] of entries){
  let index=cars.indexOf(car)
  if(index>=0)state.reservations.push([v,index,pass])
 }
 return JSON.stringify(state)
}
function readSlot(){
 try{
  let a=JSON.parse(soundStorage.getItem(resumeKey))
  if(!a||a.version!==1||a.wide!=null&&typeof a.wide!=='boolean'||a.wide&&a.city!==0||!Number.isFinite(a.t)||!(a.t>0)||!Number.isFinite(a.score)||!(a.base>=(a.wide?23/39:1)&&a.base<=1.55))return null
  if(![...Object.keys(arrayFields),...Object.keys(setFields),'runs','routes','fleet','reservations','born'].every(k=>Array.isArray(a[k])))return null
  const size=a.wide?maxCells:322
  if(a.served.length<a.D.length||a.D.length<1||a.D.length>(a.wide?size:12)||a.H.length<1||a.H.length>(a.wide?size:36)||a.H.length!==a.hc.length||
   !['dc','gates','Q','alarm','due'].every(k=>a[k].length===a.D.length))return null
  let valid=v=>Number.isInteger(v)&&v>=0&&v<size
  if(![...a.H,...a.D,...a.gates,...a.R,...a.riverCells].every(valid)||!a.fleet.every(k=>Array.isArray(k.p)&&k.p.length>=2&&k.p.every(valid)&&k.a>=0&&k.a<=k.p.length-1&&a.D[k.j]!=null))return null
  if(!['limit','bridges','passes','signals','rings','nextHome','nextStation','nextDispatch','treeSeed'].every(k=>Number.isFinite(a[k])&&a[k]>=0))return null
  if(!a.routes.every(l=>Array.isArray(l)&&valid(l[0])&&valid(l[1])&&(!l[2]||Array.isArray(l[2])&&l[2].length===2&&l[2].every(Number.isFinite))))return null
  if(!a.reservations.every(r=>Array.isArray(r)&&valid(r[0])&&a.fleet[r[1]]&&r[2]&&Number.isFinite(r[2].until)))return null
  if(!a.runs.every(r=>Array.isArray(r)&&r.length>=2&&r.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))))return null
  return a
 }catch{return null}
}
function saveProgress(force=false){
 if(!started||dead||(!force&&t<nextWrite)||last!=null||drag||handle||strokeStart)return
 nextWrite=t+5
 try{if(!soundStorage||!soundStorage.setItem)throw Error('storage');soundStorage.setItem(resumeKey,snapshot());checkpoint=null}
 catch{if(!storageWarned){hint('本机存档不可用');storageWarned=true}}
}
function retireSlot(){
 checkpoint=null
 try{soundStorage.setItem(resumeKey,'')}catch{}
}
function resumeCaption(){
 return checkpoint&&!started&&!dead&&!R.size?'继续上局 · 第 '+(1+Math.floor(checkpoint.t/56))+' 周 · '+checkpoint.score+' 单':''
}
function applySnapshot(a){
 configureGrid(a.wide===true)
 pinBirth.fill(-Infinity);pickups.length=0
 for(let [id,items] of Object.entries(arrayFields))items.splice(0,items.length,...a[id])
 for(let [id,items] of Object.entries(setFields)){items.clear();for(let v of a[id])items.add(v)}
 ;({t,score,limit,base,bridges,passes,signals,rings,nextHome,nextStation,nextDispatch,speed,runs,treeSeed}=a)
 if(a.city!==undefined){marine=a.city===1;try{localStorage.setItem('qingyu-road-city',marine?'cq':'hz')}catch{}}
 n=D.length;lotWings.clear();compactLots.clear()
 for(let j=0;j<n;j++){if(wingFree(D[j],gates[j]))reserveWing(D[j],gates[j]);else compactLots.set(D[j],gates[j])}
 restoreLotSpacing()
 c.lastLayout=a.layout;expandForSpace=false;waitingCircle=null;builds.length=0;draining=null;editing=null;flow.clear();flowClock=0
 born.clear();for(let [k,v] of a.born)born.set(k,v)
 missedTrips.clear()
 if(Array.isArray(a.rotation))for(let pair of a.rotation){
  if(!Array.isArray(pair))continue
  let [key,count]=pair
  if(Number.isInteger(key)&&key>=0&&key<cells*n&&Number.isInteger(count)&&count>0&&count<=32)missedTrips.set(key,count)
 }
 links=a.routes.map(([u,v,curve])=>{let l=[u,v];if(curve)l.curve=curve;return l})
 cars.length=0
 for(let k of a.fleet){if(a.yardVersion!==2&&!k.back&&(k.turn!=null||k.bay!=null))k.legacyYard=true;k.pose=footprint(k);if(!Number.isFinite(k.pose.x+k.pose.y+k.pose.s))throw Error('pose');cars.push(k)}
 locks.clear()
 for(let [v,i,pass] of a.reservations){
  if(!locks.has(v))locks.set(v,new Map())
  locks.get(v).set(cars[i],pass)
 }
 revision++;inspection=null;selected=null;camera=null;z=base;ox=oy=0
 clearing.clear();paving.clear();retracting.clear();retiringLinks.clear();cutClock=0;mode(false);refreshTools()
}
function resumeLast(){
 if(!resumeCaption())return
 let fresh=JSON.parse(snapshot()),a=checkpoint
 try{applySnapshot(a)}catch{
  applySnapshot(fresh);checkpoint=null;$('menu').close();hint('未能读取上局，已保留当前地图');return
 }
 checkpoint=null;started=true;nextWrite=t+5
 $('menu').close();playback(true,speed)
 if(a.waiting)reward()
 hint('已恢复上局 · 点播放继续')
}

// Measure from every building, even across districts and colours.
const gap2=(u,v)=>((X(u)-X(v))/60)**2+((Y(u)-Y(v))/60)**2
function leavesExits(i,other=-1){
return H.every(h=>near(h).some(v=>v!==i&&v!==other&&unlocked(v)&&!wet(v)&&!H.includes(v)&&!D.includes(v)&&!wingReserved(v)&&!cutsBank(h,v)))}
// A vacant neighbour may itself be trapped behind a ring of shipyards.
// Keep every parking entrance and at least one dry exit per garage on the same network.
function keepsAccess(site,extra=-1,fresh=extra<0?null:gateFor(site,extra)){
 if(extra>=0&&fresh==null)return false
 let mouths=new Set(gates)
 if(fresh!=null)mouths.add(fresh)
 let blocked=new Set([...H,...D,site,extra,...mouths,...Array.from(lotWings.values(),v=>v.wing).filter(wingReserved)])
 if(fresh!=null)blocked.add(wingOf(site,fresh))
 // Search only through ordinary waterway cells. Any gate can be reached
 // from the network but none can be used to reach a different district.
 let visited=new Set()
 for(let start of near(gates[0])){
  if(visited.has(start)||blocked.has(start)||!unlocked(start)||cutsBank(start,gates[0]))continue
  let queue=[start],seen=new Set(queue);visited.add(start)
  for(let i=0;i<queue.length;i++){
   let u=queue[i]
   for(let v of near(u)){
    if(visited.has(v)||blocked.has(v)||!unlocked(v)||cutsBank(u,v))continue
    seen.add(v);visited.add(v);queue.push(v)
   }
  }
  let accessible=i=>near(i).some(v=>seen.has(v)&&!cutsBank(i,v))
  let exits=h=>near(h).some(v=>seen.has(v)&&!wet(v)&&!cutsBank(h,v))
  if(gates.every(accessible)&&H.every(exits)&&(extra<0?exits(site):exits(extra)&&accessible(fresh)))return true
 }
 return false
}
const homeSite=i=>inlandHome(i)&&D.every(d=>gap2(d,i)>=16)&&gates.every(g=>gap2(g,i)>=9)&&leavesExits(i)
const depotSite=i=>!near(i).some(wet)&&inDistrict(X(i)-43,Y(i)-43,X(i)+43,Y(i)+43)&&D.every(d=>gap2(d,i)>=4)&&H.every(v=>gap2(v,i)>=16)
// While the map fills, keep a few mutually compatible lots for later depots.
// This affects random growth only. The player can still build on any free tile.
function reserveLots(sites){
 if(n<4||!wide&&n>=12)return []
 const remaining=wide?6:12-n
 let lots=[]
 for(let i of sites)if(lots.every(v=>gap2(i,v)>=4)){
  lots.push(i)
  if(lots.length>2*remaining+2)return []
 }
 return lots.slice(0,remaining+1)
}
function district(color){
let land=available(),houses=H.filter((_,i)=>hc[i]===color)
let viable=land.filter(homeSite)
let lots=reserveLots(land.filter(depotSite))
if(lots.length){
 let safe=viable.filter(i=>lots.every(d=>gap2(d,i)>=16))
 if(safe.length)viable=safe
}
let adjacent=viable.filter(i=>houses.some(h=>near(h).includes(i)))
for(let pool of [adjacent,viable])while(pool.length){
 let i=pool.splice(Math.floor(Math.random()*pool.length),1)[0]
 if(keepsAccess(i))return i
}}
// When ordinary sampling fails, check all orientations before relaxing spacing.
// A crowded district still needs a full dry apron and a reachable single entrance.
function spareStation(land,color){
 const homes=n<6?land.filter(homeSite):H.filter((_,i)=>hc[i]===color)
 if(!homes.length)return
 const sites=land.filter(d=>!near(d).some(wet)&&D.every(v=>gap2(d,v)>=4)&&H.every(v=>gap2(d,v)>=9))
 for(const tight of [false,true]){
  const choices=[]
  for(const d of sites){
   if(!tight&&!depotSite(d))continue
   // Check expensive footprint constraints once per orientation, not per garage.
   const minGap=tight?4:9
   const entrances=possibleGates(d,null,minGap).filter(g=>!R.has(g)&&!near(g).some(v=>circles.has(v)))
   if(!entrances.length)continue
   for(const h of homes){
    const distance=gap2(d,h)
    if(distance<16||distance>144&&n<6)continue
    for(const g of entrances){
     if(gap2(g,h)<minGap)continue
     const wing=wingOf(d,g)
     if(near(wing).some(v=>H.includes(v)||v===h))continue
     choices.push({d,h,g,wing,cost:Math.abs(Math.sqrt(distance)-7)+Math.sqrt(gap2(g,h))*.3})
    }
   }
  }
  choices.sort((a,b)=>a.cost-b.cost)
  for(const {d,h,g,wing} of choices){
   if(!leavesExits(d,h)||!keepsAccess(d,h,g))continue
   const cost=bridgeCosts(h,d,wing)[g]
   if(cost<=bridges-water()||passes>links.length)return {d,h,g}
  }
 }
}
function grow(){
if(t>=nextStation&&(wide||n<12)&&last===null&&!drag&&!handle){
let color=n%6,land=available(),h,dest,gate
let sites=land.filter(depotSite),lots=reserveLots(sites)
let homes=n<6?land.filter(homeSite):H.filter((_,i)=>hc[i]===color)
if(n<6&&lots.length){
 let safe=homes.filter(i=>lots.every(d=>gap2(d,i)>=16))
 if(safe.length)homes=safe
}
for(let tries=0;homes.length&&tries<4;tries++){
let idx=Math.floor(Math.random()*homes.length)
h=homes.splice(idx,1)[0]
let options=sites.filter(i=>gap2(i,h)>=16&&(gap2(i,h)<=100||n>=6)&&gateFor(i,h)!==undefined&&leavesExits(i,h))
if(passes<=links.length&&options.length){
let cost=bridgeCosts(h)
options=options.filter(i=>cost[gateFor(i,h)]<=bridges-water())}
let reserved=options.filter(i=>lots.includes(i))
if(reserved.length)options=reserved
let close=options.filter(i=>gap2(i,h)>=36&&gap2(i,h)<=100)
if(close.length)options=close
let roomy=options.filter(i=>!near(i).some(v=>wet(v)||R.has(v)||gates.includes(v))&&!near(gateFor(i,h)).some(wet))
if(roomy.length)options=roomy
while(options.length){
 let i=options.splice(Math.floor(Math.random()*options.length),1)[0]
 if(keepsAccess(i,h)){dest=i;break}
}
if(dest!==undefined)break}
if(dest===undefined&&n>=4){
 const spare=spareStation(land,color)
 if(spare)({h,d:dest,g:gate}=spare)
}
if(dest!==undefined&&h!==undefined){
if(n<6)home(h,color)
revision++;gates.push(gate??gateFor(dest,h));D.push(dest);reserveWing(dest,gates[n]);attachGate(gates[n]);dc.push(color);Q.push(1);alarm.push(0)
// Give a second depot of the same colour one extra day before order two.
due.push(t+demand(t).interval*LEVEL_ONE_ORDER_SCALE+(n>=6?8:0));born.set(dest,t);pinBirth[n]=t;served[n]=0;n++;sound.cue('order')
nextStation=t+demand(t).station
if(z>base+.001){
let fits=i=>inDistrict((X(i)-28)*z/base+ox/base,(Y(i)-28)*z/base+oy/base,(X(i)+28)*z/base+ox/base,(Y(i)+28)*z/base+oy/base)
if(!fits(dest)||!fits(h)||!fits(gates[n-1]))zoom(base)
}
}else{
 // If the last new colour cannot fit, open the outer strip on the next retry.
 if(n===5)expandForSpace=true
 nextStation=t+3
}}
if(t>=nextHome&&last===null&&!drag&&!handle&&H.length<(wide?Math.max(36,3*n):36)-Math.max(0,6-n)){
let colors=[...new Set(dc)].sort((a,b)=>hc.filter(v=>v===a).length-hc.filter(v=>v===b).length)
for(let color of colors){
let i=district(color)
if(i!==undefined){home(i,color);break}}
nextHome=t+demand(t).home}}
// Build one dispatch plan for the entire fleet. Reserve scarce cars for
// urgent ports, including ports with only one feasible source.
function dispatch(){
 let free=new Map(),booked=Array(n).fill(0),servicing=Array(n).fill(0)
 for(let h of H)free.set(h,2)
 for(let k of cars){
  let available=free.get(k.h)
  free.set(k.h,!k.back&&k.a<1?0:Math.max(0,available-1))
  if(!k.back&&(k.turn==null||k.turn<parkIn(k)))booked[k.j]++
  else if(!k.back)servicing[k.j]++
 }
 let plans=[]
 for(let j=0;j<n;j++){
  // Meter departures instead of storing the entire order backlog on public roads.
  if(Q[j]<=booked[j]||booked[j]>=Math.max(1,(compactLot(j)?2:3)-servicing[j]))continue
  let choices=[]
  for(let [h,slots] of free){
   if(!slots||hc[H.indexOf(h)]!==dc[j]||!connected(h,j))continue
   let p=path(h,D[j],null,null,true)
   if(!p)continue
   let k={j,h,p,a:0}
   if(!clearToMove(k))continue
   choices.push({k,cost:p.cost+(slots===1 ? .22 : 0),key:j*cells+h})
  }
  if(!choices.length)continue
  choices.sort((a,b)=>a.cost-b.cost)
  let room=capacity(j)-Q[j]
  let remaining=room<=0?15-alarm[j]:Math.max(0,due[j]-t)+(room-1)*orderGap(j)+15
  let slack=remaining-choices[0].cost-.55
  plans.push({j,choices,slack,booked:booked[j]})
 }
 plans.sort((a,b)=>a.slack-b.slack||a.choices.length-b.choices.length||a.booked-b.booked)
 let used=new Set(),departures=new Map()
 for(let plan of plans){
  let best,lowest=Infinity
  // Keep the first four seconds of safety margin for urgent freight.
  let allowance=Math.max(0,plan.slack-4)
  for(let {k,cost,key} of plan.choices){
   if(used.has(k.h))continue
   let penalty=0
   for(let other of plans){
    if(other===plan||other.done||other.slack>plan.slack+12)continue
    let alternatives=other.choices.filter(v=>!used.has(v.k.h))
    if(alternatives.length&&alternatives[0].k.h===k.h)
     penalty+=alternatives.length===1?2.3:Math.min(1.4,alternatives[1].cost-alternatives[0].cost)
   }
   for(let i=1;i<Math.min(k.p.length,6);i++)penalty+=(departures.get(direction(k.p[i-1],k.p[i]))||0)*.32
   let credit=Math.min(allowance,(missedTrips.get(key)||0)*1.6)
   let rank=cost+penalty-credit
   if(rank<lowest&&clearToMove(k)){best=k;lowest=rank}
  }
  plan.done=true
  if(!best)continue
  for(let {k,key} of plan.choices){
   if(k===best)missedTrips.delete(key)
   else if(!used.has(k.h))missedTrips.set(key,Math.min(32,(missedTrips.get(key)||0)+1))
  }
  used.add(best.h);cars.push(best)
  for(let i=1;i<Math.min(best.p.length,6);i++){
   let key=direction(best.p[i-1],best.p[i])
   departures.set(key,(departures.get(key)||0)+1)
  }
 }
}
function lampPhase(i,u,now){
let a=Math.atan2(Y(u)-Y(i),X(u)-X(i))
let group=(Math.round(a*4/Math.PI)+8)%4
return (now+i*.21+(group<2?0:signalHalf))%signalCycle}
function lampState(i,u){return lampPhase(i,u,t)<greenTime?2:0}
const STOP_LINE=22
function drawLights(i){
 let x=X(i),y=Y(i)
 for(let v of near(i)){
  if(!roads.has(edge(i,v)))continue
  let dx=X(v)-x,dy=Y(v)-y,f=laneOffset/Math.hypot(dx,dy)
  let green=lampState(i,v)===2
  disk(x+dx*f,y+dy*f,2.6,green?'#3bf597':'#ff5246')
 }
}
// Only one car may manoeuvre in the shared aisle; three cars can unload
// independently in their assigned diagonal spaces.
const PARK_IN=1,PARK_READY=4.5,PARK_END=5.5
const SERVICE_TIME_SCALE=.35
const legacyYard=k=>!!k.legacyYard||compactLot(k.j)
const parkIn=k=>legacyYard(k)?.55:PARK_IN
const parkReady=k=>legacyYard(k)?2.15:PARK_READY
const parkEnd=k=>legacyYard(k)?3.02:PARK_END
const parked=k=>k.turn!=null&&k.turn>=parkIn(k)&&k.turn<=parkReady(k)
function yardBusy(k){
 return cars.some(o=>o!==k&&o.j===k.j&&(o.back?o.a<.65:o.bay!=null&&!parked(o)))
}
function nextBay(k){
 if(yardBusy(k))return -1
 let visitors=cars.filter(o=>o!==k&&o.j===k.j&&!o.back&&o.bay!=null)
 if(visitors.some(o=>legacyYard(o)!==legacyYard(k)))return -1
 if(!legacyYard(k)&&visitors.some(o=>o.turn>=PARK_READY&&mayExit(o)))return -1
 const count=legacyYard(k)?2:3
 for(let bay=0;bay<count;bay++)if(!visitors.some(o=>o.bay===bay))return bay
 return -1
}
function mayExit(k){
 if(yardBusy(k)||sharedPier(gates[k.j])&&roundaboutBusy(gates[k.j],k))return false
 if(legacyYard(k))return k.bay!==1||!cars.some(o=>o!==k&&o.j===k.j&&o.bay===0&&!o.back)
 // The near space clears first, keeping the return sweep open.
 return !cars.some(o=>o.j===k.j&&!o.back&&o.bay>k.bay)
}
// A waiting bow must stay outside the turning envelope, including the stern
// of cars swinging past a neighbouring inlet. Measure in world units.
const basinHold=47
const sharedPier=v=>gates.includes(v)&&degree(v)>=3
// A single tile between two junctions cannot hold a car outside both turns.
// Reserve the landing before entering the feeder junction, even going straight.
const rampAt=v=>links.some(l=>l.includes(v))
function narrowArm(v,u){
 return near(v).some(w=>w!==u&&roads.has(edge(v,w))&&
  (X(w)-X(v))*(X(u)-X(v))+(Y(w)-Y(v))*(Y(u)-Y(v))>0)
}
function shortApproach(p,i){
 if(i<0||i+2>=p.length)return false
 const a=p[i],b=p[i+1],c=p[i+2]
 if(gap2(b,c)!==1||circles.has(b)||(!rampAt(b)&&degree(b)<3))return false
 if(rampAt(c))return true
 if(circles.has(c))return (X(b)-X(a))*(Y(c)-Y(b))!==(Y(b)-Y(a))*(X(c)-X(b))
 // A 45-degree exit moves the next stop line inside the first junction.
 return degree(c)>=3&&narrowArm(c,b)&&narrowArm(b,c)
}
function inRoundabout(k,v){
 if(k.turn!=null)return gates[k.j]===v&&!parked(k)
 let i=Math.floor(k.a),u=k.p[i],w=k.p[i+1],f=k.a-i
 if(k.admission===w&&k.p[i+2]===v&&shortApproach(k.p,i))return true
 if(w===v&&shortApproach(k.p,i-1))return true
 if(u!==v&&w!==v)return false
 if(D.includes(u)||D.includes(w)||k.admission===v)return true
 let distance=Math.hypot(X(w)-X(u),Y(w)-Y(u))
 return u===v?f*distance<(rampAt(v)?47:35):(1-f)*distance<basinHold-.001
}
function roundaboutBusy(v,k){
 return cars.some(o=>o!==k&&inRoundabout(o,v))
}
// Keep both reservations when cars use the two lanes of the same
// ordinary road. A third crossing movement must wait for both cars.
function crossingBusy(v,from,to,narrow){
 let entries=locks.get(v)
 if(!entries)return false
 let busy=false
 for(let [car,pass] of entries){
  let i=Math.floor(car.a),tail=narrow&&car.p[i+1]!==from ? .65 : .32
  if(t>=pass.until&&!(car.p[i]===v&&car.a-i<tail&&cars.includes(car))){
   entries.delete(car);continue
  }
  if(pass.from===to&&pass.to===from&&!lights.has(v)&&!express(v,from)&&!express(v,to))continue
  busy=true
 }
 return busy
}
function update(dt){
if(!started){if(strokeStart||!connected(H[0],0))return;started=true;checkpoint=null}
let old=t;t+=dt;expand()
let second=Math.floor(t),tick=second!==Math.floor(old)
grow()
const beforeAlarm=Math.floor(Math.max(...alarm))
for(let j=0;j<n;j++){
if(!large.has(j)&&served[j]>=12&&hc.filter(v=>v===dc[j]).length>=2&&!alarm[j]){
large.add(j);born.set(D[j],t)}
if(t>=due[j]){if(Q[j]<capacity(j)){Q[j]++;pinBirth[j]=t;sound.cue('order')};due[j]+=orderGap(j)}
alarm[j]=Q[j]>=capacity(j)?alarm[j]+dt:0
// Only an actual inbound parking manoeuvre gets time to finish.
if(alarm[j]>=15&&(alarm[j]>=17||!cars.some(k=>k.j===j&&!k.back&&k.turn!=null&&k.turn<parkIn(k)))){dead=true;retireSlot();sound.cue('timeout');endGame(j);return}
}
const urgent=Math.floor(Math.max(...alarm))
if(urgent>=12&&urgent<15&&urgent>beforeAlarm)sound.cue('warn')
if(tick){
 let left=56-second%56
 if(left===56){sound.cue('finish');reward()}
 else if(left<=5)sound.cue('week'+left)

}
if(waitingCircle!=null&&!editing){
 const site=waitingCircle
 if(circles.size>=rings||!roomForCircle(site)||draining)waitingCircle=null
 else if(!cars.some(k=>inRoundabout(k,site))){
  const before=captureBuild()
  if(setCircle(site,true)){
   lights.delete(site);editing=before;commitBuild()
  }
  waitingCircle=null
 }
}
sampleFlow(dt)
if(t>=nextDispatch&&!dead){if(draining)tryUndo();dispatch();nextDispatch=t+.25}
for(let i of pending)if(!cars.some(k=>k.p.includes(i)))remove(i)
let busy=new Set()
// A green approach serves its oldest stationary car first.
for(let k of cars){
 k.still=k.lastA===k.a&&k.turn==null?(k.still||0)+dt:0
 k.lastA=k.a
}
for(let k of [...cars].sort((a,b)=>b.still-a.still)){
if(k.turn!=null){
 let before=k.turn,ready=parkReady(k),arrival=parkIn(k),finish=parkEnd(k)
 if(before>=ready&&before<finish){
  if(before===ready&&!mayExit(k))continue
  if(before>ready&&yardBusy(k))continue
 }
 // Keep the saved route clock intact. Only advance the stopped service phase faster.
 const elapsed=before>=arrival&&before<ready?dt/SERVICE_TIME_SCALE:dt
 let progress=legacyYard(k)?elapsed:yardAdvance(k,elapsed)
 k.turn=Math.min(finish,before+progress)
 if(before<arrival&&k.turn>=arrival)k.turn=arrival
 if(before<ready&&k.turn>=ready)k.turn=ready
 if(!clearToMove(k)){k.turn=before;continue}
 if(before<arrival&&k.turn>=arrival){score++;if(score>bestScore){bestScore=score;try{localStorage.setItem(recordKey,score)}catch{}}served[k.j]++;collectPin(k);Q[k.j]--;sound.cue(alarm[k.j]>0?'relief':'pickup');alarm[k.j]=0}
 if(k.turn>=finish){
  // The new return curve ends at the road midpoint. Skip the unused half-tile.
  const exitProgress=legacyYard(k)?0:.5
  delete k.turn;delete k.bay;delete k.legacyYard
  k.p=(draining&&path(D[k.j],k.h,k,null,true))||path(D[k.j],k.h)||k.p.reverse()
  k.a=exitProgress;k.back=true;k.pose=footprint(k)
 }
 continue
}
let i=Math.floor(k.a),u=k.p[i],v=k.p[i+1],f=k.a-i
// Check a congested branch while the car can still turn onto another route.
if(f<.47&&i+2<k.p.length&&t>=(k.retryAt||0)&&
 (k.still>.85||pressure(v,k.p[i+2])>.48)&&
 (degree(v)>=3||links.some(l=>l.includes(v))))reconsider(k,i)
if(!k.back&&v===D[k.j]&&k.bay==null){
 let slot=nextBay(k)
 if(slot<0)continue
 k.bay=slot}
let key=u+'>'+v
let dist=Math.hypot(X(u)-X(v),Y(u)-Y(v))
let step=dt*knots(u,v,express(u,v)?240:90)/dist
// The virtual spur is a full grid edge; only part of that edge is driven.
if(!k.back&&v===D[k.j]){
 if(berthEntry(k.p)===-49)step=dt*42/11
 else if(f+step>=.5)step=1-f
}
if(k.back&&u===D[k.j]&&f<.5)step=Math.min(.5-f,dt*42/6)
if(k.back&&u===D[k.j]&&f>=.5)step=dt*(42+44*(2*f-1))/dist
if(!k.back&&k.p[i+2]===D[k.j]&&berthEntry(k.p)===-49&&f>.5)step=dt*(42+44*(2-2*f))/dist
// Limit the actual advance, including the remaining distance to the next edge.
for(let o of cars){
 if(o===k||o.turn!=null)continue
 let b=Math.floor(o.a),r=o.a-b,gap
 if(o.p[b]===u&&o.p[b+1]===v){
  if(r<f||r===f&&cars.indexOf(o)>cars.indexOf(k))continue
  gap=(r-f)*dist
 }else if(o.p[b]===v&&o.p[b+1]!=null&&o.p[b+1]===k.p[i+2]){
  gap=(1-f)*dist+r*Math.hypot(X(v)-X(o.p[b+1]),Y(v)-Y(o.p[b+1]))
 }else continue
 step=Math.min(step,(gap-26)/dist)
}
if(step<1e-8||busy.has(key)&&f===0)continue
busy.add(key)
let basin=circles.has(v),landing=rampAt(v),reserve=basin||landing||sharedPier(v)
// Hold outside the turn, then cruise through at normal road speed.
let junction=landing||basin||degree(v)>=3||lights.has(v)
let early=junction&&(!reserve||landing)&&shortApproach(k.p,i)
// Adjacent 45-degree arms share space beyond the centre of the junction.
let narrow=junction&&narrowArm(v,u)
let line=1-(narrow?Math.max(reserve?basinHold:0,dist<70?52:46):reserve?basinHold:lights.has(v)?STOP_LINE+13:28)/dist
// Hold competing approaches outside the entire ramp curve, including the car body.
if(landing||waitingCircle===v)line=Math.min(line,1-48/dist)
else if(junction&&dist>70)line=Math.min(line,.49) // Wait before the diagonal starts to curve.
if(early){
 const next=k.p[i+2]
 // Opposite feeders must wait outside the shared reservation boundary.
 line=Math.min(line,rampAt(next) ? .36 : circles.has(next) ? .43 : 1-48/dist)
}
// If the last junction is just outside the lot, reserve the parking space before
// entering that junction. Never queue on the circular lane itself.
let docking=!k.back&&(k.p[i+2]===D[k.j]||junction&&k.p[i+2]===gates[k.j]&&k.p[i+3]===D[k.j])
let parkingLine=junction?Math.min(.49,line):circles.has(u)?.67:.49
if(docking&&k.bay==null&&f+step>=parkingLine){
 let slot=nextBay(k)
 if(slot<0){step=Math.max(0,parkingLine-f);if(step===0)continue}
 else if(!junction)k.bay=slot
}
if(junction&&f+step>=line){
let admitted=k.admission===v
if(!admitted){
let exit=k.p[i+2]
let occupied=reserve?roundaboutBusy(v,k):crossingBusy(v,u,exit,narrow)
if(early){
 if(rampAt(exit)||circles.has(exit))occupied=occupied||roundaboutBusy(exit,k)
 else if(cars.some(o=>{
  if(o===k||o.turn!=null)return false
  const m=Math.floor(o.a)
  return o.p[m]===exit&&o.p[m+1]===v ||
   o.admission===exit&&o.p[m+2]===v
 }))occupied=true
}
// Let cars already committed clear the site before installing the island.
if((waitingCircle===v&&!inRoundabout(k,v))||(early&&waitingCircle===exit))occupied=true
// A diagonal between adjacent junctions has only one safe waiting position.
let single=exit!=null&&X(exit)!==X(v)&&Y(exit)!==Y(v)&&!express(v,exit)&&degree(exit)>=3
let blocked=exit!=null&&cars.some(o=>{
 if(o===k||o.turn!=null)return false
 let index=Math.floor(o.a)
 if(o.p[index]!==v||o.p[index+1]!==exit)return false
 let clearance=single?56:degree(exit)<3?54:32
 return (o.a%1)*Math.hypot(X(v)-X(exit),Y(v)-Y(exit))<clearance
})
// Keep a queued delivery out of both junctions until the receiving aisle is free.
if(early&&!k.back&&k.p[i+3]===gates[k.j]&&k.p[i+4]===D[k.j]&&nextBay(k)<0)occupied=true
if(occupied||blocked||lights.has(v)&&lampState(v,u)!==2)step=Math.max(0,line-f)
else k.admission=v}
if(k.admission===v){
 if(docking&&k.bay==null){
  let slot=nextBay(k)
  if(slot<0){delete k.admission;continue}
  k.bay=slot
 }
 if(!reserve&&(!admitted||k.still<.55||f>=.47)){
  if(!locks.has(v))locks.set(v,new Map())
  locks.get(v).set(k,{from:u,to:k.p[i+2],until:t+.24})
 }else if(!reserve){
  delete k.admission
  if(docking)delete k.bay
  if(locks.has(v))locks.get(v).delete(k)
  continue
 }
}}
if(step<=0)continue
let previous=k.a
k.a=Math.min(k.p.length-1,k.a+step)
if(k.a<k.p.length-1&&!clearToMove(k)){k.a=previous;continue}
if(k.a>=k.p.length-1&&!k.back){
 k.turn=0
 if(!clearToMove(k)){delete k.turn;k.a=previous;continue}
}
if(Math.floor(k.a)!==i)delete k.admission
if(k.a>=k.p.length-1&&k.back)cars.splice(cars.indexOf(k),1)}}
function disk(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
function ink(w,f){g.strokeStyle=f;g.lineWidth=w;g.stroke()}
function poly(f,...p){g.fillStyle=f;g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();g.fill()}
function oval(x,y,w,h,f){g.beginPath();g.save();g.translate(x,y);g.rotate(-.16);g.scale(w,h);g.arc(0,0,1,0,7);g.restore();g.fillStyle=f;g.fill()}
// Stable scenery variation never consumes the map generator's random stream.
function grove(k){
 const colors=marine?['#638995','#7f9d9f','#efba77']:['#549d82','#6ab691','#95c68e']
 const side=k%2?1:-1
 for(const [x,y,r] of [[-8,-6,8],[10,-1,6],[-3,12,5]]){
  disk(side*x+6,y+7,r,marine?'#15243248':'#386e6429')
  disk(side*x,y,r,colors[k++%3])
 }
}
let groveSheet=c.groves||null,groveTheme=null,groveEpoch=-1
const groveCell=60,groveScale=2
function groveTile(k){
 if(!groveSheet||groveTheme!==marine||!g.drawImage){grove(k);return}
 let s=groveCell*groveScale
 try{g.drawImage(groveSheet,k*s,0,s,s,-30,-30,60,60)}
 catch(e){groveSheet=false;grove(k)}
}
function prepareGroves(){
 if(!c.layer||!c.makeSheet||!g.drawImage||groveSheet===false||groveTheme===marine&&groveEpoch===c.epoch)return
 let prev=g
 try{
  let s=groveCell*groveScale
  if(!groveSheet)groveSheet=c.makeSheet(6*s,s)
  if(!groveSheet||groveSheet===c.sprites){groveSheet=false;return}
  let ctx=groveSheet.getContext('2d')
  if(!ctx||ctx===g||ctx===c.layer.ctx){groveSheet=false;return}
  g=ctx
  if(g.clearRect){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,6*s,s)}
  else groveSheet.width=6*s
  for(let k=0;k<6;k++){g.setTransform(groveScale,0,0,groveScale,(k+.5)*s,s/2);grove(k)}
  c.groves=groveSheet;groveTheme=marine;groveEpoch=c.epoch
 }catch(e){groveSheet=false}finally{g=prev}
}
function foliage(){
 let now=Date.now()
 for(let i=0;i<cells;i++){
  if(!scenery(i)||!unlocked(i)||!visible(X(i),Y(i))&&!clearing.has(i))continue
  let k=(i+treeSeed)%6,coast=near(i).some(wet)
  let age=clearing.has(i)?(now-clearing.get(i))/360:0
  if(age>=1){clearing.delete(i);continue}
  if(H.includes(i)||D.includes(i)||gates.includes(i)||cleared.has(i)&&!clearing.has(i)||D.some((d,j)=>gap2(d,i)<=2||gap2(gates[j],i)<=2))continue
  if(!visible(X(i),Y(i)))continue
  g.save();g.translate(X(i),Y(i))
  if(coast)g.scale(.76,.76)
  if(age){for(let j=0;j<6;j++){let a=j*2.4;disk(Math.cos(a)*age*26,Math.sin(a)*age*20-8*age,3*(1-age),'#fff1ba')}g.globalAlpha=1-age;g.scale(1-age,1-age);g.rotate(age*.7)}
  groveTile(k);g.restore()
 }
}
let viewLeft,viewTop,viewRight,viewBottom
function visible(x,y){return x>viewLeft&&y>viewTop&&x<viewRight&&y<viewBottom}
// The lake and the second river stay outside the buildable grid, even after expansion.
function cityEdge(){
 if(wide||viewLeft>-50)return
 if(marine){
  g.beginPath();g.moveTo(-650,-260);g.lineTo(-176,214)
  g.quadraticCurveTo(-118,272,-118,356);g.lineTo(-118,500)
  g.quadraticCurveTo(-118,550,-178,610);g.lineTo(-670,1102)
  ink(129,'#829295');ink(122,'#27506a');ink(112,'#285876')
  return
 }
 for(let [p,f] of [[7,'#fff5dc'],[0,'#68bfc7'],[-6,'#79cdd3']]){
  g.beginPath();g.moveTo(-2400,-60-p);g.lineTo(-234,-60-p)
  g.quadraticCurveTo(-204,-60-p,-184,-40-p);g.lineTo(-69+p,75)
  g.quadraticCurveTo(-48+p,96,-48+p,127);g.lineTo(-48+p,439)
  g.quadraticCurveTo(-48+p,468,-70+p,490);g.lineTo(-209,629+p)
  g.quadraticCurveTo(-230,650+p,-265,650+p);g.lineTo(-2400,650+p)
  g.closePath();g.fillStyle=f;g.fill()
 }
 for(let [x,y,r] of [[-208,158,24],[-141,442,17]]){
  rect(x,y,r*2,r*2,12,'#82bd91');disk(x-4,y-4,6,'#519d80');disk(x+7,y+3,5,'#b5dd94')
 }
 label('西 湖',-151,305,20,'#478f98')
}
function drawLand(){
 g.fillStyle=marine?'#526477':'#c6e2cd';g.fillRect(-5000,-5000,12000,12000)
 const wash=marine?'#48596e':'#b1d6b7',pale=marine?'#5b7080':'#d2e8cd'
 rect(-140,-187,780,535,230,wash)
 rect(1270,-160,670,475,180,pale)
 rect(1200,847,747,515,222,wash)
 rect(52,982,681,471,183,pale)
 if(wide){
  rect(1930,149,783,485,216,pale)
  rect(2330,893,674,787,230,wash)
  rect(799,1320,868,455,208,wash)
  rect(1740,1244,612,418,204,pale)
 }
 cityEdge()
 drawRiver()
 if(wide)label('西 湖',450,575,26,'#478f98')
 foliage()
}
function renderLand(){drawLand()}
function terrain(){
 renderLand()
if(last!=null||stop||signal||ringMode||high||erase||$('bridge').className==='on'){
let [left,top,right,bottom]=districtBounds()
let w=60*Math.floor((right+4)/60),h=60*Math.floor((bottom+4)/60)
let cutting=erase||rightDrag
if(cutting){g.fillStyle=marine?'#a597946b':'#b69a9ca1';g.fillRect(-2000,-2000,5500,5500)}
g.save();g.beginPath();g.rect(-2000,-2000,5500,2000+top);g.rect(-2000,top,2000+left,h-top);g.rect(w,top,3500-w,h-top);g.rect(-2000,h,5500,3000-h);g.clip()
g.beginPath()
let l=Math.floor((viewLeft+viewTop)/13)*13
for(let m=l;m<=viewRight+viewBottom;m+=13){g.moveTo(m-viewTop,viewTop);g.lineTo(m-viewBottom,viewBottom)}
ink(3,cutting?'#a945503d':marine?'#10233926':'#34405316');g.restore()
g.beginPath();for(let x=left;x<=w;x+=60){g.moveTo(x,top);g.lineTo(x,h)}
for(let y=top;y<=h;y+=60){g.moveTo(left,y);g.lineTo(w,y)}ink(cutting?2:1.35,cutting?(marine?'#fc8a8b98':'#ce52568c'):marine?'#ddf7ff4a':'#30415638')
if($('bridge').className==='on')for(let i of riverCells)if(unlocked(i))rect(X(i),Y(i),54,54,9,'#fffff84d')
}

}
// Tapping a building samples one recommended route. Normal play keeps the map clear.
const badgeTargets=[]
function locatePort(j){
 if(dead||D[j]==null||last!=null||$('pick').open||$('menu').open||$('confirmNew').open)return
 mode(false);playback(true,speed);selected=D[j];reviewAt=0;inspection=null
 let gate=gates[j],v=viewport(),a=(X(selected)+X(gate))/2,b=(Y(selected)+Y(gate))/2
 let next=Math.max(z,Math.min(2.65,base*1.45))
 camera={px:ox,py:oy,from:z/base,to:next/base,elapsed:0,
  tx:(v.w/2-v.x)/v.s-a*next,ty:(v.h*.46-v.y)/v.s-b*next}
}
function inspectBuilding(){
 if(selected==null||last!=null||drag||handle)return null
 if(inspection&&inspection.rev===revision&&inspection.cell===selected&&t<reviewAt)return inspection
 let depot=D.indexOf(selected),homeIndex=H.indexOf(selected)
 if(depot<0&&homeIndex<0)return null
 let color=depot>=0?dc[depot]:hc[homeIndex],best=null,partners=[]
 let options=depot>=0?H:D
 for(let i=0;i<options.length;i++){
  let h=depot>=0?i:homeIndex,j=depot>=0?depot:i
  if(hc[h]!==dc[j])continue
  partners.push(options[i])
  if(!connected(H[h],j))continue
  let route=path(H[h],D[j])
  if(route&&(!best||route.cost<best.route.cost))best={route,j,h}
 }
 let title=names[color]+'色'+(depot>=0?'仓库':'车库')
 let report=title+'未接通 · 请连接同色'+(depot>=0?'车库':'仓库入口')
 if(depot>=0)report=title+'未通车 · 待送 '+Q[depot]+'/'+capacity(depot)+' · 连接同色车库'
 if(best){
  let j=best.j,active=cars.filter(k=>!k.back&&k.j===j&&(k.turn==null||k.turn<parkIn(k))).length
  report=title+' · 待送 '+Q[j]+'/'+capacity(j)+' · 在途 '+active+' · 约 '+Math.ceil(best.route.cost)+' 秒'
  let k={p:best.route,j},points=[]
  for(let i=0;i<(k.p.length-1)*12;i++){k.a=i/12;let [x,y]=carPose(k);points.push([x,y])}
  best.points=points
 }
 reviewAt=t+.6
 return inspection={rev:revision,cell:selected,report,partners,best,color}
}
function drawNavigation(){
 if(last!=null||drag||handle||high||ringMode||erase||signal||panning)return
 let detail=inspectBuilding()
 if(!detail)return
 let {best,partners,color}=detail
 if(best){
  g.beginPath()
  let drawing=false
  for(let pt of best.points){
   if(Math.hypot(pt[0]-X(H[best.h]),pt[1]-Y(H[best.h]))<23)continue
   if(!drawing)g.moveTo(...pt);else g.lineTo(...pt)
   drawing=true
  }
  ink(7.5,'#fffbea');ink(4.5,C[color])
  links.forEach(([a,b],index)=>{
   let [dx,dy]=offset(a,b)
   linkNumber((X(a)+X(b))/2+dx,(Y(a)+Y(b))/2+dy,index)
  })
 }
 for(let i of [selected,...(best?[selected===D[best.j]?H[best.h]:D[best.j]]:partners)]){
  let r=D.includes(i)?42:32
  g.beginPath();g.arc(X(i),Y(i),r,0,7);ink(6,'#fffdf4');ink(3,C[color])
 }
}
function drawGuides(){
if(waitingCircle!=null){
 g.beginPath();g.arc(X(waitingCircle),Y(waitingCircle),24,0,Math.PI*2);ink(3,'#178f8b')
}
const showRing=aiming?aiming.id==='ring':ringMode
if(aiming||high||ringMode||signal)for(let i of R){
if(!aiming&&high?!drivewayFree(i):showRing?!circles.has(i)&&!roomForCircle(i):degree(i)<3)continue
if(showRing&&!circles.has(i)){
 g.beginPath();g.arc(X(i),Y(i),30,0,Math.PI*2);ink(5,'#178f8b')
}
if(circles.has(i)){g.beginPath();g.arc(X(i),Y(i),35,0,7);ink(3,'#fffce6');continue}
disk(X(i),Y(i),9,'#269795');disk(X(i),Y(i),5,'#fff9eb')}
if(aiming?.best){
 const {i,remove}=aiming.best
 g.beginPath();g.arc(X(i),Y(i),39,0,Math.PI*2);ink(10,'#fffdf1');ink(6,remove?'#cf5547':aiming.best.wait?'#cb8626':'#087976')
}
if(!aiming&&start!=null&&hover>=0&&hover!==start){
g.save();if(g.setLineDash)g.setLineDash([8,8]);g.beginPath();g.moveTo(X(start),Y(start));g.lineTo(X(hover),Y(hover));ink(7,'#d63f7599');g.restore()}
}
function offset(a,b){let l=links.find(l=>l.includes(a)&&l.includes(b));if(!l)return [0,0];return l.curve||[-(Y(l[1])-Y(l[0]))*.12,(X(l[1])-X(l[0]))*.12]}
function flyway(a,b,index){
let x=X(a),y=Y(a),u=X(b),v=Y(b),m=(x+u)/2,n=(y+v)/2,[dx,dy]=offset(a,b)
const len=Math.hypot(u-x,v-y),lo=circles.has(a)?24/len:0,hi=circles.has(b)?1-24/len:1
const at=f=>[x+(u-x)*f+4*dx*f*(1-f),y+(v-y)*f+4*dy*f*(1-f)]
const [sx,sy]=at(lo),half=(hi-lo)/2
g.beginPath();g.moveTo(sx,sy);g.quadraticCurveTo(sx+half*(u-x+4*dx*(1-2*lo)),sy+half*(v-y+4*dy*(1-2*lo)),...at(hi));ink(31,'#65334752');ink(28,marine?'#c4793c':'#ab6251');ink(23,marine?'#ffcd67':'#f69a72');ink(18,marine?'#ffe1a4':'#ffd591')
g.globalAlpha=erase||rightDrag ? .58 : .98
for(let i of [a,b])if(!circles.has(i)){disk(X(i),Y(i),10,'#35404e');disk(X(i),Y(i),6,'#fffaf6')}
m+=dx;n+=dy;disk(m,n,14,'#313744');disk(m,n,11,'#fff9ee');label(index+1,m,n+5,14,'#313744')}
function linkNumber(m,n,index){disk(m,n,14,'#fff6d9');disk(m,n,11.5,'#164459');label(index+1,m,n+5,14,'#fff4c7')}
// At a 135 degree bend a short and a diagonal reach meet. Trim both
// by 30 px and use concentric arcs. Keep the surplus reach straight.
// The bank and both lanes have identical tangent points along the route.
function tightTurn(a,b,c,t,lane){
 let dx=X(b)-X(a),dy=Y(b)-Y(a),ex=X(c)-X(b),ey=Y(c)-Y(b)
 let m=Math.hypot(dx,dy),n=Math.hypot(ex,ey),sign=Math.sign(dx*ey-dy*ex)
 let radius=30*(Math.SQRT2-1),arc=radius*Math.PI*.75
 let q=t*(m/2+n/2-60+arc)-(m/2-30)
 let theta=Math.atan2(dy,dx),angle=theta+sign*Math.max(0,Math.min(q,arc))/radius
 let cx=X(b)-30*dx/m-sign*radius*dy/m,cy=Y(b)-30*dy/m+sign*radius*dx/m
 let radial=sign*radius-lane,along=q<0?q:Math.max(0,q-arc)
 return [cx+radial*Math.sin(angle)+along*Math.cos(angle),
         cy-radial*Math.cos(angle)+along*Math.sin(angle),angle,1]
}
// The remaining bends use a rational quadratic fillet.
function corner(a,b,c,t){
let dx=X(b)-X(a),dy=Y(b)-Y(a),ux=X(c)-X(b),uy=Y(c)-Y(b)
if(dx*ux+dy*uy<0)return tightTurn(a,b,c,t,0).slice(0,2)
let w=Math.sqrt(Math.max(.12,(1+(dx*ux+dy*uy)/(Math.hypot(dx,dy)*Math.hypot(ux,uy)))/2))
let l=(1-t)**2,r=t*t,den=2*(l+2*w*t*(1-t)+r)
return [X(b)+(ux*r-dx*l)/den,Y(b)+(uy*r-dy*l)/den]}
// Allow the inside car’s front corner to sweep past the outer lane on a 135-degree turn.
const laneOffset=7.1,tightClearance=.55
function routeTable(points){
 let marks=[0]
 for(let i=1;i<points.length;i++)marks.push(marks[i-1]+Math.max(.02,Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])))
 return {points,marks,length:marks[marks.length-1]}
}
// Rotate this one-way loop with the gate. +x points into the lot, +y is
// the driver's right. Moving the roof must never swap the traffic lanes.
function parkingSpace(bay){return [25-18*bay,1,-.98]}
function parkingRoute(bay,entry,out){
 const [x,y,angle]=parkingSpace(bay)
 const c=Math.cos(angle),s=Math.sin(angle),points=[]
 function curve(a,b,d,e){
  for(let i=points.length?1:0;i<=32;i++){
   const t=i/32,u=1-t
   const pos=k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*d[k]+t*t*t*e[k]
   const dir=k=>u*u*(b[k]-a[k])+2*u*t*(d[k]-b[k])+t*t*(e[k]-d[k])
   points.push([pos(0),pos(1),Math.atan2(dir(1),dir(0))])
  }
 }
 if(!out){
  // A single approach arc, aligned with the stripe for the last few units.
  const lead=Math.min(4,(x-entry)*.13),run=x-entry
  const aim=bay===2?Math.min(14,run*.51):Math.min(23,run*.55)
  curve([entry,laneOffset],[entry+run*.48,laneOffset],
   [x-aim*c,y-aim*s],[x-lead*c,y-lead*s])
  curve([x-lead*c,y-lead*s],[x-lead*c*.66,y-lead*s*.66],
   [x-lead*c*.33,y-lead*s*.33],[x,y])
 }else{
  // Turn once and use the entire remaining aisle to merge into the exit lane.
  const aisle=bay===2?-14:-17,bend=x-(bay===2?4:6)
  curve([x,y],[x+9*c,y+9*s],[x+4,aisle],[bend,aisle])
  const run=bend+30
  curve([bend,aisle],[bend-run*.36,aisle],[-30+run*.34,-laneOffset],[-30,-laneOffset])
 }
 return routeTable(points)
}
const parkingRoutes=[0,1,2].map(bay=>[
 parkingRoute(bay,-49,false),parkingRoute(bay,-30,false),parkingRoute(bay,0,true)
])
function yardRoute(bay,entry,out=false){
 return parkingRoutes[bay??0][out?2:entry===-49?0:1]
}
function sampleParking(route,u){
 let {points,marks,length}=route,d=Math.max(0,Math.min(1,u))*length
 let i=1
 while(i<marks.length-1&&marks[i]<d)i++
 let a=points[i-1],b=points[i],f=(d-marks[i-1])/(marks[i]-marks[i-1])
 let angle=Math.atan2(Math.sin(b[2]-a[2]),Math.cos(b[2]-a[2]))
 return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+angle*f]
}
function yardPose(sec,bay,entry=-30,legacy=false,vertical=false){
 if(legacy)return legacyYardPose(sec,bay,entry,vertical)
 if(sec<PARK_IN)return sampleParking(yardRoute(bay,entry),sec/PARK_IN)
 if(sec<=PARK_READY)return parkingSpace(bay)
 return sampleParking(yardRoute(bay,entry,true),(sec-PARK_READY)/(PARK_END-PARK_READY))
}
function yardAdvance(k,dt){
 if(k.turn>=PARK_IN&&k.turn<PARK_READY)return cars.some(o=>o!==k&&o.j===k.j&&!o.back&&o.bay==null)?dt*1.25:dt
 let out=k.turn>=PARK_READY,route=yardRoute(k.bay,berthEntry(k.p),out)
 return dt*42/Math.max(1,route.length)
}
function legacyYardPose(sec,bay,entry=-30,vertical=false){
 const spread=17,y=bay===1?spread:-spread
 if(sec<.55){
  let u=sec/.55,v=u*u*(3-2*u)
  let dx=-27-entry,dy=y-laneOffset
  return [entry+dx*u,laneOffset+dy*v,Math.atan2(dy*6*u*(1-u),dx)]
 }
 if(sec<=2.15)return [-27,y,0]
 let u=Math.min(1,(sec-2.15)/.87),a=Math.PI*u
 let dy=(-laneOffset-y)/2
  const forward=vertical?11:10
 return [-27+forward*Math.sin(a),y+dy*(1-Math.cos(a)),Math.atan2(dy*Math.sin(a),forward*Math.cos(a))]
}
// A long overpass can approach a road at any angle. Round its landing
// in world units, so the two directions follow opposite sides of the
// same bend even when one leg is many cells longer than the other.
function landingTurn(l,h,r,progress){
 let ax=X(l)-X(h),ay=Y(l)-Y(h),bx=X(r)-X(h),by=Y(r)-Y(h)
 let lenA=Math.hypot(ax,ay),lenB=Math.hypot(bx,by),trim=27
 let along=progress*(progress<0?lenA:lenB)
 if(Math.abs(along)>trim)return
 let u=trim/lenA,v=trim/lenB,a=offset(h,l),b=offset(h,r)
 ax=u*(ax+4*(1-u)*a[0]);ay=u*(ay+4*(1-u)*a[1])
 bx=v*(bx+4*(1-v)*b[0]);by=v*(by+4*(1-v)*b[1])
 let cosine=(ax*bx+ay*by)/(Math.hypot(ax,ay)*Math.hypot(bx,by))
 let w=Math.sqrt(Math.max(.10,(1-cosine)*.5)),f=(along/trim+1)*.5,s=1-f
 let den=s*s+2*w*s*f+f*f,c=f*(s+w*f),d=s*(f+w*s)
 let angle=Math.atan2(c*by-d*ay,c*bx-d*ax)
 return [X(h)+(s*s*ax+f*f*bx)/den-laneOffset*Math.sin(angle),
         Y(h)+(s*s*ay+f*f*by)/den+laneOffset*Math.cos(angle),angle,1]
}
const garageDepth=17,garageLane=5.5
function berthEntry(p){
 const d=p[p.length-1],gate=p[p.length-2]
 return p.length>2&&p[p.length-3]===2*gate-d&&!express(p[p.length-3],gate)?-49:-30
}
function carPose({p,a,j,h:homeCell,turn,bay,legacyYard:oldYard}){
if(turn!=null){
let [px,py,dir]=yardPose(turn,bay,berthEntry(p),legacyYard({j,legacyYard:oldYard}),verticalLot(j)),q=heading(j),x=px
return [X(D[j])+x*Math.cos(q)-py*Math.sin(q),Y(D[j])+x*Math.sin(q)+py*Math.cos(q),dir+q,1]}
let i=Math.floor(a),u=p[i],v=p[i+1],b=a-i
let center=Math.round(a)
if(center>0&&center<p.length-1&&!circles.has(p[center])){
 let h=p[center],l=p[center-1],r=p[center+1]
 if(express(l,h)||express(h,r)){
  let pose=landingTurn(l,h,r,a-center)
  if(pose)return pose
 }else if((X(h)-X(l))*(X(r)-X(h))+(Y(h)-Y(l))*(Y(r)-Y(h))<0)
  return tightTurn(l,h,r,a-center+.5,laneOffset+tightClearance)
}
if(center>0&&center<p.length-1&&circles.has(p[center])){
let h=p[center],l=p[center-1],r=p[center+1]
 // A motorway has a long curved span. Only its final 40 units join the orbit.
 if(!express(u,v)||Math.abs(a-center)*Math.hypot(X(v)-X(u),Y(v)-Y(u))<=40){
 function arm(v){
  let dx=X(v)-X(h),dy=Y(v)-Y(h),len=Math.hypot(dx,dy)
  if(!express(h,v))return [Math.atan2(dy,dx),len/2,.5]
  const f=40/len,[ox,oy]=offset(h,v)
  const x=f*(dx+4*(1-f)*ox),y=f*(dy+4*(1-f)*oy)
  return [Math.atan2(y,x),Math.hypot(x,y),f]
 }
 const left=arm(l),right=arm(r)
let ang=left[0],sweep=(ang-right[0]+Math.PI*2)%(Math.PI*2)
let delta=Math.min(.68,sweep*.47)
function orbit(t){
 let start=ang-delta,end=ang-sweep+delta
 let pt=(q,d)=>[Math.cos(q)*d,Math.sin(q)*d]
 const join=.235
 if(t>=join&&t<=1-join)return pt(start+(end-start)*(t-join)/(1-join*2),roundaboutRadius)
 let entering=t<join,q=entering?ang:right[0]
 let w=(entering?t:1-t)/join,k=1-w,sign=entering?-1:1
 let distance=(entering?left:right)[1]
 let e=entering?start:end
 let A=pt(q,distance),lane=pt(q+Math.PI/2,sign*laneOffset),E=pt(e,roundaboutRadius)
 let approach=pt(q,Math.min(9,(distance-roundaboutRadius)*.59))
 let tangent=pt(e+Math.PI/2,sign*Math.min(5,Math.max(2.3,(sweep-2*delta)*6)))
 return A.map((x,i)=>(x+lane[i])*(k*k*k+3*k*k*w)-3*k*k*w*approach[i]+E[i]*(w*w*w+3*k*w*w)-3*k*w*w*tangent[i])}
let f=.5+.5*(a-center)/(a<center?left:right)[2],[px,py]=orbit(f),[ax,ay]=orbit(Math.min(1,f+.001)),[bx0,by0]=orbit(Math.max(0,f-.001))
return [X(h)+px,Y(h)+py,Math.atan2(ay-by0,ax-bx0),1]}}
// On a straight approach, begin steering into the berth at the lot edge.
if(p[p.length-1]===D[j]&&a>=p.length-2&&berthEntry(p)===-49){
 let q=heading(j),px=-60+11*(a-p.length+2)
 return [X(D[j])+px*Math.cos(q)-laneOffset*Math.sin(q),Y(D[j])+px*Math.sin(q)+laneOffset*Math.cos(q),q,1]
}
function pos(d){
let z=Math.max(0,Math.min(p.length-1.00001,d)),m=Math.floor(z),f=z-m
if(express(p[m],p[m+1])){
 let o=offset(p[m],p[m+1]),bend=4*f*(1-f)
 return [X(p[m])*(1-f)+X(p[m+1])*f+bend*o[0],Y(p[m])*(1-f)+Y(p[m+1])*f+bend*o[1]]
}
let k=f<.5?m:m+1
if(k>0&&k<p.length-1&&!express(p[k-1],p[k])&&!express(p[k],p[k+1]))return corner(p[k-1],p[k],p[k+1],z-k+.5)
return [X(p[m])*(1-f)+X(p[m+1])*f,Y(p[m])*(1-f)+Y(p[m+1])*f]}
let [x,y]=pos(a),[xx,yy]=pos(a+.002)
let [bx,by]=pos(a-.002)
let angle=Math.atan2(yy-by,xx-bx)
// Ease into extra corner clearance on either side of a tight turn.
let lane=laneOffset
if(b>.25&&b<.75){
 const q=b<.5?i+1:i
 if(q>0&&q<p.length-1){
  const l=p[q-1],h=p[q],r=p[q+1]
  if((X(h)-X(l))*(X(r)-X(h))+(Y(h)-Y(l))*(Y(r)-Y(h))<0&&!circles.has(h)&&!express(l,h)&&!express(h,r))
   lane+=tightClearance*(1-4*Math.abs(b-.5))
 }
}
// Keep the car at the garage, easing onto the normal lane before
// the first bend. Returning cars use the other side of the same opening.
let outbound=p[0]===homeCell,fromHome=outbound?a:p.length-1-a
if(homeCell!=null&&fromHome<.5){
 let blend=(1-2*fromHome)**2,offset=(outbound?1:-1)*garageDepth*blend
 lane+=(garageLane-lane)*blend
 let cs=Math.cos(angle),sn=Math.sin(angle)
 return [x+offset*cs-lane*sn,y+offset*sn+lane*cs,angle,1-.2*blend]
}
let approach=Math.max(0,1-2*(D[j]===p[0]?a:p.length-1-a)),q=heading(j)
let shift=D[j]===p[0]?27:30
return [x-lane*Math.sin(angle)-shift*approach*Math.cos(q),y+lane*Math.cos(angle)-shift*approach*Math.sin(q),angle,1]}
// Test the same oriented footprint used by the renderer, including scaled yard cars.
function footprint(k){
let [x,y,a,size]=carPose(k)
// The elevated span crosses surface traffic. Keep both ramp ends at grade.
let deck=null
if(links.length&&k.turn==null){
 const i=Math.floor(k.a),u=k.p[i],v=k.p[i+1],f=k.a-i
 if(v!=null&&express(u,v)&&Math.min(f,1-f)*Math.hypot(X(v)-X(u),Y(v)-Y(u))>(circles.has(f<.5?u:v)?40:27))
  deck=edge(u,v)
}
return {x,y,deck,c:Math.cos(a),s:Math.sin(a),l:9.65*size,w:5.55*size}}
function overlap(a,b){
let x=b.x-a.x,y=b.y-a.y
if(x*x+y*y>500||(a.deck??null)!==(b.deck??null))return false
let dot=Math.abs(a.c*b.c+a.s*b.s),cross=Math.abs(a.s*b.c-a.c*b.s)
return Math.abs(x*a.c+y*a.s)<a.l+b.l*dot+b.w*cross&&
 Math.abs(y*a.c-x*a.s)<a.w+b.w*dot+b.l*cross&&
 Math.abs(x*b.c+y*b.s)<b.l+a.l*dot+a.w*cross&&
 Math.abs(y*b.c-x*b.s)<b.w+a.w*dot+a.l*cross}
// Recheck all cars as one transaction when the player changes geometry.
function safeLayout(){
let poses=cars.map(footprint)
for(let i=1;i<poses.length;i++)for(let j=0;j<i;j++)if(overlap(poses[i],poses[j]))return false
for(let i=0;i<poses.length;i++)cars[i].pose=poses[i]
return true}
// The island fits inside one tile plus the shoulders of its connected arms.
function roomForCircle(i){
 if(!R.has(i)||wet(i)||pending.has(i)||gates.includes(i)||!circleJunction(i)||near(i).length!==8)return false
 if(links.some(([a,b])=>a!==i&&b!==i&&(gap2(a,i)<=2||gap2(b,i)<=2)))return false
 for(let v of near(i)){
  if(!unlocked(v)||wet(v)||(H.includes(v)&&(gap2(i,v)===1||!outlet(v)))||D.includes(v)||gates.includes(v)||wingReserved(v)||
     circles.has(v)||lights.has(v)||pending.has(v))return false
  if(R.has(v)&&!roads.has(edge(i,v))){
   // A connected bend at the far corner stays clear of the island.
   if(gap2(i,v)!==2||degree(v)===0)return false
  }
  // A diagonal shortcut across two shoulders would cut into the circle.
  if(gap2(i,v)===1&&near(i).some(w=>gap2(i,w)===1&&gap2(v,w)===2&&roads.has(edge(v,w))))return false
 }
 return true
}
function setCircle(i,enable){
if(circles.has(i)===enable)return true
if(enable&&(!roomForCircle(i)||cars.filter(k=>inRoundabout(k,i)).length>1))return false
if(enable)circles.add(i);else circles.delete(i)
if(safeLayout()){
 locks.delete(i)
 for(let k of cars)if(k.admission===i)delete k.admission
 return true
}
if(enable)circles.delete(i);else circles.add(i)
return false}
function clearToMove(k){
let pose=footprint(k)
for(let other of cars)if(other!==k&&overlap(pose,other.pose))return false
k.pose=pose;return true}
// Round the road shoulders as they enter a roundabout.
function roundaboutEntry(route,i,v){
 let dx=X(v)-X(i),dy=Y(v)-Y(i),d=Math.hypot(dx,dy),u=dx/d,w=dy/d
 // Both shoulders leave the straight reach tangentially, then meet the circular bank.
 let r=16.5,reach=37,bend=(reach*reach-r*r)/(2*r)
 let along=r*reach/(r+bend),across=r*bend/(r+bend),control=r*r/along
 for(let side of [-1,1]){
  route.moveTo(X(i)+u*reach,Y(i)+w*reach)
  route.quadraticCurveTo(X(i)+u*control,Y(i)+w*control,X(i)+along*u-side*across*w,Y(i)+along*w+side*across*u)
 }
}
const roundaboutRadius=24
function trafficIsland(i){
 let x=X(i),y=Y(i)
 disk(x,y,15,border());disk(x,y,12,marine?'#85c9ae':'#a8ce77')
 disk(x+1,y+1,6,'#30735a');disk(x-1,y-1,5,'#66b36f')
}
function bridgeLanding(i,v,deck,lightsAtBank){
 let x=(X(i)+X(v))/2,y=(Y(i)+Y(v))/2
 let dx=X(v)-X(i),dy=Y(v)-Y(i),d=Math.hypot(dx,dy)
 let arms=R.has(v)?near(v).filter(w=>roads.has(edge(v,w))):[]
 let other=arms.length===2?arms.find(w=>w!==i):null
 let length=other!=null?12:arms.length===1?9:0
 if(length){
  deck.moveTo(x,y)
  let lastX=x,lastY=y
  if(other!=null){
   for(let k=1;k<=4;k++){
    let p=corner(i,v,other,k/20)
    lastX=x;lastY=y;[x,y]=p;deck.lineTo(x,y)
   }
  }else{
   x+=dx*length/d;y+=dy*length/d;deck.lineTo(x,y)
  }
  dx=x-lastX;dy=y-lastY;d=Math.hypot(dx,dy)
 }
 if(!arms.length||arms.length>=3||gates.includes(v)||circles.has(v))return
 for(let sign of [-1,1]){
  let a=x-sign*dy/d*18.6-dx/d*2.6,b=y+sign*dx/d*18.6-dy/d*2.6
  if(lightsAtBank.every(([u,w])=>(u-a)**2+(w-b)**2>64))lightsAtBank.push([a,b,sign])
 }
}
// The centreline is independent of pan, DPI, draw order and bank colours.
// Retain one 20-point fillet per occupied bend. An edited arm replaces it.
const bendsByCell=new Array(maxCells)
function appendBend(path,a,i,b){
 let arc=bendsByCell[i]
 if(!arc||arc.a!==a||arc.b!==b){
  let points=new Float64Array(40)
  for(let k=0;k<20;k++){
   let p=corner(a,i,b,(k+1)/20)
   points[2*k]=p[0];points[2*k+1]=p[1]
  }
  arc=bendsByCell[i]={a,b,points}
 }
 for(let k=0;k<40;k+=2)path.lineTo(arc.points[k],arc.points[k+1])
}
const retracting=new Map(),retiringLinks=new Map()
function retreatLink(link,curve=link.curve){
 const [a,b]=link,dx=X(b)-X(a),dy=Y(b)-Y(a)
 retiringLinks.set(edge(a,b),{a,b,dx,dy,curve:curve||[-dy*.12,dx*.12],at:Date.now()})
}
// Trim the quadratic on its own curve so its ends slide towards the route badge.
function paintRetiringLinks(now){
 for(const [id,{a,b,dx,dy,curve:[cx,cy],at}] of retiringLinks){
  let u=Math.max(0,(now-at)/290)
  if(u>=1||express(a,b)){retiringLinks.delete(id);continue}
  let k=u*u*(3-2*u),p=.5*k,q=1-p,h=4*p*q
  let x=X(a),y=Y(a)
  g.globalAlpha=(1-k)*(erase||rightDrag ? .56 : .9)
  g.beginPath();g.moveTo(x+p*dx+h*cx,y+p*dy+h*cy)
  g.quadraticCurveTo(x+dx/2+(2-h)*cx,y+dy/2+(2-h)*cy,x+q*dx+h*cx,y+q*dy+h*cy)
  ink(27-16*k,marine?'#c4793c':'#ab6251');ink(21-15*k,marine?'#ffe1a4':'#ffd591')
 }
 g.globalAlpha=1
}
let pointer=null,cutClock=0
function retreat(i,arms,delay=0){
 paving.delete(i)
 const now=Date.now()
 // Keep a short travelling wave even when several cells arrive in one touch event.
 const at=delay ? now+delay : Math.max(now,Math.min(now+105,cutClock))
 cutClock=at+23
 retracting.set(i,{at,arms})
}
// Only transient cells leave the cached map. Draw each bend along the
// same centreline as the permanent road and stop redrawing once settled.
function paintRoadEdits(){
 if(!paving.size&&!retracting.size&&!retiringLinks.size)return
 let now=Date.now(),busy=false
 g.save();g.lineCap=g.lineJoin='round'
 if(retiringLinks.size)paintRetiringLinks(now)
 for(let [i,{at,arms}] of retracting){
  let u=Math.max(0,(now-at)/255)
  if(u>=1||R.has(i)){retracting.delete(i);continue}
  const k=u*u*(3-2*u),x=X(i),y=Y(i)
  // Open the cut in the middle, keeping both ends anchored to their neighbours.
  g.beginPath()
  if(!arms.length){g.moveTo(x,y);g.lineTo(x+.01,y)}
  for(let side=0;side<arms.length;side++){
   let v=arms[side],dx=X(v)-x,dy=Y(v)-y
   let end=R.has(v)&&degree(v)<=1 ? 1 : .5
   let start=k*end
   if(arms.length===2&&start<.5){
    let a=arms[1-side]
    g.moveTo(...corner(a,i,v,.5+start))
    for(let j=1;j<=6;j++)g.lineTo(...corner(a,i,v,.5+start+(.5-start)*j/6))
   }else g.moveTo(x+dx*start,y+dy*start)
   g.lineTo(x+dx*end,y+dy*end)
  }
  g.globalAlpha=1-k
  ink(34-14*k,'#c8d7d8');ink(28-14*k,'#dbe6e6')
 }
 if(paving.size){
  g.globalAlpha=1
  let trace=new Trace()
  for(let [i,{at,prev}] of paving){
   if(!R.has(i)){paving.delete(i);continue}
   let u=Math.min(1,Math.max(0,(now-at)/155)),k=1-(1-u)**3
   if(u<1)busy=true
   let vs=near(i).filter(v=>roads.has(edge(i,v)))
   if(vs[1]===prev)vs.reverse()
   let x=X(i),y=Y(i)
   if(!vs.length){disk(x,y,17*k,border());disk(x,y,14*k,road());continue}
   if(vs.length===2){
    let [a,b]=vs
    trace.moveTo((x+X(a))/2,(y+Y(a))/2)
    for(let j=1;j<=12;j++)trace.lineTo(...corner(a,i,b,k*j/12))
   }else for(let v of vs){
    let dx=(X(v)-x)/2,dy=(Y(v)-y)/2
    if(v===prev){trace.moveTo(x+dx,y+dy);trace.lineTo(x+dx*(1-k),y+dy*(1-k))}
    else{trace.moveTo(x,y);trace.lineTo(x+dx*k,y+dy*k)}
   }
  }
  g.strokeStyle=border();g.lineWidth=34;trace.draw(g,false)
  // Carry the fill across the cached end cap without extending its outline.
  for(let [i,{prev}] of paving){
   if(prev==null||paving.has(prev)||!roads.has(edge(i,prev)))continue
   let dx=X(prev)-X(i),dy=Y(prev)-Y(i),f=5/Math.hypot(dx,dy)
   let x=X(i)+dx/2,y=Y(i)+dy/2
   trace.moveTo(x,y);trace.lineTo(x+dx*f,y+dy*f)
  }
  g.strokeStyle=road();g.lineWidth=28;trace.draw(g,false)
  if(!busy){paving.clear();mapRevision++;c.interaction++}
 }
 g.restore()
}
function drawCursor(){
 let [x,y]=pointer,cut=erase||rightDrag
 if(cut){
  disk(x,y,17,'#ffffff58')
  return
 }
 let dx=x-X(last),dy=y-Y(last),d=Math.hypot(dx,dy)
 let valid=d<40||hover===last
 g.save();g.lineCap='round'
 if(d>1&&d<62&&(!H.includes(last)||last===dragOrigin)&&!D.includes(last)){
  g.beginPath();g.moveTo(X(last),Y(last));g.lineTo(x,y)
  ink(32,'#24394e40');ink(26,valid?'#ffffffa6':'#f47c7499')
 }
 let tone=!valid?'#b83947':'#173c4d'
 disk(x,y,19,'#fffdf26b')
 g.beginPath()
 for(let j=0;j<7;j++){
  let a=j*Math.PI*2/7
  g.moveTo(x+19*Math.cos(a),y+19*Math.sin(a));g.arc(x,y,19,a,a+.48)
 }
 ink(6,'#fffdf2c0');ink(3.6,tone)

 g.restore()
}
function streets(){
let route=new Trace(),deck=new Trace(),retiring=pending.size?new Trace():null,joints=[],lightsAtBank=[],crossing=false
function reach(path,i,vs){
 let x=X(i),y=Y(i)
 if(!vs.length){path.moveTo(x,y);path.lineTo(x+.01,y)}
 if(vs.length===2){
  let [a,b]=vs;path.moveTo((x+X(a))/2,(y+Y(a))/2)
  appendBend(path,a,i,b)
 }else for(let v of vs){path.moveTo(x,y);path.lineTo((x+X(v))/2,(y+Y(v))/2)}
}
for(let i of R){
 let vs=near(i).filter(v=>roads.has(edge(i,v)))
 if(!paving.has(i)&&(!wet(i)||vs.length))reach(route,i,vs)
 if(pending.has(i))reach(retiring,i,vs)
 if(wet(i)&&vs.length&&!paving.has(i)){
  crossing=true;reach(deck,i,vs)
  if(vs.length!==2)joints.push(i)
  for(let v of vs)if(!wet(v))bridgeLanding(i,v,deck,lightsAtBank)
 }
 for(let v of vs)if(!R.has(v)){route.moveTo(X(v),Y(v));route.lineTo((X(i)+X(v))/2,(Y(i)+Y(v))/2)}
}
// Round the inside of each branch at T and cross intersections.
for(let i of R){
let arms=near(i).filter(v=>roads.has(edge(i,v)))
if(circles.has(i)){for(let v of arms)roundaboutEntry(route,i,v);continue}
if(arms.length<3)continue
for(let a of arms)for(let b of arms)if(a<b){
let ax=X(a)-X(i),ay=Y(a)-Y(i),bx=X(b)-X(i),by=Y(b)-Y(i)
if(ax*bx+ay*by!==0)continue
let x=X(i),y=Y(i),r=26/Math.hypot(ax,ay)
route.moveTo(x+ax*r,y+ay*r);route.quadraticCurveTo(x,y,x+bx*r,y+by*r)
}}
// Draw the road across bridge joints so junctions stay open.
function pavement(w,f){
 g.lineWidth=w;g.strokeStyle=f;route.draw(g,false)
 for(let i of circles)disk(X(i),Y(i),16.5+w/2,f)
}
// Paint both outlines before either surface. The curved approach itself
// cuts the opening, including when the bend begins inside the lot.
for(let i of H)if(outlet(i)==null)rect(X(i)+22,Y(i),29,24,12,border())
pavement(34,border())
if(crossing){
 g.save();g.lineCap='butt';g.lineJoin='round'
 for(let [w,f] of [[39,marine?'#223f50':'#588a92'],[35,marine?'#a6bdc8':'#d2e2df']]){
  g.lineWidth=w;g.strokeStyle=f;deck.draw(g,false)
  for(let i of joints)disk(X(i),Y(i),w/2,f)
 }
 g.restore()
 // Low-profile abutments, aligned to the actual curved approach.
 for(let [x,y] of lightsAtBank)disk(x,y,2.2,marine?'#b4cbd3':'#588a92')
}
pavement(28,road())
for(let j=0;j<n;j++){lotPavement(j,false);lotPavement(j,true)}
for(let i of H)if(outlet(i)==null)rect(X(i)+22,Y(i),25,18,9,road())
// Mark occupied routes on the cached layer, below vehicles and signals.
if(retiring){
 g.save()
 g.lineCap='round'
 g.lineWidth=34;g.strokeStyle=marine&&!cuttingRoad()?'#627988':'#c4d2d3';retiring.draw(g,false)
 g.lineWidth=28;g.strokeStyle=marine&&!cuttingRoad()?'#738995':'#d6e1e2';retiring.draw(g,false)
 g.restore()
}


}
let mapKey='',mapRevision=0
function staticMap(){
terrain()
streets()
for(let j=0;j<n;j++)warehouseShadow(j)
for(let i of H)castShadow(X(i),Y(i),30,29,4,13,marine?'#21324442':'#4d435631')


g.save();g.globalAlpha=erase||rightDrag ? .18 : handle||high ? .91 : last!=null ? .29 : .79
links.forEach(([a,b],i)=>{g.save();flyway(a,b,i);g.restore()});g.restore()
for(let i of circles)trafficIsland(i)

for(let j=0;j<H.length;j++)building(H[j],C[hc[j]],false)
for(let j=0;j<n;j++)building(D[j],C[dc[j]],true)
}
function renderMap(s,d,mx,my){
let layer=c.layer
if(!layer||drag||handle||camera||clearing.size){mapKey='';staticMap();return}
let key=[revision,mapRevision,c.width,c.height,c.epoch,s,d,mx,my,z,ox,oy,marine,stop,high,erase,rightDrag,signal,ringMode,last!=null,$('bridge').className,n,H.length,large.size,links.length,...circles].join(':')
if(key!==mapKey){
let screen=g
try{
g=layer.ctx
g.setTransform(d*s,0,0,d*s,d*mx,d*my);g.save();g.translate(ox,oy);g.scale(z,z);g.lineCap=g.lineJoin='round'
staticMap();g.restore();mapKey=key
}finally{g=screen}
}
g.save();g.setTransform(1,0,0,1,0,0)
try{g.drawImage(layer.canvas,0,0)}catch(err){c.layer=null}
g.restore()
if(!c.layer)staticMap()
}
// Time is the simulation clock, so pausing also freezes the order animation.
const pinBirth=new Float64Array(maxCells).fill(-Infinity),pickups=[]
// Clockwise from twelve o'clock. Rendering and pickup share the same anchors.
const pinRing=Array.from({length:8},(_,m)=>[13*Math.sin(m*Math.PI/4),-13*Math.cos(m*Math.PI/4)])
function orderX(j,m){return large.has(j)?pinRing[m][0]:(m%3-1)*10.5}
function orderY(j,m){return (large.has(j)?pinRing[m][1]:(Math.floor(m/3)-.5)*12)-1}
function collectPin(k){
 const j=k.j,m=Math.min(Q[j],capacity(j))-1
 if(m<0)return
 const [rx,ry]=lotRoof(j),scale=roofScale(j)
 pickups.push({at:t,x:rx+orderX(j,m)*scale,y:ry+orderY(j,m)*scale,
  tx:k.pose.x,ty:k.pose.y,scale})
 pinBirth[j]=-Infinity
}
function drawPin(x,y,waiting){
 if(!stampSprite(6,waiting?1:0,x,y))paintOrderPin(x,y,waiting)
}
function drawNewPin(x,y,waiting,age){
 const u=Math.min(1,age/.46),ease=1-(1-u)**3
 const scale=.18+.82*ease+.34*Math.sin(Math.PI*u)*(1-u)
 g.save();g.translate(x,y-6*(1-ease))
 g.globalAlpha=1-u
 g.beginPath();g.arc(0,0,4+6*ease,0,Math.PI*2);ink(1.35,'#fff8ce')
 g.globalAlpha=Math.min(1,u*6);g.scale(scale,scale);drawPin(0,0,waiting);g.restore()
}
function drawPickups(){
 for(let i=pickups.length-1;i>=0;i--){
  const p=pickups[i],age=t-p.at
  if(age>=.72){pickups.splice(i,1);continue}
  g.save()
  if(age<.4){
   const u=age/.4,v=u*u*(3-2*u),k=p.scale*(1+.38*Math.sin(Math.PI*u)-.7*v)
   g.translate(p.x+(p.tx-p.x)*v,p.y+(p.ty-p.y)*v-18*4*u*(1-u))
   g.scale(k,k);drawPin(0,0,false)
  }else{
   const u=(age-.4)/.32
   g.translate(p.tx,p.ty);g.globalAlpha=1-u*u
   g.beginPath();g.arc(0,0,6+11*u,0,Math.PI*2);ink(2,'#fffbdc')
   disk(0,-9-10*u,6.6,'#087966')
   const y=-9-10*u
   g.beginPath();g.moveTo(-3,y);g.lineTo(-.7,y+2.4);g.lineTo(3.5,y-2.4);ink(1.8,'#fffef5')
  }
  g.restore()
 }
}
const booked=new Uint16Array(maxCells),onRoad=new Set(),restoreHomes=new Set()
function draw(){
let {w,h,s,x:mx,y:my}=viewport(),d=Math.min(2,c.dpr||1)
if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
g.setTransform(d*s,0,0,d*s,d*mx,d*my);g.save();g.translate(ox,oy);g.scale(z,z);g.lineCap=g.lineJoin="round"
viewLeft=(-mx/s-ox)/z-45;viewRight=((w-mx)/s-ox)/z+45
viewTop=(-my/s-oy)/z-45;viewBottom=((h-my)/s-oy)/z+45
prepareGroves()
renderMap(s,d,mx,my)
prepareSprites()
riverGlints()
restoreHomes.clear()
const animatedRoad=paving.size||retracting.size||retiringLinks.size
paintRoadEdits()
for(let k of cars){
let h=k.h,v=k.p[k.back?k.p.length-2:1]
if(v==null||roads.has(edge(h,v)))continue
restoreHomes.add(h)
if(H.includes(v))restoreHomes.add(v)
g.beginPath();g.moveTo(X(h),Y(h));g.lineTo(X(v),Y(v));ink(28,road())}
booked.fill(0,0,n);onRoad.clear()
for(let k of cars){
 onRoad.add(k.h)
 if(!k.back&&(k.turn==null||k.turn<parkIn(k)))booked[k.j]++
}
for(let j=0;j<n;j++){
if((!Q[j]&&!large.has(j))||!visible(...lotRoof(j)))continue
g.save();g.translate(...lotRoof(j));g.scale(roofScale(j),roofScale(j))
if(large.has(j))upgradePulse(j)
let reserved=booked[j]
for(let m=0;m<Math.min(Q[j],capacity(j));m++){
let x=orderX(j,m),y=orderY(j,m)
let waiting=m<Q[j]-reserved
if(m===Q[j]-1&&t-pinBirth[j]<.46)drawNewPin(x,y,waiting,t-pinBirth[j])
else drawPin(x,y,waiting)}
g.restore()}
drawGuides()
if(start!==null)rect(X(start),Y(start),22,22,11,'#ffb54b')
drawNavigation()


if(pointer&&hover>=0&&!drag&&!handle&&last!=null)drawCursor()
// Road transitions and temporary return spurs belong behind the garage.
if(animatedRoad||last!=null||restoreHomes.size)for(let j=0;j<H.length;j++){
 const h=H[j]
 if((animatedRoad||last!=null||restoreHomes.has(h))&&visible(X(h),Y(h)))building(h,C[hc[j]],false)
}
for(let i of lights)drawLights(i)
g.save()
if(cuttingRoad())g.globalAlpha=.49
parkedCars(onRoad);for(let k of cars)vehicle(k)
g.restore()
drawPickups()
badgeTargets.length=0
let badgeScale=Math.min(1.75,Math.max(1,.84/(s*z)))
for(let j=0;j<n;j++){
let x=X(D[j]),y=Y(D[j]),v=gates[j]===D[j]-cols?y+39:gates[j]===D[j]+cols?y-39:y-32
if(alarm[j]>0){
 // Keep the cargo and the lot visible. The small timer is also a touch target.
 let q=heading(j),[rx,ry]=lotRoof(j)
 let scale=Math.max(.65,Math.min(2.1,.68/(s*z)))
 let offset=21+scale*15,vertical=Math.abs(Math.sin(q))>.5
 let bx=rx,by=ry
 if(vertical)bx+=mx+(rx*z+ox)*s+offset*s*z<w-62?offset:-offset
 else by+=my+(ry*z+oy)*s-offset*s*z>62?-offset:offset
 let grace=alarm[j]>=15,color=grace?'#087976':alarm[j]>10?'#b72334':'#d63e32'
 g.save();g.translate(bx,by);g.scale(scale,scale)
 disk(0,0,19.5,'#fff9e9');disk(0,0,17.5,color)
 g.beginPath();g.arc(0,0,15,-Math.PI/2,-Math.PI/2+Math.PI*2*(grace?(17-alarm[j])/2:1-alarm[j]/15));ink(2.6,'#ffdd84')
 label(grace?'+'+Math.ceil(17-alarm[j]):Math.ceil(15-alarm[j]),0,6,17,'#ffffff');g.restore()
 badgeTargets.push({x:bx,y:by,radius:21*scale,j})
}else if(stop){
g.save();g.translate(x,v);g.scale(badgeScale,badgeScale)
rect(0,0,38,18,9,'#263345');label(Q[j]+'/'+capacity(j),0,4,12,'white');g.restore()}}
g.restore()
let day='第'+(1+Math.floor(t/56))+'周  周'+'一二三四五六日'[Math.floor(t/8)%7]
if($('time').textContent!==day)$('time').textContent=day
if($('pts').textContent!==String(score))$('pts').textContent=score
// Show details only on an explicit inspection.
let detail=inspectBuilding()
$('guide').textContent=detail?detail.report:''
c.routeOpen=!!(detail&&detail.best)
if(detail){
 let view=viewport()
 c.routeY=view.y+(Y(detail.cell)*z+oy)*view.s
}
$('undo').disabled=!canUndo()
$('undo').className=draining?'active':''
}
const shades=new Map()
function tint(f,a){
 let key=f+a,shade=shades.get(key)
 if(shade)return shade
 let rgb=parseInt(f.slice(1),16)
 shade='rgb('+[16,8,0].map(k=>{let c=(rgb>>k)&255;return Math.round(a>0?c+(255-c)*a:c*(1+a))}).join(',')+')'
 shades.set(key,shade)
 return shade
}
function slab(x,y,w,h,depth,r,top,side){
rect(x,y+depth,w,h,r,side)
rect(x,y,w,h,r,top)}
// Draw elevations in screen coordinates. Only driveways follow the road.
function castShadow(x,y,w,h,r,len,fill){
// Convex silhouette of the rounded footprint swept along the light direction.
let l=x-w/2+r,u=y-h/2+r,b=y+h/2-r,a=x+w/2-r,q=Math.PI/4
g.beginPath();g.arc(l,u,r,4*q,6*q);g.arc(a,u,r,6*q,7*q)
g.arc(a+len,u+len,r,7*q,8*q);g.arc(a+len,b+len,r,0,2*q)
g.arc(l+len,b+len,r,2*q,3*q);g.arc(l,b,r,3*q,4*q)
g.closePath();g.fillStyle=fill;g.fill()}
function lantern(x,y){
 if(!marine)return
 disk(x,y,14,'#ffb54012');disk(x,y,9,'#ffbe5024')
 disk(x,y,5,'#ffb53565');disk(x,y,2.75,'#ffbd3e')
 disk(x,y,1.95,'#fffad3')
}
function verticalLot(j){return Y(gates[j])===Y(D[j])}
function lotDimensions(j){
 if(compactLot(j))return verticalLot(j)?[108,82]:[82,108]
 const span=shortWings.has(D[j])?114:138
 return verticalLot(j)?[90,span]:[span,90]
}
function lotSide(j){
 const q=heading(j)
 return verticalLot(j)?-Math.sign(Math.cos(q)):-Math.sign(Math.sin(q))
}
function lotPoint(j,u,v){
 const i=D[j],q=heading(j),dx=Math.cos(q),dy=Math.sin(q)
 return [X(i)+u*dx-v*dy,Y(i)+u*dy+v*dx]
}
function insideYard(x,y){
 for(let j=0;j<n;j++){
  const old=compactLot(j),[cx,cy]=lotPoint(j,old?-12:0,old?0:lotSide(j)*(shortWings.has(D[j])?11:23))
  const [w,h]=lotDimensions(j)
  if(Math.abs(x-cx)<w/2&&Math.abs(y-cy)<h/2)return true
 }
 return false
}
// Fast swipes may skip the gate cell. Only connect if the actual finger
// segment crosses the visible driveway, even when grid rounding hits it.
function crossesMouth(j,a,b){
 const q=heading(j),c=Math.cos(q),s=Math.sin(q)
 let lo=0,hi=1
 for(const [dx,dy,min,max] of [[c,s,-76,-33],[-s,c,-16,16]]){
  const start=(a[0]-X(D[j]))*dx+(a[1]-Y(D[j]))*dy
  const delta=(b[0]-a[0])*dx+(b[1]-a[1])*dy
  if(Math.abs(delta)<1e-8){if(start<min||start>max)return false;continue}
  let u=(min-start)/delta,v=(max-start)/delta
  lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v))
  if(lo>hi)return false
 }
 return true
}
function mouthAt(wx,wy){
 for(let j=0;j<n;j++){
  let q=heading(j),dx=wx-X(D[j]),dy=wy-Y(D[j]),u=dx*Math.cos(q)+dy*Math.sin(q),v=-dx*Math.sin(q)+dy*Math.cos(q)
  if(u>=-76&&u<=-33&&Math.abs(v)<=16)return j
 }
 return -1
}
function lotRoof(j){
 if(compactLot(j))return lotPoint(j,18,0)
 const short=shortWings.has(D[j]),vertical=verticalLot(j)
 const inset=short?(vertical?49:45):(vertical?62:54)
 return lotPoint(j,0,lotSide(j)*inset)
}
// Local +x points out of the lot, +y follows the turn. The outer
// shoulder joins the radius-30 road arc and the straight lot edge
// tangentially. Both paint passes use the same fillet centres.
function lotShoulders(i,gate,q,inside){
 let next=near(gate).find(v=>v!==i&&roads.has(edge(gate,v)))
 if(next==null)return
 let dx=X(gate)-X(i),dy=Y(gate)-Y(i),ux=X(next)-X(gate),uy=Y(next)-Y(gate)
 if(dx*ux+dy*uy!==0)return
 g.save();g.translate(X(i),Y(i));g.rotate(q+Math.PI)
 g.scale(1,Math.sign(dx*uy-dy*ux))
 let inset=inside?0:3,r=10-inset,x=57,y=30-27*Math.sqrt(3)
 g.fillStyle=inside?road():border()
 g.beginPath();g.moveTo(39,y);g.lineTo(x-r,y)
 g.quadraticCurveTo(x-r,y+r/Math.sqrt(3),x-r/2,y+r*Math.sqrt(3)/2)
 g.lineTo(53,0);g.lineTo(39,0);g.closePath();g.fill()
 // Blend the inner kerb into the outgoing lane below the last bay.
 let u=46-inset,v=32+inset
 g.beginPath();g.moveTo(35,23);g.lineTo(53,23);g.lineTo(53,43)
 g.lineTo(u+2.4,43);g.quadraticCurveTo(u,v,36,v);g.lineTo(35,23)
 g.closePath();g.fill();g.restore()
}
const lotRim=border,asphalt=road
function lotPavement(j,inside){
 const i=D[j],gate=gates[j],q=heading(j),old=compactLot(j),[x,y]=lotPoint(j,old?-12:0,old?0:lotSide(j)*(shortWings.has(D[j])?11:23))
 const [w,h]=lotDimensions(j)
 const connected=roads.has(edge(i,gate))
 if(!inside)rect(x,y,w,h,10,lotRim())
 if(inside)rect(x,y,w-6,h-6,7,asphalt())
 // The rim is closed around the entire lot except this exact narrow neck.
 // Painting it over the nearby street also prevents false visual connections.
 if(old&&connected)lotShoulders(i,gate,q,inside)
 g.save();g.translate(X(i),Y(i));g.rotate(q)
 if(!wet(gate)){
  if(!connected)rect(-54,0,28,inside?28:34,inside?7:9,inside?asphalt():lotRim())
  else if(inside)rect(-41,0,12,28,0,asphalt())
 }
 g.restore()

}
function roofScale(j){return shortWings.has(D[j])&&!compactLot(j)?.68:1}
function warehouseShadow(j){
 const [x,y]=lotRoof(j)
 const scale=roofScale(j)
 if(large.has(j)){
  g.save();g.translate(x,y);g.scale(scale,scale)
  poly(marine?'#0c1e324d':'#1b36443b',-21,-10,-10,-21,10,-21,54,23,54,45,44,55,23,55,-21,10)
  g.restore();return
 }
 castShadow(x+2*scale,y+2*scale,41*scale,41*scale,4,31*scale,marine?'#0c1e324d':'#1b36443b')
}
// Keep the roof upright and the sun at upper left as the driveway turns.
function cutRoof(radius,cut,offset){
 const r=radius,k=r-cut,o=offset
 g.beginPath();g.moveTo(o-k,o-r);g.lineTo(o+k,o-r)
 g.lineTo(o+r,o-k);g.lineTo(o+r,o+k);g.lineTo(o+k,o+r)
 g.lineTo(o-k,o+r);g.lineTo(o-r,o+k);g.lineTo(o-r,o-k);g.closePath()
}
function hubFace(f){
 // Three stepped facets, cream rim, paired brass loading doors.
 for(const [r,cut,o,color] of [[22,11,3,tint(f,-.54)],[22,11,1.6,tint(f,-.24)],[21.5,11,0,'#fff2ca'],[19.5,10,0,tint(f,.12)]]){
  cutRoof(r,cut,o);g.fillStyle=color;g.fill()
 }
 for(const x of [-4,4])rect(x,23,5.5,3.8,.85,'#ffca56')
}
function upgradePulse(j){
 const age=t-born.get(D[j])
 if(!(age>=0&&age<.65))return
 const u=age/.65
 g.save();g.globalAlpha=(1-u)*(1-u)
 cutRoof(22+13*(1-(1-u)**3),11+6*u,0);ink(2.6,'#fff6c1')
 g.restore()
}
function depotFace(f){
 g.scale(.82,.82)
 const red=f===C[1],top=red?"#ff6369":tint(f,.13)
 rect(5,6,50,50,5,'#162d3766')
 rect(4,4,48,48,5,red?'#96234b':tint(f,-.49))
 rect(3,3,46,46,4,tint(f,-.25))
 poly(tint(f,-.07),-19,16,17,16,25,24,-13,24)
 poly(tint(f,-.08),15,-20,21,-20,26,-14,26,-8)
 rect(1.5,1.5,42,42,4,red?'#b52548':tint(f,-.32))
 rect(0,0,40,40,3.5,top)
}
function building(i,f,warehouse){
g.save();g.translate(X(i),Y(i))
if(warehouse){
let j=D.indexOf(i),q=heading(j)
g.save();g.rotate(q);g.lineCap='round';g.beginPath()
// The two dividers follow the same angle and spacing as the three parked cars.
if(compactLot(j)){for(let x of [-35,-21]){g.moveTo(x-4,3);g.lineTo(x+4,-3)}}
else{
 for(let i=0;i<2;i++){
  let [x,y,a]=parkingSpace(i),mid=(x+parkingSpace(i+1)[0])/2,dx=7.5*Math.cos(a),dy=7.5*Math.sin(a)
  g.moveTo(mid-dx,y-dy);g.lineTo(mid+dx,y+dy)
 }
}
ink(1.75,marine?'#a9bfd0':'#91a397')
g.restore()
let [rx,ry]=lotRoof(j);g.translate(rx-X(i),ry-Y(i));g.scale(roofScale(j),roofScale(j))
if(large.has(j))hubFace(f);else depotFace(f)
}else{
let v=outlet(i),a=v==null?0:Math.atan2(Y(v)-Y(i),X(v)-X(i))
// Compact upright two-tone home; the small driveway rotates separately.
g.save();g.rotate(a)
rect(15,0,10,17,3,tint(f,-.28))
rect(17,0,4,13,2,tint(f,-.44))
g.restore()
rect(1,2,30,29,4,tint(f,-.4))
rect(0,0,30,29,4,tint(f,-.19))
rect(0,-6.5,30,16,4,tint(f,.23))
rect(0,-13.5,24,1.4,.7,'#ffffff45')
}

g.restore()}
// Pack six colours, outbound/returning vehicles and both order markers in one small
// offscreen canvas. Leave transparent padding for rotated sampling.
const sw=26,sh=20,ratio=4
function prepareSprites(){
 if(c.sprites===null||c.sprites&&c.spriteTheme===marine||!c.layer||!c.makeSheet||!g.drawImage)return
 let main=g
 try{
  let sheet=c.sprites||c.makeSheet(sw*7*ratio,sh*2*ratio)
  if(!sheet){c.sprites=null;return}
  g=sheet.getContext('2d')
  if(!g||g===main||g===c.layer.ctx){c.sprites=null;return}
  if(c.sprites){
   if(g.clearRect){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,sheet.width,sheet.height)}
   else sheet.width=sw*7*ratio
  }
  c.spriteTheme=marine
  for(let row=0;row<2;row++)for(let col=0;col<=6;col++){
   g.setTransform(ratio,0,0,ratio,(col+.5)*sw*ratio,(row+.5)*sh*ratio)
   if(col<6)paintCar(C[col],row===1)
   else paintOrderPin(0,0,row===1)
  }
  c.sprites=sheet
 }catch(e){c.sprites=null}finally{g=main}
}
function stampSprite(col,row,x,y){
 if(!c.sprites||col<0)return false
 try{
  g.drawImage(c.sprites,col*sw*ratio,row*sh*ratio,sw*ratio,sh*ratio,x-sw/2,y-sh/2,sw,sh)
  return true
 }catch(e){c.sprites=null;return false}
}
function paintOrderPin(x,y,waiting){
 const rim='#fffdf4',fill=waiting?'#493934':'#086d65'
 poly(rim,x-3.95,y+2.15,x+3.95,y+2.15,x,y+6.9)
 disk(x,y,4.55,rim)
 poly(fill,x-3.05,y+1.65,x+3.05,y+1.65,x,y+5.35)
 disk(x,y,3.5,fill)
 disk(x,y,1.65,waiting?'#ffcb92':'#8ff5d4')
}
function drawCar(x,y,a,f,size,loaded){
 g.save();g.translate(x,y);g.rotate(a);g.scale(size,size)
 if(!stampSprite(C.indexOf(f),loaded?1:0,0,0))paintCar(f,loaded)
 g.restore()
}
function paintCar(f,outbound){
 rect(.7,1,19,10.4,2.7,tint(f,-.53))
 rect(0,0,19,10,2.6,f)
 rect(-1,0,12,9,1.8,'#233e54')
 rect(-2,0,7,9,1.4,tint(f,.43))
 rect(7,0,4,8,1,tint(f,.23))
 for(let side of [-1,1]){
  rect(9,side*2.8,1.4,2.2,.5,marine?'#ffe69a':'#fffde7')
  rect(-9,side*3,1,2,.4,'#ff8569')
 }
 if(outbound)rect(-2,0,4,4,1,'#fff8d9')
}
function vehicle(k){
 let {x,y,c,s}=k.pose
 if(!visible(x,y))return
 let size=k.pose.l/9.65
 drawCar(x,y,Math.atan2(s,c),C[dc[k.j]],size,!k.back&&(k.turn==null||k.turn<parkIn(k)))
}
// Decorative water glints have no effect on travel time.
// Two strokes cover the entire river. Drift is based on game time so pause
// and resume leave the same pattern. No emitter follows a moving car.
function riverGlints(){
 g.beginPath()
 for(let i of riverCells){
  if(i%3||R.has(i)||!visible(X(i),Y(i)))continue
  let phase=t*.83+i,x=X(i)+Math.sin(i)*10+Math.sin(phase)*5,y=Y(i)+9*Math.sin(i*5)
  let w=5+2.9*Math.sin(phase*1.6)
  g.moveTo(x-w,y);g.quadraticCurveTo(x,y-1.6,x+w,y)
  g.moveTo(x+2,y+4);g.lineTo(x+w+3,y+4)
 }
 ink(1.85,marine?'#93e4fc94':'#c2fff39c')
 g.beginPath()
 for(let i of riverCells){
  if(i%5!==1||R.has(i)||!visible(X(i),Y(i)))continue
  let x=X(i)+12*Math.sin(i),y=Y(i)-11*Math.cos(i),r=3.8*Math.max(0,Math.sin(i+t*1.4))
  if(r<1.2)continue
  g.moveTo(x-r,y);g.lineTo(x+r,y);g.moveTo(x,y-r);g.lineTo(x,y+r)
 }
 ink(1.55,marine?'#ffd989':'#ffffffc4')
}
// Keep only visible glints in the moving pass. Rebuild tangent vectors on
// edits instead of taking a square root for every channel every frame.
let glintKey='',glints=[]
function parkedCars(onRoad){
 for(let i=0;i<H.length;i++){
  let h=H[i]
  if(onRoad.has(h)||!visible(X(h),Y(h)))continue
  let v=outlet(h);if(v==null)continue
  let a=Math.atan2(Y(v)-Y(h),X(v)-X(h))
  let lane=garageLane
  let x=X(h)+Math.cos(a)*garageDepth-Math.sin(a)*lane
  let y=Y(h)+Math.sin(a)*garageDepth+Math.cos(a)*lane
  drawCar(x,y,a,C[hc[i]],.8,true)
 }
}
$('bridge').onclick=()=>{mode(false);$('pen').className='';$('bridge').className='on'}
$('fit').onclick=()=>{zoom(base);mode(false)}

$('menuBtn').onclick=()=>{saveProgress(true);sound.hush();$('menu').open=true}
function endGame(j){$('title').textContent=names[dc[j]]+'色仓库超载';$('menu').open=true}
newHarbor()
checkpoint=readSlot()
refreshTools()
function simulate(dt){
let count=Math.ceil(dt/.025)
for(let i=0;i<count&&!dead&&!$('pick').open;i++)update(dt/count)
saveProgress()}
function mixFrame(now){
 sound.scoreMix(now,stop||dead||$('confirmNew').open||$('menu').open,cars.length,Math.max(...alarm),t%56,marine,$('pick').open)
}
let idleStamp='',idleClock=0
function frame(now){
if(clock==null||now<clock)clock=now
mixFrame(now)
let frozen=$('confirmNew').open||$('pick').open||$('menu').open||stop||dead
let stamp=[c.epoch,c.interaction,$('confirmNew').open,frozen].join(':')
if(frozen&&!camera&&!paving.size&&!retracting.size&&!retiringLinks.size&&!clearing.size&&stamp===idleStamp){clock=now;return}
if(!frozen&&!started&&!camera&&!paving.size&&!retracting.size&&!retiringLinks.size&&!clearing.size&&stamp===idleStamp&&now-idleClock<50)return
idleStamp=stamp;idleClock=now
reconcileTools();if(!sound.hidden&&!$('confirmNew').open&&!$("menu").open&&!$("pick").open&&!stop&&!dead)simulate(Math.min(.08,(now-clock)/1000)*speed);viewStep(Math.min(.05,(now-clock)/1000));clock=now;draw();paintHUD({frame,now,t,marine,score,bestScore,limit,R,bridges,water,passes,links,signals,lights,rings,circles,speed,stop,started,dead,offers,take,hasTool,zoom,z,base,mapTitle,resumeCaption,resumeLast,saveProgress,retireSlot,phaseLabel,canUndo,draining})}
return {frame,resetClock:()=>{clock=null}}

}
