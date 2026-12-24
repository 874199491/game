// Reproduce the busy basin on the warehouse pier, with west/south queues and northbound traffic.
const fs=require('node:fs'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8')
function test(rotation,live){
 base=z=1;bridges=20;limit=100;nextHome=nextStation=Infinity
 const at=(x,y)=>{for(let i=0;i<rotation;i++)[x,y]=[-y,x];return atCell(10+x,6+y)}
 const pool=at(0,0)
 riverCells.clear();riverCells.add(at(0,1));riverCells.add(at(0,2))
 n=3
 H.splice(0,H.length,at(-5,0),at(-4,1),at(0,5),at(-1,4),at(1,4),at(-3,-1))
 hc.splice(0,hc.length,1,2,3,2,1,1)
 D.splice(0,D.length,at(1,0),at(1,-4),at(-4,-2))
 gates.splice(0,gates.length,pool,at(0,-4),at(-4,-1))
 dc.splice(0,dc.length,1,2,3)
 Q.splice(0,Q.length,4,3,2);alarm.splice(0,alarm.length,0,0,0);due.splice(0,due.length,Infinity,Infinity,Infinity)
 function line(...p){for(let i=0;i<p.length;i++)tile(p[i],p[i-1],true)}
 line(...[-5,-4,-3,-2,-1,0].map(x=>at(x,0)))
 line(...[5,4,3,2,1,0,-1,-2,-3,-4].map(y=>at(0,y)))
 line(H[1],at(-4,0));line(H[3],at(0,4));line(H[4],at(0,4));line(H[5],at(-3,0))
 line(at(-4,0),at(-4,-1))
 for(let h of H)assert(path(h,D[dc.indexOf(hc[H.indexOf(h)])]))
 started=true
 let max=0,placed=false,returns=0
 for(let tick=0;tick<5600;tick++){
  if(!placed&&(!live||t>5))placed=setCircle(pool,true)
  if($('pick').open)$('pick').close()
  for(let j=0;j<n;j++)Q[j]=[4,3,2][j]
  let before=cars.filter(k=>k.back).length
  simulate(.025)
  if(before>cars.filter(k=>k.back).length)returns++
  for(let k of cars){
   let key=k.turn==null?k.a:k.turn
   if(k.pos===key)k.idle+=.025;else{k.pos=key;k.idle=0}
   max=Math.max(max,k.idle)
   for(let o of cars)if(o!==k)assert(!overlap(k.pose,o.pose),'overlap '+t)
  }
  if(max>18){
   console.log('queue',t,served.slice(0,n),cars.map(k=>[k.j,k.back?'out':'in',k.p.slice(Math.floor(k.a),Math.floor(k.a)+3),+k.a.toFixed(2),k.turn,Math.round(k.pose.x-X(pool)),Math.round(k.pose.y-Y(pool)),k.admission,k.bay,Math.round(k.idle)]))
   assert.fail('stalled boat at '+t)
  }
 }
 assert(placed&&returns>10&&served.slice(0,n).every(v=>v>=5))
 return [max.toFixed(2),...served.slice(0,n)]
}
const script=read('bay.html').split('<script>')[1].split('</script>')[0].replace('}frame(0)','}')
const logic=read('wechat/core.js')
function run(wx,rotation,live){
 let elements={}
 const $=id=>elements[id]??={open:false,style:{},getContext(){return {}},setAttribute(){},insertAdjacentHTML(){},querySelector(){return {}},showModal(){this.open=true},close(){this.open=false}}
 const check='return ('+test.toString()+')('+rotation+','+live+')'
 if(!wx)return new Function('document','location','assert','onkeydown',script+'\n'+check)({getElementById:$,querySelectorAll:()=>[]},{},assert)
 let mod={}
 new Function('module','assert',logic.replace('return {frame,resetClock',()=>check+'\nreturn {frame,resetClock'))(mod,assert)
 return mod.exports({style:{}},{},$,{},null,null,undefined,()=>{})
}
for(let rotation=0;rotation<4;rotation++)for(let live of [false,true]){
 let result=run(false,rotation,live)
 assert.deepEqual(run(true,rotation,live),result)
 console.log('PASS | pier basin',rotation,live?'live':'initial','max wait and deliveries',result)
}
