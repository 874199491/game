// 本地同步。保留项目配置和微信画布界面，只更新共享游戏逻辑。
const fs=require('fs'),path=require('path')
// Embed the local MP3 stems outside the main script for offline file:// play.
const page=path.join(__dirname,'bay.html')
let html=fs.readFileSync(page,'utf8')
const stems=['tide','wood','brush'].map(id=>fs.readFileSync(path.join(__dirname,'wechat','music',id+'.mp3')).toString('base64'))
const marker=/<script type="application\/json" id="tides">[^<]*<\/script>/
if(!marker.test(html))throw Error('missing music bank')
const embedded=html.replace(marker,()=>'<script type="application/json" id="tides">'+JSON.stringify(stems)+'</script>')
if(embedded!==html)fs.writeFileSync(page,embedded)
html=embedded
let src=html.split('<script>')[1].split('</script>')[0]
function change(re,str){
 if(!re.test(src))throw Error('网页结构发生变化，请检查 '+re)
 src=src.replace(re,str)
}
// The HTML and the game package use the very same score and envelopes.
const synth=src.slice(src.indexOf('function makeClip('),src.indexOf('// Browser audio'))
const render=new Function(synth+';return makeClip')()
const soundDir=path.join(__dirname,'wechat','sound')
fs.mkdirSync(soundDir,{recursive:true})
const ids=['lay0','lay1','lay2','erase','week5','week4','week3','week2','week1','finish','warn','timeout']
for(let id of ids){
 let rate=24000,pcm=render(id,rate),data=Buffer.alloc(44+pcm.length*2)
 data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8)
 data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22)
 data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28)
 data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36)
 data.writeUInt32LE(data.length-44,40)
 pcm.forEach((v,i)=>{if(!Number.isFinite(v)||Math.abs(v)>.89)throw Error(id+' audio peak')
 data.writeInt16LE(Math.round(v*32767),44+2*i)})
 fs.writeFileSync(path.join(soundDir,id+'.wav'),data)
}
change(/\/\/ Original mono cues[\s\S]*?\/\/ End browser audio\n/,'')
change(/\/\/ Desktop terrain cache[\s\S]*?\/\/ End desktop cache\./,'function renderLand(){drawLand()}')
change(/const \$=s=>document.*?const C=/,'const C=')
change(/^\$\('offers'\).*$/m,"")
change(/onkeydown=[\s\S]*?(?=let nextHome=)/,'')
change(/for\(let \[id,d\] of Object.entries[\s\S]*?(?=function poly)/,'')
change(/function symbol[\s\S]*?(?=\$\('bridge'\).onclick)/,'')
change(/function medal[\s\S]*?(?=function summary)/,'')
change(/function summary[\s\S]*?(?=function endGame)/,
"$('menuBtn').onclick=()=>{saveProgress(true);sound.hush();$('menu').open=true}\n")
change(/function endGame[\s\S]*?(?=newHarbor\(\))/,
"function endGame(j){$('title').textContent=names[dc[j]]+'色货港超载';$('menu').open=true}\n")
change(/counts.forEach.*\n\$\('clockFace'\).*\n\$\('clockFace'\).*\n/,"")
change(/requestAnimationFrame\(frame\)\}frame\(0\)/,
"paintHUD({frame,t,score,bestScore,limit,R,bridges,water,passes,links,signals,lights,rings,circles,speed,stop,started,dead,offers,take,hasTool,zoom,z,base,mapTitle,resumeCaption,resumeLast,saveProgress,retireSlot,showHeat,trafficColors,phaseLabel,canUndo,draining})}\nreturn {frame,resetClock:()=>{clock=0}}")
src=src.replace(/window\.devicePixelRatio/g,'c.dpr').replace(/p\.at\(-1\)/g,'p[p.length-1]').replace(/performance.now\(\)/g,'Date.now()').replace(/new Path2D\(\)/g,'new Trace()')
.replace(/g\.stroke\((route|stream|deck|run)\)/g,'$1.draw(g,false)').replace(/g\.fill\(shadow\)/g,'shadow.draw(g,true)').replace(/g\.roundRect\(/g,'rounded(g,')
.replace(/g\.ellipse\(x,y,w,h,-\.16,0,7\)/g,'g.save();g.translate(x,y);g.rotate(-.16);g.scale(w,h);g.arc(0,0,1,0,7);g.restore()')
.replace("g.rect(-2000,-2000,5500,5000);g.rect(0,0,w,h);g.clip('evenodd')","g.rect(-2000,-2000,5500,2000);g.rect(-2000,0,2000,h);g.rect(w,0,3500-w,h);g.rect(-2000,h,5500,3000-h);g.clip()")
.replace('g.setLineDash([8,8])','if(g.setLineDash)g.setLineDash([8,8])')
.replace("拖动地图平移，滚轮缩放","拖动地图平移，双指缩放").replace("let w=c.clientWidth,h=c.clientHeight,pad=Math.min(57,h*.078),bottom=Math.min(88,h*.132)","let w=c.clientWidth,h=c.clientHeight,pad=Math.min(54,h*.14),bottom=Math.min(75,h*.18)")
.replace('w-Math.min(98,w*.09)','w-2*c.margin')
.replace(/\.flat\(\)/g,'.reduce((a,b)=>a.concat(b),[])')
// 微信端专用渲染优化。下次从网页版同步时保留。
const block=(start,end)=>{let i=src.indexOf(start),j=src.indexOf(end,i+start.length);if(i<0||j<0)throw Error(start);return src.slice(i,j)}
function swap(a,b){if(!src.includes(a))throw Error(a.slice(0,80));src=src.replace(a,()=>b)}
const marks=block('let reserved=cars.filter','\n}else{\nlet v=outlet(i)')
swap(marks,'')
const ripple=block(' for(let i of riverCells)','if(last!=null||stop||signal')
swap(ripple,'')
const highlight=block('if(hover>=0&&!drag)','\n}\n// Tapping a building')
swap(highlight,'')
const oldRoad=block('for(let h of H)for(let v of near(h))','\n}\nfunction draw(){')
swap(oldRoad,'')
const baseDraw=block('terrain();for(let j=0;j<n;j++)','drawGuides()')
const viaduct=block('g.save();g.globalAlpha=handle','if(start!==null)rect')
const blocks=block('for(let j=0;j<H.length;j++)building','paintHeat()')
swap(viaduct,'');swap(blocks,'')
swap(baseDraw,`renderMap(s,d,mx,my)
${ripple}
${highlight}
for(let k of cars){
let h=k.h,v=k.p[k.back?k.p.length-2:1]
if(v==null||roads.has(edge(h,v)))continue
g.beginPath();g.moveTo(X(h),Y(h));g.lineTo(X(v),Y(v));ink(29,'#31aabb88')}
for(let j=0;j<n;j++){
let q=heading(j)
g.save();g.translate(X(D[j])+16*Math.cos(q)-2,Y(D[j])+16*Math.sin(q)-4)
${marks}
g.restore()}
`)
swap('function draw(){',`let mapKey='',mapRevision=0
function staticMap(){
${baseDraw}
${viaduct}
${blocks}}
function renderMap(s,d,mx,my){
let layer=c.layer
if(!layer||drag||handle||camera||clearing.size){mapKey='';staticMap();return}
let key=[revision,mapRevision,c.width,c.height,c.epoch,s,d,mx,my,z,ox,oy,marine,stop,high,erase,signal,ringMode,last!=null,$('bridge').className,n,H.length,large.size,links.length,...circles].join(':')
if(key!==mapKey){
let screen=g
try{
g=layer.ctx
g.setTransform(d*s,0,0,d*s,d*mx,d*my);g.save();g.translate(ox,oy);g.scale(z,z);g.lineCap=g.lineJoin='round'
staticMap();g.restore();mapKey=key
}finally{g=screen}
}
g.save();g.setTransform(1,0,0,1,0,0)
try{g.drawImage(layer.canvas,0,0)}catch(err){c.layer=null}
g.restore()
if(!c.layer)staticMap()
}
function draw(){`)
swap('function tile(i,prev,quiet=false){','function tile(i,prev,quiet=false){\nmapRevision++')
swap('function remove(i){','function remove(i){\nmapRevision++')
swap('handle.curve=[nx*h,ny*h]','mapRevision++;handle.curve=[nx*h,ny*h]')
swap(block('function castShadow','function warehouseShadow'),`function castShadow(x,y,w,h,r,len,fill){
// Convex silhouette of the rounded footprint swept along the light direction.
let l=x-w/2+r,u=y-h/2+r,b=y+h/2-r,a=x+w/2-r,q=Math.PI/4
g.beginPath();g.arc(l,u,r,4*q,6*q);g.arc(a,u,r,6*q,7*q)
g.arc(a+len,u+len,r,7*q,8*q);g.arc(a+len,b+len,r,0,2*q)
g.arc(l+len,b+len,r,2*q,3*q);g.arc(l,b,r,3*q,4*q)
g.closePath();g.fillStyle=fill;g.fill()}
`)
// The web and WeChat builds share the same heap and traffic estimates.
swap('function frame(now){mixFrame(now);',`let idleStamp='',idleClock=0
function frame(now){
mixFrame(now)
let frozen=$('confirmNew').open||$('pick').open||$('menu').open||stop||dead
let stamp=[c.epoch,c.interaction,$('confirmNew').open,frozen,Date.now()<tipUntil].join(':')
if(frozen&&!camera&&!splashes.size&&!clearing.size&&stamp===idleStamp){clock=now;return}
if(!frozen&&!started&&!camera&&!splashes.size&&!clearing.size&&stamp===idleStamp&&now-idleClock<50)return
idleStamp=stamp;idleClock=now
`)
swap('function viewStep(dt){','function viewStep(dt){')
const out="// 由 sync.cjs 从 bay.html 生成。请修改源文件后重新同步。\nmodule.exports=function(c,g,$,localStorage,Trace,rounded,modeName,paintHUD){\n"+src+"\n}\n"
new Function(out)
if(/\b(document|window|location|Path2D)\b/.test(out))throw Error('检测到未适配的浏览器接口')
fs.writeFileSync(path.join(__dirname,'wechat','core.js'),out)
console.log('同步完成 / wechat/core.js')
