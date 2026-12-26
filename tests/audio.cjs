// Test both audio adapters without booting a GUI or writing to device storage.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const html=read('bay.html'),wxEntry=read('wechat/game.js'),core=read('wechat/core.js')
const src=html.slice(html.indexOf('function makeClip('),html.indexOf('c.speaker=browserAudio()'))
const webEvents=[]
class Context{
 constructor(){this.state='suspended'}
 resume(){this.state='running'}
 createBuffer(ch,n,rate){assert.equal(ch,1);assert.equal(rate,24000);let buf=new Float32Array(n);return {getChannelData:()=>buf}}
 createBufferSource(){return {connect(){},disconnect(){},start(){webEvents.push(this.buffer.getChannelData(0).length)},stop(){webEvents.push('stop');this.onended()}}}
}
const {makeClip,browserAudio}=new Function('window',src+';return {makeClip,browserAudio}')({AudioContext:Context})
let web=browserAudio()
web.unlock()
let ids=['lay0','lay1','lay2','erase','week5','week4','week3','week2','week1','finish','warn','timeout']
for(let id of ids){
 let clip=makeClip(id),wav=fs.readFileSync(path.join(__dirname,'../wechat/sound',id+'.wav'))
 assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.readUInt32LE(24),24000)
 assert.equal(wav.length,44+clip.length*2)
 let peak=0
 for(let i=0;i<clip.length;i++){
  let sample=wav.readInt16LE(44+2*i)
  assert(sample===Math.round(clip[i]*32767))
  peak=Math.max(peak,Math.abs(sample))
 }
 assert(peak>2000&&peak<24000)
 assert.equal(wav.readInt16LE(wav.length-2),0)
 web.play(id);assert.equal(webEvents.pop(),clip.length)
}
web.stop();assert.equal(webEvents.length,ids.length)
console.log('PASS | 12 matched PCM clips, non-silent, no clipping, browser start/stop')
const played=[],stops=[],data={},ui={}
let now=0,nextId=0
const pendingTimers=new Map()
function schedule(fn,ms){let id=++nextId;pendingTimers.set(id,{fn,ms});return id}
function flush(){
 let elapsed=0
 while(pendingTimers.size){
  assert.equal(pendingTimers.size,1)
  let [id,{fn,ms}]=[...pendingTimers][0];pendingTimers.delete(id)
  elapsed+=ms;fn();assert(elapsed<10000)
 }
 return elapsed
}
const wx={createInnerAudioContext(){return {play(){played.push(this.src.split('/').pop().split('.')[0])},stop(){stops.push(this.src)}}}}
const speaker=new Function('wx',wxEntry.slice(wxEntry.indexOf('function gameAudio()'),wxEntry.indexOf('port.speaker=gameAudio()'))+';return gameAudio()')(wx)
const $=id=>ui[id]??={style:{},open:false,showModal(){this.open=true},close(){this.open=false}}
let m={}
function check(){
 assert.deepEqual(played,[])
 sound.unlock()
 const demoNotes=[['lay0','lay1','lay2','lay0','lay1'],['erase','erase','erase'],['warn','warn','warn','timeout'],['week5','week4','week3','week2','week1','finish']]
 for(let i=0;i<4;i++){
  sound.preview(i);assert.equal(sound.playing,i)
  let elapsed=flush()
  assert.equal(elapsed,[880,680,4320,6100][i])
  assert.deepEqual(played.splice(0),demoNotes[i]);assert.equal(sound.playing,-1)
 }
 sound.preview(3);sound.preview(1);sound.preview(1)
 assert.equal(flush(),0);assert.deepEqual(played.splice(0),['week5','erase'])
 sound.preview(2);sound.hide(true);assert.equal(flush(),0)
 sound.hide(false);sound.preview(3);sound.toggle();sound.preview(0)
 assert.equal(flush(),0);assert.deepEqual(played.splice(0),['warn','week5'])
 sound.toggle();assert.equal(played.pop(),'lay0')
 assert.equal(t,0);assert.equal(score,0);assert.equal(R.size,0)
 advance()
 tile(50);tile(51,50);tile(52,51)
 assert.deepEqual(played,['lay1'])
 advance();tile(52,51);assert.equal(played.length,1)
 tile(53,52);advance();tile(54,53)
 rightDrag=true;tile(54);advance();tile(54);rightDrag=false
 assert.deepEqual(played,['lay1','lay2','lay0','erase'])
 $('sound').onclick();assert(sound.muted);assert.equal(data['qingyu-muted'],'1')
 advance();tile(55,53);assert.equal(played.length,4);assert(stops.length>0)
 $('sound').onclick();assert(!sound.muted);assert.equal(played.length,5)
 sound.hide(true);advance();sound.cue('lay');assert.equal(played.length,5)
 sound.hide(false);playback(true,1);assert.equal(stop,true)
 playback(false,2);started=true;nextHome=nextStation=nextDispatch=due[0]=Infinity
 t=50.95;played.length=0
 for(let i=0;i<80&&!$('pick').open;i++){advance();simulate(.04*speed)}
 assert.deepEqual(played,['week5','week4','week3','week2','week1','finish'])
 assert($('pick').open);played.length=0
 sound.cue('order');take(0);take(0);sound.cue('pickup')
 assert.deepEqual(played.splice(0),['claim'])
 for(let i=0;i<10;i++)advance()
 due[0]=t;Q[0]=0;simulate(.025)
 for(let i=0;i<20;i++){sound.cue('order');sound.cue('pickup')}
 sound.cue('relief');sound.cue('relief');sound.cue('pickup')
 assert.deepEqual(played.splice(0),['order','pickup','relief'])
 for(let i=0;i<16;i++)advance()
 sound.setLevel('effects',0);sound.cue('claim');sound.cue('order')
 assert.equal(played.length,0)
 sound.setLevel('effects',90);sound.cue('order')
 assert.deepEqual(played.splice(0),['order'])
 played.length=0;alarm[0]=11.95;Q[0]=capacity(0)
 for(let i=0;i<64;i++){advance();simulate(.08)}
 assert(dead);assert.deepEqual(played,['warn','warn','warn','timeout'])
}
const code=require('./fixtures.cjs')(core,JSON.stringify('normal')).replace('return {frame,resetClock',()=> 'return ('+check.toString()+')()\nreturn {frame,resetClock')
new Function('module','Date','assert','played','stops','advance','data','setTimeout','clearTimeout','flush',code)(m,{now:()=>now},assert,played,stops,()=>{now+=85},data,schedule,id=>pendingTimers.delete(id),flush)
m.exports({speaker,style:{}},{},$,{getItem:k=>data[k],setItem:(k,v)=>data[k]=v},null,null,'',()=>{})
console.log('PASS | 4 previews, cancel, road edits, throttle, mute, background, 2x weekly cadence, warning and timeout')

for(const id of ['order','pickup','relief','claim']){
 const wav=fs.readFileSync(path.join(__dirname,'../wechat/sound',id+'.wav'))
 assert.equal(wav.readUInt32LE(24),24000)
 assert.equal(wav.readUInt32LE(40),wav.length-44)
 let peak=0
 for(let i=44;i<wav.length;i+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(i)))
 assert(peak>2000&&peak<18000)
 assert.equal(wav.readInt16LE(wav.length-2),0)
}
console.log('PASS | 4 feedback clips, weekly priority, single claim, dense orders and zero volume')
