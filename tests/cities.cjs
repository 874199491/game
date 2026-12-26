const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const source=fs.readFileSync(path.join(__dirname,'../wechat/core.js'),'utf8')
let seed=1,math=Object.create(Math)
math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
let mod={}
const probe=`
 const map=JSON.stringify([runs,Array.from(riverCells),treeSeed])
 let layout=[H[0],D[0],gates[0]],cross=bridges
 bridges=30;passes=4
 for(let j=0;j<32;j++){
  t=Math.min(nextHome,nextStation);if(n===12)t=nextHome
  expand();grow()
 }
 for(let j=0;j<n;j++){
  const [x,y]=lotRoof(j),[l,top,r,bottom]=lotBounds(D[j],gates[j])[0]
  assert(x-17>l+8&&x+25<r-8&&y-17>top+8&&y+26<bottom-8)
  for(let k=0;k<j;k++)assert(!lotsConflict(lotBounds(D[j],gates[j]),lotBounds(D[k],gates[k])))
 }
 assert(H.every(inlandHome))
 assert(n>=6)
 assert.equal(JSON.stringify([runs,Array.from(riverCells),treeSeed]),map)
 return {map,layout,cross,n}
`
new Function('module','Math','assert',source.replace('return {frame,resetClock',()=>probe+'\nreturn {frame,resetClock'))(mod,math,assert)
let maps=[]
for(const city of ['hz','cq']){
 let data={'qingyu-road-city':city},map,prior,types=new Set(),cross=0
 for(let i=0;i<50;i++){
  let ui={},c={style:{}}
  let res=mod.exports(c,{},id=>ui[id]??={style:{}},{getItem:k=>data[k],setItem:(k,v)=>{data[k]=v}},null,null,'',()=>{})
  if(map)assert.equal(res.map,map)
  map=res.map
  if(prior){assert.notEqual(res.layout[0],prior[0]);assert.notEqual(res.layout[1],prior[1])}
  prior=res.layout;types.add(Math.abs(res.layout[1]-res.layout[2]));cross+=res.cross
 }
 assert.equal(types.size,2);assert(cross>0)
 maps.push(map)
}
assert.notEqual(...maps)
console.log('PASS | fixed charts, independent city layouts and both lot orientations, 100 new games and growth')
