const fs=require('fs')
const assert=require('node:assert/strict')
const core=fs.readFileSync(require('node:path').resolve(__dirname,'../wechat/core.js'),'utf8')
const totals=[]
function play(steps,reverse,aim){
 Object.assign(c,{clientWidth:1024,clientHeight:460,margin:36,getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){}})
 let v=viewport(),a=H[0],b=aim?gates[0]:D[0]
 if(reverse)[a,b]=[b,a]
 let finger=(type,f)=>({type,clientX:v.x+(X(a)+(X(b)-X(a))*f)*z*v.s,clientY:v.y+(Y(a)+(Y(b)-Y(a))*f)*z*v.s,button:0,pointerId:1})
 c.onpointerdown(finger('pointerdown',0))
 for(let i=1;i<steps;i++)c.onpointermove(finger('pointermove',i/steps))
 c.onpointerup(finger('pointerup',1))
 return [!!path(H[0],D[0]),bridges,R.size,tipText,[...R].sort((a,b)=>a-b).join(',')]
}
let math=Object.create(Math),mod={},seed
math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
new Function('module','Math',core.replace('return {frame,resetClock',()=> 'return ('+play.toString()+')(...modeName)\nreturn {frame,resetClock'))(mod,math)
for(let [steps,reverse,aim] of [[1,0,0],[40,0,0],[40,0,1],[40,1,0],[40,1,1]]){
 let fail=0,boats=0,tiles=0,causes={}
 for(let i=0;i<1000;i++){
  seed=(i*871429)>>>0
  let els={},r=mod.exports({style:{}},{},id=>els[id]??={style:{}},{},null,null,[steps,reverse,aim],()=>{})
  if(!r[0]){fail++;causes[r[3]]=(causes[r[3]]||0)+1}
  if(steps===1)totals[i]=r[4]
  else assert.equal(r[4],totals[i],'changed route on map '+i)
  boats+=r[1];tiles+=r[2]
 }
 assert.equal(fail,0)
 console.log({steps,reverse,aim,fail,boats,tiles,causes})
}
