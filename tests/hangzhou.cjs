const fs=require('node:fs'),assert=require('node:assert/strict')
const source=fs.readFileSync(require('node:path').join(__dirname,'../wechat/core.js'),'utf8')
function check(){
 assert(wide)
 assert.deepEqual([cols,rows,cells],[39,21,819])
 const center=atCell(19,10)
 for(let week=0;week<=7;week++){
  t=56*week;expand()
  const layer=Math.min(6,week),v=viewport()
  assert.equal(neighbors.filter((_,i)=>unlocked(i)).length,(15+4*layer)*(9+2*layer))
  assert(Math.abs(v.x+(X(center)*z+ox)*v.s-v.w/2)<.001)
  assert(unlocked(center)&&unlocked(H[0])&&unlocked(D[0]))
  if(week<6)assert.equal(tile(atCell(0,0)),false)
 }
 // Drive along the last row, beyond both the old grid and its 512-key stride.
 const a=atCell(33,20),b=a+1,d=b+1
 tile(a);tile(b,a);tile(d,b)
 assert.deepEqual(Array.from(path(a,d)),[a,b,d])
 assert.notEqual(edge(0,513),edge(1,2))
 // Advance scheduled construction in isolation. Leave demand to balance.cjs.
 bridges=30;passes=4
 for(let i=0;i<85&&n<20;i++){
  t=Math.max(t,Math.min(nextStation,nextHome))
  expand();grow()
 }
 assert(n>12,'station growth stopped at '+n)
 assert(H.every(inlandHome))
 assert.equal(served.length,n)
 for(let j=0;j<n;j++){
  assert(!wet(gates[j])&&!wet(D[j])&&!wet(wingOf(D[j],gates[j])))
  for(let i=0;i<j;i++)assert(!lotsConflict(lotBounds(D[j],gates[j]),lotBounds(D[i],gates[i])))
 }
 const j=12,h=H.find(x=>hc[H.indexOf(x)]===dc[j])
 const k={j,h,p:[h,gates[j],D[j]],a:2,bay:0,turn:0}
 k.pose=footprint(k);cars.push(k);started=true
 nextHome=nextStation=nextDispatch=t+100
 due.fill(t+100);Q.fill(1)
 for(let i=0;i<100&&!score;i++)update(.025)
 assert.equal(served[j],1);assert.equal(score,1)
 const state=snapshot()
 localStorage.setItem(resumeKey,state)
 const saved=readSlot()
 assert(saved&&saved.wide)
 configureGrid(false);applySnapshot(saved)
 assert(wide&&n===saved.D.length&&served[j]===1)
 assert.deepEqual(Array.from(path(a,d)),[a,b,d])
 return [n,H.length]
}
const mod={},math=Object.create(Math)
let seed=17
math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
new Function('module','Math','assert',source.replace('return {frame,resetClock',()=> 'return ('+check.toString()+')()\nreturn {frame,resetClock'))(mod,math,assert)
const stats=[]
for(let i=0;i<6;i++){
 const ui={},data={}
 stats.push(mod.exports({style:{},clientWidth:844,clientHeight:390,margin:36},{},id=>ui[id]??={style:{}},{getItem:k=>data[k],setItem:(k,v)=>data[k]=v},null,null,'',()=>{}))
}
console.log('PASS | Hangzhou rings, outer roads, depot 13 pickup and saved games',stats)
