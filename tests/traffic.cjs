// Local simulation only. No user files, network, or developer tools required.
const fs=require('node:fs'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8')
const source=read('wechat/core.js'),web=read('bay.html').split('<script>')[1].split('</script>')[0]
const fixture=require('./fixtures.cjs')
function browser(checks,hash='#harbor',seed=13){
 let math=Object.create(Math)
 math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 let elements={}
 let document={querySelectorAll:()=>[],getElementById:id=>elements[id]??={getContext(){return {}},style:{},setAttribute(){},insertAdjacentHTML(){},querySelector(){return {}},showModal(){this.open=true},close(){this.open=false}}}
 let js=fixture(web, JSON.stringify(hash===null?null:hash.slice(1)||'normal')).replace('}frame(0)','}')+'\nreturn ('+checks.toString()+')()'
 return new Function('Math','document','location','assert','onkeydown',js)(math,document,{hash},assert)
}
function run(mode,seed,checks){
 let math=Object.create(Math),mod={},ui={}
 math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const $=id=>ui[id]??={open:false,style:{},showModal(){this.open=true},close(){this.open=false}}
 let js=fixture(source,'modeName').replace('return {frame,resetClock',()=> 'return ('+checks.toString()+')()\nreturn {frame,resetClock')
 new Function('module','Math','assert',js)(mod,math,assert)
 return mod.exports({style:{},clientWidth:844,clientHeight:390,margin:0},{},$,{},null,null,mode,()=>{})
}

// Check every pair of positions, including boats that did not arrive together.
function passing(){
 const mid=148,arms=[1,24,23,22,-1,-24,-23,-22]
 D[0]=0;gates[0]=1;started=true
 nextHome=nextStation=nextDispatch=due[0]=Infinity
 function boat(p,a){let k={p,a,j:0,h:p[0]};k.pose=footprint(k);return k}
 let count=0
 for(let incoming of arms)for(let outgoing of arms){
  if(incoming===outgoing)continue
  let p=[mid+incoming*2,mid+incoming,mid,mid+outgoing,mid+outgoing*2],r=[...p].reverse()
  let samples=route=>Array.from({length:101},(_,i)=>footprint({p:route,a:1.1+i*.018,j:0}))
  let a=samples(p),b=samples(r)
  for(let x of a)for(let y of b)assert(!overlap(x,y),'oncoming hulls touched '+p)
  // Compare a bend with and without a third branch at its midpoint.
  for(let junction of [false,true]){
   t=0;roads.clear();cars.length=0;locks.clear()
   for(let i=1;i<p.length;i++)roads.add(edge(p[i-1],p[i]))
   if(junction)roads.add(edge(mid,mid+arms.find(v=>v!==incoming&&v!==outgoing)))
   cars.push(boat(p,1.06),boat(r,1.06))
   let paired=false
   while(cars.every(k=>k.a<2.92)){
    let pos=cars.map(k=>k.a)
    simulate(.02)
    for(let i=0;i<2;i++)assert(cars[i].a>pos[i],'unnecessary wait at '+[incoming,outgoing,junction,pos])
    assert(!overlap(cars[0].pose,cars[1].pose))
    if(junction&&cars.every(k=>k.admission===mid)){
     paired=true
     assert(crossingBusy(mid,mid-23,mid+23,false)||[incoming,outgoing].every(v=>Math.abs(v)===23))
    }
   }
   if(junction&&Math.abs(incoming)===Math.abs(outgoing))assert(paired)
  }
  count++
 }
 assert.equal(count,56)
 // The third boat must wait, then cross once both opposing boats have passed.
 t=0;roads.clear();cars.length=0;locks.clear()
 let straight=d=>[-2,-1,0,1,2].map(i=>mid+i*d)
 for(let dir of [1,23]){
  let p=straight(dir)
  for(let i=1;i<p.length;i++)roads.add(edge(p[i-1],p[i]))
 }
 let across=boat(straight(23),1.21)
 cars.push(boat(straight(1),1.5),boat(straight(-1),1.5),across)
 let yielded=false
 for(let i=0;i<75;i++){
  let prior=across.a
  simulate(.02)
  if(across.a===prior)yielded=true
  if(across.admission===mid)assert(cars[0].a>2.3&&cars[1].a>2.3)
  for(let k of cars)for(let o of cars)if(o!==k)assert(!overlap(k.pose,o.pose))
 }
 assert(yielded&&across.a>2.3)
}
run('normal',13,passing);browser(passing,'')
console.log('PASS | 56 opposing movements with and without a junction, no false stops or overlapping hulls')

// Replay the screenshot: build down through the gate, with the pointer still held.
function gateReplay(){
 Object.assign(c,{clientWidth:1024,clientHeight:460,margin:36,getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){}})
 let d=D[0],gate=gates[0],h=H[0]
 assert.equal(R.size,0);assert.equal(degree(d),0);assert(gap2(d,h)>=64)
 function send(type,i,dx=0,button=0){
  let v=viewport()
  c['on'+type]({type,clientX:v.x+((X(i)+dx)*z+ox)*v.s,clientY:v.y+(Y(i)*z+oy)*v.s,pointerId:1,isPrimary:true,button})
 }
 send('pointerdown',h)
 for(let i of [h+46,h+48,h+26,gate-69,gate-46,gate+23])send('pointermove',i)
 function connected(){
  assert(roads.has(edge(d,gate)));assert.equal(degree(d),1)
  assert(roads.has(edge(gate,gate-23)));assert(roads.has(edge(gate,gate+23)))
  assert.equal(degree(gate),3);assert(path(h,d))
 }
 connected()
 send('pointerup',gate+23);connected()
 let count=R.size
 send('pointerdown',gate,0,2);send('pointerup',gate,0,2)
 assert(!R.has(gate)&&!path(h,d));assert.equal(degree(d),0)
 send('pointerdown',gate-23)
 send('pointermove',gate,19)
 assert.equal(last,gate);assert(roads.has(edge(gate,d)))
 send('pointerup',gate+23);connected();assert.equal(R.size,count)
 for(let k=0;k<510;k++)update(.025)
 assert(started&&served[0]>0,'must deliver via the side of a through road')
}
function gateDirections(){
 const d=D[0]=123 // test all four faces on dry land
 for(let dir of [-1,1,-23,23]){
  R.clear();roads.clear()
  const gate=gates[0]=d+dir,step=Math.abs(dir)===1?23:1
  let start=gate-step
  tile(start);tile(gate,start);tile(gate+step,gate)
  assert.equal(degree(gate),3);assert.equal(degree(d),1)
  assert.equal(tile(d,d+step),false)
  assert.equal(degree(d),1)
  remove(gate);assert.equal(degree(d),0)
  limit=R.size;assert.equal(tile(gate,start),false);assert.equal(degree(d),0)
  limit=20;tile(gate,start);assert.equal(degree(d),1)
 }
}
function straightToDepot(){
 Object.assign(c,{clientWidth:1024,clientHeight:460,margin:36,getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){}})
 let v=viewport()
 let finger=i=>({clientX:v.x+X(i)*z*v.s,clientY:v.y+Y(i)*z*v.s,button:0,pointerId:1})
 c.onpointerdown(finger(H[0]));c.onpointerup(finger(D[0]))
 assert(path(H[0],D[0]));assert.equal(degree(D[0]),1)
}
function canalVoyage(){
 assert.equal(bridges,1);assert.equal(R.size,0);assert.equal(limit,20)
 assert.equal(gates[0],59)
 assert(wet(58))
 assert.equal(knots(49,50,90),86);assert.equal(knots(50,49,90),86)
 assert.equal(knots(49,72,90),86);assert.equal(knots(49,50,240),185)
 for(let i=50;i<=59;i++)tile(i,i-1,true)
 assert.equal(water(),1)
 assert.equal(tile(81,58,true),false,'cannot spend another lock')
 assert.equal(water(),1)
 let initialCost=path(H[0],D[0]).cost
 t=28
 assert.equal(knots(49,50,90),86)
 assert(path(H[0],D[0]).cost===initialCost)
 assert(Math.abs(path(D[0],H[0]).cost-initialCost)<1e-5)
 t=0;nextHome=nextStation=Infinity
 let first,entered=false,returned=false
 for(let frame=0;frame<1320;frame++){
  update(.025)
  first=first||cars[0]
  if(first){
   if(first.turn!=null)entered=true
   if(first.back){returned=true;assert.equal(first.p[0],D[0]);assert.equal(first.p[first.p.length-1],H[0])}
   assert(!('wake' in first))
  }
 }
 assert(entered&&returned&&served[0]>0&&!cars.includes(first))
 assert.equal(knots(50,49,90),86)
}
function dryStart(){
 assert.equal(bridges+passes+rings+signals,0)
 assert.equal(R.size,0);assert.equal(limit,20)
 assert.equal(tile(58,null,true),false);assert.equal(R.size,0)
}
run('river',13,canalVoyage);browser(canalVoyage,'#river')
run('normal',13,dryStart);browser(dryStart,'')
console.log('PASS | canal stock, locks, constant speed, route costs, no stern wake, berthing and return on browser and WeChat cores')
for(let check of [gateReplay,gateDirections,straightToDepot]){
 run('normal',13,check);browser(check,'')
}
console.log('PASS | pointer replay, immediate through-canal connection, delivery, erase/rebuild, four orientations, fast stroke')

function firstSailing(){
 assert.equal(mapTitle,'青屿港');assert.equal(R.size,0)
 let h=H[0],d=D[0],e=gates[0]
 assert(!wet(h)&&!wet(d)&&!wet(e)&&unlocked(h)&&unlocked(d))
 assert(gap2(h,d)>=16)
 Object.assign(c,{clientWidth:1024,clientHeight:460,margin:36,getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){}})
 let v=viewport(),finger=i=>({clientX:v.x+X(i)*z*v.s,clientY:v.y+Y(i)*z*v.s,button:0,pointerId:1})
 c.onpointerdown(finger(h));c.onpointerup(finger(d))
 assert(path(h,d),mapTitle+' first link')
 assert.equal(water(),bridges)
 nextStation=nextHome=Infinity
 for(let tick=0;tick<760;tick++)simulate(.025)
 assert(served[0]>0,'no cargo '+mapTitle)
 return [h,d,e,bridges,[...riverCells].join(',')]
}
let starts=[]
for(let k=1;k<=100;k++){
 let seed=k*74813
 let wx=run(null,seed,firstSailing)
 assert.deepEqual(browser(firstSailing,null,seed),wx)
 starts.push(wx)
}
for(let n of [0,1,2])assert(new Set(starts.map(x=>x[n])).size>25)
assert.equal(new Set(starts.map(x=>x[3])).size,2)
assert(new Set(starts.map(x=>x[4])).size>95)
console.log('PASS | 100 random starts on both builds, pier access, lock stock and deliveries')
for(let seed=1;seed<=324;seed++){
 try{run(null,seed*39173,()=>{
  assert.equal(Q[0],1);assert.equal(R.size,0)
  for(let sec=1;sec<=600;sec++){
   t=sec;expand()
   if(t%56===0)bridges++
   if(t>=nextHome||t>=nextStation)grow()
  }
  assert.equal(n,12);assert.equal(H.length,36)
  assert.equal(new Set([...H,...D,...gates]).size,H.length+D.length+gates.length)
  for(let i of D){
   for(let h of H)assert.ok(gap2(i,h)>=16&&gap2(gates[D.indexOf(i)],h)>=9,[h,i])
   for(let d of D)if(d!==i)assert.ok(gap2(i,d)>=4)
  }
  for(let h of H)assert(near(h).some(v=>unlocked(v)&&!H.includes(v)&&!D.includes(v)&&!wet(v)&&!cutsBank(h,v)))
 })}catch(e){console.error('growth seed',seed);throw e}
}
console.log('PASS | 324 random growth runs, all 36 homes and 12 depots')
// Every approach should clear the island and align with both canal lanes.
function basinGeometry(){
 const h=123
 circles.add(h)
 let checked=0
 for(let l of near(h))for(let r of near(h)){
  if(l===r)continue
  let p=[l,h,r],last
  for(let m=0;m<=200;m++){
   const a=.5+.005*m
   let [x,y,angle]=carPose({a,p,j:0})
   let dx=x-X(h),dy=y-Y(h),dist=Math.hypot(dx,dy)
   assert(Number.isFinite(angle))
   let fore=Math.abs(dx*Math.cos(angle)+dy*Math.sin(angle))
   let side=Math.abs(dx*Math.sin(angle)-dy*Math.cos(angle))
   let clearance=Math.hypot(Math.max(0,fore-9.65),Math.max(0,side-5.55))
   assert(clearance>13.3,'grounding '+[l,h,r,m,clearance])
   if(m===100)assert(Math.abs(dist-channelRadius)<.001)
   if(last)assert(Math.hypot(x-last.x,y-last.y)<1.32,'jump '+[l,h,r,m])
   last={x,y}
  }
  checked++
 }
 assert.equal(checked,56)
}
run('normal',13,basinGeometry);browser(basinGeometry,'')
console.log('PASS | 56 turning paths, hull clearance and continuous basin motion on both builds')
function reroute(){
 let j=0,h=H[0],d=D[0]=54
 gates[0]=53
 function line(...p){for(let i=0;i<p.length;i++)tile(p[i],p[i-1],true)}
 line(49,50,51,52,53,54)
 line(50,74,52)
 let k={j,h,p:path(h,d),a:.35,still:1.45}
 assert(k.p.includes(51))
 let queue={j,h,p:[50,51,52,53,d],a:.75,still:3}
 cars.push(k,queue)
 let before=footprint(k)
 assert(path(h,d).includes(74))
 reconsider(k,0)
 assert(k.p.includes(74)&&!k.p.includes(51))
 assert.equal(k.p[0],h);assert.equal(k.p[k.p.length-1],d)
 assert.deepEqual(before,footprint(k))
 cars.pop();reconsider(k,0)
 assert(k.p.includes(74),'do not oscillate between canals')
 pending.add(74);assert(path(h,d).includes(51))
}
run('normal',13,reroute);browser(reroute,'')
console.log('PASS | queue-aware route, stable replan, cooldown and pending removal on both builds')
function confluence(){
 base=z=1;bridges=12;limit=100;nextHome=nextStation=Infinity
 n=3
 H.splice(0,H.length,120,143,166,103,125,124)
 hc.splice(0,hc.length,1,1,1,0,0,3)
 D.splice(0,D.length,95,79,55)
 gates.splice(0,gates.length,96,78,54)
 dc.splice(0,dc.length,1,0,3)
 Q.splice(0,Q.length,4,2,2);alarm.splice(0,alarm.length,0,0,0);due.splice(0,due.length,Infinity,Infinity,Infinity)
 function line(...p){for(let i=0;i<p.length;i++)tile(p[i],p[i-1],true)}
 line(120,121,99,100,101,102,103)
 line(143,144,121);line(166,167,144)
 line(95,96,97,98,99,76,53,54,55);line(125,102);line(124,101);line(76,77,78,79)
 lights.add(99)
 started=true
 for(let h of H)assert(path(h,D[dc.indexOf(hc[H.indexOf(h)])]),'broken '+h)
 let max=0
 for(let tick=0;tick<5600;tick++){
  if($('pick').open)$('pick').close()
  for(let j=0;j<n;j++)Q[j]=[4,2,2][j]
  simulate(.025)
  for(let k of cars){
   let key=k.turn==null?k.a:k.turn
   if(k.pos===key)k.idle+=.025;else{k.pos=key;k.idle=0}
   max=Math.max(max,k.idle)
   for(let o of cars)if(o!==k)assert(!overlap(k.pose,o.pose),'confluence overlap at '+t)
  }

  assert(max<12,'starvation after '+t+' s')
 }
 assert(served.slice(0,3).every(s=>s>10))
 return [max.toFixed(2),...served.slice(0,3)]
}
let flowResult=run('normal',13,confluence)
assert.deepEqual(browser(confluence,''),flowResult)
console.log('PASS | diagonal junction with 3 red docks, 140 s: longest stop, deliveries',flowResult)
function traffic(){
 nextStation=nextHome=Infinity
 let twin=false,stopped=false,signalsSeen=new Set(),junction=[...lights][0]
 for(let tick=0;tick<8000;tick++){
  if($('pick').open)$('pick').close()
  simulate(.025)
  assert(!dead,'unexpected overload '+t)
  for(let v of near(junction))if(roads.has(edge(junction,v)))signalsSeen.add(lampState(junction,v))
  let occupancy=new Map(),boxes=cars.map(footprint)
  for(let i=0;i<cars.length;i++){
   let k=cars[i],idx=Math.floor(k.a)
   assert(Number.isFinite(boxes[i].x+boxes[i].y+boxes[i].c))
   for(let j=0;j<i;j++)if(overlap(boxes[i],boxes[j]))assert.fail('overlap at '+t)
   if(k.turn!=null){
    let used=occupancy.get(k.j)||new Set()
    assert(!used.has(k.bay)&&[0,1].includes(k.bay))
    used.add(k.bay);occupancy.set(k.j,used);if(used.size===2)twin=true
   }
   if(k.p[idx+1]===junction&&lampState(junction,k.p[idx])===0&&!k.admission){
    let d=(1-k.a%1)*Math.hypot(X(k.p[idx])-X(junction),Y(k.p[idx])-Y(junction))
    assert(d>=STOP_LINE+13-.001)
    if(Math.abs(d-STOP_LINE-13)<.001)stopped=true
   }
  }
 }
 assert(stopped&&twin)
 assert.deepEqual([...signalsSeen].sort(),[0,2])
 assert(served.slice(0,6).every(v=>v>=30),'stuck route '+served)
 return served.slice(0,6)
}
const result=run('harbor',13,traffic)
assert.deepEqual(browser(traffic),result)
console.log('PASS | 200 s per build, both bays, red stops, no overlaps, deliveries',result)
run('harbor',13,()=>{
 nextStation=nextHome=Infinity
 for(let tick=0;tick<600;tick++){
  if(tick%50===0)setCircle(73,!circles.has(73))
  if(tick%10===0){
   let link=links[0],old=link.curve
   link.curve=[0,Math.sin(tick*.01)*70]
   if(!safeLayout())link.curve=old
  }
  simulate(.08)
  let boxes=cars.map(footprint)
  for(let i=1;i<boxes.length;i++)for(let j=0;j<i;j++)assert(!overlap(boxes[i],boxes[j]))
 }
 assert(score>30)
})
console.log('PASS | live turning basin and aqueduct edits, variable time steps')

