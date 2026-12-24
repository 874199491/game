// 青屿港微信版 · 独立港池与双泊位。此版本包含微信端专用修改。
module.exports=function(c,g,$,localStorage,Trace,rounded,modeName,paintHUD){

const C=['#3286e4','#f15350','#fa9d1c','#aa5dd5','#1c9e6b','#5862aa'],R=new Set(),H=[],D=[],hc=[0],dc=[0],Q=[1],alarm=[0],due=[8],born=new Map(),cars=[],X=i=>i%23*60+30,Y=i=>Math.floor(i/23)*60+30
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
 function mix(now,target,traffic){
  if(!ready&&!target)return
  if(previous!==null&&now>=previous&&now-previous<33)return
  let dt=previous===null?.04:Math.min(.16,Math.max(.001,(now-previous)/1000))
  previous=now
  if(!target&&!level)return
  const glide=(v,x,seconds)=>Math.abs(v-x)<.001?x:v+(x-v)*(1-Math.exp(-dt/seconds))
  level=glide(level,target,target<level?(target===0?.115:.21):.52)
  wood=glide(wood,Math.min(1,Math.max(0,(traffic-2)/5)),1.45)
  brush=glide(brush,Math.min(1,Math.max(0,(traffic-6)/6)),1.9)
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
 function setLevel(key,value){
  if(!Object.hasOwnProperty.call(levels,key)||!Number.isFinite(value))return
  levels[key]=Math.max(0,Math.min(100,Math.round(value)))
  try{storage.setItem('qingyu-'+key,String(levels[key]))}catch{}
  if(key==='effects'&&output&&output.volume)output.volume(levels.effects/100)
  if(key==='music'&&levels.music===0)band.silence()
  notify()
 }
 function previewMusic(){
  let was=demo;hush()
  if(!was&&!muted&&!hidden&&levels.music){unlock();demo=true;notify()}
 }
 function scoreMix(now,paused,traffic,alarm,week){
  if(!armed||hidden||muted)return
  let volume=levels.music/100
  if(demo)band.mix(now,volume,12)
  else band.mix(now,paused?0:volume*(alarm>=12?.13:alarm>0?.36:week>=51?.46:1),traffic)
 }
 let muted=false,hidden=false,lastRoad=-Infinity,lastWarn=-Infinity,lastKind='',pitch=0
 try{muted=storage.getItem('qingyu-muted')==='1'}catch{}
 // Audition on wall time while the menu freezes simulation.
 const tracks=[
  ['开挖水道',175,180,'lay0','lay1','lay2','lay0','lay1'],
  ['回填水道',240,200,'erase','erase','erase'],
  ['货港超时',1000,1320,'warn','warn','warn','timeout'],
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
const mapTitle='青屿港',recordKey='qingyu-water-best',lastKey='qingyu-water-last'
const riverCells=new Set(),wet=i=>riverCells.has(i),gates=[]
const atCell=(x,y)=>y*23+x
let runs=[],treeSeed=0
// One cell path drives both the river outline and the lock cost.
function chartWater(){
 const horizontal=Math.random()<.43
 const along=horizontal?23:14,across=horizontal?14:23
 const orient=(a,b)=>horizontal?[a,b]:[b,a]
 const pick=(a,b)=>a+Math.floor(Math.random()*(b-a+1))
 function bends(length,initial,lo,hi){
  let lane=[initial],dir=Math.random()<.5?-1:1
  while(lane.length<length){
   for(let k=pick(1,3);k>0&&lane.length<length;k--)lane.push(initial)
   if(initial<=lo||initial>=hi||Math.random()<.74)dir=-dir
   if(initial<=lo)dir=1
   if(initial>=hi)dir=-1
   for(let k=pick(1,3);k>0&&lane.length<length;k--){
    if(initial+dir<lo||initial+dir>hi)break
    initial+=dir;lane.push(initial)
   }
  }
  return lane
 }
 const main=bends(along,pick(horizontal?2:4,horizontal?7:11),2,across-3)
 const trunk=main.map((b,a)=>orient(a,b))
 trunk.unshift(orient(-50,main[0]));trunk.push(orient(along+50,main[along-1]))
 runs=[trunk]
 function tributary(side,join){
  let len=side<0?main[join]+1:across-main[join]
  let course=bends(len,join,2,along-3),branch=[]
  for(let j=0;j<len;j++){
   let a=course[j],b=main[join]+side*j
   if(j&&(b-main[a])*side<=0){
    a=course[j-1]
    course[j]=a
   }
   if(j>0&&Math.abs(a-course[j-1])>1)a=course[j]=course[j-1]
   branch.push(orient(a,b))
  }
  if(len>=4){
   branch.push(orient(course[len-1],side<0?-50:across+50))
   runs.push(branch)
  }
 }
 let side=Math.random()<.5?-1:1
 tributary(side,pick(3,horizontal?12:8))
 if(Math.random()<.36)tributary(-side,pick(horizontal?13:8,along-3))
 riverCells.clear()
 for(let run of runs)for(let [x,y] of run)if(x>=0&&y>=0&&x<23&&y<14)riverCells.add(atCell(x,y))
 // Remove collinear points to round only the bends.
 runs=runs.map(run=>run.filter(([x,y],i)=>{
  if(!i||i===run.length-1)return true
  let [a,b]=run[i-1],[c,d]=run[i+1]
  return (x-a)*(d-y)!==(y-b)*(c-x)
 }))
}
function newHarbor(){
 let last=c.lastLayout
 if(!last)try{last=JSON.parse(localStorage.getItem(lastKey))}catch{}
 last=last||{}
 const cross=Math.random()<.35
 const lots=[]
 for(let y=1;y<=7;y++)for(let x=1;x<=12;x++)lots.push(atCell(x,y))
 function shuffled(){
  let a=lots.filter(i=>!wet(i))
  for(let k=a.length-1;k>0;k--){
   let j=Math.floor(Math.random()*(k+1));[a[k],a[j]]=[a[j],a[k]]
  }
  return a
 }
 // Match a single pointer stroke from the dock to the facing pier.
 function locksOnLine(h,g){
  let x=h%23,y=Math.floor(h/23),dx=g%23-x,dy=Math.floor(g/23)-y
  let count=Math.max(Math.abs(dx),Math.abs(dy)),prev=h,cost=0
  for(let k=1;k<=count;k++){
   let v=atCell(Math.round(x+dx*k/count),Math.round(y+dy*k/count))
   if(cutsBank(prev,v))return Infinity
   if(wet(v))cost++
   prev=v
  }
  return cost
 }
 const outlineOfRiver=()=>[...riverCells].filter(i=>unlocked(i)).sort((a,b)=>a-b).join(',')
 for(let attempt=0;attempt<=6;attempt++){
  if(attempt<6)chartWater()
  else{
   // A clear bank with room for many valid start pairs, even with a repeating RNG.
   let x=10+Math.floor(Math.random()*3)
   for(let k=0;k<2;k++,x++){
    riverCells.clear()
    for(let y=0;y<14;y++)riverCells.add(atCell(x,y))
    runs=[[[x,-50],[x,64]]]
    if(outlineOfRiver()!==last.outline)break
   }
  }
  let outline=outlineOfRiver()
  if(outline===last.outline)continue
  let homes=shuffled(),depots=shuffled().filter(d=>!near(d).some(wet))
  for(let h of homes){
   if(h===last.h||h===last.d)continue
   for(let d of depots){
    if(d===last.d||d===last.h||gap2(h,d)<36||gap2(h,d)>100)continue
    let dx=h%23-d%23,dy=Math.floor(h/23)-Math.floor(d/23)
    let g=d+(Math.abs(dx)>=Math.abs(dy)?Math.sign(dx):23*Math.sign(dy))
    if(wet(g)||near(g).some(wet)||!near(h).some(v=>!wet(v)&&!cutsBank(h,v)))continue
    let cost=locksOnLine(h,g)
    if(cost>1||attempt<3&&cost!==Number(cross)||locksOnLine(h,d)>cost)continue
    H.push(h);D.push(d);gates.push(g);bridges=cost
    treeSeed=Math.floor(Math.random()*100000)
    c.lastLayout={h,d,outline}
    try{localStorage.setItem(lastKey,JSON.stringify(c.lastLayout))}catch{}
    return
   }
  }
 }
 throw Error('无法生成可通航的开局')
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
// Use straight reaches, away from crossings, for reeds and lily rafts.
function riverEdge(){
 for(let run of runs)for(let i=1;i<run.length;i++){
  let [x,y]=run[i-1],[u,v]=run[i],dx=u-x,dy=v-y,len=Math.hypot(dx,dy)
  if(len<1.8)continue
  let a=dx/len,b=dy/len
  for(let q=1;q<len-.79;q+=2.35){
   let cx=30+60*(x+q*a),cy=30+60*(y+q*b)
   if(!visible(cx,cy))continue
   let j=Math.floor(cx/60),k=Math.floor(cy/60),cell=j+23*k
   let hash=Math.abs(j*59+k*43+treeSeed)%23,side=hash%2?1:-1
   if(j<0||k<0||j>=23||k>=14||hash===0||R.has(cell))continue
   let px=cx-b*side*46,py=cy+a*side*46,bank=Math.floor(px/60)+Math.floor(py/60)*23
   if(wet(bank)||H.includes(bank)||gates.includes(bank)||D.includes(bank)||R.has(bank))continue
   if(hash%3===0){
    let l=cx-b*side*22,m=cy+a*side*22
    disk(l,m+1,5,marine?'#15455b':'#147e78')
    disk(l,m-1,4.7,marine?'#3f9692':'#76bf65')
    disk(l+6,m+4,3,marine?'#81b594':'#b3dc74')
    disk(l-2,m-3,2.6,'#fffadd');disk(l-2,m-3,1.25,'#ffb33d')
   }else{
    disk(px+4,py+2,3.7,marine?'#335469':'#b9a871')
    disk(px+3,py,3.7,marine?'#98b5b8':'#ffe5ab')
    disk(px-5,py+1,2.5,marine?'#879fa6':'#d3b676')
    g.beginPath()
    g.moveTo(px,py);g.lineTo(px-4,py-6);g.moveTo(px,py);g.lineTo(px+1,py-8)
    g.moveTo(px,py);g.lineTo(px+4,py-4);ink(2.4,marine?'#255e64':'#77a64c')
    disk(px+1,py-8,1.65,marine?'#ffe18c':'#eb9852')
   }
  }
 }
}
function drawRiver(){
 let stream=new Trace()
 for(let run of runs)riverPath(stream,run)
 g.save();g.translate(30,30);g.scale(60,60)
 for(let [w,f] of (marine
  ?[[85,'#365a70'],[81,'#91aeb1'],[71,'#c9d8bd'],[67,'#509da4'],[60,'#297895'],[51,'#165678'],[41,'#194f71']]
  :[[85,'#b7cb86'],[81,'#ffe6a6'],[74,'#fff3c9'],[67,'#9ee4c8'],[60,'#55c4b4'],[51,'#219ba2'],[41,'#1a939e']])){
  g.lineWidth=w/60;g.strokeStyle=f;stream.draw(g,false)
 }
 g.restore()
}

let marine=false,signals=0,rings=0,bestScore=0,preview=null
try{bestScore=Number(localStorage.getItem(recordKey))||0;marine=localStorage.getItem('qingyu-water-skin')==='sea'}catch{}
const road=()=>marine?'#328db2':'#29b6bf',border=()=>marine?'#143e60':'#167e84'
// Shared construction checks return silently on mobile.
function hint(){}
function viewport(){
let w=c.clientWidth,h=c.clientHeight,pad=Math.min(54,h*.14),bottom=Math.min(75,h*.18),s=Math.min((w-2*c.margin)/1380,(h-pad-bottom)/840)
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
const neighbors=Array.from({length:322},(_,i)=>[i-1,i+1,i-23,i+23,i-24,i+24,i-22,i+22].filter(v=>v>=0&&v<322&&Math.abs(X(i)-X(v))<=60))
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
return wet(i-i%23+j%23)&&wet(j-j%23+i%23)}
function bridgeCosts(h){
let cost=Array(322).fill(Infinity),queue=[h];cost[h]=0
while(queue.length){
let u=queue.shift()
for(let v of near(u)){
if(!unlocked(v)||cutsBank(u,v)||D.includes(v)||gates.includes(v)||H.includes(v)&&v!==h)continue
let d=cost[u]+(wet(v)&&!R.has(v)?1:0)
if(d<cost[v]){cost[v]=d;queue.push(v)}
}}
return cost}
let offers=[]
const kits=[['bridge','船闸',1,16],['lamp','航标灯',1,16],['link','渡槽',1,12],['ring','回旋池',1,14],['pen','水道',0,24]]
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
refreshTools();$('pick').close();saveProgress(true);hint((num?name+' +'+num+'　':'')+'水道 +'+tiles)
}
$('pick').oncancel=e=>e.preventDefault()
let n=1,t=0,score=0,limit=20,stop=false,speed=1,erase=false,last=null,dead=false,clock=0
const edge=(a,b)=>Math.min(a,b)*512+Math.max(a,b),roads=new Set(),pending=new Set(),lights=new Set(),locks=new Map()
let started=false
const openNode=i=>R.has(i)||H.includes(i)||D.includes(i)
function remove(i){
mapRevision++
revision++
R.delete(i);pending.delete(i);lights.delete(i);locks.delete(i)
for(let v of near(i))roads.delete(edge(i,v))
links=links.filter(l=>!l.includes(i))}
function knots(u,v,rate){return rate>100?185:86}
// Reuse routing buffers and reconstruct the winning route only.
const distTo=new Float64Array(322),via=new Int16Array(322),loadAt=new Float64Array(322)
// Only canals are transit nodes. Buildings are endpoints, not shortcuts.
let draining=null
let revision=0,charted=-1,selected=null,inspection=null,reviewAt=0
const region=new Int16Array(322)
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
// Sample directed reaches in simulation time. Stopped boats count more
// than moving traffic. Moored boats and the return lane are independent.
const flow=new Map(),direction=(u,v)=>u*512+v
let showHeat=false,flowClock=0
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
  let u=Math.floor(code/512),v=code%512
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
function toggleHeat(){
 showHeat=!showHeat
 $('heat').className=showHeat?'active':''
 if($('heat').setAttribute)$('heat').setAttribute('aria-pressed',String(showHeat))
 if(showHeat)selected=null
}
$('heat').onclick=toggleHeat
const trafficColors=['#16ac7a','#ffb424','#ee4444']
function paintHeat(){
 if(!showHeat)return
 const groups=[[],[],[]]
 for(let id of roads){
  let a=Math.floor(id/512),b=id%512
  if(!pending.has(a)&&!pending.has(b))groups[severity(a,b)].push([a,b,false])
 }
 for(let [a,b] of links)groups[severity(a,b)].push([a,b,true])
 g.save()
 for(let level=0;level<3;level++){
  if(!groups[level].length)continue
  g.beginPath()
  for(let [a,b,raised] of groups[level]){
   let x=X(a),y=Y(a),u=X(b),v=Y(b)
   if(raised){
    let [dx,dy]=offset(a,b)
    g.moveTo(x,y);g.quadraticCurveTo((x+u)/2+2*dx,(y+v)/2+2*dy,u,v)
   }else{
    // Draw each half on the same centreline as the actual canal.
    for(let [i,j] of [[a,b],[b,a]]){
     let arms=neighbors[i].filter(w=>roads.has(edge(i,w)))
     let mx=(x+u)/2,my=(y+v)/2
     g.moveTo(mx,my)
     if(arms.length===2&&R.has(i)&&!circles.has(i)){
      let other=arms[0]===j?arms[1]:arms[0]
      for(let k=1;k<=9;k++)g.lineTo(...corner(j,i,other,k/18))
     }else{
      let end=H.includes(i)?20:D.includes(i)?31:circles.has(i)?22:0
      let d=Math.hypot(mx-X(i),my-Y(i))
      g.lineTo(X(i)+(mx-X(i))*end/d,Y(i)+(my-Y(i))*end/d)
     }
    }
   }
  }
  ink(14+level*2,'#11445788');ink(11+level*2,trafficColors[level])
 }
 for(let i of circles){
  let level=0
  for(let v of neighbors[i])if(roads.has(edge(i,v)))level=Math.max(level,severity(i,v))
  g.beginPath();g.arc(X(i),Y(i),channelRadius,0,Math.PI*2);ink(10,trafficColors[level])
 }
 for(let [k,[a,b]] of links.entries()){
  let [dx,dy]=offset(a,b)
  linkNumber((X(a)+X(b))/2+dx,(Y(a)+Y(b))/2+dy,k)
 }
 g.restore()
}
function demand(now){
 // Eight weeks to full pressure, with no abrupt surge at the weekly choice.
 let w=now/56,interval=w<2?8-.65*w:w<5?6.7-.6*(w-2):Math.max(3.2,4.9-.55*(w-5))
 return {phase:w<2?'启航期':w<5?'扩建期':'高峰期',interval,station:w<2?43:w<5?36:31,home:w<2?18:w<5?15:12}
}
function orderGap(j){return demand(t).interval*(large.has(j)?.8:1)}
function phaseLabel(){let d=demand(t);return d.phase+' · 普通仓每 '+d.interval.toFixed(1)+' 秒一单'}
// Both routing and admission use the same clock. The end of each phase
// leaves 0.3 game seconds for a boat that has already crossed the line.
const signalHalf=2.8,signalCycle=2*signalHalf,greenTime=signalHalf-.3
function travelTime(u,v,rate,elapsed,prior){
 let crossing=Math.hypot(X(u)-X(v),Y(u)-Y(v))/knots(u,v,rate)
 if(lights.has(v)) {
  let phase=lampPhase(v,u,t+elapsed+Math.max(0,crossing-.42))
  if(phase>=greenTime)crossing+=signalCycle-phase
 }
 if(circles.has(v))crossing+=.48
 if(prior!=null&&(X(u)-X(prior))*(X(v)-X(u))+(Y(u)-Y(prior))*(Y(v)-Y(u))<0)crossing+=.45
 // Keep the penalty directional so a queue of returning boats doesn't
 // make a free outbound lane look blocked. Old observations lose weight.
 return crossing+loadAt[v]+pressure(u,v)*2.6/(1+elapsed*.14)
}
function path(a,b,skip,forbidden,launch=false){
let queue=[],seq=0
distTo.fill(Infinity);distTo[a]=0;loadAt.fill(0)
for(let k of cars){
 if(k===skip||k.turn!=null)continue
 let next=k.p[Math.floor(k.a)+1]
 if(next!=null)loadAt[next]+=.23+Math.min(2.25,k.still||0)*.85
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
 let cost=d+travelTime(u,v,rate,d,u===a?null:via[u])
 if(cost<distTo[v]){distTo[v]=cost;via[v]=u;push(v,cost)}}
 for(let l of links){if(l[0]===u)visit(l[1],240);else if(l[1]===u)visit(l[0],240)}
 for(let v of neighbors[u])if(roads.has(edge(u,v)))visit(v,90)
}}
// Only change the untravelled tail before the bow enters the curve.
function reconsider(k,i){
 if(k.a-i>=.47||k.admission!=null||k.bay!=null||i+2>=k.p.length||k.still<1.25||t<(k.retryAt||0))return
 k.retryAt=t+1.5
 let v=k.p[i+1],tail=path(v,k.p[k.p.length-1],k,new Set(k.p.slice(0,i+1)),true)
 if(!tail||tail[1]===k.p[i+2])return
 let cost=0
 for(let m=i+1;m<k.p.length-1;m++){
  let u=k.p[m],w=k.p[m+1]
  cost+=travelTime(u,w,express(u,w)?240:90,cost,m===i+1?null:k.p[m-1])
 }
 if(cost>tail.cost+.48){k.p=k.p.slice(0,i+1).concat(tail);k.retryAt=t+4}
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
// A pool is a terminal. Its warehouse spur is internal; every other
// connection, including an aqueduct, shares the single outside slot.
function inletFree(i){
 let j=gates.indexOf(i)
 return j<0||(!near(i).some(v=>v!==D[j]&&roads.has(edge(i,v)))&&!links.some(l=>l.includes(i)))
}
function canJoin(i,v){
 if(roads.has(edge(i,v)))return true
 if(gates.includes(i)&&gates.includes(v))return false
 return (D.includes(v)||inletFree(i))&&(D.includes(i)||inletFree(v))
}
function siteForPool(i){
 if(degree(i)>1||links.some(l=>l.includes(i))||lights.has(i))return false
 if(near(i).some(v=>gates.includes(v)&&roads.has(edge(i,v))))return false
 return true
}
function gateFor(i,h){
return [i-1,i+1,i-23,i+23].filter(v=>v>=0&&v<322&&Math.abs(X(i)-X(v))<=60&&unlocked(v)&&!wet(v)&&!H.includes(v)&&!D.includes(v)&&!gates.includes(v)&&!circles.has(v)&&!pending.has(v)&&siteForPool(v)&&gap2(v,h)>=9&&H.every(u=>gap2(v,u)>=9)).sort((a,b)=>Math.hypot(X(a)-X(h),Y(a)-Y(h))-Math.hypot(X(b)-X(h),Y(b)-Y(h)))[0]}
function heading(j){return Math.atan2(Y(D[j])-Y(gates[j]),X(D[j])-X(gates[j]))}
const outlet=h=>near(h).find(v=>roads.has(edge(h,v)))
let ringMode=false,handle=null
const splashes=new Map(),circles=new Set(),clearing=new Map(),cleared=new Set()
function degree(i){
 let count=0
 for(let v of neighbors[i])if(roads.has(edge(i,v)))count++
 return count
}
function scenery(i){return !wet(i)&&((i*73+treeSeed)%101<10||((i+treeSeed)*37)%113<3)}
function tile(i,prev,quiet=false){
mapRevision++
revision++
if(i<0||i>=322||!unlocked(i))return false
if(erase||rightDrag){
if(!R.has(i)||pending.has(i))return
if(cars.some(k=>k.p.includes(i)))pending.add(i);else remove(i)
if(!quiet)sound.cue('erase')
return}
if(prev!=null){
if(!canJoin(i,prev))return false
if(cutsBank(i,prev)){hint('沿水面格开渠并设置船闸',i);return false}
if(D.includes(i)&&gates[D.indexOf(i)]!==prev||D.includes(prev)&&gates[D.indexOf(prev)]!==i){hint('从仓库前的港池入口接入',D.includes(i)?gates[D.indexOf(i)]:gates[D.indexOf(prev)]);return false}
if(H.includes(prev)&&H.includes(i))return false
if(Math.abs(i-prev)!==1&&Math.abs(i-prev)!==23&&roads.has(edge(prev-prev%23+i%23,i-i%23+prev%23))){hint('水道交叉需要共用一个交汇点',i);return false}
}
let changed=!openNode(i)||pending.has(i)
if(!H.includes(i)&&!D.includes(i)&&R.size<limit&&(!wet(i)||water()<bridges)){if(!R.has(i)&&scenery(i)&&!cleared.has(i)){cleared.add(i);clearing.set(i,Date.now())}R.add(i)}
if(!openNode(i)){hint(R.size>=limit?'水道不足，回填闲置渠段可回收':'船闸不足，周末可选补给',i);return false}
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
if(changed&&!quiet){sound.cue('lay');if(R.has(i))splashes.set(i,Date.now())}
}
let base=1.55,z=1.55,ox=0,oy=0,drag=null,panning=false,hover=-1
function clamp(){
let margin=72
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
function unlocked(i){return X(i)+26<=1380/base&&Y(i)+26<=840/base}
function expand(){
if(last!==null||drag||handle)return
// Dense river maps unlock two outer columns and one row before the seventh port.
let scales=[1.55,1.39,1.235,1.125,1.04],stage=Math.min(3,n-1)
let u=stage===3&&n!==6?0:ease(Math.max(0,Math.min(1,1-(nextStation-t)/1.6)))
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
// Tapping a roof or a connected pool should not begin a construction gesture.
c.inspectTap=e=>{
 if(dead||panning||erase||ringMode||signal||high||$('bridge').className==='on'||grab(e))return false
 let [x,y]=cell(e)
 if(x<0||x>=23||y<0||y>=14)return false
 let i=atCell(x,y),gate=gates.indexOf(i)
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
function move(e){let [x,y]=cell(e)
if(x<0||x>=23||y<0||y>=14)return
if(ringMode&&!rightDrag){
let i=y*23+x
if(circles.has(i)){if(!setCircle(i,false))return hint('请等船只通过再改回旋池',i)}
else if(circles.size<rings&&R.has(i)&&!wet(i)&&degree(i)>=3&&!links.some(l=>l.includes(i))){
if(!setCircle(i,true))return hint('请等船只通过再改回旋池',i)
lights.delete(i)}
else return hint(circles.size>=rings?'回旋池库存不足':'选择陆地上的三岔或十字交汇处',i)
mode(false);return}
if(signal&&!rightDrag){let i=y*23+x
if(lights.has(i))lights.delete(i)
else if(R.has(i)&&lights.size<signals&&degree(i)>=3){if(!setCircle(i,false))return hint('请等船只驶离交汇处',i);lights.add(i)}
else return hint(lights.size>=signals?'航标灯库存不足':'请选择三岔或十字交汇处',i)
mode(false);return}
if(high&&!rightDrag){let m=y*23+x
if(m!==start&&(!inletFree(m)||start!=null&&(!inletFree(start)||gates.includes(m)&&gates.includes(start))))return
if(!R.has(m)||circles.has(m)||pending.has(m))return hint('请选择现有水道上的端点',m)
if(start===null)start=m
else if(m===start)start=null
else if(passes>links.length&&!express(start,m)&&!near(start).includes(m)){links.push([start,m]);revision++;sound.cue('lay');mode(false)}
else hint('请拉开两个端点的距离',m)
return}
let target=y*23+x
if(!erase&&!rightDrag){
 // A stroke that has arrived at a shipyard is complete. Only a new stroke
 // can turn its outlet, even when the finger slides past the roof.
 if(last!=null&&last!==dragOrigin&&H.includes(last))return
let [wx,wy]=world(e)
for(let j=0;j<n;j++){
let a=D[j],b=gates[j],xg=X(a)+.65*(X(b)-X(a)),yg=Y(a)+.65*(Y(b)-Y(a))
if(Math.hypot(wx-xg,wy-yg)<18){target=b;x=b%23;y=Math.floor(b/23);break}}
}
if(last===null){if(tile(target)!==false){last=target;dragOrigin=target;if(strokeStart)strokeStart.origin=target}return}
if(!erase&&!rightDrag&&D.includes(last)&&last===dragOrigin){
let gate=gates[D.indexOf(last)]
if(last===target)return
if(tile(gate,last)===false)return
last=gate
}
if(!erase&&!rightDrag&&D.includes(target)&&target!==last){
let gate=gates[D.indexOf(target)]
// Aim fast strokes from the front at the gate before interpolating their cells.
let facing=(X(last)-X(target))*(X(gate)-X(target))+(Y(last)-Y(target))*(Y(gate)-Y(target))
if(facing>0||near(gate).includes(last)&&facing===0){
 target=gate;x=gate%23;y=Math.floor(gate/23)
}
}
if(last===target)return
let a=last%23,b=Math.floor(last/23),dx=x-a,dy=y-b,steps=Math.max(Math.abs(dx),Math.abs(dy))
if(!erase&&!rightDrag&&steps===1&&(!dx||!dy)&&e.type==='pointermove'){
let [px,py]=world(e)
let u=Math.abs(px-X(last)),v=Math.abs(py-Y(last))
if(Math.max(u,v)<40)return
// Do not create a short elbow while crossing a cell corner diagonally.
if(Math.min(u,v)>.45*Math.max(u,v)){
 let diagonal=last+Math.sign(px-X(last))+23*Math.sign(py-Y(last))
 if(H.includes(last)||H.includes(target)||near(last).includes(diagonal)&&H.includes(diagonal))return
}
}
for(let k=1;k<=steps;k++){
let v=Math.round(b+dy*k/steps)*23+Math.round(a+dx*k/steps)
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
 let a=H[0],b=gates[0],x=a%23,y=Math.floor(a/23),dx=b%23-x,dy=Math.floor(b/23)-y
 let count=Math.max(Math.abs(dx),Math.abs(dy)),line=[a]
 for(let k=1;k<=count;k++)line.push(atCell(Math.round(x+dx*k/count),Math.round(y+dy*k/count)))
 return line
}
function finishOpening(end){
 let b=strokeStart
 if(started||!b||b.r.size||b.roads.size||last==null)return false
 let h=H[0],d=D[0],gate=gates[0],pier=i=>i===gate||i===d
 if(!(b.origin===h&&pier(end)||pier(b.origin)&&end===h))return false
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
   splashes.delete(i)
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
if([...roads].some(k=>!b.roads.has(k)&&[Math.floor(k/512),k%512].some(i=>b.r.has(i)||!fresh.includes(i)&&i!==src&&i!==dst)))return
let x=src%23,y=Math.floor(src/23),tx=u%23,ty=Math.floor(u/23),list=[]
while(x!==tx||y!==ty){
x+=Math.sign(tx-x);y+=Math.sign(ty-y);let v=y*23+x
if(H.includes(v)||D.includes(v)||gates.includes(v)||wet(v)||b.r.has(v)||!unlocked(v))return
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
 for(let i of circles)if(degree(i)<3)setCircle(i,false)
 for(let i of lights)if(degree(i)<3)lights.delete(i)
}
function commitBuild(){
 if(!editing)return
 let before=editing;editing=null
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
function canUndo(){return !dead&&builds.length>0}
function undoBuild(){
 if(dead||editing||last!=null||drag||handle)return
 if(draining){draining=null;hint('已取消等待撤销');return}
 if(!builds.length)return hint('本局还没有可撤销的建设')
 let record=builds[builds.length-1]
 draining=new Set()
 for(let id of roads){
  if(record.roads.includes(id))continue
  let a=Math.floor(id/512),b=id%512
  if(D.includes(a)&&record.R.includes(b)||D.includes(b)&&record.R.includes(a))continue
  draining.add(id)
 }
 for(let l of links){
  if(!record.links.some(([a,b,curve])=>a===l[0]&&b===l[1]&&JSON.stringify(curve)===JSON.stringify(l.curve)))draining.add(edge(l[0],l[1]))
 }
 for(let i of new Set([...circles,...record.circles])){
  if(circles.has(i)!==record.circles.includes(i))for(let v of neighbors[i])draining.add(edge(i,v))
 }
 if(!tryUndo())hint(stop?'恢复播放后，船离开再撤销':'等待船只通过 · 再点取消')
}
function tryUndo(){
 if(!draining||editing)return false
 let record=builds[builds.length-1]
 // Never invalidate a route under a live boat. Suppress new departures over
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
  let prior=current.roads.filter(id=>Math.floor(id/512)===v||id%512===v).length
  return prior+current.links.filter(l=>l[0]===v||l[1]===v).length<=2
 })
 if(newJunction||!safeLayout()){
  restoreBuild(current);draining=null;hint('船只靠得太近，稍后再撤销');return true
 }
 for(let id of draining){
  let a=Math.floor(id/512),b=id%512
  flow.delete(direction(a,b));flow.delete(direction(b,a))
 }
 builds.pop();draining=null;inspection=null
 clearing.clear();splashes.clear()
 for(let i of locks.keys())if(!R.has(i))locks.delete(i)
 reconcileTools();mode(false);sound.cue('erase')
 hint('已撤销 · 剩余 '+(limit-R.size)+' 格水道')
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
if(cars.some(k=>k.p.some((v,i)=>v===l[0]&&(k.p[i-1]===l[1]||k.p[i+1]===l[1])))){hint('渡槽仍有船只通行');return}
links.splice(links.indexOf(l),1);revision++;sound.cue('erase');hint('渡槽已回收');return}
if(e.button===0&&!panning&&!erase&&!signal&&!ringMode&&(handle=grab(e))){c.setPointerCapture(e.pointerId);return}
if(e.button===1||panning&&e.button===0){drag=point(e);c.setPointerCapture(e.pointerId);return}if(e.button!==0&&e.button!==2)return;rightDrag=e.button===2;
if(!rightDrag&&!erase&&!signal&&!ringMode&&!high)strokeStart={r:new Set(R),water:water(),roads:new Set(roads),raw:[],cleared:new Set(cleared)}
c.setPointerCapture(e.pointerId);move(e)}
c.onpointerleave=()=>hover=-1
c.onpointermove=e=>{
if(handle){
let [a,b]=handle,[x,y]=world(e),dx=X(b)-X(a),dy=Y(b)-Y(a),len=Math.hypot(dx,dy)
let nx=-dy/len,ny=dx/len,m=(X(a)+X(b))/2,n=(Y(a)+Y(b))/2
let h=Math.max(-len*.5,Math.min(len*.5,(x-m)*nx+(y-n)*ny))
for(let k=1;k<20;k++){let u=k/20,p=X(a)+dx*u,q=Y(a)+dy*u,w=4*u*(1-u)
for(let [r,v,max] of [[p,nx*w,1380/base],[q,ny*w,840/base]])if(v&&r+v*h<16)h=(16-r)/v;else if(v&&r+v*h>max-16)h=(max-16-r)/v}
let old=handle.curve
mapRevision++;handle.curve=[nx*h,ny*h]
if(!safeLayout()){handle.curve=old;hint('船只靠得太近，请稍后再调弯度')}
return}
c.style.cursor=grab(e)?'grab':'crosshair'
if(drag){let p=point(e);ox+=p[0]-drag[0];oy+=p[1]-drag[1];drag=p;clamp();return}
if(strokeStart)strokeStart.raw.push(world(e))
let [x,y]=cell(e);hover=x<0||x>=23||y<0||y>=14||!unlocked(y*23+x)?-1:y*23+x;if(last!==null)move(e)}
c.onpointerup=e=>{let [ux,uy]=cell(e),end=uy*23+ux
if(last!==null||high&&start!=null&&end!==start&&e.button===0&&R.has(end)&&!handle&&!drag)move(e);
if(!finishOpening(end))smoothStroke()
if(strokeStart&&strokeStart.origin===end&&last===end&&(H.includes(end)||D.includes(end))&&strokeStart.raw.every(([x,y])=>Math.hypot(x-X(end),y-Y(end))<42)){
 selected=selected===end?null:end;reviewAt=0;inspection=null
}

c.onpointercancel()}
c.onpointercancel=c.onlostpointercapture=()=>{commitBuild();strokeStart=null;handle=null;drag=null;last=null;dragOrigin=null;rightDrag=false}
$('ring').onclick=()=>{mode(false);ringMode=true;$('pen').className='';$('ring').className='on'}
function mode(v){selected=null;$('bridge').className='';ringMode=false;$('ring').className='';panning=false;$('pan').className="";signal=false; $("lamp").className="";high=false;start=null;$('link').className="";erase=v;$('pen').className=v?'':'on';$('del').className=v?'on':''}
$('pen').onclick=()=>mode(false);$('del').onclick=()=>mode(true)
$('lamp').onclick=()=>{mode(false);signal=true;$('pen').className='';$('lamp').className='on'}
$('link').onclick=()=>{mode(false);if(links.length<passes){high=true;$('pen').className='';$('link').className='on'}else hint('渡槽库存不足')}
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
return Array.from({length:322},(_,i)=>i).filter(i=>unlocked(i)&&!wet(i)&&!openNode(i)&&!gates.includes(i)&&i!==exclude&&near(i).some(v=>v>=0&&v<322&&v!==exclude&&unlocked(v)&&!wet(v)&&!cutsBank(i,v)&&!H.includes(v)&&!D.includes(v)))}
function home(i,color){revision++;H.push(i);hc.push(color);born.set(i,t)}
const served=Array(12).fill(0),large=new Set(),capacity=j=>large.has(j)?9:6
// One local resume slot. Restore only into a fresh, unedited board.
const resumeKey='qingyu-water-v1',arrayFields={H,D,hc,dc,Q,alarm,due,gates,served},setFields={R,roads,large,lights,circles,pending,cleared,riverCells}
let checkpoint=null,nextWrite=0,storageWarned=false
function snapshot(){
 let state={version:1,t,score,limit,base,bridges,passes,signals,rings,nextHome,nextStation,nextDispatch,speed,
  runs,treeSeed,rotation:[...missedTrips],layout:c.lastLayout,waiting:!!$('pick').open,born:[...born],
  routes:links.map(l=>[l[0],l[1],l.curve]),fleet:cars.map(({pose,...k})=>k),reservations:[]}
 for(let [id,items] of Object.entries(arrayFields))state[id]=items
 for(let [id,items] of Object.entries(setFields))state[id]=[...items]
 for(let [v,entries] of locks)for(let [boat,pass] of entries){
  let index=cars.indexOf(boat)
  if(index>=0)state.reservations.push([v,index,pass])
 }
 return JSON.stringify(state)
}
function readSlot(){
 try{
  let a=JSON.parse(soundStorage.getItem(resumeKey))
  if(!a||a.version!==1||!Number.isFinite(a.t)||!(a.t>0)||!Number.isFinite(a.score)||!(a.base>=1&&a.base<=1.55))return null
  if(![...Object.keys(arrayFields),...Object.keys(setFields),'runs','routes','fleet','reservations','born'].every(k=>Array.isArray(a[k])))return null
  if(a.D.length<1||a.D.length>12||a.H.length<1||a.H.length>36||a.H.length!==a.hc.length||
   !['dc','gates','Q','alarm','due'].every(k=>a[k].length===a.D.length))return null
  let valid=v=>Number.isInteger(v)&&v>=0&&v<322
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
 for(let [id,items] of Object.entries(arrayFields))items.splice(0,items.length,...a[id])
 for(let [id,items] of Object.entries(setFields)){items.clear();for(let v of a[id])items.add(v)}
 ;({t,score,limit,base,bridges,passes,signals,rings,nextHome,nextStation,nextDispatch,speed,runs,treeSeed}=a)
 n=D.length;c.lastLayout=a.layout;builds.length=0;draining=null;editing=null;flow.clear();flowClock=0
 born.clear();for(let [k,v] of a.born)born.set(k,v)
 missedTrips.clear()
 if(Array.isArray(a.rotation))for(let pair of a.rotation){
  if(!Array.isArray(pair))continue
  let [key,count]=pair
  if(Number.isInteger(key)&&key>=0&&key<322*n&&Number.isInteger(count)&&count>0&&count<=32)missedTrips.set(key,count)
 }
 links=a.routes.map(([u,v,curve])=>{let l=[u,v];if(curve)l.curve=curve;return l})
 cars.length=0
 for(let k of a.fleet){k.pose=footprint(k);if(!Number.isFinite(k.pose.x+k.pose.y+k.pose.s))throw Error('pose');cars.push(k)}
 locks.clear()
 for(let [v,i,pass] of a.reservations){
  if(!locks.has(v))locks.set(v,new Map())
  locks.get(v).set(cars[i],pass)
 }
 revision++;inspection=null;selected=null;camera=null;z=base;ox=oy=0
 clearing.clear();splashes.clear();mode(false);refreshTools()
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
return H.every(h=>near(h).some(v=>v!==i&&v!==other&&unlocked(v)&&!wet(v)&&!H.includes(v)&&!D.includes(v)&&!cutsBank(h,v)))}
// A vacant neighbour may itself be trapped behind a ring of shipyards.
// Keep every pier and at least one dry exit per shipyard on the same network.
function keepsAccess(site,extra=-1){
 let fresh=extra<0?null:gateFor(site,extra)
 if(extra>=0&&fresh==null)return false
 let mouths=new Set(gates)
 if(fresh!=null)mouths.add(fresh)
 let blocked=new Set([...H,...D,site,extra,...mouths])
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
const homeSite=i=>D.every(d=>gap2(d,i)>=16)&&gates.every(g=>gap2(g,i)>=9)&&leavesExits(i)
const depotSite=i=>X(i)>=43&&Y(i)>=43&&X(i)+43<=1380/base&&Y(i)+43<=840/base&&D.every(d=>gap2(d,i)>=4)&&H.every(v=>gap2(v,i)>=16)
// While the map fills, keep a few mutually compatible lots for later depots.
// This affects random growth only. The player can still build on any free tile.
function reserveLots(sites){
 if(n<4||n>=12)return []
 let lots=[]
 for(let i of sites)if(lots.every(v=>gap2(i,v)>=4)){
  lots.push(i)
  if(lots.length>2*(12-n)+2)return []
 }
 return lots.slice(0,13-n)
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
function grow(){
if(t>=nextStation&&n<12&&last===null&&!drag&&!handle){
let color=n%6,land=available(),h,dest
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
if(dest!==undefined&&h!==undefined){
if(n<6)home(h,color)
revision++;gates.push(gateFor(dest,h));D.push(dest);attachGate(gates[n]);dc.push(color);Q.push(1);alarm.push(0);due.push(t+demand(t).interval);born.set(dest,t);n++
nextStation=t+demand(t).station
if(z>base+.001){
let fits=i=>X(i)*z+ox>=28*z&&X(i)*z+ox<=1380-28*z&&Y(i)*z+oy>=28*z&&Y(i)*z+oy<=840-28*z
if(!fits(dest)||!fits(h)||!fits(gates[n-1]))zoom(base)
}
}else nextStation=t+3}
if(t>=nextHome&&last===null&&!drag&&!handle&&H.length<36-Math.max(0,6-n)){
let colors=[...new Set(dc)].sort((a,b)=>hc.filter(v=>v===a).length-hc.filter(v=>v===b).length)
for(let color of colors){
let i=district(color)
if(i!==undefined){home(i,color);break}}
nextHome=t+demand(t).home}}
// Build one dispatch plan for the entire fleet. Reserve scarce boats for
// urgent ports, including ports with only one feasible source.
function dispatch(){
 let free=new Map(),booked=Array(n).fill(0)
 for(let h of H)free.set(h,2)
 for(let k of cars){
  let available=free.get(k.h)
  free.set(k.h,!k.back&&k.a<1?0:Math.max(0,available-1))
  if(!k.back&&(k.turn==null||k.turn<.55))booked[k.j]++
 }
 let plans=[]
 for(let j=0;j<n;j++){
  if(Q[j]<=booked[j])continue
  let choices=[]
  for(let [h,slots] of free){
   if(!slots||hc[H.indexOf(h)]!==dc[j]||!connected(h,j))continue
   let p=path(h,D[j],null,null,true)
   if(!p)continue
   let k={j,h,p,a:0}
   if(!clearToMove(k))continue
   choices.push({k,cost:p.cost+(slots===1 ? .22 : 0),key:j*322+h})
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
 // One lantern at the intersection. Each lens faces its own incoming arm.
 let x=X(i),y=Y(i)
 disk(x+.7,y+1,12,'#08364b70')
 disk(x,y,11.6,'#ffefba')
 disk(x,y,10.4,'#12394d')
 for(let v of near(i)){
  if(!roads.has(edge(i,v)))continue
  let dx=X(v)-x,dy=Y(v)-y,f=7.1/Math.hypot(dx,dy)
  let green=lampState(i,v)===2
  disk(x+dx*f,y+dy*f,2.6,green?'#3bf597':'#ff5246')
 }
}
function nextBay(k){
 // Wait until a departing hull has left the shared turning space.
 if(cars.some(o=>o.j===k.j&&o.back&&o.a<.65))return -1
 let other=cars.find(o=>o!==k&&o.j===k.j&&o.bay!=null&&!o.back)
 if(!other)return 0
 if(other.bay!==0||other.turn==null||other.turn<.55)return -1
 return cars.some(o=>o!==k&&o!==other&&o.j===k.j&&o.bay!=null&&!o.back)?-1:1
}
// A waiting bow must stay outside the turning envelope, including the stern
// of boats swinging past a neighbouring inlet. Measure in world units.
const basinHold=47
const sharedPier=v=>gates.includes(v)&&degree(v)>=3
// When a turn comes immediately before a roundabout, its normal stop
// line can fall across the return lane. Reserve the circle from the
// previous junction so the turn itself stays clear for exiting boats.
function shortApproach(p,i){
 if(i<0||i+2>=p.length||!circles.has(p[i+2]))return false
 let a=p[i],b=p[i+1],c=p[i+2]
 if(circles.has(b)||degree(b)<3||gap2(b,c)!==1)return false
 return (X(b)-X(a))*(Y(c)-Y(b))!==(Y(b)-Y(a))*(X(c)-X(b))
}
function inBasin(k,v){
 if(k.turn!=null)return gates[k.j]===v&&(k.turn<.55||k.turn>2.15)
 let i=Math.floor(k.a),u=k.p[i],w=k.p[i+1],f=k.a-i
 if(k.admission===w&&k.p[i+2]===v&&shortApproach(k.p,i))return true
 if(w===v&&shortApproach(k.p,i-1))return true
 if(u!==v&&w!==v)return false
 if(D.includes(u)||D.includes(w)||k.admission===v)return true
 let distance=Math.hypot(X(w)-X(u),Y(w)-Y(u))
 return u===v?f*distance<35:(1-f)*distance<basinHold-.001
}
function basinBusy(v,k){
 return cars.some(o=>o!==k&&inBasin(o,v))
}
// Keep both reservations when boats use the two lanes of the same
// ordinary canal. A third crossing movement must wait for both sterns.
function crossingBusy(v,from,to,narrow){
 let entries=locks.get(v)
 if(!entries)return false
 let busy=false
 for(let [boat,pass] of entries){
  let i=Math.floor(boat.a),tail=narrow&&boat.p[i+1]!==from ? .65 : .32
  if(t>=pass.until&&!(boat.p[i]===v&&boat.a-i<tail&&cars.includes(boat))){
   entries.delete(boat);continue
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
for(let j=0;j<n;j++){
if(!large.has(j)&&served[j]>=12&&hc.filter(v=>v===dc[j]).length>=2&&!alarm[j]){
large.add(j);born.set(D[j],t)}
if(t>=due[j]){Q[j]++;due[j]+=orderGap(j)}
alarm[j]=Q[j]>=capacity(j)?alarm[j]+dt:0
if(alarm[j]>=15){dead=true;retireSlot();sound.cue('timeout');endGame(j);return}
}
if(tick){
 let left=56-second%56
 if(left===56){sound.cue('finish');reward()}

}
sampleFlow(dt)
if(t>=nextDispatch&&!dead){if(draining)tryUndo();dispatch();nextDispatch=t+.25}
for(let i of pending)if(!cars.some(k=>k.p.includes(i)))remove(i)
let busy=new Set()
// A green approach serves its oldest stationary boat first.
for(let k of cars){
 k.still=k.lastA===k.a&&k.turn==null?(k.still||0)+dt:0
 k.lastA=k.a
}
for(let k of [...cars].sort((a,b)=>b.still-a.still)){
if(k.turn!=null){
if(k.turn>=2.15&&cars.some(o=>o!==k&&o.j===k.j&&((o.turn!=null&&o.turn>2.15&&o.turn>k.turn)||(o.back&&o.a<.65))))continue
let before=k.turn
let unloading=before>=.55&&before<2.15&&cars.some(o=>o!==k&&!o.back&&o.j===k.j)
k.turn=Math.min(3.02,before+dt*(unloading?1.6:1))
// Wait in the berth instead of parking across the basin exit.
if(before<=2.15&&k.turn>2.15&&sharedPier(gates[k.j])&&
 (basinBusy(gates[k.j],k)||k.bay===1&&cars.some(o=>o.j===k.j&&o.bay===0&&!o.back)))k.turn=2.15
if(!clearToMove(k)){k.turn=before;continue}
if(before<.55&&k.turn>=.55){score++;if(score>bestScore){bestScore=score;try{localStorage.setItem(recordKey,score)}catch{}}served[k.j]++;Q[k.j]--}
if(k.turn>=3.02){delete k.turn;k.p=(draining&&path(D[k.j],k.h,k,null,true))||path(D[k.j],k.h)||k.p.reverse();k.a=0;k.back=true;k.pose=footprint(k)}
continue}
let i=Math.floor(k.a),u=k.p[i],v=k.p[i+1],f=k.a-i
if(k.still>1.25)reconsider(k,i)
if(!k.back&&v===D[k.j]&&k.bay==null){
 let slot=nextBay(k)
 if(slot<0)continue
 k.bay=slot}
let key=u+'>'+v
let dist=Math.hypot(X(u)-X(v),Y(u)-Y(v))
let step=dt*knots(u,v,express(u,v)?240:90)/dist
let front=cars.find(o=>{
if(o===k||o.turn!=null)return false
let b=Math.floor(o.a),r=o.a-b
if(o.p[b]===u&&o.p[b+1]===v)return (r>f||r===f&&cars.indexOf(o)<cars.indexOf(k))&&(r-f)*dist<27
if(o.p[b]===v&&o.p[b+1]===k.p[i+2]&&o.p[b+1]!=null)return (1-f)*dist+r*Math.hypot(X(v)-X(o.p[b+1]),Y(v)-Y(o.p[b+1]))<27
return false})
if(front||busy.has(key)&&f===0)continue
busy.add(key)
let basin=circles.has(v),reserve=basin||sharedPier(v)
// Hold outside the turn, then cruise through at normal canal speed.
let junction=basin||degree(v)>=3||lights.has(v)
let early=junction&&!reserve&&shortApproach(k.p,i)
// Adjacent 45-degree arms share space beyond the centre of the junction.
let narrow=junction&&near(v).some(w=>w!==u&&roads.has(edge(v,w))&&(X(w)-X(v))*(X(u)-X(v))+(Y(w)-Y(v))*(Y(u)-Y(v))>0)
let line=1-(narrow?Math.max(reserve?basinHold:0,dist<70?52:46):reserve?basinHold:lights.has(v)?STOP_LINE+13:28)/dist
if(early)line=Math.min(line,.43)
// If the last junction is just outside the pool, reserve the berth before
// entering that junction. Never queue on the circular lane itself.
let docking=!k.back&&(k.p[i+2]===D[k.j]||junction&&k.p[i+2]===gates[k.j]&&k.p[i+3]===D[k.j])
let berthLine=junction?Math.min(.49,line):circles.has(u)?.67:.49
if(docking&&k.bay==null&&f+step>=berthLine&&nextBay(k)<0){
 step=Math.max(0,berthLine-f)
 if(step===0)continue
}
if(junction&&f+step>=line){
let admitted=k.admission===v
if(!admitted){
let exit=k.p[i+2]
let occupied=reserve?basinBusy(v,k):crossingBusy(v,u,exit,narrow)||early&&basinBusy(exit,k)
// A diagonal between adjacent junctions has only one safe waiting position.
let single=exit!=null&&X(exit)!==X(v)&&Y(exit)!==Y(v)&&!express(v,exit)&&degree(exit)>=3
let blocked=exit!=null&&cars.some(o=>{
 if(o===k||o.turn!=null)return false
 let index=Math.floor(o.a)
 if(o.p[index]!==v||o.p[index+1]!==exit)return false
 let clearance=single?56:degree(exit)<3?54:32
 return (o.a%1)*Math.hypot(X(v)-X(exit),Y(v)-Y(exit))<clearance
})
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
const groveDay=[
 ['#1e655c','#318772','#56ac7a','#91ce77'],
 ['#386f4e','#629c51','#8bbe58','#c6df7c'],
 ['#265e50','#458a57','#6eb85d','#a5d970']
]
const groveDusk=[
 ['#16394c','#215467','#327678','#58a097'],
 ['#1e4458','#29606b','#4a8984','#7bb79a'],
 ['#1a354c','#205367','#387b80','#70a994']
]
function tree(x,y,r,k){
 let col=(marine?groveDusk:groveDay)[k%3]
 disk(x+r*.55,y+r*.62,r*1.06,marine?'#10264245':'#28594036')
 disk(x,y+r*.18,r,col[0]);disk(x-r*.06,y-r*.08,r,col[1])
 disk(x-r*.29,y-r*.27,r*.71,col[2])
 disk(x+r*.32,y-r*.38,r*.43,col[2])
 disk(x-r*.42,y-r*.53,r*.32,col[3])
 if(k===2){disk(x+r*.38,y-1,1.6,'#ffad3e');disk(x-2,y+r*.21,1.6,'#ffe071')}
}
function grove(k){
 if(k===6){mill(0,0);return}
 if(k===4||k===5){field(k);return}
 let sign=k%2?1:-1
 tree(sign*8,-10,6,k%2)
 tree(-sign*6,-3,k===3?10:13,k%3)
 tree(sign*9,6,8.5,(k+1)%3)
 if(k!==3)tree(-sign*5,12,4.6,1)
}
function field(k){
 g.save();g.rotate(k===4?-.29:.22)
 let wheat=k===4,earth=marine?'#3a626f':'#ac934d'
 rect(1,3,41,31,5,marine?'#16385466':'#61833a50')
 rect(0,0,41,31,4,marine?'#88a38a':'#ffedaf')
 rect(0,0,37,27,2,earth)
 for(let y=-10;y<=10;y+=5){
  rect(0,y,35,4,0,marine?wheat?'#ab9456':'#41796b':wheat?'#e6ae4b':'#81a84b')
  rect(-.5,y-1,34,1.7,0,marine?wheat?'#e3bd78':'#95b87d':wheat?'#ffe18a':'#bcdc66')
 }
 for(let x of [-14,-5,5,14])rect(x,0,1.5,25,0,marine?'#28445961':'#8449302f')
 tree(17,11,5,0);tree(12,15,3,1)
 g.restore()
}
function mill(x,y){
 g.save();g.translate(x,y)
 disk(6,10,13,marine?'#16233961':'#36594e37')
 poly(marine?'#a4c9cd':'#fff2cc',-11,13,-6,-14,6,-14,11,13)
 poly(marine?'#5387a0':'#dbac70',4,13,1,-14,6,-14,11,13)
 rect(0,9,7,10,2,'#805342')
 rect(-.4,8,3,4,0,marine?'#ffdd76':'#f4bf66');lantern(-.4,8)
 rect(0,-18,1.5,12,0,'#715542')
 poly('#f16a40',0,-24,12,-22,0,-19)
 poly('#b84433',-11,-10,0,-20,11,-10)
 poly('#ff7c45',-11,-11,0,-20,3,-11)
 g.translate(0,-6);g.rotate(.55)
 for(let k=0;k<4;k++){
  g.rotate(Math.PI/2)
  rect(0,-10,2.5,22,0,'#815343')
  rect(2,-16,6.5,12,1,'#cb9b61')
  rect(1.5,-16,5.5,11,0,'#fffae1')
 }
 disk(0,0,3.7,'#6c533e');disk(-.5,-.5,2,'#ffbf59')
 g.restore()
}
// A small reusable sheet also keeps dense groves inexpensive while panning.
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
  if(!groveSheet)groveSheet=c.makeSheet(7*s,s)
  if(!groveSheet||groveSheet===c.sprites){groveSheet=false;return}
  let ctx=groveSheet.getContext('2d')
  if(!ctx||ctx===g||ctx===c.layer.ctx){groveSheet=false;return}
  g=ctx
  if(g.clearRect){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,7*s,s)}
  else groveSheet.width=7*s
  for(let k=0;k<7;k++){g.setTransform(groveScale,0,0,groveScale,(k+.5)*s,s/2);grove(k)}
  c.groves=groveSheet;groveTheme=marine;groveEpoch=c.epoch
 }catch(e){groveSheet=false}finally{g=prev}
}
function foliage(){
 let now=Date.now(),millPlaced=false
 for(let i=0;i<322;i++){
  if(!scenery(i)||!unlocked(i))continue
  let v=(i*43+treeSeed)%29,k=v%4,coast=near(i).some(wet)
  if(!coast){
   if(!millPlaced&&i>45&&i%23>0&&v<10){k=6;millPlaced=true}
   else if(v%5===0||i%6===0)k=4+i%2
  }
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
function drawLand(){
 let wash=marine?'#3c607a':'#cedf9e',pale=marine?'#4c7489':'#e7edb6'
 g.fillStyle=marine?'#436782':'#dfeaac';g.fillRect(-5000,-5000,12000,12000)
 function meadow(x,y,w,h,f){
  g.save();g.translate(x,y);g.scale(w,h)
  g.beginPath();g.moveTo(-1,.1);g.quadraticCurveTo(-.68,-.9,.06,-.94)
  g.quadraticCurveTo(1.1,-1.05,.97,-.14);g.quadraticCurveTo(.89,.63,.45,.66)
  g.quadraticCurveTo(.07,.7,-.23,.92);g.quadraticCurveTo(-1.16,1.32,-1,.1)
  g.fillStyle=f;g.fill();g.restore()
 }
 meadow(-10,75,330,250,wash);meadow(45,215,180,125,marine?'#35566d':'#c5dc96')
 meadow(347,600,300,185,wash);meadow(732,40,210,216,wash)
 meadow(1120,580,310,240,wash);meadow(1115,27,250,158,pale)
 meadow(598,316,256,164,pale);meadow(40,700,179,143,pale)
 // Three batched paths for the whole field, including tiny grass tufts.
 for(let layer=0;layer<3;layer++){
  g.beginPath()
  for(let i=0;i<322;i++){
   if(wet(i)||!visible(X(i),Y(i)))continue
   let a=(i*137+treeSeed)%251,b=(i*191+treeSeed)%257
   let x=X(i)+a%51-25,y=Y(i)+b%49-24
   if(!layer){
    g.moveTo(x,y);g.lineTo(x+2+a%4,y)
    if(a%3===0){g.moveTo(x-3,y+3);g.lineTo(x-5,y);g.moveTo(x-3,y+3);g.lineTo(x-2,y-1)}
   }else if(a%6===1){
    if(layer===1){g.moveTo(x+6,y+3);g.lineTo(x+6.5,y+3);g.moveTo(x+10,y-2);g.lineTo(x+10.5,y-2)}
    else{g.moveTo(x+13,y+2);g.lineTo(x+14,y+2)}
   }
  }
  ink(layer?3:1.9,layer===1?(marine?'#acd6ce':'#fffef1'):layer===2?'#f6b654':marine?'#25495d45':'#638b3c50')
 }
 drawRiver()
 riverEdge()
 foliage()
}
function renderLand(){drawLand()}
function terrain(){
 renderLand()
if(last!=null||stop||signal||ringMode||high||erase||$('bridge').className==='on'){
let w=60*Math.floor((1380/base+4)/60),h=60*Math.floor((840/base+4)/60)
g.save();g.beginPath();g.rect(-2000,-2000,5500,2000);g.rect(-2000,0,2000,h);g.rect(w,0,3500-w,h);g.rect(-2000,h,5500,3000-h);g.clip()
g.beginPath()
let l=Math.floor((viewLeft+viewTop)/13)*13
for(let m=l;m<=viewRight+viewBottom;m+=13){g.moveTo(m-viewTop,viewTop);g.lineTo(m-viewBottom,viewBottom)}
ink(3,marine?'#10233926':'#34405316');g.restore()
g.beginPath();for(let x=0;x<=w;x+=60){g.moveTo(x,0);g.lineTo(x,h)}
for(let y=0;y<=h;y+=60){g.moveTo(0,y);g.lineTo(w,y)}ink(1,marine?'#ddf7ff4a':'#3041562b')
if($('bridge').className==='on')for(let i=0;i<322;i++)if(wet(i)&&unlocked(i))rect(X(i),Y(i),54,54,9,'#fffff84d')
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
 let title=names[color]+'色'+(depot>=0?'仓库':'船坞')
 let report=title+'未接通 · 请连接同色'+(depot>=0?'船坞':'仓库入口')
 if(depot>=0)report=title+'断航 · 待送 '+Q[depot]+'/'+capacity(depot)+' · 连接同色船坞'
 if(best){
  let j=best.j,active=cars.filter(k=>!k.back&&k.j===j&&(k.turn==null||k.turn<.55)).length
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
 if(showHeat&&!detail&&R.size)return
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
if(high||ringMode||signal)for(let i of R){
if(!high&&degree(i)<3||high&&(circles.has(i)||!inletFree(i))||ringMode&&wet(i))continue
if(circles.has(i)){g.beginPath();g.arc(X(i),Y(i),35,0,7);ink(3,'#fffce6');continue}
disk(X(i),Y(i),9,'#269795');disk(X(i),Y(i),5,'#fff9eb')}
if(start!=null&&hover>=0&&hover!==start){
g.save();if(g.setLineDash)g.setLineDash([8,8]);g.beginPath();g.moveTo(X(start),Y(start));g.lineTo(X(hover),Y(hover));ink(7,'#d63f7599');g.restore()}
}
function offset(a,b){let l=links.find(l=>l.includes(a)&&l.includes(b));if(!l)return [0,0];return l.curve||[-(Y(l[1])-Y(l[0]))*.12,(X(l[1])-X(l[0]))*.12]}
function flyway(a,b,index){
let x=X(a),y=Y(a),u=X(b),v=Y(b),m=(x+u)/2,n=(y+v)/2,[dx,dy]=offset(a,b)
g.save();g.translate(4,7)
g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(m+dx*2,n+dy*2,u,v);ink(35,'#13364645');g.restore()
g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(m+dx*2,n+dy*2,u,v)
ink(37,'#5b483c');ink(34,'#ffcd85');ink(29,'#25677e');ink(26,marine?'#88cddd':'#a4ebeb');ink(20,marine?'#4c9fbc':'#59c6da')
g.globalAlpha=.98
for(let i of [a,b]){
 disk(X(i),Y(i),10,'#214358');disk(X(i),Y(i),7,'#ffe5a1');disk(X(i),Y(i),4.6,'#2c839a')
}
linkNumber(m+dx,n+dy,index)}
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
function yardPose(sec,bay){
 // The approach and departure match the two canal lanes at the mouth.
 let y=bay===1?16:-16
 if(sec>=.55&&sec<=2.15)return [-16,y,0]
 let enter=sec<.55,u=enter?sec/.55:(sec-2.15)/.87
 u=Math.max(0,Math.min(1,u))
 let v=1-u
 let p=enter?[-28,8,-21,8,-24,y,-16,y]:[-16,y,-7,y,-21,-8,-28,-8]
 function at(i){return v*v*v*p[i]+3*v*v*u*p[i+2]+3*v*u*u*p[i+4]+u*u*u*p[i+6]}
 function tangent(i){return v*v*(p[i+2]-p[i])+2*u*v*(p[i+4]-p[i+2])+u*u*(p[i+6]-p[i+4])}
 return [at(0),at(1),Math.atan2(tangent(1),tangent(0))]
}
// A long aqueduct can approach a road at any angle. Round its landing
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
 return [X(h)+(s*s*ax+f*f*bx)/den-8*Math.sin(angle),
         Y(h)+(s*s*ay+f*f*by)/den+8*Math.cos(angle),angle,1]
}
const berthDepth=12,berthLane=7
function carPose({p,a,j,h:homeCell,turn,bay}){
if(turn!=null){
let [px,py,dir]=yardPose(turn,bay),q=heading(j),x=px
return [X(D[j])+x*Math.cos(q)-py*Math.sin(q),Y(D[j])+x*Math.sin(q)+py*Math.cos(q),dir+q,.78]}
let i=Math.floor(a),u=p[i],v=p[i+1],b=a-i
let center=Math.round(a)
if(center>0&&center<p.length-1&&!circles.has(p[center])){
 let h=p[center],l=p[center-1],r=p[center+1]
 if(express(l,h)||express(h,r)){
  let pose=landingTurn(l,h,r,a-center)
  if(pose)return pose
 }else if((X(h)-X(l))*(X(r)-X(h))+(Y(h)-Y(l))*(Y(r)-Y(h))<0)
  return tightTurn(l,h,r,a-center+.5,8)
}
if(center>0&&center<p.length-1&&circles.has(p[center])){
let h=p[center],l=p[center-1],r=p[center+1],theta=v=>Math.atan2(Y(v)-Y(h),X(v)-X(h))
let ang=theta(l),sweep=(ang-theta(r)+Math.PI*2)%(Math.PI*2)
let delta=Math.min(.68,sweep*.47)
function orbit(t){
 let start=ang-delta,end=ang-sweep+delta
 let pt=(q,d)=>[Math.cos(q)*d,Math.sin(q)*d]
 const join=.235
 if(t>=join&&t<=1-join)return pt(start+(end-start)*(t-join)/(1-join*2),channelRadius)
 let entering=t<join,q=entering?ang:theta(r),v=entering?l:r
 let w=(entering?t:1-t)/join,k=1-w,sign=entering?-1:1
 let distance=Math.hypot(X(v)-X(h),Y(v)-Y(h))*.5
 let e=entering?start:end
 let A=pt(q,distance),lane=pt(q+Math.PI/2,sign*8),E=pt(e,channelRadius)
 let approach=pt(q,Math.min(9,(distance-channelRadius)*.59))
 let tangent=pt(e+Math.PI/2,sign*Math.min(5,Math.max(2.3,(sweep-2*delta)*6)))
 return A.map((x,i)=>(x+lane[i])*(k*k*k+3*k*k*w)-3*k*k*w*approach[i]+E[i]*(w*w*w+3*k*w*w)-3*k*w*w*tangent[i])}
let f=a-center+.5,[px,py]=orbit(f),[ax,ay]=orbit(Math.min(1,f+.001)),[bx0,by0]=orbit(Math.max(0,f-.001))
return [X(h)+px,Y(h)+py,Math.atan2(ay-by0,ax-bx0),1]}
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
// Keep the bow on the actual berth, easing onto the normal lane before
// the first bend. Returning boats use the other side of the same opening.
let outbound=p[0]===homeCell,fromHome=outbound?a:p.length-1-a
if(homeCell!=null&&fromHome<.5){
 let blend=(1-2*fromHome)**2,offset=(outbound?1:-1)*berthDepth*blend
 let lane=8+(berthLane-8)*blend,cs=Math.cos(angle),sn=Math.sin(angle)
 return [x+offset*cs-lane*sn,y+offset*sn+lane*cs,angle,1-.2*blend]
}
let approach=Math.max(0,1-2*(D[j]===p[0]?a:p.length-1-a)),q=heading(j)
return [x-8*Math.sin(angle)-28*approach*Math.cos(q),y+8*Math.cos(angle)-28*approach*Math.sin(q),angle,1-.22*approach]}
// Test the same oriented footprint used by the renderer, including scaled yard cars.
function footprint(k){
let [x,y,a,size]=carPose(k)
return {x,y,c:Math.cos(a),s:Math.sin(a),l:9.65*size,w:5.55*size}}
function overlap(a,b){
let x=b.x-a.x,y=b.y-a.y
if(x*x+y*y>500)return false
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
function setCircle(i,enable){
if(circles.has(i)===enable)return true
if(enable&&cars.filter(k=>inBasin(k,i)).length>1)return false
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
// The outer bank and all feeder canals share the same five shoreline passes.
function basinMouth(route,i,v){
 let dx=X(v)-X(i),dy=Y(v)-Y(i),d=Math.hypot(dx,dy),u=dx/d,w=dy/d
 // Both shoulders leave the straight reach tangentially, then meet the circular bank.
 let r=16.5,reach=37,bend=(reach*reach-r*r)/(2*r)
 let along=r*reach/(r+bend),across=r*bend/(r+bend),control=r*r/along
 for(let side of [-1,1]){
  route.moveTo(X(i)+u*reach,Y(i)+w*reach)
  route.quadraticCurveTo(X(i)+u*control,Y(i)+w*control,X(i)+along*u-side*across*w,Y(i)+along*w+side*across*u)
 }
}
const channelRadius=24
function beaconIsland(i){
 g.save();g.translate(X(i),Y(i))
 disk(1.5,2,13,'#104d6345')
 disk(0,0,13.3,'#95ede0');disk(0,0,12.1,'#976e4d')
 disk(0,-.9,11.7,'#ffdb94');disk(0,-1.7,9.7,marine?'#8bc291':'#a5cc6b')
 // Short stone breakwater, shrubs and a striped harbour light.
 for(let [x,y,r] of [[-8,2,2.8],[-5,5,2.2],[6,-5,2.7],[8,-2,2]]){
  disk(x+.4,y+1,r,'#33775c');disk(x,y,r,'#519951');disk(x-.6,y-.7,r*.52,'#c6e578')
 }
 poly('#36443859',-4,3,2,9,7,8,10,5,3,-2)
 disk(0,1,6.3,'#754840');disk(0,0,6.1,'#fff9dc')
 disk(0,-1,5.2,'#ba3b30');disk(0,-2.8,5,'#fc6745')
 disk(0,-4.5,4.1,'#fff9d8');disk(0,-6,4.4,'#803e34')
 disk(0,-7,4.3,'#ff5f3d');disk(-.5,-7.7,2.4,'#ffb03c');disk(-1,-8.3,1.6,'#fffbc1');lantern(-.5,-7.7)
 g.restore()
}
function basinFlow(i){
 g.save();g.translate(X(i),Y(i));g.rotate(-t*.46)
 for(let n=0;n<2;n++){
  let r=channelRadius,a=-t*.46+n*Math.PI
  // Fade just the current mark in the wake of a passing hull.
  let alpha=1
  for(let k of cars){
   let dx=k.pose.x-X(i),dy=k.pose.y-Y(i)
   if(dx*dx+dy*dy>48*48)continue
   let gap=Math.atan2(dy,dx)-a-.24
   alpha=Math.min(alpha,Math.max(0,(.78-Math.cos(gap))*2.7))
  }
  g.globalAlpha=alpha
  g.beginPath();g.arc(0,0,r,.11,.91);ink(2.1,'#d6fff5a8')
  g.beginPath();g.arc(0,0,r+3.7,.59,1.06);ink(1.3,'#cefeff89')
  g.beginPath();g.moveTo(r-3.4,3.7);g.lineTo(r,-.8);g.lineTo(r+3.3,3.7);ink(2.3,'#eafff5e8')
  g.rotate(Math.PI)
 }
 g.restore()
}
// Both banks, including the wooden walls over the river, follow a single
// centreline. Terminal lights are located on the tangent at the landfall.
function lockLanding(i,v,deck,lightsAtBank){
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
  let a=x-sign*dy/d*21.1-dx/d*2.6,b=y+sign*dx/d*21.1-dy/d*2.6
  if(lightsAtBank.every(([u,w])=>(u-a)**2+(w-b)**2>64))lightsAtBank.push([a,b,sign])
 }
}
// The centreline is independent of pan, DPI, draw order and bank colours.
// Retain one 20-point fillet per occupied bend. An edited arm replaces it.
const bendsByCell=new Array(322)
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
function streets(){
let route=new Trace(),deck=new Trace(),joints=[],lightsAtBank=[],crossing=false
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
 reach(route,i,vs)
 if(wet(i)&&vs.length){
  crossing=true;reach(deck,i,vs)
  if(vs.length!==2)joints.push(i)
  for(let v of vs)if(!wet(v))lockLanding(i,v,deck,lightsAtBank)
 }
 for(let v of vs)if(!R.has(v)){route.moveTo(X(v),Y(v));route.lineTo((X(i)+X(v))/2,(Y(i)+Y(v))/2)}
}
// Round the inside of each branch at T and cross intersections.
for(let i of R){
let arms=near(i).filter(v=>roads.has(edge(i,v)))
if(arms.length<3)continue
if(circles.has(i)){for(let v of arms)basinMouth(route,i,v);continue}
for(let a of arms)for(let b of arms)if(a<b){
let ax=X(a)-X(i),ay=Y(a)-Y(i),bx=X(b)-X(i),by=Y(b)-Y(i)
if(ax*bx+ay*by!==0)continue
let x=X(i),y=Y(i),r=26/Math.hypot(ax,ay)
route.moveTo(x+ax*r,y+ay*r);route.quadraticCurveTo(x,y,x+bx*r,y+by*r)
}}
// Finish the entire canal network over the deck in one pass per colour.
// Every merging arm cuts its own clear opening through the parapet.
const pools=D.map((_,j)=>poolShape(j))
function bank(w,f){
 // Water and canals share every shoreline layer, including bends and tees.
 let inset=(43-w)/2
 for(let p of pools)rect(p.x,p.y,p.w-2*inset,p.h-2*inset,p.r-inset,f)
 g.lineWidth=w;g.strokeStyle=f;route.draw(g,false)
 for(let i of circles)disk(X(i),Y(i),16.5+w/2,f)
}
bank(43,marine?'#30546c':'#8eac63');bank(40,marine?'#dfc695':'#ffebaf')
if(crossing){
 g.save();g.lineCap='butt';g.lineJoin='round'
 for(let [w,f] of [[49,'#634937'],[46,'#c38247'],[42,'#f4c17e'],[39,'#ffdf9d']]){
  g.lineWidth=w;g.strokeStyle=f;deck.draw(g,false)
  for(let i of joints)disk(X(i),Y(i),w/2,f)
 }
 g.restore()
 for(let [x,y,side] of lightsAtBank){
  disk(x,y,4,'#74503a');disk(x,y,3.1,'#fff8dd')
  disk(x,y,1.85,side>0?'#f4623e':'#157d65')
 }
}
bank(36,border());bank(33,marine?'#76c5cf':'#83e4ce');bank(28,road())


}
let mapKey='',mapRevision=0
function staticMap(){
terrain();for(let j=0;j<n;j++)warehouseShadow(j)
for(let i of H){
 let v=outlet(i)
 g.save();g.translate(X(i),Y(i))
 if(v!=null&&X(i)!==X(v)&&Y(i)!==Y(v))g.rotate(Math.PI/4)
 castShadow(0,0,41,41,5,v!=null&&X(i)!==X(v)&&Y(i)!==Y(v)?6:10,marine?'#21324442':'#4d435631')
 g.restore()
}
streets()
for(let i of circles)beaconIsland(i)

g.save();g.globalAlpha=handle||high?.91:last!=null?.29:.79
links.forEach(([a,b],i)=>{g.save();flyway(a,b,i);g.restore()});g.restore()

for(let j=0;j<H.length;j++)building(H[j],C[hc[j]],false)
for(let j=0;j<n;j++)building(D[j],C[dc[j]],true)
}
function renderMap(s,d,mx,my){
let layer=c.layer
if(!layer||drag||handle||camera||clearing.size){mapKey='';staticMap();return}
let key=[revision,mapRevision,c.width,c.height,c.epoch,s,d,mx,my,z,ox,oy,marine,stop,high,erase,signal,ringMode,last!=null,$('bridge').className,n,H.length,large.size,links.length,...circles].join(':')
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
const booked=new Uint8Array(12),sailing=new Set()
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
if(hover>=0&&!drag)rect(X(hover),Y(hover),52,52,10,rightDrag||erase?'#cd445539':'#53809c19')
for(let k of cars){
let h=k.h,v=k.p[k.back?k.p.length-2:1]
if(v==null||roads.has(edge(h,v)))continue
g.beginPath();g.moveTo(X(h),Y(h));g.lineTo(X(v),Y(v));ink(29,'#31aabb88')}
booked.fill(0);sailing.clear()
for(let k of cars){
 sailing.add(k.h)
 if(!k.back&&(k.turn==null||k.turn<.55))booked[k.j]++
}
for(let j=0;j<n;j++){
if(!Q[j]||!visible(X(D[j]),Y(D[j])))continue
let q=heading(j)
g.save();g.translate(X(D[j])+20*Math.cos(q)-1,Y(D[j])+20*Math.sin(q)-3)
let reserved=booked[j]
for(let m=0;m<Math.min(Q[j],capacity(j));m++){
let x=large.has(j)?(m%3-1)*10:(m%2-.5)*11,y=(Math.floor(m/(large.has(j)?3:2))-1)*10
let waiting=m<Q[j]-reserved
if(!stampSprite(6,waiting?1:0,x,y))paintCrate(x,y,waiting)}
g.restore()}
drawGuides()
if(start!==null)rect(X(start),Y(start),22,22,11,'#ffb54b')
paintHeat()
drawNavigation()
for(let i of pending)label('×',X(i),Y(i)+8,25,'#f89177')
currentMarks()
for(let i of circles)basinFlow(i)
for(let [i,at] of splashes){
 let a=(Date.now()-at)/360
 if(a>=1||!R.has(i)){splashes.delete(i);continue}
 g.save();g.globalAlpha=1-a;g.beginPath();g.arc(X(i),Y(i),4+12*a,0,7);ink(2.6,'#e4ffff')
 for(let h=0;h<3;h++){let angle=h*2.1+i,dist=8+15*a;disk(X(i)+Math.cos(angle)*dist,Y(i)+Math.sin(angle)*dist-5*Math.sin(a*Math.PI),2.3,'#effffc')}
 g.restore()
}
for(let i of lights)drawLights(i)
idleFleet(sailing);for(let k of cars)vessel(k)
badgeTargets.length=0
let badgeScale=Math.min(1.75,Math.max(1,.84/(s*z)))
for(let j=0;j<n;j++){
let x=X(D[j]),y=Y(D[j]),v=gates[j]===D[j]-23?y+39:gates[j]===D[j]+23?y-39:y-32
if(alarm[j]>0){
 // Keep the cargo and the pool visible. The small timer is also a touch target.
 let q=heading(j),rx=x+20*Math.cos(q)-1,ry=y+20*Math.sin(q)-3
 let scale=Math.max(.65,Math.min(2.1,.68/(s*z)))
 let offset=21+scale*15,vertical=Math.abs(Math.sin(q))>.5
 let bx=rx,by=ry
 if(vertical)bx+=mx+(rx*z+ox)*s+offset*s*z<w-62?offset:-offset
 else by+=my+(ry*z+oy)*s-offset*s*z>62?-offset:offset
 let color=alarm[j]>10?'#b72334':'#d63e32'
 g.save();g.translate(bx,by);g.scale(scale,scale)
 disk(0,0,19.5,'#fff9e9');disk(0,0,17.5,color)
 g.beginPath();g.arc(0,0,15,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-alarm[j]/15));ink(2.6,'#ffdd84')
 label(Math.ceil(15-alarm[j]),0,6,17,'#ffffff');g.restore()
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
function warehouseShadow(j){
 let d=D[j],q=heading(j)
 // Dry ground is limited to the footprint of the shed.
 let x=X(d)+18*Math.cos(q),y=Y(d)+18*Math.sin(q)
 rect(x+4,y+6,47,44,7,'#35414232')
}
// Keep the mouth aligned with the saved pier; never turn a nearby independent
// canal into a second visual inlet. All dimensions are in map coordinates.
function apron(j){
 let i=D[j],v=gates[j],a=i-v,b=Math.abs(a)===1?a*23:-a/23
 function room(side){
  let width=44
  for(let c of [i,v]){
   let u=c+side
   if(!near(c).includes(u)||!unlocked(u)||wet(u)||D.includes(u)||gates.includes(u))return 30
   if(circles.has(u))return 29
   if(R.has(u)&&!roads.has(edge(u,v)))width=33
  }
  return width
 }
 let front=86,u=v-a
 if(!near(v).includes(u)||!unlocked(u)||wet(u)||D.includes(u)||gates.includes(u))front=73
 // Preserve legacy traffic by placing the former junction outside the mouth.
 if(circles.has(v))front=45
 else if(degree(v)>2||links.some(l=>l.includes(v))&&degree(v)>1)front=36
 return {front,rear:43,left:room(-b),right:room(b)}
}
function poolShape(j){
 let d=D[j],q=heading(j),{front,left,right}=apron(j)
 let end=7,m=(end-front)/2,k=(right-left)/2
 let x=X(d)+m*Math.cos(q)-k*Math.sin(q),y=Y(d)+m*Math.sin(q)+k*Math.cos(q)
 let vertical=X(gates[j])===X(d),l=front+end,b=left+right
 return {x,y,w:vertical?b:l,h:vertical?l:b,r:Math.min(28,l*.44,b*.44)}
}
// Timber boathouses face the first excavated canal tile. Roof lighting stays upright.
function portRoof(x,y,f,w,h){
 // Sloped zinc roof above the timber sill, with a sunlit seam.
 rect(x+2,y+5,w+2,h+1,4,'#553b3292')
 rect(x,y+4,w,h+1,4,'#895134')
 rect(x,y+2,w,h+2,3,'#ffdf9e')
 rect(x,y+1,w+2,h+2,4,tint(f,-.47))
 rect(x,y,w,h,3,f)
 rect(x,y-h*.23,w,h*.54,2,tint(f,.25))
 for(let u=-w*.33;u<w*.41;u+=w/4.5)rect(x+u,y,1,h-2,0,'#ffffff43')
 rect(x,y,w,2,1,tint(f,-.21));rect(x,y-1,w,1,0,'#fff5ce9e')
 rect(x,y-h*.5+1,w-4,1.5,0,'#fff6c790')
}
// Static pools of light, painted once with the bank. Translucent discs
// avoid per-frame shadow blur and keep the lock signals distinguishable.
function lantern(x,y){
 if(!marine)return
 disk(x,y,14,'#ffb54012');disk(x,y,9,'#ffbe5024')
 disk(x,y,5,'#ffb53565');disk(x,y,2.75,'#ffbd3e')
 disk(x,y,1.95,'#fffad3')
}
function bollard(x,y){
 disk(x+.7,y+1,2.8,'#554134');disk(x,y,2.4,'#fff3cd');disk(x,y,1.15,'#81563a')
}
function pier(x,y,w){
 rect(x,y+1.8,w+1,7,2,'#07496063')
 rect(x,y+.7,w+1,6.5,2,'#825337')
 rect(x,y,w,5.4,1.5,'#efb871')
 for(let u=-w/2+4;u<w/2;u+=5)rect(x+u,y,1,4,0,'#bc7941')
 rect(x,y-1.9,w-2,1.3,0,'#ffe6ae')
 bollard(x+w/2-2,y);bollard(x-w/2+2,y)
 lantern(x+(x>0?1:-1)*(w/2-2),y)
}
function warehouseRoof(f,big){
 let w=big?44:40,h=big?42:38
 rect(6,8,w+3,h+4,6,'#34435838')
 rect(1,5,w+3,h+4,5,'#523e36')
 rect(0,4,w+2,h+3,4,'#ffe2a7')
 for(let x of [-13,-5,5,13])rect(x,h/2+4,5,3.6,0,marine?'#ffb54e':'#674134')
 rect(0,1,w+3,h+3,5,tint(f,-.5))
 rect(0,-1,w+1,h+1,4,tint(f,-.25))
 rect(0,-2,w,h-1,4,f)
 rect(0,-h*.29,w,h*.44,3,tint(f,.24))
 for(let x=-w/2+4;x<w/2;x+=6)rect(x,-2,1.3,h-4,0,'#fff9e235')
 rect(0,-h*.5,w-5,2,1,'#ffffff9c')
 rect(0,-1,w,2,0,tint(f,-.22));rect(0,-2,w,1,0,'#ffebce99')
 if(big){for(let y of [-18,16])rect(0,y,38,2.2,1,'#ffe6a3')}
 // Lit transoms stay at the eaves so the crate grid is always unobstructed.
 for(let x of [-1,1]){
  let px=x*(w/2-2.7)
  rect(px,3,3.6,12,1,tint(f,-.48))
  for(let y of [0,5])rect(px,y,2.5,3.7,0,marine?'#ffd769':'#fff2c6')
 }
}
function building(i,f,warehouse){
g.save();g.translate(X(i),Y(i))
if(warehouse){
let j=D.indexOf(i),q=heading(j),dx=Math.cos(q),dy=Math.sin(q)
let big=large.has(j),{left,right}=apron(j)
g.save();g.rotate(q)
// Two short side piers frame a single navigable basin.
rect(19,1,44,53,6,'#77553e')
rect(19,-1,43,51,5,'#e2a962')
for(let side of [-1,1]){
 let y=side*Math.min(31,(side<0?left:right)-1)
 pier(-10,y,36)
 if(marine){
  rect(-22,y-side*6,7,1.7,0,'#fff3a885')
  rect(-20,y-side*9,4,1.2,0,'#ffe7a57a')
 }
}
rect(-1,1,13,5,2,'#875d3b')
rect(-1,0,13,4,1.8,'#ffcf84')
bollard(-6,0)
g.restore()
g.translate(20*dx-1,20*dy-3)
warehouseRoof(f,big)
}else{
let v=outlet(i),a=v==null?Math.PI/2:Math.atan2(Y(v)-Y(i),X(v)-X(i))
g.save();g.rotate(a)
rect(0,2,44,45,7,'#916343');rect(0,0,44,44,6,'#efbf78')
rect(9,0,28,33,4,border());rect(11,0,27,30,4,road())
if(v!=null)rect(20,0,16,31,2,road())
for(let side of [-1,1]){
 pier(9,side*17,27)
}
g.restore()
// Align the short roof edge with the mouth for all eight directions.
// Keep the painted anchor upright, including on the diagonal slips.
let x=-Math.cos(a)*12,y=-Math.sin(a)*12-2
let diagonal=v!=null&&X(i)!==X(v)&&Y(i)!==Y(v),side=Math.abs(Math.cos(a))>.5
g.save();g.translate(x,y)
g.save()
if(diagonal)g.rotate(Math.sign(Math.sin(2*a))*Math.PI/4)
portRoof(0,0,f,side?21:33,side?33:21)
g.restore()
g.scale(1.16,1.16)
disk(0,-4,2.8,'#fffee8');disk(0,-4,1.1,f)
g.beginPath();g.moveTo(0,-2);g.lineTo(0,5);g.moveTo(-3.5,-.6);g.lineTo(3.5,-.6)
g.moveTo(-5.6,1.6);g.quadraticCurveTo(-4,5,0,5.5);g.quadraticCurveTo(4,5,5.6,1.6);ink(2.1,'#fffde8')
g.restore()
}
g.restore()}
// Pack six colours, loaded/empty hulls and both cargo markers in one small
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
   if(col<6)paintBoat(C[col],row===1)
   else paintCrate(0,0,row===1)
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
function paintCrate(x,y,waiting){
 rect(x+.65,y+1,9.8,9.8,2,'#143843a6')
 rect(x,y,9,9,1.5,waiting?'#fff7d8':'#9cf3e0')
 rect(x,y-3,7,1,0,'#ffffffa8')
 rect(x,y,2.4,8,0,waiting?'#c47934':'#08766e');rect(x,y,8,1,0,'#73402463')
}
function craft(x,y,a,f,size,loaded){
 g.save();g.translate(x,y);g.rotate(a);g.scale(size,size)
 if(!stampSprite(C.indexOf(f),loaded?1:0,0,0))paintBoat(f,loaded)
 g.restore()
}
function paintBoat(f,loaded){
 // The prow and waterline follow the actual tangent. No animated wake.
 poly('#08384473',-9,5,-9,-3,5,-3,11,2,5,7,-7,7)
 poly('#12374a',-9.5,-5.6,3.3,-5.6,7.5,-4,10.5,0,7.5,4,3.3,5.6,-9.5,5.6)
 poly('#fff8dd',-8.3,-4.5,3.3,-4.5,6.5,-3.2,9,0,6.5,3.2,3.3,4.5,-8.3,4.5)
 poly(f,-7.4,-3.9,3,-3.9,6.5,-2,8,0,6.5,2,3,3.9,-7.4,3.9)
 rect(-4.4,0,6.6,8.8,1.2,'#153e50')
 rect(-5,0,4.3,7.8,.9,marine?'#fff1b5':'#fffde8')
 rect(-5.6,0,2.6,5,0,f)
 rect(-2.4,0,1,4,0,marine?'#ffb751':'#66b5c5')
 if(loaded){
  rect(1.9,.35,5.9,6.5,.6,tint(f,-.42))
  rect(1.9,-.3,5.4,6,.6,f)
  rect(1.5,-.3,1.3,5.8,0,'#ffeeb4')
 }else rect(2,0,4.6,5.4,.7,tint(f,-.35))
 disk(6.3,0,1,marine?'#ffedae':'#fffbe1')
}
function vessel(k){
 let {x,y,c,s}=k.pose
 if(!visible(x,y))return
 let size=k.pose.l/9.65
 craft(x,y,Math.atan2(s,c),C[dc[k.j]],size,!k.back&&(k.turn==null||k.turn<.55))
}
// Decorative water glints have no effect on travel time.
// Two strokes cover the entire river. Drift is based on game time so pause
// and resume leave the same pattern. No emitter follows a moving boat.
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
function currentMarks(){
 let key=revision+':'+circles.size+':'+lights.size
 if(glintKey!==key){
  glints.length=0
  for(let i of R){
   if(i%3===0||circles.has(i)||lights.has(i)||wet(i))continue
   for(let step of [1,23,24,-22]){
    let v=i+step
    if(!R.has(v)||!roads.has(edge(i,v))||circles.has(v)||lights.has(v)||wet(v))continue
    let dx=X(v)-X(i),dy=Y(v)-Y(i),len=Math.hypot(dx,dy),a=dx/len,b=dy/len,side=i%2?8:-8
    glints.push({x:(X(i)+X(v))/2-b*side,y:(Y(i)+Y(v))/2+a*side,a,b,seed:i*17})
    break
   }
  }
  glintKey=key
 }
 g.beginPath()
 for(let mark of glints){
  if(!visible(mark.x,mark.y))continue
  let offset=(mark.seed+t*3)%32-16,a=mark.a,b=mark.b
  let x=mark.x+a*offset,y=mark.y+b*offset,r=4.5*(1-offset*offset/256)
  g.moveTo(x-a*r,y-b*r);g.lineTo(x+a*r,y+b*r)
  g.moveTo(x-3*b,y+3*a);g.lineTo(x+a*r*.6-3*b,y+b*r*.6+3*a)
 }
 ink(1.7,'#dcfff596')
}
function idleFleet(sailing){
 for(let i=0;i<H.length;i++){
  let h=H[i]
  if(sailing.has(h)||!visible(X(h),Y(h)))continue
  let v=outlet(h),a=v==null?Math.PI/2:Math.atan2(Y(v)-Y(h),X(v)-X(h))
  let lane=v==null?0:berthLane
  let x=X(h)+Math.cos(a)*berthDepth-Math.sin(a)*lane
  let y=Y(h)+Math.sin(a)*berthDepth+Math.cos(a)*lane
  craft(x,y,a,C[hc[i]],.8,true)
 }
}
$('bridge').onclick=()=>{mode(false);$('pen').className='';$('bridge').className='on'}
$('fit').onclick=()=>{zoom(base);mode(false)}
$('palette').onclick=()=>{marine=!marine;hint(marine?'青屿港 · 雾湾':'青屿港 · 水巷');try{localStorage.setItem('qingyu-water-skin',marine?'sea':'pink')}catch{}}
$('menuBtn').onclick=()=>{saveProgress(true);sound.hush();$('menu').open=true}
function endGame(j){$('title').textContent=names[dc[j]]+'色货港超载';$('menu').open=true}
newHarbor()
checkpoint=readSlot()
refreshTools()
function simulate(dt){
let count=Math.ceil(dt/.025)
for(let i=0;i<count&&!dead&&!$('pick').open;i++)update(dt/count)
saveProgress()}
function mixFrame(now){
 sound.scoreMix(now,stop||dead||$('confirmNew').open||$('menu').open||$('pick').open,cars.length,Math.max(...alarm),t%56)
}
let idleStamp='',idleClock=0
function frame(now){
if(clock==null||now<clock)clock=now
mixFrame(now)
let frozen=$('confirmNew').open||$('pick').open||$('menu').open||stop||dead
let stamp=[c.epoch,c.interaction,$('confirmNew').open,frozen].join(':')
if(frozen&&!camera&&!splashes.size&&!clearing.size&&stamp===idleStamp){clock=now;return}
if(!frozen&&!started&&!camera&&!splashes.size&&!clearing.size&&stamp===idleStamp&&now-idleClock<50)return
idleStamp=stamp;idleClock=now
reconcileTools();if(!sound.hidden&&!$('confirmNew').open&&!$("menu").open&&!$("pick").open&&!stop&&!dead)simulate(Math.min(.08,(now-clock)/1000)*speed);viewStep(Math.min(.05,(now-clock)/1000));clock=now;draw();paintHUD({frame,t,marine,score,bestScore,limit,R,bridges,water,passes,links,signals,lights,rings,circles,speed,stop,started,dead,offers,take,hasTool,zoom,z,base,mapTitle,resumeCaption,resumeLast,saveProgress,retireSlot,showHeat,trafficColors,phaseLabel,canUndo,draining})}
return {frame,resetClock:()=>{clock=null}}

}
