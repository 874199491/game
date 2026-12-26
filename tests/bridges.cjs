// Structural drawing tests for the same river crossings on web and WeChat.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
class Line{
 constructor(){this.points=[]}
 moveTo(...p){this.points.push(p)}
 lineTo(...p){this.points.push(p)}
 quadraticCurveTo(...p){this.points.push(p)}
 draw(ctx){ctx.stroke(this)}
}
function check(){
 let passes=[]
 g=new Proxy({stroke(line){if(line)passes.push({points:line.points,w:this.lineWidth})}},
  {get:(o,k)=>o[k]??(()=>{})})
 const roadClient=typeof cols!=='undefined',stepY=roadClient?cols:23
 let m=roadClient?atCell(24,14):96
 H[0]=24;D[0]=149;gates[0]=148
 riverCells.clear();riverCells.add(m)
 function layout(arms){
  roads.clear();R.clear();R.add(m)
  for(let v of arms){R.add(v);roads.add(edge(m,v))}
  passes=[];streets()
  let deck=passes.find(p=>p.w===(roadClient?39:49))
  assert(deck)
  assert.equal(passes.at(-1).w,28)
  for(let p of passes)assert(p.points.flat().every(Number.isFinite))
  return deck.points
 }
 for(let a of near(m))for(let b of near(m))if(a!==b){
  let deck=layout([a,b]),line=passes.at(-1).points
  // The wood follows the same 20 samples as the water, including sharp bends.
  assert.deepEqual(deck.slice(0,21),line.slice(0,21))
  assert.equal(deck.length,25)
  assert(water()===1)
 }
 for(let arms of [[m-stepY,m-1,m+stepY-1,m+stepY],[m-stepY,m-1,m+1,m+stepY],[m-stepY-1,m-stepY,m-stepY+1,m+stepY-1,m+stepY,m+stepY+1]]){
  let deck=layout(arms)
  let waterline=passes.at(-1).points
  assert.deepEqual(deck.slice(0,arms.length*2),waterline.slice(0,arms.length*2))
  let before=water();riverCells.add(arms[0]);passes=[];streets();assert.equal(water(),before+1)
  riverCells.delete(arms[0])
 }
 roads.clear();R.clear();riverCells.clear();D[0]=m
 for(let step of [1,-1,stepY,-stepY]){
  gates[0]=m-step
  if(roadClient){
   assert.equal(verticalLot(0),Math.abs(step)===1)
   const wing=wingOf(m,gates[0])
   assert(wingFree(m,gates[0]))
   riverCells.add(wing);assert(!wingFree(m,gates[0]));riverCells.clear()
   R.add(wing);assert(!wingFree(m,gates[0]));R.clear()
   warehouseShadow(0);building(m,C[0],true)
   continue
  }
  let a=apron(0)
  assert((a.front+a.rear)*(a.left+a.right)>2*82*59)
  let side=Math.abs(step)===1?step*23:-step/23
  riverCells.add(m+side);assert(apron(0).right<=30);riverCells.clear()
  R.add(m-side);assert(apron(0).left<=36);R.clear()
  warehouseShadow(0);building(m,C[0],true)
 }
}
for(let wx of [false,true]){
 let ui={},$=id=>ui[id]??={open:false,style:{},getContext:()=>({}),setAttribute(){},insertAdjacentHTML(){},querySelector(){return {outerHTML:''}}}
 let run='return ('+check.toString()+')()'
 if(wx){
  let mod={}
  new Function('module','assert',read('wechat/core.js').replace('return {frame,resetClock',()=>run+'\nreturn {frame,resetClock'))(mod,assert)
  mod.exports({style:{}},{},$,{getItem(){},setItem(){}},Line,()=>{},null,()=>{})
 }else{
  let script=read('bay.html').split('<script>')[1].split('</script>')[0].replace('}frame(0)','}')
  new Function('document','localStorage','Path2D','assert','onkeydown',script+'\n'+run)({getElementById:$,querySelectorAll:()=>[]},{getItem(){},setItem(){}},Line,assert)
 }
}
console.log('PASS | both renderers, 56 bridge turns, merged branches, multi-cell crossings, 4 depot orientations and crowded yards')
