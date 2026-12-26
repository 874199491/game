const fs=require('fs'),assert=require('node:assert/strict')
const src=fs.readFileSync(require('node:path').join(__dirname,'../wechat/core.js'),'utf8')
// Exercise real growth and traffic with the normal tile budget and weekly offers.
// The driver connects same-colour sites, without expressways or demolition.
function play(){
 assert.equal(demand(560).interval,3.2)
 assert(demand(448).interval>3.2)
 function route(h,g){
  let dist=new Map([[h,0]]),queue=[h],prev=new Map()
  while(queue.length){
   queue.sort((a,b)=>dist.get(b)-dist.get(a))
   const u=queue.pop()
   if(u===g){let p=[g];while(p[0]!==h)p.unshift(prev.get(p[0]));return {p,cost:dist.get(g)}}
   for(const v of near(u)){
    if(!unlocked(v)||H.includes(v)||D.includes(v)||wingReserved(v)||gates.includes(v)&&v!==g||!canJoin(u,v)||cutsBank(u,v))continue
    if(u===h&&outlet(h)!=null&&outlet(h)!==v)continue
    if(gap2(u,v)===2&&roads.has(edge(u-u%cols+v%cols,v-v%cols+u%cols)))continue
    if(wet(v)&&!R.has(v)&&water()>=bridges)continue
    let d=dist.get(u)+Math.sqrt(gap2(u,v))+(R.has(v)?roads.has(edge(u,v))?0:.45:.32)+(wet(v)&&!R.has(v)?3:0)
    if(d<(dist.get(v)??Infinity)){prev.set(v,u);dist.set(v,d);queue.push(v)}
   }
  }
 }
 function build(){
  let choices=[]
  for(let j=0;j<n;j++){
   const homes=H.filter((h,i)=>hc[i]===dc[j]),count=homes.filter(h=>connected(h,j)).length
   for(let h of homes){
    if(connected(h,j))continue
    let plan=route(h,gates[j]);if(!plan)continue
    let {p,cost}=plan,add=p.slice(1).filter(v=>!R.has(v))
    if(add.length+R.size>limit||add.filter(wet).length+water()>bridges)continue
    choices.push({p,j,cost:cost+count*10-Q[j]*2-alarm[j]*4})
   }
  }
  const best=choices.sort((a,b)=>a.cost-b.cost)[0];if(!best)return false
  editing=captureBuild()
  const {p,j}=best
  for(let i=0;i<p.length;i++)assert.notEqual(tile(p[i],p[i-1]),false)
  commitBuild()
  return connected(p[0],j)
 }
 let next=0,peak=0,sixth=null,checked=0
 for(let i=0;i<56*15*40&&!dead;i++){
  if($('pick').open){
   const rank={bridge:bridges-water()<2?4:2,pen:3,link:1,ring:0,lamp:0}
   take(rank[offers[0][0]]>=rank[offers[1][0]]?0:1)
  }
  if(t>=next){let built=build();next=t+(built?1:4)}
  if(i===0&&!connected(H[0],0))return {start:false}
  update(.025)
  if(checked<n){
   checked=n
   if(n===6)sixth=t
   assert(H.every(inlandHome))
   assert.equal(new Set(gates).size,n)
   for(let j=0;j<n;j++){
    const d=D[j],g=gates[j]
    assert(!wet(g)&&!wet(d)&&!wet(wingOf(d,g)))
    assert(!R.has(d)&&!R.has(wingOf(d,g)))
    for(let i=0;i<j;i++)assert(!lotsConflict(lotBounds(d,g),lotBounds(D[i],gates[i])))
   }
  }
  peak=Math.max(peak,cars.length)
 }
 assert.equal(score,served.reduce((a,b)=>a+b,0))
 const j=alarm.findIndex(x=>x>=15)
 return {sixth,score,week:1+Math.floor(t/56),day:1+Math.floor(t%56/8),time:+t.toFixed(2),n,homes:H.length,peak,dead,reason:$('title').textContent,reach:j<0?null:H.filter((h,i)=>hc[i]===dc[j]&&connected(h,j)).length}
}
const mod={}
let math=Object.create(Math),seed
math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
new Function('module','Math','assert',src.replace('return {frame,resetClock',()=> 'return ('+play.toString()+')()\nreturn {frame,resetClock'))(mod,math,assert)
for(let a=Number(process.argv[2]||8);a<Number(process.argv[3]||9);a++)for(let city of ['hz','cq']){
 seed=a;let els={},$=id=>els[id]??={style:{},open:false,showModal(){this.open=true},close(){this.open=false}}
 let r=mod.exports({style:{},clientWidth:844,clientHeight:390,margin:38},{},$,{getItem:k=>k==='qingyu-road-city'?city:null,setItem(){}},null,null,'',()=>{})
 assert(r.start!==false)
 if(a===8&&city==='hz')assert(r.sixth&&r.sixth<280,'sixth site stalled in Hangzhou')
 console.log(JSON.stringify({seed:a,city,...r}))
}
