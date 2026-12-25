const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const file=process.argv[2]||path.join(__dirname,'../wechat/core.js')
const source=fs.readFileSync(file,'utf8')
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
  assert(cars.filter(k=>!k.back&&(k.turn==null||k.turn<.55)).length<=Q[0])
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
  let crossing=60/86,phase=lampPhase(i,51,t+crossing-.42)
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
 assert.deepEqual(lotDimensions(0),[90,118])
 let p=[76,77,78],prev=-Infinity
 for(let step=50;step<=100;step++){
  let [x,y,a,size]=carPose({p,a:1+step/100,j:0})
  assert(x>=prev);prev=x;assert.equal(size,1)
 }
 for(let bay of [0,1])for(let step=0;step<=302;step++){
  let car={p,j:0,turn:step/100,bay}
  assert.equal(carPose(car)[3],1)
  if(bay===1&&step<=55)assert(!overlap(footprint(car),footprint({...car,bay:0,turn:1})))
 }
})
console.log('PASS | roundabout clearance, two full-size cars, entry and exit')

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
function twoBayRun(step){
 riverCells.clear()
 const d=97,gate=d+step
 H[0]=d+step*4;D[0]=d;gates[0]=gate
 let p=[H[0],d+step*3,d+step*2,gate,d]
 p.forEach((v,i)=>tile(v,p[i-1],true))
 Q[0]=5;started=true;nextHome=nextStation=due[0]=Infinity
 let arrivals=0,second=false
 for(let i=0;i<1800;i++){
  simulate(.025)
  for(let k of cars){
   assert(!cars.some(o=>o!==k&&overlap(k.pose,o.pose)))
   if(k.turn>=.55&&k.turn<=2.15){
    if(k.bay===1)second=true
    const q=heading(0)
    const dx=(k.pose.x-X(d))*Math.cos(q)+(k.pose.y-Y(d))*Math.sin(q)
    assert(dx+k.pose.l<=-17,'nose crosses hatching')
   }
  }
  arrivals=Math.max(arrivals,score)
 }
 assert.equal(arrivals,5,'all requests complete')
 assert.equal(cars.length,0,'both cars returned')
 assert(second,'second bay used')
}
for(const step of [1,-1,23,-23])run(twoBayRun,[step])
console.log('PASS | two vehicles, five orders, all four orientations, garage return')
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
  assert.deepEqual(lotDimensions(0),vertical?[90,118]:[118,90])
  assert(wingFree(d,gates[0]))
  reserveWing(d,gates[0])
  const wing=wingOf(d,gates[0])
  assert.equal(wingOwner(wing),0)
  assert.equal(tile(wing),false)
  assert(!available().includes(wing))
  const [rx,ry]=lotRoof(0),[cx,cy]=lotPoint(0,-12,lotSide(0)*22)
  const [w,h]=lotDimensions(0)
  // Roof footprint and inset trim sit inside the lot on all four sides.
  assert(Math.abs(rx-cx)+23<w/2)
  assert(Math.abs(ry-cy)+23<h/2)
  assert(vertical?ry<Y(d):rx>X(d))
  for(let bay of [0,1]){
   let [x,y]=yardPose(1,bay,-49,vertical)
   assert.equal(x,-27);assert.equal(y,bay?17:-17)
   // Parking line lies between the two bays, roof stays outside both.
   let [px,py]=lotPoint(0,x,y)
   assert(Math.abs(rx-px)>29||Math.abs(ry-py)>29)
  }
 }
})
console.log('PASS | side-entry orientation, roof margins, two parking sides and reserved footprint')
