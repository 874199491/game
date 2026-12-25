// Deterministic mixer + source lifetime checks for the two audio paths.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const root=path.resolve(__dirname,'..')
const page=fs.readFileSync(path.join(root,'bay.html'),'utf8')
const bank=JSON.parse(page.match(/id="tides">([^<]+)</)[1])
const stems=['tide','wood','brush']
for(let [i,name] of stems.entries()){
 let clip=fs.readFileSync(path.join(root,'wechat','music',name+'.mp3'))
 assert(clip.length>200000)
 assert(clip.equals(Buffer.from(bank[i],'base64')))
}
const core=fs.readFileSync(path.join(root,'wechat','core.js'),'utf8')
const desk=new Function(core.slice(core.indexOf('function musicPlayer'),core.indexOf('let soundStorage'))+';return soundDesk')()
let starts=[],stops=0,volumes=[],now=0
const ctx={
 get currentTime(){return now/1000},
 decodeAudioData(data,ok){ok({duration:48})},
 createGain(){let gain={value:0,setTargetAtTime(v){this.value=v}};volumes.push(gain)
  return {gain,connect(){},disconnect(){}}},
 createBufferSource(){return {connect(){},disconnect(){},stop(){stops++},
  start(time,offset){assert(this.loop&&this.loopEnd===48);starts.push([time,offset])}}}
}
let fx=0,data={},adapter={musicContext:()=>ctx,unlock(){},volume(x){fx=x},play(){},stop(){},track(i){return Promise.resolve(bank[i])}}
let store={getItem:k=>data[k],setItem:(k,v)=>{data[k]=v}}
let sound=desk(adapter,store)
function advance(duration,traffic=0,alarm=0,paused=false,week=0){
 for(let j=0;j<duration;j+=40){now+=40;sound.scoreMix(now,paused,traffic,alarm,week)}
 return volumes.slice(-3).map(g=>g.value)
}
async function test(){
 advance(500);assert.equal(starts.length,0)
 sound.unlock();await new Promise(r=>setImmediate(r))
 let a=advance(5000)
 assert.deepEqual(a,[.6,0,0]);assert.equal(starts.length,3)
 assert(starts.every(v=>v[0]===starts[0][0]&&v[1]===0))
 assert.equal(fx,.9)
 let b=advance(6000,5);assert(b[1]>.2&&b[2]===0)
 let c=advance(47000,14);assert(c[2]>.45);assert.equal(starts.length,3)
 let d=advance(1300,14,13);assert(d[0]<.09)
 let w=advance(4000,14,0,false,52);assert(w[0]>.26&&w[0]<.29)
 for(let j=0;j<100;j++){now+=40;sound.scoreMix(now,false,14,0,0,false,true)}
 assert(Math.abs(volumes.slice(-3)[0].value-.288)<.002,'music continues under weekly choice')
 advance(40,0,0,true);assert.equal(stops,0)
 advance(1300,0,0,true);assert.equal(stops,3)
 advance(1300);assert.equal(starts.length,6);assert(starts[3][1]>0&&starts[3][1]<48)
 sound.setLevel('effects',35);assert.equal(fx,.35)
 sound.setLevel('music',0);assert.equal(stops,6);assert.equal(fx,.35)
 sound.setLevel('music',40);sound.previewMusic();assert(sound.musicDemo)
 assert(advance(4000,0,0,true)[0]>.39);sound.hide(true);assert(!sound.musicDemo);assert.equal(stops,9)
 let next=desk(adapter,store);assert.deepEqual(next.levels,{music:40,effects:35})
 sound.hide(false);sound.toggle();advance(3000,14);assert.equal(starts.length,9)
 let entry=fs.readFileSync(path.join(root,'wechat','game.js'),'utf8'),layers=[]
 let wx={createInnerAudioContext(){let a={play(){this.running=true},pause(){this.running=false}};layers.push(a);return a}}
 let alt=new Function('wx',entry.slice(entry.indexOf('function gameAudio()'),entry.indexOf('port.speaker=gameAudio()'))+';return gameAudio()')(wx)
 sound=desk(alt,store);if(sound.muted)sound.toggle();sound.unlock()
 advance(4000,14);let music=layers.filter(l=>l.loop)
 assert.equal(music.length,3);assert(music.every(a=>a.running&&a.volume>0))
 sound.hide(true);assert(music.every(a=>!a.running))
 console.log('PASS | matched stems, shared clock, layering, ducking, pause/resume, volumes, preview, native fallback')
}
test().catch(err=>{console.error(err);process.exitCode=1})
