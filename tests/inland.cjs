// Exercise production placement without manually seeded garage/river fixtures.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const raw=fs.readFileSync(path.join(__dirname,'../wechat/core.js'),'utf8')
let seed=1,total=0,stalled=0
const math=Object.create(Math),mod={}
math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const probe=`
function check(h){
 const x=h%cols,y=Math.floor(h/cols)
 if(x<2)throw Error('west shore '+h)
 for(const cell of riverCells)
  if(Math.max(Math.abs(x-cell%cols),Math.abs(y-Math.floor(cell/cols)))<3)
   throw Error('garage '+h+' too near '+cell)
}
check(H[0])
bridges=30;passes=4
for(let j=0;j<32;j++){
 t=Math.min(nextHome,nextStation)
 if(!wide&&n===12)t=nextHome
 expand();grow()
}
H.forEach(check)
return [n,H.length]
`
new Function('module','Math',raw.replace('return {frame,resetClock',()=>probe+'\nreturn {frame,resetClock'))(mod,math)
for(let j=0;j<100;j++){
 seed=j*871429
 const els={}
 const [n,count]=mod.exports({style:{}},{},id=>els[id]??={style:{}},{},null,null,'',()=>{})
 total+=count
 if(n<6)stalled++
}
console.log({total,stalled})
assert(total>500)
assert.equal(stalled,0,'each map should support the first six depots')
