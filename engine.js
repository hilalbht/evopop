"use strict";
const Evo = (() => {
const N=8, shapes=[
 [[0,0],[1,0]],
 [[0,0],[1,0],[2,0]],
 [[0,0],[0,1],[1,1]],
 [[0,0],[1,0],[0,1],[1,1]],
 [[0,0],[1,0],[2,0],[1,1]],
 [[0,0],[0,1],[0,2],[1,2]],
 [[1,0],[2,0],[0,1],[1,1]],
 [[0,0],[1,0],[2,0],[3,0]]
];
function rand(seed) {
  const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};next.state=()=>seed;return next;
}
function piece(cells){
 const x0=Math.min(...cells.map(c=>c[0])),y0=Math.min(...cells.map(c=>c[1]));
 cells=cells.map(([x,y,c])=>[x-x0,y-y0,c]);
 return {cells,w:1+Math.max(...cells.map(c=>c[0])),h:1+Math.max(...cells.map(c=>c[1]))};
}
function rotate(p){return piece(p.cells.map(([x,y,c])=>[-y,x,c]))}
const stages=[
 // first draw after move, colors, % dominoes, % triples, % mixed
 [0,3,50,50,0],[12,4,35,50,35],[30,5,25,45,65],[55,5,15,35,90],[85,5,5,20,100]
];
function draw(s){
 const r=s.r, pick=n=>Math.floor(n*r());
 const [,colors,d,t,m]=s.goal?[0,s.goal.n===1?3:5,45-3*s.goal.w,50-2*s.goal.w,Math.min(60,6*s.goal.d+Math.floor(s.turn/4)*2)]:stages.filter(a=>a[0]<=s.turn).pop();
 const v=pick(100),shape=shapes[v<d?0:v<d+t?1+pick(2):3+pick(5)];
 const a=1+pick(colors),b=1+(a+pick(colors-1))%colors;
 const mixed=pick(100)<m,offset=pick(shape.length);
 let p=piece(shape.map(([x,y],i)=>[x,y,mixed && (i+offset)%2?b:a]));
 for(let k=pick(4);k;k--)p=rotate(p);
 return p;
}
function start(seed){
 return {r:rand(seed),b:Array(64).fill(0),hand:[piece([[0,0,1],[0,1,1],[1,1,1]]),piece([[0,0,1],[1,0,1]]),piece([[0,0,2],[0,1,2]])],dna:null,turn:0,score:0,chain:0,normal:0,used:0,perks:[],pending:false};
}
const near=Array.from({length:64},(_,i)=>[i-8,i+8,i%8?i-1:-1,i%8<7?i+1:-1].filter(j=>j>=0&&j<64));
const diag=near.map((list,i)=>list.concat([i-9,i-7,i+7,i+9].filter(j=>j>=0&&j<64&&Math.abs(i%8-j%8)===1)));
function fits(b,p,x,y){
 if(!p||x<0||y<0||x+p.w>8||y+p.h>8)return false;
 for(const [u,v] of p.cells)if(b[(y+v)*8+x+u])return false;
 return true;
}
function flood(b,i,seen){
 const q=[i];seen[i]=1;
 for(let j=0;j<q.length;j++)for(const k of near[q[j]])if(!seen[k]&&b[k]===b[i]){seen[k]=1;q.push(k)}
 return q;
}
function evaluate(s,id,x,y,p=id===3?s.dna:s.hand[id]){
 const b=s.b;
 if(!fits(b,p,x,y))return null;
 const at=p.cells.map(([u,v])=>(y+v)*8+x+u), seen=new Uint8Array(64);
 let removed=[],color=0,base=0,pattern=[];
 if(id===3){
  const adj=s.perks.includes('bridge')?diag:near,groups=[[],[],[],[],[],[]];
  for(const i of at)for(const j of adj[i])if(b[j]&&!seen[j])groups[b[j]].push(...flood(b,j,seen));
  for(let c=1;c<=5;c++)if(groups[c].length>removed.length){color=c;removed=groups[c]}
  if(!color)return null;
  base=10*removed.length;
 }else{
  at.forEach((i,k)=>b[i]=p.cells[k][2]);
  for(const i of at)if(!seen[i]){
   const g=flood(b,i,seen),n=g.length;
   if(n>=4){
    removed.push(...g);base+=10*n+5*(n-4)**2;
    if(n>pattern.length){pattern=g;color=b[i]}
   }
  }
  for(const i of at)b[i]=0;
 }
 const chain=base?Math.min(s.chain+1,5):s.perks.includes('rhythm')?Math.max(0,s.chain-1):0;
 return {id,x,y,p,at,removed,pattern,color,chain,points:Math.floor(base*(chain+3)/4)};
}
function play(s,m){
 if(!m||s.pending)throw Error('Geçersiz hamle');
 s.turn++;s.chain=m.chain;s.score+=m.points;
 if(s.goal){
  s.cleared+=m.removed.length;s.peak=Math.max(s.peak,s.chain);s.largest=Math.max(s.largest,m.pattern.length);
  if(m.id===3){s.colors[m.color]++;s.variety=s.colors.filter(Boolean).length}
 }
 if(m.id===3){s.dna=m.backup?s.dna:(s.spare||null);s.spare=null;s.used++}
 else{
  m.at.forEach((i,k)=>s.b[i]=m.p.cells[k][2]);
  if(m.removed.length){
   if(s.pet===1&&s.dna)s.spare=s.dna;
   s.dna=piece(m.pattern.map(i=>[i%8,i>>3,0]));
   s.normal++;
   if(s.normal===3||s.normal===8)s.pending=true;
  }
  s.hand[m.id]=draw(s);
 }
 for(const i of m.removed)s.b[i]=0;
}
function choose(s,key){
 if(!s.pending||s.perks.includes(key)||!['turn','bridge','rhythm'].includes(key))throw Error('Geçersiz evrim');
 s.perks.push(key);s.pending=false;
}
function options(s,visit){
 for(let slot=0;slot<(s.spare?5:4);slot++){
  const id=Math.min(3,slot);
  let raw=slot===4?s.spare:id===3?s.dna:s.hand[id];if(!raw)continue;
  for(const base of (s.pet===2&&id!==3?[raw,mirror(raw)]:[raw])){
  let p=base;
  const rotations=id===3&&s.perks.includes('turn')?4:1;
  for(let k=0;k<rotations;k++){
   if(k)p=rotate(p);
   for(let y=0;y<=8-p.h;y++)for(let x=0;x<=8-p.w;x++){
    const m=evaluate(s,id,x,y,p);if(m){if(slot===4)m.backup=true;if(visit(m))return true;}
   }
  }
  }
 }
 return false;
}
const worlds=[
 ['Mikroskobik Dünya','#a992ff','♢'],['Okyanus','#49d7ff','≈'],['Karaya Çıkış','#62e2a9','♧'],
 ['Gökyüzü','#ffb86b','☼'],['Uzay','#829cff','✦'],['Bilinmeyen Evren','#ff7bb9','∞']
];
const creatures=[
 ['Hücre','Başlangıç','DNA kullanarak ilk canlını keşfet.'],
 ['Ahtapot','Zekâ','İkinci bir DNA saklar. İki şekil arasında geçiş yapabilirsin.'],
 ['Şahin','Hız','Normal parçaları istediğin kadar aynalayabilirsin.'],
 ['Anka','Güç','Bölümde bir kez seçtiğin bir kareyi siler.'],
 ['Kaplumbağa','Yenilenme','Her bölüme 3 ek hamleyle başlarsın.'],
 ['Bukalemun','Mutasyon','Bölümde bir kez seçtiğin kareyi başka bir renge boyar.']
];
function level(n){
 if(!Number.isInteger(n)||n<1||n>60)throw Error('Geçersiz bölüm');
 const w=Math.floor((n-1)/10),k=(n-1)%10,d=w+Math.floor(k/4);
 const [uses,turns,key,need,label]=[
 [1+w,12+4*w],[2+w,16+4*w,'cleared',10+5*w,'Kare temizle'],
 [2+w,18+4*w,'score',140+110*w,'Puan'],
 [2+w,19+4*w,'variety',2+(w>=3?1:0),'Farklı DNA rengi'],
 [3+w,22+4*w,'normal',4+w,'DNA üret'],
 [3+w,23+4*w,'largest',5+Math.min(w,2),'Tek grupta kare'],
 [3+w,23+4*w,'cleared',25+6*w,'Kare temizle'],
 [4+w,26+4*w,'peak',2+(w>=2?1:0),'Kombo serisi'],
 [4+w,27+4*w,'score',310+110*w,'Puan'],
 [5+w,30+4*w,'variety',2+Math.min(2,Math.floor((w+1)/2)),'Farklı DNA rengi']
 ][k];
 const budget=turns-Math.round(w*(1.3+k*0.19)+(k>=6?2:0));return {n,w,k,uses,turns:budget,key,need,label,d};
}
function journey(n,pet,seed){
 const s=start(seed),goal=level(n);
 if(pet===4)goal.turns+=3;
 Object.assign(s,{goal,pet,colors:[0,0,0,0,0,0],variety:0,peak:0,largest:0,cleared:0,spare:null,power:false});
 // Later worlds start with small groups around the perimeter.
 const rim=[0,7,56,63,3,60,24,39,2,61,16,47,5,58,40,23];
 for(let i=0;i<goal.w*2+(goal.k>=6?2:0);i++)s.b[rim[(i+n)%16]]=1+(i+n)%5;
 if(n>1)s.hand[2].cells.forEach(c=>c[2]=2+(n-2)%4);
 return s;
}
function winner(s,r=Math.random){
 const high=Math.max(...s.colors);
 if(!high)return 0;
 const tied=[1,2,3,4,5].filter(c=>s.colors[c]===high);
 return tied[Math.floor(r()*tied.length)];
}
function power(s,i,c){
 if(!s.goal||s.power||s.pending||!s.b[i]||![3,5].includes(s.pet))return false;
 if(s.pet===3){s.b[i]=0;s.cleared++;s.power=true;return true}
 if(!Number.isInteger(c)||c<1||c>5||s.b[i]===c)return false;
 s.b[i]=c;s.power=true;
 const g=flood(s.b,i,new Uint8Array(64));
 if(g.length>=4){
  s.largest=Math.max(s.largest,g.length);s.cleared+=g.length;
  s.score+=10*g.length+5*(g.length-4)**2;
  for(const k of g)s.b[k]=0;
  s.dna=piece(g.map(k=>[k%8,k>>3,0]));s.normal++;
  if(s.normal===3||s.normal===8)s.pending=true;
 }
 return true;
}
function mirror(p){return piece(p.cells.map(([x,y,c])=>[-x,y,c]))}
function progress(s){
 const g=s.goal;
 return s.used>=g.uses&&(!g.key||s[g.key]>=g.need);
}


function snapshot(s,mission){
 return JSON.parse(JSON.stringify({state:s,seed:s.r.state(),mission}));
}
function restore(data){
 if(!data||!Number.isInteger(data.seed)||!Array.isArray(data.state?.b)||data.state.b.length!==64||data.state.hand?.length!==3)return null;
 const s=JSON.parse(JSON.stringify(data.state));
 s.r=rand(data.seed);
 return {s,mission:!!data.mission};
}
// Find the smallest group of occupied cells that blocks a normal piece.
function rescueCells(s){
 let best=null;
 for(const raw of s.hand)for(const p of s.pet===2?[raw,mirror(raw)]:[raw]){
  for(let y=0;y<=8-p.h;y++)for(let x=0;x<=8-p.w;x++){
   const blocked=p.cells.map(([u,v])=>8*(y+v)+x+u).filter(i=>s.b[i]);
   if(!best||blocked.length<best.length)best=blocked;
  }
 }
 return best||[];
}
function revive(s,mission,apply=false){
 if(s.rescued||s.pending)return null;
 const result=outcome(s,mission);
 if(!['limit','stuck'].includes(result))return null;
 const cells=options(s,()=>true)?[]:rescueCells(s);
 if(cells.length>3)return null;
 const moves=result==='limit'?3:0;
 if(apply){
  s.rescued=true;
  if(s.goal)s.goal.turns+=moves;else s.extra=moves;
  cells.forEach(i=>s.b[i]=0);
 }
 return {moves,cells};
}

function outcome(s,mission){
 if(s.goal){
  if(progress(s))return "win";
  if(s.turn>=s.goal.turns)return "limit";
  if(s.pending||options(s,()=>true))return null;
  if([3,5].includes(s.pet)&&!s.power&&s.b.some(Boolean))return null;
  return "stuck";
 }
 if(mission&&s.used>=5)return "win";
 if(mission&&s.turn>=30+(s.extra||0))return "limit";
 if(!s.pending&&!options(s,()=>true))return "stuck";
 return null;
}
return {revive,snapshot,restore,level,worlds,creatures,journey,winner,power,mirror,progress,outcome,start,evaluate,play,choose,rotate,options,near,stages,rand,piece};
})();
if(typeof module!=='undefined')module.exports=Evo;

