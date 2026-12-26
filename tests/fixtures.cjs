// Synthetic layouts for deterministic traffic and sound regression tests.
module.exports=function fixture(src,mode){
 const start=`
riverCells.clear()
const river=y=>[13,13,12,12,12,11,11,11,10,10,10,10,10,10][y],fork=[-1,-1,-1,-1,12,13,14,14,14,13,12,11,10,-1]
for(let y=0;y<14;y++){riverCells.add(atCell(river(y),y));if(fork[y]>=0)riverCells.add(atCell(fork[y],y))}
H[0]=49;D[0]=148;gates[0]=147;bridges=0
if(testMode==='river'){D[0]=82;gates[0]=59;bridges=1}
function harbor(){
base=z=1.125;n=6
let at=(x,y)=>23*y+x
H.length=hc.length=D.length=dc.length=gates.length=Q.length=due.length=alarm.length=0
limit=106;bridges=6;passes=2;signals=2;rings=1
let add=(color,sites,d,b)=>{
for(let v of sites){H.push(at(...v));hc.push(color)}
D.push(at(...d));gates.push(at(...b));dc.push(color);alarm.push(0);due.push(7+color*.9);Q.push(2+color%3)}
add(0,[[1,2],[2,2],[3,2],[4,2]],[9,4],[8,4])
add(1,[[2,10],[3,10],[4,10]],[15,7],[16,7])
add(2,[[18,1],[17,1],[16,1]],[8,1],[9,1])
add(3,[[8,10],[7,10]],[14,10],[15,10])
add(4,[[5,6],[6,7]],[1,6],[2,6])
add(5,[[19,4],[19,5]],[15,5],[15,4])
function run(x,y,...waypoints){
let prev=at(x,y);tile(prev,null,true)
for(let [u,v] of waypoints){
while(x!==u||y!==v){x+=Math.sign(u-x);y+=Math.sign(v-y);let i=at(x,y);tile(i,prev,true);prev=i}}}
run(1,2,[1,3],[6,3],[7,4],[9,4])
for(let i of [2,3,4])run(i,2,[i,3])
circles.add(at(4,3))
run(2,10,[2,8],[6,8])
for(let i of [3,4])run(i,10,[i,8])
run(17,8,[17,7],[16,7],[15,7])
let l=[at(6,8),at(17,8)];l.curve=[0,37];links.push(l)
run(18,1,[18,3],[10,3],[9,2],[9,1],[8,1])
for(let i of [16,17])run(i,1,[i,3])
lights.add(at(16,3))
run(7,10,[7,11],[15,11],[15,10],[14,10]);run(8,10,[8,11])
run(5,6,[1,6]);run(6,7,[5,7],[4,6])
run(19,5,[18,5],[17,4],[15,4],[15,5]);run(19,4,[18,5])
large.add(1);large.add(0);large.add(4)
nextStation=39;nextHome=16;started=true;clearing.clear()
for(let i=0;i<116;i++)update(.025)
hint('路网演练 · 可自由修路')
}
if(testMode==='harbor')harbor()
`
 // Synthetic networks use legacy 23-column tile IDs.
 return src.replace('configureGrid(!marine)',()=> 'configureGrid(!marine&&!('+mode+'))').replace('\nnewHarbor()\n',()=> '\nnewHarbor()\nconst testMode='+mode+'\nif(testMode){'+start+'}\n')
}
