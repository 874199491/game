const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const file=process.argv[2]||path.join(__dirname,'../wechat/core.js')
// Recorded junctions use the original 23-column board.
const source=fs.readFileSync(file,'utf8').replace('configureGrid(!marine)','configureGrid(false)')
function run(test,args=[]){
 const mod={},ui={},store={}
 let seed=13,math=Object.create(Math)
 math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const $=id=>ui[id]??={open:false,style:{},showModal(){this.open=true},close(){this.open=false}}
 const c={style:{},clientWidth:844,clientHeight:390,margin:38,getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){}}
 const body=source.replace('return {frame,resetClock',()=> 'return ('+test.toString()+')(...args)\nreturn {frame,resetClock')
 new Function('module','assert','Math','args',body)(mod,assert,math,args)
 return mod.exports(c,{},$,{getItem:k=>store[k],setItem:(k,v)=>store[k]=v},null,null,'',()=>{})
}
function branch(lamp,order=0,congested=false){
 // Two neighbouring shipyards join from the north and northwest.
 // The third arrives from the west, as in the reported layout.
 riverCells.clear();H.splice(0,H.length,...[[27,28,49],[28,49,27],[49,27,28]][order])
 hc.splice(0,hc.length,0,0,0);D[0]=78;gates[0]=77
 let line=(...list)=>list.forEach((v,i)=>assert.notEqual(tile(v,list[i-1],true),false))
 line(27,51,74,75,76,77,78);line(28,51);line(49,73,74)
 if(lamp)lights.add(74)
 nextHome=nextStation=Infinity;started=true
 assert(H.every(h=>connected(h,0)&&path(h,D[0])))
 let counts=[0,0,0],all=new Set(),departures=[],wait=0
 for(let it=0;it<6400;it++){
  if($('pick').open)$('pick').close()
  if(congested){Q[0]=4;due[0]=Infinity}
  simulate(.025)
  assert(!dead)
  for(let k of cars){
   if(!all.has(k)){
    all.add(k);departures.push(k.h)
    counts[[27,28,49].indexOf(k.h)]++
   }
   wait=Math.max(wait,k.still||0)
   for(let o of cars)if(o!==k)assert(!overlap(o.pose,k.pose),'overlap '+t)
  }
  assert(cars.filter(k=>!k.back&&(k.turn==null||k.turn<parkIn(k))).length<=Q[0])
 }
 return {counts,first:departures.slice(0,6),wait:+wait.toFixed(2),delivered:score}
}
function gesture(){
 riverCells.clear();H[0]=51;D[0]=78;gates[0]=77
 tile(74);tile(75,74);tile(76,75);tile(77,76)
 function touch(type,i,x=0,y=0){
  let v=viewport()
  c['on'+type]({type,button:0,pointerId:1,isPrimary:true,clientX:v.x+((X(i)+x)*z+ox)*v.s,clientY:v.y+((Y(i)+y)*z+oy)*v.s})
 }
 touch('pointerdown',74);touch('pointermove',51);let before=connected(51,0)
 touch('pointerup',51,0,-36)
 return {before,after:connected(51,0),out:outlet(51),Road:[...R]}
}
function spur(step,reverse,fast){
 riverCells.clear();let h=97,v=h+step
 H[0]=h;D[0]=171;gates[0]=170
 function touch(type,i,dx=0,dy=0){
  let b=viewport()
  c['on'+type]({type,button:0,pointerId:1,isPrimary:true,clientX:b.x+((X(i)+dx)*z+ox)*b.s,clientY:b.y+((Y(i)+dy)*z+oy)*b.s})
 }
 let first=reverse?v:h,end=reverse?h:v
 let sx=Math.sign(X(end)-X(first)),sy=Math.sign(Y(end)-Y(first))
 tile(v)
 touch('pointerdown',first)
 if(!fast){
  if(sx&&sy)touch('pointermove',first,41*sx,29*sy)
  touch('pointermove',end)
 }
 touch('pointerup',end,reverse?36*sx:0,reverse?36*sy:0)
 assert.equal(outlet(h),v,'wrong outlet '+[step,reverse,fast])
 assert.equal(degree(h),1)
 assert.equal(R.size,1,'spur may not leave a detour '+[step,reverse,fast])
 let a=Math.atan2(Y(v)-Y(h),X(v)-X(h)),ux=Math.cos(a),uy=Math.sin(a)
 let p=[h,v,v+step],r=[...p].reverse()
 const at=(p,a)=>footprint({p,h,a,j:0})
 let firstPose=at(p,0)
 assert(Math.hypot(firstPose.x-X(h)-ux*17+uy*5.5,firstPose.y-Y(h)-uy*17-ux*5.5)<.01)
 for(let i=0;i<=50;i++){
  let out=at(p,i/100)
  for(let j=0;j<=50;j++)assert(!overlap(out,at(r,2-j/100)))
 }
 undoBuild();assert.equal(outlet(h),undefined);assert.equal(R.size,1)
}
function lampClock(){
 H[0]=49;D[0]=148;gates[0]=147
 let i=74;riverCells.clear()
 for(let v of [51,73,75]){tile(i);tile(v,i)}
 lights.add(i)
 let lenses=[]
 g={beginPath(){},fill(){},arc(x,y,r){lenses.push([x,y,r,this.fillStyle])}}
 t=0;drawLights(i)
 assert.equal(lenses.length,3)
 for(let [x,y,r] of lenses)assert(Math.hypot(x-X(i),y-Y(i))+r<=14)
 for(let u of [51,73,75]){
  let dx=X(u)-X(i),dy=Y(u)-Y(i)
  let lens=lenses.find(([x,y])=>Math.abs((x-X(i))*dy-(y-Y(i))*dx)<1e-6&&(x-X(i))*dx+(y-Y(i))*dy>0)
  assert(lens)
  assert.equal(lens[3],lampState(i,u)===2?'#3bf597':'#ff5246')
 }
 let bothRed=0
 for(let k=0;k<560;k++){
  t=k*.01
  let a=lampState(i,51),b=lampState(i,73)
  assert.equal(b,lampState(i,75))
  assert(!(a&&b));if(!a&&!b)bothRed++
  let crossing=60/knots(51,i,90),phase=lampPhase(i,51,t+crossing-.42)
  let eta=travelTime(51,i,90,0,null)
  assert(Math.abs(eta-(crossing+(phase>=2.5?5.6-phase:0)))<1e-6)
  t+=5.6;assert.equal(a,lampState(i,51))
 }
 assert(Math.abs(bothRed-60)<=1)
}
function rotation(){
 riverCells.clear();H.splice(0,H.length,27,28,49);hc.splice(0,hc.length,0,0,0)
 D[0]=78;gates[0]=77
 let line=(...p)=>p.forEach((v,i)=>tile(v,p[i-1],true))
 line(27,51,74,75,76,77,78);line(28,51);line(49,73,74)
 Q[0]=1;dispatch()
 assert.equal(cars.length,1)
 let first=cars[0].h
 let state=JSON.parse(snapshot())
 for(let i=0;i<20;i++)dispatch()
 assert.equal(cars.length,1)
 assert.deepEqual(JSON.parse(snapshot()).rotation,state.rotation)
 missedTrips.clear();applySnapshot(state)
 assert.deepEqual([...missedTrips],state.rotation)
 cars.length=0;dispatch();assert.notEqual(cars[0].h,first)
 delete state.rotation;applySnapshot(state)
 assert.equal(missedTrips.size,0)
 cars.length=0
 Q[0]=capacity(0);alarm[0]=14.8
 missedTrips.set(27,32);dispatch()
 assert.equal(cars[0].h,first,'late orders still prefer the fastest available car')
}
for(let lamp of [false,true])for(let order=0;order<3;order++)for(let full of [false,true]){
 let state=run(branch,[lamp,order,full])
 if(order===0)console.log({lamp,full},state)
 assert(Math.min(...state.counts)>0)
 if(!full)assert.equal(new Set(state.first.slice(0,3)).size,3)
 assert(state.wait<12)
}
let g=run(gesture)
assert(g.after&&g.before&&g.out===74&&g.Road.length===4)
for(let step of [1,24,23,22,-1,-24,-23,-22])for(let reversed of [false,true])for(let fast of [false,true])run(spur,[step,reversed,fast])
run(lampClock)
run(rotation)
console.log('PASS | 12 traffic runs, 32 garage gestures, lane clearance, central lamps, 5.6s cycle, missed orders and legacy restore')


run(function lotAndRing(){
 riverCells.clear();H[0]=49;D[0]=78;gates[0]=77
 let i=74
 for(let v of [51,73,75]){tile(v);tile(i,v)}
 assert(roomForCircle(i))
 assert(setCircle(i,true));assert(setCircle(i,false))
 for(let set of [riverCells,lights,circles,R]){
  set.add(98);assert(!setCircle(i,true));set.delete(98)
 }
 for(let list of [D,H,gates]){
  list.push(98);assert(!setCircle(i,true));list.pop()
 }
 links.push([51,80]);assert(!setCircle(i,true));links.pop()
 assert(setCircle(i,true))
 assert.deepEqual(lotDimensions(0),[90,138])
 let p=[76,77,78],prev=-Infinity
 for(let step=50;step<=100;step++){
  let [x,y,a,size]=carPose({p,a:1+step/100,j:0})
  assert(x>=prev);prev=x;assert.equal(size,1)
 }
 for(let bay=0;bay<3;bay++)for(let step=0;step<=550;step++){
  let car={p,j:0,turn:step/100,bay}
  assert.equal(carPose(car)[3],1)
  // Deeper bays fill first. A car may only manoeuvre past empty nearer bays.
  for(let other=0;other<bay;other++)assert(!overlap(footprint(car),footprint({...car,bay:other,turn:PARK_IN})), 'parking route crosses occupied bay '+[bay,other,step])
 }

})
console.log('PASS | roundabout clearance, three full-size cars, entry and exit')

run(function lotTurns(){
 const depot=120
 D[0]=depot
 for(let step of [1,-1,23,-23])for(let side of [-1,1]){
  const gate=depot+step,next=gate+side*(Math.abs(step)===1?23:1)
  gates[0]=gate;roads.clear();roads.add(edge(gate,depot));roads.add(edge(gate,next))
  let joins=0
  g={save(){},restore(){},translate(){},rotate(){},scale(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},quadraticCurveTo(){joins++}}
  lotShoulders(depot,gate,heading(0),false);lotShoulders(depot,gate,heading(0),true)
  assert.equal(joins,4)
  const cx=X(depot)+(X(gate)-X(depot))/2+(X(next)-X(gate))/2
  const cy=Y(depot)+(Y(gate)-Y(depot))/2+(Y(next)-Y(gate))/2
  for(let p of [[depot,gate,next],[next,gate,depot]]){
   for(let n=0;n<=100;n++){
    let box=footprint({p,j:0,a:.5+n/100})
    for(let dx of [-box.l,box.l])for(let dy of [-box.w,box.w]){
     let r=Math.hypot(box.x+dx*box.c-dy*box.s-cx,box.y+dx*box.s+dy*box.c-cy)
     assert(r>=16&&r<=44,'vehicle leaves the curved approach')
    }
   }
  }
 }
})
console.log('PASS | 8 parking turns, both lanes and full vehicle bounds')
function threeBayRun(step,bent,orders=3){
 riverCells.clear();lotWings.clear();compactLots.clear();base=z=1
 const d=atCell(8,6),gate=d+step,side=Math.abs(step)===1?23:1
 const junction=gate+step*2
 let homes=[junction+step*2,junction+side*2,junction-side*2]
 H.splice(0,H.length,...homes);hc.splice(0,hc.length,0,0,0);D[0]=d;gates[0]=gate
 function line(p){p.forEach((v,i)=>assert.notEqual(tile(v,p[i-1],true),false))}
 if(bent){
  const j=gate+side*2
  homes=[j+side*2,j+step*2,j-step*2]
  H.splice(0,H.length,...homes)
  line([d,gate,gate+side,j])
  line([j,j+side,homes[0]]);line([j,j+step,homes[1]]);line([j,j-step,homes[2]])
 }else{
  line([d,gate,gate+step,junction])
  line([junction,junction+step,homes[0]])
  line([junction,junction+side,homes[1]])
  line([junction,junction-side,homes[2]])
 }
 assert(H.every(h=>connected(h,0)))
 Q[0]=orders;started=true;nextHome=nextStation=due[0]=Infinity
 let peak=0,used=new Set()
 for(let i=0;i<4000;i++){
  if($('pick').open)$('pick').close()
  simulate(.025)
  if(dead)throw Error('dead')
  const inBay=cars.filter(k=>!k.back&&parked(k))
  const reserved=cars.filter(k=>!k.back&&k.bay!=null)
  for(const car of reserved){
   for(let slot=0;slot<car.bay;slot++)assert(inBay.some(o=>o.bay===slot),'deeper slot must be occupied')
   if(!parked(car))assert(!reserved.some(o=>o.bay>car.bay),'nearer slot must be clear')
  }
  peak=Math.max(peak,inBay.length);for(let k of inBay)used.add(k.bay)
  for(let k of cars)assert(!cars.some(o=>o!==k&&overlap(k.pose,o.pose)),'overlap '+t)
  if(inBay.length===3)assert.equal(nextBay({j:0}),-1)
  assert(cars.filter(k=>!k.back&&k.bay!=null).length<=3)
  if(score===orders&&!cars.length)break
 }
 console.log({step,bent,peak,bays:[...used],score,remaining:cars.length,stuck:cars.map(k=>[k.h,k.bay,k.a,k.turn,k.still])})
 assert.equal(score,orders,'all requests complete')
 assert.equal(cars.length,0,'all cars returned')
 assert.equal(peak,3,'three simultaneous parking spaces')
 assert.equal(used.size,3)
}
for(const step of [1,-1,23,-23])for(let bent of [false,true])run(threeBayRun,[step,bent,4])
console.log('PASS | three simultaneous full-size cars, all four orientations and curved approach')
run(function bridgeDraft(){
 riverCells.clear();H[0]=49;D[0]=148;gates[0]=147;bridges=2
 const a=96,b=97,d=98;riverCells.add(b)
 editing=captureBuild()
 assert.equal(tile(b),false);assert(!R.has(b))
 tile(a);tile(b,a);assert(R.has(b));commitBuild()
 assert(!R.has(b)&&water()===0)
 editing=captureBuild()
 tile(b,a);tile(d,b);commitBuild()
 assert(R.has(b)&&water()===1&&roads.has(edge(a,b))&&roads.has(edge(b,d)))
 undoBuild();assert(!R.has(b)&&water()===0)
})
console.log('PASS | incomplete bridge refunded, full crossing retained, undo')


run(function sideEntryLots(){
 riverCells.clear();const d=120;D[0]=d;H[0]=26
 lotWings.clear();compactLots.clear()
 for(const step of [-1,1,-23,23]){
  lotWings.clear();gates[0]=d+step
  const vertical=Math.abs(step)===1
  assert.equal(verticalLot(0),vertical)
  assert.deepEqual(lotDimensions(0),vertical?[90,138]:[138,90])
  assert(wingFree(d,gates[0]))
  reserveWing(d,gates[0])
  const wing=wingOf(d,gates[0])
  assert.equal(wingOwner(wing),0)
  assert.equal(tile(wing),false)
  assert(!available().includes(wing))
  const [rx,ry]=lotRoof(0),[cx,cy]=lotPoint(0,0,lotSide(0)*23)
  const [w,h]=lotDimensions(0)
  // Roof footprint and inset trim sit inside the lot on all four sides.
  assert(Math.abs(rx-cx)+23<w/2)
  assert(Math.abs(ry-cy)+23<h/2)
  assert(vertical?ry<Y(d):rx>X(d))
  assert.equal(mouthAt(...lotPoint(0,-50,0)),0)
  assert.equal(mouthAt(...lotPoint(0,-50,25)),-1)
  assert.equal(mouthAt(...lotPoint(0,0,28.5)),-1)
  assert.equal(mouthAt(rx,ry),-1)
  for(let bay=0;bay<3;bay++){
   let [x,y]=yardPose(PARK_IN,bay,-49,false,vertical)
   assert.equal(x,25-18*bay);assert.equal(y,1)
   let [px,py]=lotPoint(0,x,y)
   assert(Math.abs(rx-px)>29||Math.abs(ry-py)>29)
  }

 }
})
console.log('PASS | side-entry orientation, roof margins, three slanted spaces and reserved footprint')

run(function preciseGate(){
 riverCells.clear();lotWings.clear()
 D[0]=120;gates[0]=119;H[0]=117;reserveWing(120,119)
 const v=viewport()
 function touch(type,x,y){
  c['on'+type]({type,button:0,pointerId:1,clientX:v.x+(x*z+ox)*v.s,clientY:v.y+(y*z+oy)*v.s})
 }
 const x=X(120),y=Y(120)
 for(let offset of [-25,25]){
  touch('pointerdown',x-120,y+offset)
  touch('pointerup',x-60,y+offset)
  assert(!R.has(119))
  touch('pointerdown',x-60,y+offset)
  touch('pointerup',x-120,y+offset)
  assert(!R.has(119))
 }
 touch('pointerdown',x-120,y)
 touch('pointerup',x-60,y)
 assert(roads.has(edge(119,120)))
 assert.equal(degree(120),1)
 assert.equal(tile(119,96),false)
 assert.equal(knots(117,118,90),86)
 assert.equal(orderGap(0),13.2)
})

run(function forwardArrival(){
 riverCells.clear();lotWings.clear();compactLots.clear()
 D[0]=120
 for(const step of [-23,23,-1,1]){
  gates[0]=120+step
  for(let bay=0;bay<3;bay++)for(const entry of [-49,-30]){
   const pose=t=>yardPose(t,bay,entry,false,verticalLot(0))
   assert.deepEqual(pose(0).slice(0,2),[entry,laneOffset])
   assert.deepEqual(pose(PARK_END).slice(0,2),[-30,-laneOffset])
   const [x,y,a]=pose(PARK_IN)
   assert.equal(x,25-18*bay)
   assert.equal(y,1)
   const dir=heading(0)+a
   if(Math.abs(step)===1){
    assert(Math.sin(dir)*Math.sign(step)>.75,'turn across the inbound lane toward the return lane')
    assert(Math.cos(dir)*Math.sign(step)<-.45,'nose must point away from side entrance')
   }else{
   assert(Math.cos(dir)*Math.sign(step)<-.75,'turn toward the return lane')
   assert(Math.sin(dir)*Math.sign(step)<-.45,'nose must point away from entrance')
   }
   // Steering should not double back at the mouth or snap into a space.
   for(const out of [false,true]){
    const route=yardRoute(bay,entry,out)
    let total=0
    for(let i=1;i<route.points.length;i++){
     const diff=route.points[i][2]-route.points[i-1][2]
     const angle=Math.abs(Math.atan2(Math.sin(diff),Math.cos(diff)))
     total+=angle
     assert(angle/(route.marks[i]-route.marks[i-1])<.23,'abrupt steering')
    }
    assert(total<(out?3.55:1.65),'extra steering correction')
   }
   const sweep=pose(PARK_READY+.45)
   assert(sweep[1]<-13,'return along open aisle')
   const [fx,fy]=pose(PARK_READY+.08)
   assert((fx-x)*Math.cos(a)+(fy-y)*Math.sin(a)>2)
   let prev=pose(0)
   for(let i=1;i<=550;i++){
    let curr=pose(i/100),dx=curr[0]-prev[0],dy=curr[1]-prev[1]
    assert(dx*Math.cos(prev[2])+dy*Math.sin(prev[2])>=-.001,'reverse motion')
    assert(Math.hypot(dx,dy)<1.2,'path jump')
    // Both full and shortened lots leave at least 28 units to the nearest roof.
    const lateral=Math.abs(curr[1])+Math.abs(Math.sin(curr[2]))*9.65+Math.abs(Math.cos(curr[2]))*5.55
    assert(lateral<28,'roof clearance '+[step,bay,i,lateral])
    prev=curr
   }
  }
 }
})
console.log('PASS | all four entrances: direct approach, forward exit, continuous turn')

run(function adjacentDepots(){
 riverCells.clear();lotWings.clear();compactLots.clear();shortWings.clear()
 const a=atCell(4,3),b=a+2
 D[0]=a;gates[0]=a+23
 assert(!fitsLot(b,b+23))
 assert(fitsLot(b+1,b+24))
 D.push(b);gates.push(b+23);n=2
 const savedGates=gates.slice()
 restoreLotSpacing()
 assert.deepEqual(gates,savedGates)
 assert(shortWings.has(a)&&!shortWings.has(b))
 const left=lotBounds(a,a+23,true),right=lotBounds(b,b+23)
 assert(!lotsConflict(left,right,4))
 for(let j=0;j<2;j++){
  const [x,y]=lotRoof(j),scale=roofScale(j),[l,top,r,bottom]=(j?right:left)[0]
  assert(x+25*scale<=r-6&&x-17*scale>l+6)
  assert(y+26*scale<bottom-6&&y-17*scale>top+6)
 }
})
console.log('PASS | adjacent old lots keep gates, inset roofs and separate pavements')

run(function garageAndPickup(){
 riverCells.clear();lotWings.clear()
 H[0]=49;D[0]=54;gates[0]=53
 for(let i=49;i<=54;i++)tile(i,i===49?null:i-1,true)
 started=true;nextHome=nextStation=Infinity;due[0]=.03
 simulate(.05)
 assert.equal(Q[0],2);assert(pinBirth[0]>0)
 assert.equal(knots(49,50,240),185)
 assert(cars.length)
 tile(72,49,true)
 assert(!roads.has(edge(49,50))&&cars[0].p[1]===50)
 const calls=[]
 rounded=()=>{};g={};renderMap=()=>building(49,C[0],false);riverGlints=()=>{};drawGuides=()=>{};drawNavigation=()=>{};paving.clear();retracting.clear()
 for(let name of 'fillText arc moveTo lineTo stroke fill beginPath closePath save restore translate scale rotate setTransform quadraticCurveTo clip setLineDash rect fillRect'.split(' '))g[name]=()=>{}
 const house=building,stroke=ink
 building=(i,f,w)=>{if(i===49)calls.push('house');house(i,f,w)}
 ink=(width,f)=>{if(width===28&&f===road())calls.push('road');stroke(width,f)}
 draw()
 assert(calls.includes('road')&&calls.lastIndexOf('house')>calls.lastIndexOf('road'))
 assert(restoreHomes.has(49))
 for(let i=0;i<500&&!pickups.length;i++)simulate(.025)
 assert.equal(pickups.length,1);assert.equal(score,1)
 assert.equal(pickups[0].tx,cars[0].pose.x)
 simulate(.8);draw();assert.equal(pickups.length,0)
})
console.log('PASS | active garage reconnection, order arrival and collection')

run(function pickupDwell(){
 riverCells.clear();lotWings.clear();compactLots.clear()
 H[0]=49;D[0]=54;gates[0]=53
 for(let i=49;i<=54;i++)tile(i,i===49?null:i-1,true)
 started=true;nextHome=nextStation=due[0]=nextDispatch=Infinity
 const p=[49,50,51,52,53,54]
 for(const queue of [false,true]){
  const k={j:0,h:49,p,a:5,bay:0,turn:PARK_IN}
  k.pose=footprint(k);cars.splice(0,cars.length,k)
  if(queue){
   const other={j:0,h:49,p,a:0}
   other.pose=footprint(other);cars.push(other)
  }
  let start=t
  while(k.turn<PARK_READY&&t-start<4)simulate(.005)
  assert(Math.abs(t-start-(queue ? 0.98 : 1.225))<.006,'service time '+(t-start))
  assert.equal(k.turn,PARK_READY)
 }
})
console.log('PASS | normal and queued pickup dwell times: 1.225s and 0.98s')
run(function levelTwoShape(){
 riverCells.clear();lotWings.clear();compactLots.clear()
 D[0]=120;gates[0]=119;H.splice(0,H.length,49,50);hc.splice(0,hc.length,0,0);dc[0]=0
 started=true;nextHome=nextStation=nextDispatch=due[0]=999
 let cuts=0, orig=cutRoof
 cutRoof=(...args)=>{cuts++;return orig(...args)}
 rounded=()=>{}
 for(let m of 'save restore translate scale rotate beginPath closePath moveTo lineTo fill stroke fillRect'.split(' '))g[m]=()=>{}
 const roof=lotRoof(0),size=lotDimensions(0)
 served[0]=11;simulate(.025);building(D[0],C[0],true);assert.equal(cuts,0)
 served[0]=12;simulate(.025);assert.equal(capacity(0),8)
 for(let m=0;m<8;m++){
  const angle=m*Math.PI/4
  assert(Math.abs(orderX(0,m)-13*Math.sin(angle))<.001)
  assert(Math.abs(orderY(0,m)+1+13*Math.cos(angle))<.001)
 }
 Q[0]=8;due[0]=t;simulate(.025);assert.equal(Q[0],8)
 building(D[0],C[0],true);assert(cuts>0)
 assert.deepEqual(roof,lotRoof(0));assert.deepEqual(size,lotDimensions(0))
 let before=cuts;upgradePulse(0);assert.equal(cuts,before+1)
 simulate(.8);upgradePulse(0);assert.equal(cuts,before+1)
})
console.log('PASS | upgraded depot silhouette, lot geometry and pulse expiry')

run(function motorwayMerge(){
 started=true;nextHome=nextStation=nextDispatch=due[0]=Infinity
 D[0]=1;gates[0]=2;riverCells.clear();H.length=0
 const v=150,w=v-8,arms=[1,24,23,22,-1,-24,-23,-22]
 links.push([w,v])
 function returning(p,a){
  const k={p,a,j:0,back:true,h:p[p.length-1]}
  k.pose=footprint(k);cars.push(k)
 }
 // A queue on the deck meets a car entering from a local road.
 for(const x of arms)for(const y of arms)for(const offset of [0,12,24,36]){
  t=0;roads.clear();locks.clear();cars.length=0
  for(const d of [x,y])roads.add(edge(v,v+d))
  for(let m=0;m<10;m++)returning([w,v,v+x,v+2*x,v+3*x],.84-m*.07)
  returning([v+2*y,v+y,v,w,w-1,w-2],1-offset/Math.hypot(X(v+y)-X(v),Y(v+y)-Y(v)))
  for(let i=0;i<800&&cars.length;i++)update(.025)
  assert.equal(cars.length,0,'blocked ramp '+[x,y,offset])
 }
 const mid=footprint({p:[w,v],a:.5,j:0,back:true})
 assert.notEqual(mid.deck,null)
 assert(overlap(mid,{...mid}))
 assert(!overlap(mid,{...mid,deck:null}))
})
console.log('PASS | 256 motorway queue and merge scenarios, separated deck traffic')

// Two cars approaching a junction on different arms, with and without a head start.
function crossingPairs(first,second){
 started=true;nextHome=nextStation=nextDispatch=due[0]=Infinity
 D[0]=1;gates[0]=2;riverCells.clear();H.length=0
 const v=148,arms=[1,24,23,22,-1,-24,-23,-22]
 let cases=0
 for(let a of arms)for(let b of arms)for(let d of arms)for(let e of arms){
 if(a===b||d===e||a===d)continue
 t=0;roads.clear();locks.clear();cars.length=0;cases++
 for(let r of [a,b,d,e])roads.add(edge(v,v+r))
 function car(x,y){let p=[v+2*x,v+x,v,v+y,v+2*y,v+3*y],k={p,a:cars.length?second:first,j:0,back:true,h:p[p.length-1]};k.pose=footprint(k);cars.push(k)}
 car(a,b);car(d,e)
 for(let i=0;i<240&&cars.length;i++)update(.025)
 assert.equal(cars.length,0,'blocked turns '+[a,b,d,e])
 }

 assert.equal(cases,2744)
}
run(crossingPairs,[.95,.95])
run(crossingPairs,[1.01,.55])
console.log('PASS | 5488 crossing, merging and opposing turn pairs')

// Four blue and three orange garages share a bridge approach and split near the lots.
function bridgeQueue(dt,count){
 riverCells.clear();lotWings.clear();compactLots.clear();n=2
 H.splice(0,H.length,50,74,96,118,82,105,129);hc.splice(0,hc.length,0,0,0,0,1,1,1)
 D.splice(0,D.length,214,283);dc.splice(0,dc.length,0,1);gates.splice(0,gates.length,191,260)
 function road(...p){for(let [i,v] of p.entries()){if(!H.includes(v)&&!D.includes(v))R.add(v);if(i)roads.add(edge(v,p[i-1]))}}
 road(50,51,75,99,122,145,168,191,214);road(74,75);road(96,97,75);road(118,119,120,97)
 road(82,81,103,102,101,100,99);road(105,104,103);road(129,128,127,103)
 road(168,190,212,235,258,259,260,283)
 revision++;started=true;nextHome=nextStation=due[0]=due[1]=Infinity
 alarm[0]=alarm[1]=0;large.add(0);large.add(1)
 let max=0
 for(let i=0;i<240/dt;i++){
  if($('pick').open)$('pick').close()
  Q[0]=count;Q[1]=3;update(dt)
  for(let k of cars)max=Math.max(max,k.still||0)
  for(let k of cars)for(let o of cars)if(k!==o)assert(!overlap(k.pose,o.pose))
 }
 assert(!dead&&max<7&&served[0]>=36&&served[1]>=28,'queue '+[max,score,served[0],served[1]])
 console.log('PASS | bridge approach',dt,score,max.toFixed(2))
}
for(let dt of [.025,.016])run(bridgeQueue,[dt,7])

run(function routeByDirection(){
 riverCells.clear();H[0]=49;D[0]=54;gates[0]=53
 for(const p of [[49,50,51,52,53,54],[50,74,52]])for(let i=0;i<p.length;i++){
  if(i)roads.add(edge(p[i-1],p[i]))
  if(p[i]!==49&&p[i]!==54)R.add(p[i])
 }
 const k={h:49,j:0,p:path(49,54),a:.32,still:0}
 assert(k.p.includes(51))
 const queue={p:[51,50,49],a:.6,still:3,back:true}
 cars.push(k,queue)
 assert(path(49,54,k).includes(51),'return queue must not divert outgoing cars')
 queue.p=[50,51,52,53,54];queue.back=false
 const before=footprint(k)
 flow.set(direction(50,51),{count:1,delay:1,level:.9})
 reconsider(k,0)
 assert(k.p.includes(74))
 assert.deepEqual(footprint(k),before)
 cars.pop();flow.clear();reconsider(k,0)
 assert(k.p.includes(74),'respect rerouting cooldown')
})
console.log('PASS | directional queue prediction, rerouting and cooldown')

// Four approaches at a motorway terminal, with busy feeder junctions one tile away.
function motorwayTerminal(dt,ring){
 riverCells.clear();lotWings.clear();compactLots.clear();n=3
 H.splice(0,H.length,122,146,168,120,190,213,236);hc.splice(0,hc.length,0,0,0,2,1,1,1)
 D.splice(0,D.length,27,31,225);dc.splice(0,dc.length,0,1,0);gates.splice(0,gates.length,50,54,202)
 function road(...p){for(let [i,v] of p.entries()){if(!H.includes(v)&&!D.includes(v))R.add(v);if(i)roads.add(edge(v,p[i-1]))}}
 road(27,50,73,96,119,142,143,144,145,146);road(122,145,168);road(120,121,144,167,190);road(121,98,99,100,77,54,31)
 road(167,189,212,213);road(212,235,236);road(198,176,177,178,201,202,225)
 links.push([144,198]);revision++;started=true;nextHome=nextStation=due[0]=due[1]=due[2]=Infinity
 alarm[0]=alarm[1]=alarm[2]=0;large.add(0);large.add(1);large.add(2)
 assert(roomForCircle(144))
 function tap(){
  rings=1
  const view=viewport()
  $('ring').onclick()
  for(const type of ['pointerdown','pointerup'])c['on'+type]({type,button:0,pointerId:1,isPrimary:true,clientX:view.x+(X(144)*z+ox)*view.s,clientY:view.y+(Y(144)*z+oy)*view.s})
  assert(circles.has(144)||waitingCircle===144)
 }
 if(ring===1){tap();assert(circles.has(144))}
 let max=0,clicked=false
 for(let i=0;i<160/dt;i++){
  if($('pick').open)$('pick').close()
  if(ring===2&&!clicked&&t>10&&cars.some(k=>inRoundabout(k,144))){tap();clicked=true;assert.equal(waitingCircle,144)}
  if(ring&&t>18)assert(circles.has(144),'install after clearance')
  Q[0]=5;Q[1]=5;Q[2]=6;update(dt)
  for(let k of cars){
   max=Math.max(max,k.still||0)
   for(let o of cars)if(o!==k)assert(!overlap(k.pose,o.pose),'contact at '+t)
  }
  assert(max<14,'blocked feeder '+[dt,ring,t])
 }
 assert(!dead&& served.slice(0,3).every(count=>count>=10),'starved terminal '+served)
 if(ring===2)assert(clicked&&waitingCircle===null)
}
for(const dt of [.025,.016,.02])for(const ring of [0,1,2])run(motorwayTerminal,[dt,ring])
console.log('PASS | motorway terminal with adjacent junctions, direct and live roundabout placement')

// A single ordinary tile between landings must never trap both directions.
function pairedLandings(dt,offset,kind){
 riverCells.clear();lotWings.clear();compactLots.clear();n=2
 const id=(x,y)=>x+23*y, L=id(5,6),Rr=id(16,6), A=id(10,6), B=A+1
 const homes=[L-1,Rr+1],dest=[Rr+4*23,L+4*23]
 H.splice(0,H.length,...homes);hc.splice(0,hc.length,0,1)
 D.splice(0,D.length,...dest);dc.splice(0,dc.length,0,1);gates.splice(0,gates.length,...dest.map(i=>i-23))
 for(let j=0;j<2;j++)reserveWing(D[j],gates[j])
 function road(...p){for(let [i,v] of p.entries()){if(!H.includes(v)&&!D.includes(v))R.add(v);if(i)roads.add(edge(v,p[i-1]))}}
 for(let v of [L,Rr])road(v,v+23,v+46,v+69,v+92)
 road(L-1,L);road(Rr+1,Rr);road(A,B)
 links.push([L,A],[B,Rr])
 if(kind===1)for(let link of links)link.curve=[0,0]
 if(kind===2)for(let link of links)link.curve=[0,-100]
 if(Array.isArray(kind))for(const [i,link] of links.entries())link.curve=[0,kind[i]]
 passes=2;revision++;started=true;nextHome=nextStation=due[0]=due[1]=9999
 alarm[0]=alarm[1]=0;Q[0]=Q[1]=0
 let max=0
 for(let i=0;i<45/dt;i++){
  if(i===0)Q[0]=1
  if(i===Math.round(offset/dt))Q[1]=1
  update(dt)
  for(let k of cars)max=Math.max(max,k.still||0)
  assert(max<8,'stalled between ramps '+[dt,offset,kind])
  if(score===2&&!cars.length)break
 }
 assert.equal(score,2)
 assert.equal(cars.length,0)
}
for(const kind of [0,1,2])for(const dt of [.025,.016,.02])
 for(const offset of [0,.25,.5,.75,1,1.5,2])run(pairedLandings,[dt,offset,kind])
console.log('PASS | 63 paired motorway runs, delivery and return')

function pairedForks(continuous,dt){
 riverCells.clear();lotWings.clear();compactLots.clear();n=2
 const homes=continuous?[125,126,172,171]:[145,152]
 H.splice(0,H.length,...homes);hc.splice(0,hc.length,...(continuous?[1,1,0,0]:[0,1]))
 D.splice(0,D.length,...(continuous?[146,151]:[81,216]))
 dc.splice(0,dc.length,...(continuous?[0,1]:[1,0]))
 gates.splice(0,gates.length,...(continuous?[147,150]:[104,193]))
 for(let j=0;j<2;j++)reserveWing(D[j],gates[j])
 limit=48;base=z=1.2
 function road(...p){p.forEach((v,i)=>assert.notEqual(tile(v,p[i-1],true),false))}
 if(continuous){
  road(146,147,148,149,150,151)
  road(125,148);road(126,148);road(171,149);road(172,149)
 }else{
  road(145,146,147,148,149,150,151,152)
  road(148,126,127,104,81);road(149,171,170,193,216)
 }
 started=true;nextHome=nextStation=due[0]=due[1]=Infinity
 alarm[0]=alarm[1]=0;Q[0]=Q[1]=1
 for(let i=0;i<65/dt;i++){
  if($('pick').open)$('pick').close()
  if(continuous)Q[0]=Q[1]=5
  update(dt)
  for(const k of cars){
   assert(k.still<16,'blocked fork '+[dt,k.h])
   for(const o of cars)if(o!==k)assert(!overlap(k.pose,o.pose))
  }
 }
 if(continuous)assert(served[0]>=5&&served[1]>=5)
 else{assert.equal(score,2);assert.equal(cars.length,0)}
}
for(const dt of [.025,.016,.02])for(const heavy of [false,true])run(pairedForks,[heavy,dt])
console.log('PASS | adjacent narrow junctions and opposing depot queues')

for(const left of [-125,-50,0,55,125])for(const right of [-125,-50,0,55,125])
 for(const dt of [.025,.016])for(const offset of [0,.15,.4,.9,1.35,2.15])
  run(pairedLandings,[dt,offset,[left,right]])
console.log('PASS | 300 asymmetric ramp runs')

function overtime(mode,bay){
 started=true;nextDispatch=nextHome=nextStation=due[0]=Infinity
 D[0]=120;gates[0]=119;H[0]=117;lotWings.clear();compactLots.clear();riverCells.clear()
 const k={j:0,h:117,p:[117,118,119,120],a:3,bay,turn:0}
 k.pose=footprint(k);cars.push(k);Q[0]=capacity(0);alarm[0]=14.99
 const cues=[];sound.cue=id=>cues.push(id)
 if(mode==='road')k.turn=null
 if(mode==='blocked')clearToMove=()=>false
 simulate(.025)
 assert.equal(dead,mode==='road')
 simulate(2.05)
 assert.equal(dead,mode!=='inbound')
 if(!dead){assert.equal(score,1);assert.equal(alarm[0],0)}
 assert.deepEqual(cues,[dead?'timeout':'relief'])
}
for(const mode of ['road','blocked','inbound'])for(let bay=0;bay<3;bay++)run(overtime,[mode,bay])
console.log('PASS | 9 timeout boundaries')
