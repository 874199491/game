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
function edits(){
 Object.assign(c,{clientWidth:1024,clientHeight:460,margin:36,getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){}})
 function touch(i,button){
  let v=viewport()
  return {clientX:v.x+(X(i)*z+ox)*v.s,clientY:v.y+(Y(i)*z+oy)*v.s,button,pointerId:1,isPrimary:true}
 }
 function stroke(a,b=a,button=0){
  c.onpointerdown(touch(a,button));c.onpointerup(touch(b,button));c.onlostpointercapture()
 }
 stroke(H[0],gates[0]);assert(connected(H[0],0));assert.equal(builds.length,1)
 $('undo').onclick();assert(!R.size&&!roads.size&&!canUndo())
 bridges=1;stroke(57,59);assert.equal(water(),1);undoBuild();assert.equal(water(),0)
 assert.equal(bridges,1);assert(!canUndo())
 if(typeof onkeydown==='function'){
  let prevented=0
  onkeydown({code:'KeyH'});assert(showHeat);onkeydown({code:'KeyH'});assert(!showHeat)
  for(let key of ['ctrlKey','metaKey']){
   stroke(72,75);onkeydown({code:'KeyZ',[key]:true,preventDefault(){prevented++}})
   assert(!R.size&&!canUndo())
  }
  assert.equal(prevented,2)
 }
 // Leave a cell of clearance around the roundabout, away from garage 49.
 stroke(118,121);let layout=captureBuild();assert.equal(R.size,4)
 stroke(119,120,2);assert.equal(R.size,2);undoBuild();assert.deepEqual(captureBuild(),layout)
 stroke(119,142);assert.equal(degree(119),3)
 rings=signals=passes=1
 $('lamp').onclick();stroke(119);assert(lights.has(119))
 $('ring').onclick();stroke(119);assert(circles.has(119)&&!lights.has(119))
 undoBuild();assert(lights.has(119)&&!circles.has(119))
 undoBuild();assert(!lights.size)
 $('link').onclick();stroke(118,121);assert.equal(links.length,1)
 undoBuild();assert.equal(links.length,0)
 undoBuild();undoBuild();assert(!canUndo()&&!R.size)
 stroke(H[0],gates[0]);simulate(.1);assert.equal(cars.length,1)
 let active=cars[0],mid=active.p[2]
 stroke(mid,mid,2);assert(pending.has(mid))
 undoBuild();assert(!pending.size&&cars[0]===active&&connected(H[0],0))
 undoBuild();assert(draining&&connected(H[0],0))
 undoBuild();assert(!draining&&canUndo())
 undoBuild()
 for(let i=0;i<1200&&draining;i++)simulate(.025)
 assert(!draining&&!R.size&&!cars.length&&!canUndo())
 assert.equal(score,1);assert(t>1&&started)
 for(let i=0;i<7;i++){stroke(72,75);stroke(72,75,2)}
 assert.equal(builds.length,12)
}
function planning(){
 assert.equal(demand(0).phase,typeof document==='undefined'?'起步期':'启航期');assert.equal(demand(112).phase,'扩建期')
 assert.equal(demand(280).phase,'高峰期');assert.equal(demand(600).interval,3.2)
 for(let i=1;i<600;i++)assert(demand(i-1).interval>=demand(i).interval)
 if(typeof document==='undefined')assert.equal($('heat').onclick,undefined)
 else{$('heat').onclick();assert(showHeat);$('heat').onclick();assert(!showHeat)}
 D[0]=54;gates[0]=53
 function line(...p){for(let i=0;i<p.length;i++)tile(p[i],p[i-1],true)}
 line(49,50,51,52,53,54);line(50,74,52)
 assert(path(49,54).includes(51))
 cars.push({a:.5,p:[50,51],still:4,turn:0})
 sampleFlow(.5);assert.equal(pressure(50,51),0)
 cars[0].turn=null
 sampleFlow(.5);assert.equal(severity(50,51),1)
 sampleFlow(1);assert.equal(severity(50,51),2);assert.equal(pressure(51,50),0)
 cars.length=0;Q[0]=1
 assert(path(54,49).includes(51))
 dispatch();assert.equal(cars.length,1);assert(cars[0].p.includes(74))
 dispatch();assert.equal(cars.length,1)
 cars.length=0;sampleFlow(15);assert.equal(pressure(50,51),0)
 assert(path(49,54).includes(51))
 n=2;D[1]=76;gates[1]=75;dc[1]=dc[0];Q[1]=capacity(1);alarm[1]=12;due[1]=10
 line(52,75,76)
 dispatch();assert.equal(cars.length,1);assert.equal(cars[0].j,1)
}
for(let wx of [false,true])for(let test of [edits,planning])boot(wx,{getItem(){},setItem(){}},test,'normal')
console.log('PASS | two cores: directed heat, cooling, alternative route, urgent dispatch, demand, gesture undo, stock and occupied route')

function removal(){
 const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},quadraticCurveTo(){}}
 Object.assign(g,ctx)
 for(let i=118;i<=121;i++)tile(i,i===118?null:i-1,true)
 mode(true);tile(119);tile(120)
 assert.deepEqual(new Set(retracting.get(120).arms),new Set([119,121]))
 assert(retracting.get(120).at>=retracting.get(119).at)
 mode(false);tile(119,118,true)
 assert(!retracting.has(119))
 let link=[118,121];link.curve=[0,-40];retreatLink(link)
 paintRoadEdits()
 assert.equal(retiringLinks.size,1)
 for(let jobs of [retiringLinks,retracting])for(let job of jobs.values())job.at-=1000
 paintRoadEdits()
 assert(!retracting.size&&!retiringLinks.size&&R.has(119))
}
boot(true,{getItem(){},setItem(){}},removal,'normal')
