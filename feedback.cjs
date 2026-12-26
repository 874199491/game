const fs=require('node:fs'),path=require('node:path')
const rate=24000,dir=path.join(__dirname,'wechat','sound')
function wav(data){
 const h=Buffer.alloc(44)
 h.write('RIFF');h.writeUInt32LE(data.length+36,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16)
 h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(rate,24);h.writeUInt32LE(rate*2,28)
 h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(data.length,40)
 return Buffer.concat([h,data])
}
// Short resonant impacts. Render offline to keep phone playback allocation-free.
function render(id,seconds,peak,hits){
 const out=new Float32Array(Math.round(rate*seconds))
 let seed=4321
 for(const [delay,hz,decay,gain,sweep,click] of hits){
  let noise=0
  for(let i=Math.round(delay*rate),j=0;i<out.length;i++,j++){
   const t=j/rate,phase=2*Math.PI*hz*(t+sweep*.024*(1-Math.exp(-t/.024)))
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   noise=.65*noise+.35*(seed/2147483648-1)
   const body=Math.sin(phase)+.22*Math.sin(2.04*phase)*Math.exp(-36*t)+.11*Math.sin(3.17*phase)*Math.exp(-60*t)
   out[i]+=gain*(1-Math.exp(-850*t))*(body*Math.exp(-t/decay)+click*noise*Math.exp(-140*t))
  }
 }
 const scale=32767*peak/Math.max(...out.map(Math.abs)),pcm=Buffer.alloc(out.length*2)
 out.forEach((x,i)=>pcm.writeInt16LE(Math.round(scale*x*Math.min(1,(out.length-i-1)/360)),2*i))
 fs.writeFileSync(path.join(dir,id+'.wav'),wav(pcm))
}
render('order',.145,.21,[[0,470,.032,1,-.42,.6],[.008,895,.022,.28,-.2,.2]])
render('pickup',.235,.29,[[0,925,.055,1,-.21,.25],[.012,1880,.043,.29,-.06,0]])
render('relief',.39,.33,[[0,625,.08,1,-.31,.24],[.041,1260,.084,.65,-.09,0],[.048,2535,.052,.19,0,0]])
render('claim',.56,.44,[[0,315,.046,1,.66,1],[.057,790,.132,.93,-.18,.6],[.066,1610,.103,.53,-.11,.1],[.098,2387,.095,.27,.03,.12]])
if(process.argv[2]){
 const clips=['order','pickup','relief','finish','claim'].flatMap(id=>[fs.readFileSync(path.join(dir,id+'.wav')).subarray(44),Buffer.alloc(rate*.72)])
 fs.writeFileSync(process.argv[2],wav(Buffer.concat(clips)))
}
