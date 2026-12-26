// Verify web and WeChat builds against the same simulated local storage.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const web=read('bay.html').split('<script>')[1].split('</script>')[0]
const core=read('wechat/core.js'),fixture=require('./fixtures.cjs')
function boot(wx,storage,test,mode=false){
 let ui={}
 const $=id=>ui[id]??={open:false,style:{},getContext:()=>({}),setAttribute(){},insertAdjacentHTML(){},querySelector(){return {outerHTML:''}},showModal(){this.open=true},close(){this.open=false}}
 let check='return ('+test.toString()+')()'
 let src=wx?core:web
 if(mode)src=fixture(src,JSON.stringify(mode))
 if(!wx){
  let doc={getElementById:$,querySelectorAll:()=>[]}
  return new Function('document','localStorage','assert','onkeydown',src.replace('}frame(0)','}')+'\n'+check)(doc,storage,assert)
 }
 let mod={}
 new Function('module','assert',src.replace('return {frame,resetClock',()=>check+'\nreturn {frame,resetClock'))(mod,assert)
 return mod.exports({style:{}},{},$,storage,null,null,null,()=>{})
}
function routeCheck(){
 let line=openingLine(),pier=gates[0]
 assert.equal(connected(H[0],0),false)
 for(let i=1;i<line.length;i++)tile(line[i],line[i-1],true)
 assert.deepEqual(servedBy(0),[H[0]])
 simulate(.08)
 assert(started&&cars.length)
 selected=D[0];assert(inspectBuilding().best.route.includes(pier))
 rightDrag=true;tile(line[2]);rightDrag=false
 assert(pending.has(line[2]));assert(!connected(H[0],0))
 assert.equal(inspectBuilding().best,null)
 tile(line[2],line[1],true)
 assert(connected(H[0],0))
 alarm[0]=12;Q[0]=capacity(0)-1;simulate(.02)
 assert.equal(alarm[0],0)
 saveProgress(true)
 return JSON.parse(snapshot())
}
function resumed(){
 assert(resumeCaption())
 resumeLast()
 assert(started&&stop&&!resumeCaption())
 let state=JSON.parse(snapshot())
 for(let k of cars)assert.deepEqual(k.pose,footprint(k))
 playback(false,1)
 for(let i=0;i<700;i++)simulate(.04)
 assert(score>state.score)
 return state
}
function busy(){
 for(let i=0;i<1800;i++){
  if($('pick').open)$('pick').close()
  simulate(.025)
  if(cars.some(k=>k.turn!=null)&&cars.some(k=>k.back)&&cars.some(k=>!k.back&&k.turn==null))break
 }
 assert(cars.some(k=>k.turn!=null)&&cars.some(k=>k.back))
 assert(links.length&&lights.size&&circles.size)
 saveProgress(true)
 return JSON.parse(snapshot())
}
function supply(){
 let p=openingLine()
 for(let i=1;i<p.length;i++)tile(p[i],p[i-1],true)
 simulate(.04)
 t=55.99;nextHome=80;nextStation=100;due[0]=80
 simulate(.025);assert($('pick').open)
}
function restoreSupply(){
 resumeLast();assert($('pick').open&&stop)
 let available=limit
 take(0);assert.equal(limit,available+16)
 take(0);assert.equal(limit,available+16)
}
for(let wx of [false,true]){
 let data={},storage={getItem:k=>data[k],setItem:(k,v)=>data[k]=v}
 let a=boot(wx,storage,routeCheck)
 assert.deepEqual(boot(wx,storage,resumed),a)
 let b=boot(wx,storage,busy,'harbor')
 assert.deepEqual(boot(wx,storage,resumed),b)
 boot(wx,storage,supply)
 boot(wx,storage,restoreSupply)
 boot(wx,storage,()=>{resumeLast();assert(!$('pick').open);assert.equal(limit,36);retireSlot()})
 boot(wx,storage,()=>assert(!resumeCaption()))
 boot(wx,{getItem(){return '{bad'},setItem(){throw Error('quota')}},()=>{assert(!resumeCaption());started=true;saveProgress(true);assert(storageWarned)})
}
console.log('PASS | route inspection and pending removal, clear overload, underway and moored boats, links, intersections, weekly supply, corrupt storage')
