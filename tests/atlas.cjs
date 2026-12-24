// Run the standalone page's actual script against a minimal browser and two canvas contexts.
const fs=require('node:fs'),assert=require('node:assert/strict')
const html=fs.readFileSync(require('node:path').join(__dirname,'../bay.html'),'utf8')
const js=html.split('<script>')[1].split('</script>')[0]
for(let [width,height] of [[1366,768],[844,390],[390,844]]){
 const nodes={},labels=[]
 let frame,reloaded=0,commands=0,copies=0,paints=0
 const dummy=()=>{},path=new Proxy({},{get:()=>dummy})
 function Path2D(){return path}
 function element(){
  let paint=()=>commands++
  const context=new Proxy({
   getTransform:()=>({a:1,d:1,e:0,f:0}),
   drawImage:()=>{copies++;commands++},
   fillText:text=>{commands++;labels.push(text)}
  },{get:(o,k)=>o[k]||paint})
  return {style:{setProperty:dummy},innerHTML:'',clientWidth:width,clientHeight:height,
   parentNode:{classList:{toggle:dummy}},setAttribute:dummy,addEventListener:dummy,querySelector:()=>({outerHTML:''}),
   setPointerCapture:dummy,insertAdjacentHTML:dummy,replaceChildren(...c){this.children=c},
   appendChild(c){this.children.push(c)},getContext(){return context},showModal(){this.open=true},close(){this.open=false}}
 }
 let document={createElement:()=>{let layer=element();layer.getContext().setTransform=()=>{paints++;commands++};return layer},getElementById:id=>nodes[id]??=element(),querySelectorAll:()=>[],addEventListener:dummy}
 let location={hash:'',reload:()=>reloaded++}
 let win={innerWidth:width,innerHeight:height,devicePixelRatio:1,addEventListener:dummy}
 new Function('document','window','location','Path2D','requestAnimationFrame','onkeydown',js)(
 document,win,location,Path2D,fn=>frame=fn)
 let initial=commands
 commands=0;frame(20)
 assert.equal(paints,1);assert.equal(copies,2)
 assert(commands<initial)
 console.log('canvas calls, initial/cached',width,initial,commands)
 nodes.palette.onclick();frame(40);assert.equal(paints,2)
 assert(!nodes.confirmNew.open)
 assert(nodes.guide.textContent.includes('蓝色'))
 assert.equal(nodes.time.textContent,'第1周  周一')
 nodes.maps.onclick();assert.equal(reloaded,1)
 nodes.menuBtn.onclick();assert(nodes.menu.open)
 nodes.resume.onclick();assert(!nodes.menu.open);frame(70)
 nodes.menuBtn.onclick();nodes.restart.onclick();assert.equal(reloaded,2)
}
console.log('PASS | standalone direct boot, portrait, landscape, calendar and random restart')

// Cross-restart checks use the actual WeChat game factory, including its storage path.
const create=require('../wechat/core.js')
const storage=new Map(),adapter={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
let previous,port={style:{}}
for(let i=0;i<1000;i++){
 const ui={},$=id=>ui[id]??={style:{}}
 if(i%2===0)port={style:{}}
 create(port,{},$,adapter,null,null,undefined,()=>{})
 const current=port.lastLayout
 if(previous){
  assert.notEqual(current.outline,previous.outline)
  assert(![previous.h,previous.d].includes(current.h))
  assert(![previous.h,previous.d].includes(current.d))
 }
 previous=current
}
console.log('PASS | 1000 consecutive starts, fresh terrain, docks and depots')
